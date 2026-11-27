// Envia um mapa de teste (imagem gerada no navegador) e ativa.
export async function addMap(page, w = 400, h = 200, name = 'teste.png') {
  return page.evaluate(async ([w, h, name]) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.fillStyle = '#3a7'; g.fillRect(0, 0, w, h);
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    const { net } = window.__mesa;
    const up = await net.upload('mapa', new File([blob], name, { type: 'image/png' }));
    return net.send({ type: 'map.add', name: up.name, file: up.file });
  }, [w, h, name]);
}
export const until = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 10000 });

// Cria um modelo 3D simples no navegador (caixa 1×2×1) e envia como miniatura.
// (código em texto: o vitest reescreveria os import() dinâmicos se fosse uma função)
const ADD_MINI = `async ([format, extra]) => {
  const THREE = await import('three');
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), new THREE.MeshStandardMaterial({ color: '#c33' }));
  let blob;
  if (format === 'stl') {
    const { STLExporter } = await import('three/addons/exporters/STLExporter.js');
    blob = new Blob([new STLExporter().parse(mesh, { binary: true })]);
  } else {
    const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
    const out = await new GLTFExporter().parseAsync(mesh, { binary: format === 'glb' });
    blob = new Blob([format === 'glb' ? out : JSON.stringify(out)]);
  }
  const { net } = window.__mesa;
  const up = await net.upload('mini', new File([blob], 'caixa.' + format));
  const before = new Set(net.state.minis.map((m) => m.id));
  const r = await net.send({ type: 'mini.add', name: extra.name ?? 'Caixa', file: up.file, format, col: extra.col ?? 0, row: extra.row ?? 0, hidden: extra.hidden });
  const added = net.state.minis.find((m) => !before.has(m.id));
  return { ...r, id: added?.id };
}`;
export const addMini = (page, format, extra = {}) => page.evaluate(`(${ADD_MINI})(${JSON.stringify([format, extra])})`);

const SCREEN = `async ([col, row]) => {
  const { cena, net } = window.__mesa;
  const { cellCenter } = await import('/shared/grid.js');
  const map = net.state.maps.find((m) => m.id === net.state.activeMapId);
  const c = cellCenter(col, row, map.grid);
  const v = new cena.THREE.Vector3(c.x, 0, c.z).project(cena.camera);
  const r = cena.renderer.domElement.getBoundingClientRect();
  return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
}`;
export const screenOfCell = (page, col, row) => page.evaluate(`(${SCREEN})(${JSON.stringify([col, row])})`);

// Envia uma imagem (w×h, metade esquerda vermelha) como ficha de miniatura.
export function addImageMini(page, w, h, extra = {}) {
  return page.evaluate(async ([w, h, extra]) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.fillStyle = '#c33'; g.fillRect(0, 0, w / 2, h); g.fillStyle = '#33c'; g.fillRect(w / 2, 0, w / 2, h);
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    const { net } = window.__mesa;
    const up = await net.upload('mini', new File([blob], 'retrato.png', { type: 'image/png' }));
    const before = new Set(net.state.minis.map((m) => m.id));
    const r = await net.send({ type: 'mini.add', name: extra.name ?? 'Retrato', file: up.file, format: 'imagem', col: extra.col ?? 0, row: extra.row ?? 0, hidden: extra.hidden });
    return { ...r, id: net.state.minis.find((m) => !before.has(m.id))?.id };
  }, [w, h, extra]);
}
