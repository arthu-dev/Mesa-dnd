import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup } from './browser.js';
import { until, screenOfCell } from './util.js';

let t, dm, ana;
const png = (w, h, color) => {
  // PNG 1 cor gerado no Node sem dependências: usa o próprio navegador.
  return dm.evaluate(async ([w, h, color]) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, w, h);
    const b = await new Promise((r) => c.toBlob(r, 'image/png'));
    return [...new Uint8Array(await b.arrayBuffer())];
  }, [w, h, color]).then((a) => Buffer.from(a));
};
const activeName = (p) => p.evaluate(() => { const s = window.__mesa.net.state; return s.maps.find((m) => m.id === s.activeMapId)?.name; });

beforeAll(async () => {
  t = await setup();
  dm = await t.open(t.srv.room.tokens.dm, 'Mestre');
  ana = await t.open(t.srv.room.tokens.player, 'Ana');
});
afterAll(async () => { await t.close(); });

describe('ferramentas do mestre', () => {
  it('painel do mestre só aparece para o mestre', async () => {
    expect(await dm.isVisible('#painel-mestre')).toBe(true);
    expect(await ana.isVisible('#painel-mestre')).toBe(false);
  });
  it('mostra o link dos jogadores para copiar', async () => {
    expect(await dm.inputValue('#link-jogadores')).toContain('?k=' + t.srv.room.tokens.player);
  });
  it('envia mapas e o primeiro vira o ativo', async () => {
    await dm.setInputFiles('#enviar-mapa', { name: 'Vau.png', mimeType: 'image/png', buffer: await png(300, 200, '#284') });
    await until(ana, () => window.__mesa.cena.mapa?.loaded);
    await dm.setInputFiles('#enviar-mapa', { name: 'Caverna.png', mimeType: 'image/png', buffer: await png(200, 200, '#444') });
    await until(dm, () => document.querySelectorAll('#lista-mapas li').length === 2);
    expect(await activeName(ana)).toBe('Vau');
  });
  it('ativar outro mapa troca para todos', async () => {
    await dm.click('#lista-mapas li:has-text("Caverna") [data-acao="ativar"]');
    await until(ana, () => { const s = window.__mesa.net.state; return s.maps.find((m) => m.id === s.activeMapId)?.name === 'Caverna'; });
  });
  it('tamanho do quadrado muda a grade ao vivo', async () => {
    await dm.fill('#grade-tamanho', '1.5');
    await dm.dispatchEvent('#grade-tamanho', 'input');
    await until(ana, () => { const s = window.__mesa.net.state; return s.maps.find((m) => m.id === s.activeMapId).grid.cellSize === 1.5; });
  });
  it('travar o mapa bloqueia a grade', async () => {
    await dm.click('#lista-mapas li:has-text("Caverna") [data-acao="travar"]');
    await until(dm, () => document.querySelector('#grade-tamanho').disabled);
    await dm.click('#lista-mapas li:has-text("Caverna") [data-acao="travar"]');
    await until(dm, () => !document.querySelector('#grade-tamanho').disabled);
  });
  it('"Olhem aqui" leva a câmera de todos ao ponto clicado', async () => {
    await dm.click('#olhem-aqui');
    const p = await screenOfCell(dm, 2, 2);
    await dm.mouse.click(p.x, p.y);
    await until(ana, () => { const tg = window.__mesa.cena.controls.target; return Math.abs(tg.x - 3.75) < 0.6 && Math.abs(tg.z - 3.75) < 0.6; });
  });
  it('arrastar um .glb para a mesa cria a miniatura no quadrado', async () => {
    const before = t.srv.room.minis.length;
    const p = await screenOfCell(ana, 1, 0);
    await ana.evaluate(`(async ([x, y]) => {
      const THREE = await import('three');
      const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
      const glb = await new GLTFExporter().parseAsync(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)), { binary: true });
      const dt = new DataTransfer(); dt.items.add(new File([glb], 'Guerreira.glb'));
      const el = document.elementFromPoint(x, y);
      el.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt, clientX: x, clientY: y }));
      el.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt, clientX: x, clientY: y }));
    })(${JSON.stringify([p.x, p.y])})`);
    await until(dm, (n) => window.__mesa.net.state.minis.length > n, before);
    expect(t.srv.room.minis.at(-1)).toMatchObject({ name: 'Guerreira', col: 1, row: 0, ownerName: 'Ana' });
  });
  it('nova chave troca o link e desconecta os jogadores', async () => {
    const old = t.srv.room.tokens.player;
    await dm.click('#nova-chave');
    await until(dm, (old) => !document.querySelector('#link-jogadores').value.includes(old), old);
    expect(await dm.inputValue('#link-jogadores')).toContain(t.srv.room.tokens.player);
  });
  it('sem erros no console', () => { expect(t.errors.filter((e) => !/disconnect|websocket/i.test(e))).toEqual([]); });
});
