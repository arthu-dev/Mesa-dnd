// Linhas da grade por cima do mapa.
export function createGridLayer(cena) {
  const { THREE, scene } = cena;
  const layer = { lines: null, lineCount: 0, visible: true };

  layer.draw = (grid, size) => {
    if (layer.lines) { scene.remove(layer.lines); layer.lines.geometry.dispose(); layer.lines.material.dispose(); layer.lines = null; }
    layer.lineCount = 0;
    layer.visible = !!grid?.visible;
    if (!grid || !grid.visible || !size) return;
    const hw = size.width / 2, hh = size.height / 2, s = grid.cellSize;
    const pts = [];
    const startX = grid.offsetX + Math.ceil((-hw - grid.offsetX) / s) * s;
    for (let x = startX; x <= hw + 1e-6; x += s) { pts.push(x, 0.01, -hh, x, 0.01, hh); layer.lineCount++; }
    const startZ = grid.offsetZ + Math.ceil((-hh - grid.offsetZ) / s) * s;
    for (let z = startZ; z <= hh + 1e-6; z += s) { pts.push(-hw, 0.01, z, hw, 0.01, z); layer.lineCount++; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    layer.lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: grid.color, transparent: true, opacity: grid.opacity }));
    scene.add(layer.lines);
  };
  return layer;
}
