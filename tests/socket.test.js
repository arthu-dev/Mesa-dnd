import { describe, it, expect, afterEach } from 'vitest';
import { start, join, act, nextState, wait, tmpDir } from './helpers.js';

let srv; const socks = [];
afterEach(async () => { socks.splice(0).forEach((s) => s.close()); await srv?.close(); srv = null; });
const j = async (...a) => { const s = await join(...a); socks.push(s); return s; };

describe('servidor', () => {
  it('mestre e jogador entram e recebem o estado', async () => {
    srv = await start();
    const dm = await j(srv.url, srv.room.tokens.dm, 'Mestre');
    const p = await j(srv.url, srv.room.tokens.player, 'Ana');
    expect(dm.lastState.me).toEqual({ name: 'Mestre', role: 'dm' });
    expect(p.lastState.me).toEqual({ name: 'Ana', role: 'player' });
    expect(p.lastState.colors.Ana).toBe('#4f8fe0');
  });
  it('chave errada é recusada', async () => {
    srv = await start();
    await expect(join(srv.url, 'errada', 'Ana')).rejects.toThrow(/link inválido/);
  });
  it('mesmo nome com o link de jogador assume a vaga (volta depois de cair)', async () => {
    srv = await start();
    const old = await j(srv.url, srv.room.tokens.player, 'Ana');
    const dc = new Promise((r) => old.once('disconnect', r));
    const again = await j(srv.url, srv.room.tokens.player, 'ana');
    await dc;
    expect(again.lastState.me.name).toBe('ana');
  });
  it('jogador não pode usar o nome do mestre', async () => {
    srv = await start();
    await j(srv.url, srv.room.tokens.dm, 'Mestre');
    await expect(join(srv.url, srv.room.tokens.player, 'mestre')).rejects.toThrow(/nome já em uso/);
  });
  it('sétima pessoa é recusada', async () => {
    srv = await start();
    for (let i = 0; i < 6; i++) await j(srv.url, srv.room.tokens.player, 'P' + i);
    await expect(join(srv.url, srv.room.tokens.player, 'P7')).rejects.toThrow(/mesa cheia/);
  });
  it('miniatura escondida e movida nunca chega ao jogador', async () => {
    srv = await start();
    const dm = await j(srv.url, srv.room.tokens.dm, 'Mestre');
    const p = await j(srv.url, srv.room.tokens.player, 'Ana');
    const seen = [];
    p.onAny((ev, data) => seen.push(JSON.stringify(data)));
    await act(dm, { type: 'map.add', name: 'Vau', file: 'v.png' });
    await act(dm, { type: 'mini.add', name: 'Goblin secreto', file: 'g.glb', format: 'glb', col: 0, row: 0, hidden: true });
    const id = srv.room.minis[0].id;
    await act(dm, { type: 'mini.move', id, col: 4, row: 4 });
    await wait(100);
    expect(seen.join()).not.toContain('Goblin secreto');
    expect(seen.join()).not.toContain(id);
  });
  it('ação recusada devolve o erro', async () => {
    srv = await start();
    await j(srv.url, srv.room.tokens.dm, 'Mestre');
    const p = await j(srv.url, srv.room.tokens.player, 'Ana');
    expect(await act(p, { type: 'map.add', name: 'x', file: 'x.png' })).toEqual({ ok: false, error: 'sem permissão' });
  });
  it('foco do mestre chega a todos', async () => {
    srv = await start();
    const dm = await j(srv.url, srv.room.tokens.dm, 'Mestre');
    const p = await j(srv.url, srv.room.tokens.player, 'Ana');
    const got = new Promise((r) => p.once('foco', r));
    await act(dm, { type: 'focus', x: 2, z: 3 });
    expect(await got).toEqual({ x: 2, z: 3 });
  });
  it('lista de pessoas é enviada', async () => {
    srv = await start();
    const dm = await j(srv.url, srv.room.tokens.dm, 'Mestre');
    const got = new Promise((r) => dm.on('pessoas', (l) => l.length === 2 && r(l)));
    await j(srv.url, srv.room.tokens.player, 'Ana');
    expect(await got).toEqual([{ name: 'Mestre', role: 'dm' }, { name: 'Ana', role: 'player' }]);
  });
  it('a mesa sobrevive a reiniciar o servidor', async () => {
    const dir = tmpDir();
    srv = await start(dir);
    const dm = await j(srv.url, srv.room.tokens.dm, 'Mestre');
    await act(dm, { type: 'map.add', name: 'Vau', file: 'v.png' });
    const token = srv.room.tokens.dm;
    dm.close(); await srv.close();
    srv = await start(dir);
    const dm2 = await j(srv.url, token, 'Mestre');
    expect(dm2.lastState.maps[0].name).toBe('Vau');
  });
  it('nova chave dos jogadores desconecta os antigos e invalida o link velho', async () => {
    srv = await start();
    const old = srv.room.tokens.player;
    const p = await j(srv.url, old, 'Ana');
    const dc = new Promise((r) => p.once('disconnect', r));
    const res = await fetch(srv.url + '/api/nova-chave', { method: 'POST', headers: { 'x-chave': srv.room.tokens.dm } });
    expect(res.status).toBe(200);
    await dc;
    await expect(join(srv.url, old, 'Ana')).rejects.toThrow(/link inválido/);
    const bad = await fetch(srv.url + '/api/nova-chave', { method: 'POST', headers: { 'x-chave': old } });
    expect(bad.status).toBe(403);
  });
});
