import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup } from './browser.js';
import { addMap, until } from './util.js';

let t, dm, ana;
beforeAll(async () => {
  t = await setup();
  dm = await t.open(t.srv.room.tokens.dm, 'Mestre');
  ana = await t.open(t.srv.room.tokens.player, 'Ana');
});
afterAll(async () => { await t.close(); });

describe('mesa 3D', () => {
  it('desenha a mesa num canvas', async () => {
    expect(await dm.locator('#mesa canvas').count()).toBe(1);
  });
  it('mapa aparece para todos com a proporção da imagem', async () => {
    expect((await addMap(dm, 400, 200)).ok).toBe(true);
    await until(ana, () => window.__mesa.cena.mapa?.loaded);
    const size = await ana.evaluate(() => window.__mesa.cena.mapa.size);
    expect(size.width / size.height).toBeCloseTo(2, 2);
    expect(size.width).toBe(20);
  });
  it('grade acompanha o tamanho do quadrado', async () => {
    const id = await dm.evaluate(() => window.__mesa.net.state.activeMapId);
    const before = await ana.evaluate(() => window.__mesa.cena.grade.lineCount);
    await dm.evaluate((id) => window.__mesa.net.send({ type: 'map.grid', id, grid: { cellSize: 2 } }), id);
    await until(ana, (b) => window.__mesa.cena.grade.lineCount < b, before);
    expect(await ana.evaluate(() => window.__mesa.cena.grade.lineCount)).toBeLessThan(before);
  });
  it('grade pode ser desligada', async () => {
    const id = await dm.evaluate(() => window.__mesa.net.state.activeMapId);
    await dm.evaluate((id) => window.__mesa.net.send({ type: 'map.grid', id, grid: { visible: false } }), id);
    await until(ana, () => window.__mesa.cena.grade.visible === false);
  });
  it('botão de vista de cima coloca a câmera em cima da mesa', async () => {
    await ana.click('#vista-cima');
    await ana.waitForTimeout(700);
    const dir = await ana.evaluate(() => { const c = window.__mesa.cena; return c.camera.position.clone().sub(c.controls.target).normalize().y; });
    expect(dir).toBeGreaterThan(0.99);
    await ana.click('#vista-cima');
  });
  it('"olhem aqui" do mestre leva a câmera do jogador', async () => {
    await dm.evaluate(() => window.__mesa.net.send({ type: 'focus', x: 6, z: -3 }));
    await until(ana, () => { const t = window.__mesa.cena.controls.target; return Math.abs(t.x - 6) < 0.05 && Math.abs(t.z + 3) < 0.05; });
  });
  it('sem erros no console', () => { expect(t.errors).toEqual([]); });
});
