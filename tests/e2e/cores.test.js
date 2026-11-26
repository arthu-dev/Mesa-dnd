import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup } from './browser.js';
import { addMap, addMini, until } from './util.js';

let t, dm, ana;
const baseColor = (p, id) => p.evaluate((id) => window.__mesa.cena.minis.get(id)?.base?.material.color.getHexString(), id);
beforeAll(async () => {
  t = await setup();
  dm = await t.open(t.srv.room.tokens.dm, 'Mestre');
  ana = await t.open(t.srv.room.tokens.player, 'Ana');
  await addMap(dm, 400, 400);
  await until(ana, () => window.__mesa.cena.mapa?.loaded);
});
afterAll(async () => { await t.close(); });

describe('cor de dono', () => {
  it('base da miniatura do jogador tem a cor dele; a do mestre é dourada', async () => {
    const a = await addMini(ana, 'glb', { col: 0, row: 0 });
    const m = await addMini(dm, 'glb', { col: 3, row: 0 });
    await until(dm, ([a, m]) => window.__mesa.cena.minis.get(a)?.loaded && window.__mesa.cena.minis.get(m)?.loaded, [a.id, m.id]);
    expect(await baseColor(dm, a.id)).toBe('4f8fe0');
    expect(await baseColor(dm, m.id)).toBe('e0a84f');
  });
  it('trocar o dono troca a cor sem recarregar', async () => {
    const m = t.srv.room.minis.find((x) => x.ownerName === null);
    await dm.evaluate((id) => window.__mesa.net.send({ type: 'mini.update', id, patch: { ownerName: 'Ana' } }), m.id);
    await until(ana, (id) => window.__mesa.cena.minis.get(id)?.base?.material.color.getHexString() === '4f8fe0', m.id);
  });
  it('barra de pessoas mostra a cor de cada um', async () => {
    const cor = await dm.evaluate(() => [...document.querySelectorAll('#pessoas .pessoa')].find((e) => e.textContent.startsWith('Ana'))?.querySelector('.cor')?.style.background);
    expect(cor).toMatch(/79, 143, 224|4f8fe0/i);
  });
  it('sem erros no console', () => { expect(t.errors).toEqual([]); });
});
