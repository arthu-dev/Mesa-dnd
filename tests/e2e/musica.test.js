import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup } from './browser.js';
import { until } from './util.js';

let t, dm, ana;
// Fonte de som de teste: um oscilador no lugar da aba compartilhada.
const startTone = (page) => page.evaluate(async () => {
  const ctx = new AudioContext({ sampleRate: 48000 });
  const osc = ctx.createOscillator(); const dest = ctx.createMediaStreamDestination();
  osc.connect(dest); osc.start();
  window.__tom = { ctx, osc, stream: dest.stream };
  return window.__mesa.musica.transmitir(dest.stream);
});

beforeAll(async () => {
  t = await setup();
  dm = await t.open(t.srv.room.tokens.dm, 'Mestre');
  ana = await t.open(t.srv.room.tokens.player, 'Ana');
});
afterAll(async () => { await t.close(); });

describe('música', () => {
  it('só o mestre tem o botão de transmitir', async () => {
    expect(await dm.locator('#transmitir').count()).toBe(1);
    expect(await ana.locator('#transmitir').count()).toBe(0);
  });
  it('o som do mestre chega e toca no jogador', async () => {
    expect(await startTone(dm)).toBe(true);
    await until(ana, () => window.__mesa.musica.tocados > 20);
    expect(await dm.textContent('#estado-musica')).toContain('Transmitindo');
    expect(await ana.textContent('#estado-musica')).toContain('Tocando');
  });
  it('com a mesa 3D desenhando, o mestre não perde som (~50 pacotes por segundo)', async () => {
    const before = await ana.evaluate(() => window.__mesa.musica.tocados);
    await ana.waitForTimeout(3000);
    const played = (await ana.evaluate(() => window.__mesa.musica.tocados)) - before;
    expect(played).toBeGreaterThan(120); // 3 s de pacotes de 20 ms = 150
  });
  it('quem entra no meio também ouve', async () => {
    const beto = await t.open(t.srv.room.tokens.player, 'Beto');
    await until(beto, () => window.__mesa.musica.tocados > 20);
  });
  it('volume do jogador muda só para ele', async () => {
    await ana.fill('#volume', '0.3');
    await ana.dispatchEvent('#volume', 'input');
    expect(await ana.evaluate(() => window.__mesa.musica.ganho)).toBeCloseTo(0.3);
  });
  it('parar de ouvir silencia só esse jogador', async () => {
    await ana.click('#ouvir');
    const n = await ana.evaluate(() => window.__mesa.musica.tocados);
    await ana.waitForTimeout(600);
    expect(await ana.evaluate(() => window.__mesa.musica.tocados)).toBe(n);
    await ana.click('#ouvir');
    await until(ana, (n) => window.__mesa.musica.tocados > n + 10, n);
  });
  it('mestre para e todos ficam sem música', async () => {
    await dm.click('#transmitir');
    await until(ana, () => document.querySelector('#estado-musica').textContent.includes('Sem música'));
  });
  it('sem erros no console', () => { expect(t.errors).toEqual([]); });
});
