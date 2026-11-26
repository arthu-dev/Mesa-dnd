import multer from 'multer';
import { randomUUID, randomBytes } from 'node:crypto';
import { mkdirSync, openSync, readSync, closeSync, unlinkSync, existsSync } from 'node:fs';
import { join, extname, basename } from 'node:path';
import { canSeeDoc } from './visibility.js';

const MB = 1024 * 1024;
const TYPES = {
  mapa: { max: 50 * MB, label: '50 MB', exts: ['.png', '.jpg', '.jpeg', '.webp'] },
  mini: { max: 100 * MB, label: '100 MB', exts: ['.glb', '.gltf', '.stl', '.png', '.jpg', '.jpeg', '.webp'] },
  pdf: { max: 200 * MB, label: '200 MB', exts: ['.pdf'] },
};

function head(path, n = 16) {
  const fd = openSync(path, 'r');
  const buf = Buffer.alloc(n);
  const len = readSync(fd, buf, 0, n, 0);
  closeSync(fd);
  return buf.subarray(0, len);
}

function looksRight(ext, h) {
  const s = h.toString('latin1');
  switch (ext) {
    case '.png': return h[0] === 0x89 && s.slice(1, 4) === 'PNG';
    case '.jpg': case '.jpeg': return h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff;
    case '.webp': return s.startsWith('RIFF') && s.slice(8, 12) === 'WEBP';
    case '.glb': return s.startsWith('glTF');
    case '.gltf': return s.trimStart().startsWith('{');
    case '.pdf': return s.startsWith('%PDF');
    case '.stl': return true;
    default: return false;
  }
}

export function installUploads(ctx) {
  const { app, room, dataDir } = ctx;
  const dir = join(dataDir, 'arquivos');
  mkdirSync(dir, { recursive: true });
  const sessions = new Map(); // sessão -> { user, socketId }
  ctx.sessions = sessions;

  ctx.onConnection.push((socket) => {
    const id = randomBytes(18).toString('base64url');
    sessions.set(id, socket.data.user);
    socket.emit('sessao', id);
    socket.on('disconnect', () => sessions.delete(id));
  });

  const userOf = (req) => sessions.get(req.get('x-sessao') ?? req.query.s);

  app.post('/api/upload/:tipo', (req, res) => {
    const type = TYPES[req.params.tipo];
    if (!type) return res.status(404).json({ erro: 'tipo de arquivo desconhecido' });
    if (!userOf(req)) return res.status(403).json({ erro: 'entre na mesa antes de enviar arquivos' });
    const upload = multer({
      storage: multer.diskStorage({
        destination: dir,
        filename: (_req, f, cb) => cb(null, randomUUID() + extname(f.originalname).toLowerCase()),
      }),
      limits: { fileSize: type.max, files: 1 },
      fileFilter: (_req, f, cb) => cb(null, type.exts.includes(extname(f.originalname).toLowerCase())),
    }).single('arquivo');

    upload(req, res, (err) => {
      if (err?.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ erro: `arquivo grande demais (máximo ${type.label})` });
      if (err) return res.status(400).json({ erro: 'não foi possível receber o arquivo' });
      if (!req.file) return res.status(400).json({ erro: `formato não aceito (use ${type.exts.join(', ')})` });
      const ext = extname(req.file.filename);
      if (!looksRight(ext, head(req.file.path))) {
        unlinkSync(req.file.path);
        return res.status(400).json({ erro: `o arquivo não parece ser um ${ext} de verdade` });
      }
      const name = basename(req.file.originalname, extname(req.file.originalname)).slice(0, 60) || 'arquivo';
      res.json({ file: req.file.filename, name });
    });
  });

  app.get('/arquivos/:file', (req, res) => {
    const user = userOf(req);
    if (!user) return res.status(403).send('sem acesso');
    const file = basename(req.params.file);
    if (!/^[\w-]+\.\w+$/.test(file) || !existsSync(join(dir, file))) return res.status(404).send('não encontrado');
    if (file.endsWith('.pdf')) {
      const doc = room.docs.find((d) => d.file === file);
      if (!doc || !canSeeDoc(doc, user)) return res.status(403).send('sem acesso');
    }
    res.sendFile(join(dir, file), { maxAge: '1d' });
  });
}
