import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup } from './browser.js';
import { addMap, addImageMini, until, screenOfCell } from './util.js';

let t, dm, ana;
beforeAll(async () => {
  t = await setup();
  dm = await t.open(t.srv.room.tokens.dm, 'Mestre');
  ana = await t.open(t.srv.room.tokens.player, 'Ana');
  await addMap(dm, 400, 400);
  await until(ana, () => window.__mesa.cena.mapa?.loaded);
  for (const p of [dm, ana]) { await p.click('#vista-cima'); await p.waitForTimeout(300); }
});
afterAll(async () => { await t.close(); });
const loaded = (p, id) => until(p, (id) => window.__mesa.cena.minis.get(id)?.loaded, id);

describe('fichas de imagem', () => {
  it('imagem vira uma ficha redonda deitada, recortada sem esticar', async () => {
    const r = await addImageMini(ana, 400, 200, { col: 0, row: 0 });
    expect(r.ok).toBe(true);
    await loaded(dm, r.id);
    const info = await dm.evaluate((id) => {
      const e = window.__mesa.cena.minis.get(id);
      const b = new window.__mesa.cena.THREE.Box3().setFromObject(e.model);
      return { w: b.max.x - b.min.x, h: b.max.y - b.min.y, rx: e.texture.repeat.x, ry: e.texture.repeat.y };
    }, r.id);
    expect(info.h).toBeLessThan(0.1);
    expect(info.w).toBeGreaterThan(0.85);
    expect(info.w).toBeLessThanOrEqual(1);
    expect(info.rx).toBeCloseTo(0.5, 2);
    expect(info.ry).toBeCloseTo(1, 2);
  });
  it('borda na cor do dono, e muda quando o dono muda', async () => {
    const m = t.srv.room.minis.find((x) => x.format === 'imagem');
    expect(await dm.evaluate((id) => window.__mesa.cena.minis.get(id).base.material.color.getHexString(), m.id)).toBe('4f8fe0');
    await dm.evaluate((id) => window.__mesa.net.send({ type: 'mini.update', id, patch: { ownerName: null } }), m.id);
    await until(dm, (id) => window.__mesa.cena.minis.get(id).base.material.color.getHexString() === 'e0a84f', m.id);
    await dm.evaluate((id) => window.__mesa.net.send({ type: 'mini.update', id, patch: { ownerName: 'Ana' } }), m.id);
  });
  it('arrasta e encaixa na grade como as outras', async () => {
    const m = t.srv.room.minis.find((x) => x.format === 'imagem');
    await until(ana, (id) => window.__mesa.net.state.minis.find((x) => x.id === id)?.ownerName === 'Ana', m.id);
    const a = await screenOfCell(ana, 0, 0), b = await screenOfCell(ana, 2, 1);
    await ana.mouse.move(a.x, a.y); await ana.mouse.down();
    await ana.mouse.move(b.x, b.y, { steps: 6 }); await ana.mouse.up();
    await until(dm, (id) => { const x = window.__mesa.net.state.minis.find((q) => q.id === id); return x.col === 2 && x.row === 1; }, m.id);
  });
  it('ficha escondida fica transparente para o mestre e some para o jogador', async () => {
    const r = await addImageMini(dm, 200, 300, { col: 5, row: 5, hidden: true });
    await loaded(dm, r.id);
    expect(await dm.evaluate((id) => window.__mesa.cena.minis.get(id).ghost, r.id)).toBe(true);
    expect(await ana.evaluate((id) => window.__mesa.cena.minis.has(id), r.id)).toBe(false);
  });
  it('jogador arrasta uma imagem para a mesa e vira ficha dele', async () => {
    const before = t.srv.room.minis.length;
    const p = await screenOfCell(ana, -2, 0);
    await ana.evaluate(`(async ([x, y]) => {
      const c = document.createElement('canvas'); c.width = 64; c.height = 64; c.getContext('2d').fillRect(0, 0, 64, 64);
      const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
      const dt = new DataTransfer(); dt.items.add(new File([blob], 'Elfa.png', { type: 'image/png' }));
      const el = document.elementFromPoint(x, y);
      el.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt, clientX: x, clientY: y }));
    })(${JSON.stringify([p.x, p.y])})`);
    await until(dm, (n) => window.__mesa.net.state.minis.length > n, before);
    expect(t.srv.room.minis.at(-1)).toMatchObject({ name: 'Elfa', format: 'imagem', ownerName: 'Ana', col: -2, row: 0 });
  });
  it('sem erros no console', () => { expect(t.errors).toEqual([]); });
});
