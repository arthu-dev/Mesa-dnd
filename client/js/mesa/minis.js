import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { snapToCell, cellCenter, distanceMeters, SIZE_SQUARES } from '/shared/grid.js';
import { ownerColor } from '../cores.js';

// Miniaturas 3D: carregar, posicionar na grade, arrastar e selecionar.
export function createMiniLayer(cena, net) {
  const { THREE, scene } = cena;
  const gltf = new GLTFLoader(), stl = new STLLoader();
  const minis = new Map(); // id -> { group, model, mini, loaded, ghost, key }
  cena.minis = minis;
  const cache = new Map(); // arquivo -> Promise<Object3D>
  const label = document.createElement('div');
  label.id = 'medida'; label.className = 'medida'; label.hidden = true;
  cena.renderer.domElement.parentElement.append(label);

  const grid = () => net.state.maps.find((m) => m.id === net.state.activeMapId)?.grid;
  const squares = (m) => SIZE_SQUARES[m.size] ?? 1;
  const canDrag = (m) => net.isDm || (m.ownerName === net.me.name && !m.locked && !m.hidden);

  function loadModel(m) {
    const key = m.file + (m.format === 'stl' ? m.color : '');
    if (!cache.has(key)) {
      const url = net.fileUrl(m.file);
      cache.set(key, m.format === 'stl'
        ? stl.loadAsync(url).then((geo) => {
          geo.computeVertexNormals();
          const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: m.color, roughness: 0.6 }));
          geo.computeBoundingBox();
          const b = geo.boundingBox;
          // Miniaturas de impressão costumam vir com Z para cima: deita para o Y.
          if (b.max.z - b.min.z > b.max.y - b.min.y) mesh.rotation.x = -Math.PI / 2;
          return new THREE.Group().add(mesh);
        })
        : gltf.loadAsync(url).then((g) => g.scene));
      cache.get(key).catch(() => cache.delete(key));
    }
    return cache.get(key).then((o) => o.clone(true));
  }

  const texLoader = new THREE.TextureLoader();
  const texCache = new Map();
  function loadTexture(m) {
    if (!texCache.has(m.file)) {
      const p = texLoader.loadAsync(net.fileUrl(m.file));
      p.catch(() => texCache.delete(m.file));
      texCache.set(m.file, p);
    }
    return texCache.get(m.file);
  }

  // Ficha de imagem: moeda deitada no tabuleiro, retrato recortado em círculo, borda na cor do dono.
  function buildToken(source, fp, color) {
    const tex = source.clone();
    tex.colorSpace = THREE.SRGBColorSpace;
    const { width, height } = source.image;
    const aspect = width / height;
    if (aspect > 1) { tex.repeat.set(1 / aspect, 1); tex.offset.set((1 - 1 / aspect) / 2, 0); }
    else { tex.repeat.set(1, aspect); tex.offset.set(0, (1 - aspect) / 2); }
    tex.needsUpdate = true;
    const group = new THREE.Group();
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(fp * 0.48, fp * 0.48, 0.03, 48), new THREE.MeshStandardMaterial({ color: '#1d1a22' }));
    coin.position.y = 0.015;
    const face = new THREE.Mesh(new THREE.CircleGeometry(fp * 0.45, 48), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
    face.rotation.x = -Math.PI / 2; face.position.y = 0.032;
    const ring = new THREE.Mesh(new THREE.RingGeometry(fp * 0.42, fp * 0.48, 48), new THREE.MeshStandardMaterial({ color, roughness: 0.4, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.034;
    group.add(coin, face, ring);
    group.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
    coin.castShadow = true;
    return { group, ring, texture: tex };
  }

  // Encaixa o modelo: base no chão, centralizado, do tamanho do quadrado.
  function normalize(model, footprint) {
    const wrap = new THREE.Group();
    wrap.add(model);
    model.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(model);
    const size = b.getSize(new THREE.Vector3());
    const s = Math.min((0.85 * footprint) / Math.max(size.x, size.z, 1e-6), (1.6 * footprint) / Math.max(size.y, 1e-6));
    model.scale.multiplyScalar(s);
    model.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(model);
    const c = b2.getCenter(new THREE.Vector3());
    model.position.sub(new THREE.Vector3(c.x, b2.min.y, c.z));
    model.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return wrap;
  }

  function setGhost(entry, ghost) {
    entry.ghost = ghost;
    entry.group.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((mat) => { mat.transparent = ghost; mat.opacity = ghost ? 0.4 : 1; mat.depthWrite = !ghost; });
    });
  }

  function place(entry) {
    const g = grid(); if (!g) return;
    const m = entry.mini;
    const c = cellCenter(m.col, m.row, g, squares(m));
    entry.group.position.set(c.x, 0, c.z);
    entry.group.rotation.y = -(m.rotation * Math.PI) / 180;
  }

  function build(entry) {
    const m = entry.mini, g = grid();
    const key = [m.file, m.size, m.color, g?.cellSize].join('|');
    if (entry.key === key) return;
    entry.key = key;
    if (m.format === 'imagem') {
      loadTexture(m).then((tex) => {
        if (entry.key !== key || !minis.has(m.id)) return;
        if (entry.model) entry.group.remove(entry.model);
        const fp = squares(m) * (g?.cellSize ?? 1);
        const tok = buildToken(tex, fp, ownerColor(net.state, m));
        entry.model = tok.group; entry.base = tok.ring; entry.texture = tok.texture;
        entry.group.add(entry.model);
        entry.loaded = true;
        setGhost(entry, m.hidden);
      }).catch(() => net.emit('aviso', `Não consegui abrir a imagem "${m.name}".`));
      return;
    }
    loadModel(m).then((model) => {
      if (entry.key !== key || !minis.has(m.id)) return;
      if (entry.model) entry.group.remove(entry.model);
      const fp = squares(m) * (g?.cellSize ?? 1);
      entry.model = normalize(model, fp);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(fp * 0.46, fp * 0.48, 0.04, 32), new THREE.MeshStandardMaterial({ color: ownerColor(net.state, entry.mini), roughness: 0.5 }));
      base.position.y = 0.02;
      entry.model.add(base);
      entry.base = base;
      entry.group.add(entry.model);
      entry.loaded = true;
      setGhost(entry, m.hidden);
    }).catch(() => net.emit('aviso', `Não consegui abrir a miniatura "${m.name}".`));
  }

  function layerSync() {
    const visible = net.state.minis.filter((m) => m.mapId === net.state.activeMapId);
    const ids = new Set(visible.map((m) => m.id));
    for (const [id, e] of minis) if (!ids.has(id)) { scene.remove(e.group); minis.delete(id); if (selected === id) select(null); }
    for (const m of visible) {
      let e = minis.get(m.id);
      if (!e) { e = { group: new THREE.Group(), mini: m, loaded: false }; e.group.userData.miniId = m.id; scene.add(e.group); minis.set(m.id, e); }
      e.mini = m;
      if (!(dragging && dragging.id === m.id)) place(e);
      build(e);
      if (e.loaded) { setGhost(e, m.hidden); e.base?.material.color.set(ownerColor(net.state, m)); }
    }
    if (selected) cena.onSelect?.(minis.get(selected)?.mini ?? null);
  }

  // Seleção e arrasto.
  let selected = null, dragging = null;
  const select = (id) => { selected = id; cena.onSelect?.(id ? minis.get(id)?.mini : null); highlight(); };
  cena.selectMini = select;
  cena.selected = () => (selected ? minis.get(selected)?.mini : null);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.56, 48), new THREE.MeshBasicMaterial({ color: '#e0a84f', side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; ring.visible = false;
  function highlight() {
    const e = selected && minis.get(selected);
    ring.visible = !!e;
    if (e) { e.group.add(ring); const fp = squares(e.mini) * (grid()?.cellSize ?? 1); ring.scale.setScalar(fp); }
  }

  function hit(ev) {
    const r = cena.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), cena.camera);
    const hits = ray.intersectObjects([...minis.values()].map((e) => e.group), true);
    for (const h of hits) { let o = h.object; while (o && !o.userData.miniId) o = o.parent; if (o) return o.userData.miniId; }
    return null;
  }

  const cellUnder = (ev, m) => {
    const p = cena.tablePoint(ev), g = grid();
    if (!p || !g) return null;
    const half = ((squares(m) - 1) / 2) * g.cellSize;
    return snapToCell(p.x - half, p.z - half, g);
  };

  const dom = cena.renderer.domElement;
  dom.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0 || cena.pickMode) return;
    const id = hit(ev);
    if (!id) { select(null); return; }
    const m = minis.get(id).mini;
    select(id);
    if (!canDrag(m)) { dom.style.cursor = 'not-allowed'; return; }
    dragging = { id, from: { col: m.col, row: m.row }, to: { col: m.col, row: m.row }, moved: false, x: ev.clientX, y: ev.clientY };
    cena.controls.enabled = false;
    dom.setPointerCapture(ev.pointerId);
  });
  dom.addEventListener('pointermove', (ev) => {
    if (!dragging) return;
    if (!dragging.moved && Math.hypot(ev.clientX - dragging.x, ev.clientY - dragging.y) < 4) return;
    dragging.moved = true;
    const e = minis.get(dragging.id); if (!e) return;
    const cell = cellUnder(ev, e.mini); if (!cell) return;
    dragging.to = cell;
    const c = cellCenter(cell.col, cell.row, grid(), squares(e.mini));
    e.group.position.set(c.x, 0.15, c.z);
    label.hidden = false;
    label.textContent = distanceMeters(dragging.from, cell).toLocaleString('pt-BR') + ' m';
    const r = dom.getBoundingClientRect();
    label.style.left = ev.clientX - r.left + 14 + 'px';
    label.style.top = ev.clientY - r.top - 28 + 'px';
  });
  const endDrag = async () => {
    dom.style.cursor = '';
    if (!dragging) return;
    const d = dragging; dragging = null;
    cena.controls.enabled = true;
    label.hidden = true;
    const e = minis.get(d.id);
    if (!d.moved || !e) return;
    e.group.position.y = 0;
    if (d.to.col === d.from.col && d.to.row === d.from.row) return place(e);
    const r = await net.send({ type: 'mini.move', id: d.id, col: d.to.col, row: d.to.row });
    if (!r.ok) { net.emit('aviso', r.error); place(e); }
  };
  dom.addEventListener('pointerup', endDrag);
  dom.addEventListener('pointercancel', endDrag);

  addEventListener('keydown', (ev) => {
    const m = cena.selected();
    if (!m || ev.target.closest('input, textarea, select')) return;
    if (ev.key === 'q' || ev.key === 'e') rotate(m, ev.key === 'e' ? 45 : -45);
  });
  const rotate = (m, by) => net.send({ type: 'mini.rotate', id: m.id, rotation: m.rotation + by }).then((r) => !r.ok && net.emit('aviso', r.error));
  cena.rotateMini = rotate;

  return { sync: layerSync, canDrag };
}
