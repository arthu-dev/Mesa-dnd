import { describe, it, expect, afterEach } from 'vitest';
import { start, join, act } from './helpers.js';

let srv; const socks = [];
afterEach(async () => { socks.splice(0).forEach((s) => s.close()); await srv?.close(); srv = null; });
const j = async (...a) => { const s = await join(...a); socks.push(s); return s; };
const session = (s) => new Promise((r) => (s.sessao ? r(s.sessao) : s.once('sessao', (v) => r(v))));

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const PDF = Buffer.from('%PDF-1.4 teste');
async function upload(url, tipo, sess, buf, filename) {
  const fd = new FormData();
  fd.append('arquivo', new Blob([buf]), filename);
  const res = await fetch(`${url}/api/upload/${tipo}`, { method: 'POST', headers: { 'x-sessao': sess }, body: fd });
  return { status: res.status, body: await res.json() };
}

describe('envio de arquivos', () => {
  it('aceita um png de mapa do mestre', async () => {
    srv = await start();
    const dm = await j(srv.url, srv.room.tokens.dm, 'Mestre');
    const r = await upload(srv.url, 'mapa', await session(dm), PNG, 'vau.png');
    expect(r.status).toBe(200);
    expect(r.body.file).toMatch(/\.png$/);
    const get = await fetch(`${srv.url}/arquivos/${r.body.file}?s=${await session(dm)}`);
    expect(get.status).toBe(200);
  });
  it('recusa arquivo disfarçado de png', async () => {
    srv = await start();
    const dm = await j(srv.url, srv.room.tokens.dm, 'Mestre');
    const r = await upload(srv.url, 'mapa', await session(dm), Buffer.from('MZ executavel'), 'virus.png');
    expect(r.status).toBe(400);
    expect(r.body.erro).toMatch(/não parece/);
  });
  it('recusa mapa maior que 50 MB e continua funcionando', async () => {
    srv = await start();
    const dm = await j(srv.url, srv.room.tokens.dm, 'Mestre');
    const big = Buffer.alloc(51 * 1024 * 1024); PNG.copy(big);
    const r = await upload(srv.url, 'mapa', await session(dm), big, 'grande.png');
    expect(r.status).toBe(413);
    expect(r.body.erro).toMatch(/50 MB/);
    expect((await upload(srv.url, 'mapa', await session(dm), PNG, 'ok.png')).status).toBe(200);
  });
  it('sem sessão válida não envia', async () => {
    srv = await start();
    expect((await upload(srv.url, 'pdf', 'falsa', PDF, 'a.pdf')).status).toBe(403);
  });
  it('jogador não lê o PDF privado de outro; o mestre lê', async () => {
    srv = await start();
    const dm = await j(srv.url, srv.room.tokens.dm, 'Mestre');
    const ana = await j(srv.url, srv.room.tokens.player, 'Ana');
    const beto = await j(srv.url, srv.room.tokens.player, 'Beto');
    const caio = await j(srv.url, srv.room.tokens.player, 'Caio');
    const up = await upload(srv.url, 'pdf', await session(ana), PDF, 'carta.pdf');
    await act(ana, { type: 'doc.add', name: 'Carta', file: up.body.file, visibleTo: 'Beto' });
    const get = async (s) => (await fetch(`${srv.url}/arquivos/${up.body.file}?s=${await session(s)}`)).status;
    expect(await get(caio)).toBe(403);
    expect(await get(beto)).toBe(200);
    expect(await get(dm)).toBe(200);
  });
  it('miniaturas glb, gltf e stl são aceitas', async () => {
    srv = await start();
    const s = await session(await j(srv.url, srv.room.tokens.player, 'Ana'));
    expect((await upload(srv.url, 'mini', s, Buffer.from('glTF\x02\x00\x00\x00'), 'a.glb')).status).toBe(200);
    expect((await upload(srv.url, 'mini', s, Buffer.from('{"asset":{"version":"2.0"}}'), 'a.gltf')).status).toBe(200);
    expect((await upload(srv.url, 'mini', s, Buffer.from('solid x'), 'a.stl')).status).toBe(200);
    expect((await upload(srv.url, 'mini', s, PNG, 'a.obj')).status).toBe(400);
    expect((await upload(srv.url, 'mini', s, PNG, 'retrato.png')).status).toBe(200);
  });
});
