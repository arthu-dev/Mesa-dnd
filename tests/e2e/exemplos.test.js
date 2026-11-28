import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup } from './browser.js';
import { until } from './util.js';

let t, dm, ana;
beforeAll(async () => {
  t = await setup();
  dm = await t.open(t.srv.room.tokens.dm, 'Mestre');
  ana = await t.open(t.srv.room.tokens.player, 'Ana');
});
afterAll(async () => { await t.close(); });

describe('botão de exemplos', () => {
  it('só o mestre tem o botão', async () => {
    expect(await dm.locator('#carregar-exemplos').count()).toBe(1);
    expect(await ana.locator('#carregar-exemplos').count()).toBe(0);
  });
  it('um clique monta a cena para todos (goblin escondido)', async () => {
    await dm.click('#carregar-exemplos');
    await until(ana, () => window.__mesa.cena.mapa?.loaded && window.__mesa.cena.minis.size === 8 && [...window.__mesa.cena.minis.values()].every((e) => e.loaded));
    await until(dm, () => window.__mesa.cena.minis.size === 9 && [...window.__mesa.cena.minis.values()].every((e) => e.loaded));
  });
  it('sem erros no console', () => { expect(t.errors).toEqual([]); });
});
