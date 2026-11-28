import { describe, it, expect, afterEach } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startServer } from '../server/index.js';
import { join as entrar, act, tmpDir } from './helpers.js';

let srv; const socks = [];
afterEach(async () => { socks.splice(0).forEach((s) => s.close()); await srv?.close(); srv = null; });
const j = async (...a) => { const s = await entrar(...a); socks.push(s); return s; };

describe('carregar exemplos', () => {
  it('mestre carrega: mapa de teste ativo, grade alinhada e 9 peças', async () => {
    srv = await startServer({ dataDir: tmpDir(), port: 0, quiet: true });
    const dm = await j(srv.url, srv.room.tokens.dm, 'Mestre');
    expect(await act(dm, { type: 'exemplos.carregar' })).toEqual({ ok: true });
    const map = srv.room.maps.find((m) => m.id === srv.room.activeMapId);
    expect(map.name).toBe('Mapa de teste');
    expect(map.grid).toMatchObject({ cellSize: 1, offsetX: 0, offsetZ: 0 });
    const minis = srv.room.minis.filter((m) => m.mapId === map.id);
    expect(minis).toHaveLength(9);
    expect(minis.find((m) => m.name === 'Goblin').hidden).toBe(true);
    expect(minis.find((m) => m.name === 'Ogro').size).toBe('grande');
    expect(minis.filter((m) => m.format === 'imagem')).toHaveLength(3);
    const sess = dm.sessao;
    expect((await fetch(`${srv.url}/arquivos/${minis[0].file}?s=${sess}`)).status).toBe(200);
    expect((await fetch(`${srv.url}/arquivos/${map.file}?s=${sess}`)).status).toBe(200);
  });
  it('jogador não carrega exemplos', async () => {
    srv = await startServer({ dataDir: tmpDir(), port: 0, quiet: true });
    const p = await j(srv.url, srv.room.tokens.player, 'Ana');
    expect(await act(p, { type: 'exemplos.carregar' })).toEqual({ ok: false, error: 'sem permissão' });
  });
  it('carregar duas vezes cria dois mapas de teste', async () => {
    srv = await startServer({ dataDir: tmpDir(), port: 0, quiet: true });
    const dm = await j(srv.url, srv.room.tokens.dm, 'Mestre');
    await act(dm, { type: 'exemplos.carregar' });
    expect((await act(dm, { type: 'exemplos.carregar' })).ok).toBe(true);
    expect(srv.room.maps).toHaveLength(2);
    expect(srv.room.minis).toHaveLength(18);
  });
  it('sem os arquivos de exemplo: erro claro e nada pela metade', async () => {
    srv = await startServer({ dataDir: tmpDir(), port: 0, quiet: true, exemplosDir: mkdtempSync(join(tmpdir(), 'vazio-')) });
    const dm = await j(srv.url, srv.room.tokens.dm, 'Mestre');
    const r = await act(dm, { type: 'exemplos.carregar' });
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/arquivos de exemplo/);
    expect(srv.room.maps).toHaveLength(0);
  });
});
