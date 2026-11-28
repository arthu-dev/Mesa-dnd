import express from 'express';
import { createServer } from 'node:http';
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { config } from './config.js';
import { loadRoom, createSaver } from './store.js';
import { applyAction, newToken, assignColor } from './room.js';
import { viewFor } from './visibility.js';
import { loadExamples } from './exemplos.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export async function startServer({ dataDir = config.dataDir, port = config.port, publicUrl = config.publicUrl, quiet = false, exemplosDir } = {}) {
  const room = loadRoom(dataDir);
  const saver = createSaver(dataDir, room);
  const app = express();
  const http = createServer(app);
  const io = new Server(http, { maxHttpBufferSize: 2e6 });

  const ctx = { app, io, room, saver, dataDir, root, people: new Map() }; // socket.id -> user
  const userFromToken = (token) =>
    token && token === room.tokens.dm ? 'dm' : token && token === room.tokens.player ? 'player' : null;
  ctx.userFromToken = userFromToken;

  app.use('/', express.static(join(root, 'client')));
  app.use('/shared', express.static(join(root, 'shared')));
  app.use('/vendor/three', express.static(join(root, 'node_modules/three')));
  app.use('/vendor/pdfjs', express.static(join(root, 'node_modules/pdfjs-dist')));

  app.post('/api/nova-chave', (req, res) => {
    if (userFromToken(req.get('x-chave')) !== 'dm') return res.status(403).json({ erro: 'só o mestre pode fazer isso' });
    room.tokens.player = newToken();
    saver.flush();
    for (const [id, u] of ctx.people) if (u.role === 'player') io.sockets.sockets.get(id)?.disconnect(true);
    writeLinks();
    broadcastState();
    res.json({ link: link(room.tokens.player) });
  });

  const pessoas = () => [...ctx.people.values()].map((u) => ({ name: u.name, role: u.role }));
  const broadcastState = () => {
    for (const [id, u] of ctx.people) io.sockets.sockets.get(id)?.emit('estado', viewFor(room, u));
  };
  ctx.broadcastState = broadcastState;

  io.use((socket, next) => {
    const { token, name } = socket.handshake.auth ?? {};
    const role = userFromToken(token);
    if (!role) return next(new Error('link inválido'));
    const clean = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '';
    if (clean.length < 1 || clean.length > 40) return next(new Error('digite um nome de até 40 letras'));
    const same = [...ctx.people].find(([, u]) => u.name.toLowerCase() === clean.toLowerCase());
    if (same) {
      // Mesmo nome e mesmo papel: é a mesma pessoa voltando (a conexão antiga caiu).
      if (same[1].role !== role) return next(new Error('nome já em uso'));
      ctx.people.delete(same[0]);
      io.sockets.sockets.get(same[0])?.disconnect(true);
    }
    if (ctx.people.size >= config.maxPeople) return next(new Error('mesa cheia'));
    socket.data.user = { name: clean, role };
    next();
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    ctx.people.set(socket.id, user);
    if (user.role === 'player' && !room.colors?.[user.name]) { assignColor(room, user); saver.schedule(); broadcastState(); }
    socket.emit('estado', viewFor(room, user));
    io.emit('pessoas', pessoas());

    socket.on('acao', (action, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      if (userFromToken(socket.handshake.auth.token) !== user.role) return reply({ ok: false, error: 'link inválido' });
      const r = action?.type === 'exemplos.carregar'
        ? loadExamples(room, user, dataDir, exemplosDir ?? join(root, 'exemplos'))
        : applyAction(room, user, action);
      if (!r.ok) return reply(r);
      saver.schedule();
      if (r.focus) io.emit('foco', r.focus);
      broadcastState();
      reply({ ok: true });
    });

    socket.on('disconnect', () => {
      ctx.people.delete(socket.id);
      io.emit('pessoas', pessoas());
    });
    ctx.onConnection?.forEach((fn) => fn(socket));
  });

  ctx.onConnection = [];
  await (await import('./plugins.js')).installPlugins(ctx);

  await new Promise((r) => http.listen(port, r));
  const base = publicUrl ?? `http://localhost:${http.address().port}`;
  const link = (t) => `${base}/?k=${t}`;
  const writeLinks = () => {
    const text = `Link do MESTRE (não compartilhe):\n${link(room.tokens.dm)}\n\nLink dos JOGADORES:\n${link(room.tokens.player)}\n`;
    writeFileSync(join(dataDir, 'LINKS.txt'), text);
    if (!quiet) console.log('\n' + text);
  };
  writeLinks();

  return {
    url: `http://localhost:${http.address().port}`,
    room,
    async close() {
      await saver.flush();
      io.close();
      await new Promise((r) => http.close(r));
    },
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  startServer().catch((e) => { console.error(e.message); process.exit(1); });
}
