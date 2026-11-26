import { describe, it, expect, afterEach } from 'vitest';
import { start, join, wait } from './helpers.js';

let srv; const socks = [];
afterEach(async () => { socks.splice(0).forEach((s) => s.close()); await srv?.close(); srv = null; });
const j = async (...a) => { const s = await join(...a); socks.push(s); return s; };
const CONFIG = { codec: 'opus', sampleRate: 48000, numberOfChannels: 2 };
const packet = (n) => ({ d: new Uint8Array([n, n, n]).buffer, t: n * 20000, k: 'key' });

describe('música transmitida', () => {
  it('pacotes do mestre chegam aos jogadores', async () => {
    srv = await start();
    const dm = await j(srv.url, srv.room.tokens.dm, 'Mestre');
    const p = await j(srv.url, srv.room.tokens.player, 'Ana');
    const got = new Promise((r) => p.once('audio:pacote', r));
    dm.emit('audio:inicio', CONFIG);
    await wait(30);
    dm.emit('audio:pacote', packet(7));
    const pk = await got;
    expect(new Uint8Array(pk.d)).toEqual(new Uint8Array([7, 7, 7]));
  });
  it('nenhum pacote se perde numa rajada (música contínua)', async () => {
    srv = await start();
    const dm = await j(srv.url, srv.room.tokens.dm, 'Mestre');
    const p = await j(srv.url, srv.room.tokens.player, 'Ana');
    let got = 0; p.on('audio:pacote', () => got++);
    dm.emit('audio:inicio', CONFIG);
    await wait(30);
    for (let i = 0; i < 250; i++) dm.emit('audio:pacote', packet(i % 200));
    await wait(800);
    expect(got).toBe(250);
  });
  it('quem entra no meio recebe a configuração e já ouve', async () => {
    srv = await start();
    const dm = await j(srv.url, srv.room.tokens.dm, 'Mestre');
    dm.emit('audio:inicio', CONFIG);
    dm.emit('audio:pacote', packet(1));
    await wait(30);
    const { io } = await import('socket.io-client');
    const late = io(srv.url, { auth: { token: srv.room.tokens.player, name: 'Atrasado' }, transports: ['websocket'], forceNew: true });
    socks.push(late);
    const cfg = await new Promise((r) => late.once('audio:inicio', r));
    expect(cfg).toEqual(CONFIG);
    const next = new Promise((r) => late.once('audio:pacote', r));
    dm.emit('audio:pacote', packet(2));
    expect(new Uint8Array((await next).d)[0]).toBe(2);
  });
  it('jogador não consegue transmitir', async () => {
    srv = await start();
    await j(srv.url, srv.room.tokens.dm, 'Mestre');
    const a = await j(srv.url, srv.room.tokens.player, 'Ana');
    const b = await j(srv.url, srv.room.tokens.player, 'Beto');
    let heard = false;
    b.on('audio:inicio', () => { heard = true; });
    b.on('audio:pacote', () => { heard = true; });
    a.emit('audio:inicio', CONFIG);
    a.emit('audio:pacote', packet(3));
    await wait(100);
    expect(heard).toBe(false);
  });
  it('parar e sair do mestre encerram a música para todos', async () => {
    srv = await start();
    const dm = await j(srv.url, srv.room.tokens.dm, 'Mestre');
    const p = await j(srv.url, srv.room.tokens.player, 'Ana');
    dm.emit('audio:inicio', CONFIG);
    await wait(30);
    let ends = 0;
    p.on('audio:fim', () => ends++);
    dm.emit('audio:fim');
    await wait(50);
    dm.emit('audio:inicio', CONFIG);
    await wait(30);
    dm.close();
    await wait(100);
    expect(ends).toBe(2);
  });
  it('configuração inválida é ignorada', async () => {
    srv = await start();
    const dm = await j(srv.url, srv.room.tokens.dm, 'Mestre');
    const p = await j(srv.url, srv.room.tokens.player, 'Ana');
    let heard = false;
    p.on('audio:inicio', () => { heard = true; });
    dm.emit('audio:inicio', { codec: '<script>', sampleRate: 'x' });
    await wait(80);
    expect(heard).toBe(false);
  });
});
