import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup } from './browser.js';
import { addMap, addMini, until, screenOfCell } from './util.js';

let t, dm, ana;
const srvMini = (id) => t.srv.room.minis.find((m) => m.id === id);
async function drag(page, from, to) {
  const a = await screenOfCell(page, ...from), b = await screenOfCell(page, ...to);
  await page.mouse.move(a.x, a.y); await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 });
  await page.mouse.move(b.x, b.y, { steps: 4 });
}

beforeAll(async () => {
  t = await setup();
  dm = await t.open(t.srv.room.tokens.dm, 'Mestre');
  ana = await t.open(t.srv.room.tokens.player, 'Ana');
  await addMap(dm, 400, 400);
  await until(ana, () => window.__mesa.cena.mapa?.loaded);
  for (const p of [dm, ana]) { await p.click('#vista-cima'); await p.waitForTimeout(300); }
});
afterAll(async () => { await t.close(); });

describe('miniaturas', () => {
  for (const format of ['glb', 'gltf', 'stl']) {
    it(`carrega miniatura .${format} no tamanho de um quadrado`, async () => {
      const r = await addMini(dm, format, { col: -8 + ['glb', 'gltf', 'stl'].indexOf(format) * 2, row: -8 });
      expect(r.ok).toBe(true);
      await until(ana, (id) => window.__mesa.cena.minis.get(id)?.loaded, r.id);
      const box = await ana.evaluate((id) => {
        const o = window.__mesa.cena.minis.get(id).model;
        const b = new window.__mesa.cena.THREE.Box3().setFromObject(o);
        return { w: b.max.x - b.min.x, h: b.max.y - b.min.y, y: b.min.y };
      }, r.id);
      expect(box.w).toBeLessThanOrEqual(1.0);
      expect(box.h).toBeGreaterThan(0.5);
      expect(box.y).toBeGreaterThanOrEqual(-0.01);
    });
  }

  it('jogador arrasta a própria miniatura e vê a distância', async () => {
    const r = await addMini(ana, 'glb', { col: 0, row: 0 });
    await until(ana, (id) => window.__mesa.cena.minis.get(id)?.loaded, r.id);
    await drag(ana, [0, 0], [3, 3]);
    expect(await ana.textContent('#medida')).toBe('4,5 m');
    await ana.mouse.up();
    await until(dm, (id) => { const m = window.__mesa.net.state.minis.find((x) => x.id === id); return m.col === 3 && m.row === 3; }, r.id);
    expect(srvMini(r.id)).toMatchObject({ col: 3, row: 3 });
  });

  it('jogador não arrasta miniatura do mestre', async () => {
    const r = await addMini(dm, 'glb', { col: 5, row: 0 });
    await until(ana, (id) => window.__mesa.cena.minis.get(id)?.loaded, r.id);
    await drag(ana, [5, 0], [6, 2]);
    await ana.mouse.up();
    await ana.waitForTimeout(300);
    expect(srvMini(r.id)).toMatchObject({ col: 5, row: 0 });
  });

  it('miniatura escondida não aparece para o jogador e aparece transparente para o mestre', async () => {
    const r = await addMini(dm, 'glb', { col: -5, row: 5, hidden: true, name: 'Emboscada' });
    await until(dm, (id) => window.__mesa.cena.minis.get(id)?.loaded, r.id);
    await ana.waitForTimeout(300);
    expect(await ana.evaluate((id) => window.__mesa.cena.minis.has(id), r.id)).toBe(false);
    expect(await dm.evaluate((id) => window.__mesa.cena.minis.get(id).ghost, r.id)).toBe(true);
  });

  it('mestre seleciona e revela pelo painel', async () => {
    const id = t.srv.room.minis.find((m) => m.name === 'Emboscada').id;
    const p = await screenOfCell(dm, -5, 5);
    await dm.mouse.click(p.x, p.y);
    await dm.waitForSelector('#painel-mini:not([hidden])');
    await dm.click('#painel-mini [data-acao="esconder"]');
    await until(ana, (id) => window.__mesa.cena.minis.get(id)?.loaded, id);
    expect(srvMini(id).hidden).toBe(false);
  });

  it('dono gira a própria miniatura com o painel', async () => {
    const mine = t.srv.room.minis.find((m) => m.ownerName === 'Ana');
    const p = await screenOfCell(ana, mine.col, mine.row);
    await ana.mouse.click(p.x, p.y);
    await ana.waitForSelector('#painel-mini:not([hidden])');
    expect(await ana.locator('#painel-mini [data-acao="esconder"]').count()).toBe(0);
    await ana.click('#painel-mini [data-acao="girar-dir"]');
    await until(dm, (id) => window.__mesa.net.state.minis.find((x) => x.id === id).rotation === 45, mine.id);
  });

  it('sem erros no console', () => { expect(t.errors).toEqual([]); });
});
