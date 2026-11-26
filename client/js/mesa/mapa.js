// O mapa ativo: um plano com a imagem, 20 unidades de largura.
export const MAP_WIDTH = 20;

export function createMapLayer(cena) {
  const { THREE, scene } = cena;
  const loader = new THREE.TextureLoader();
  const layer = { mesh: null, key: null, loaded: false, size: { width: MAP_WIDTH, height: MAP_WIDTH } };

  layer.show = (map, url) => {
    const key = map ? map.id + map.file : null;
    if (key === layer.key) return;
    layer.key = key;
    layer.loaded = false;
    if (layer.mesh) { scene.remove(layer.mesh); layer.mesh.material.map?.dispose(); layer.mesh.geometry.dispose(); layer.mesh = null; }
    if (!map) return;
    loader.load(url, (tex) => {
      if (layer.key !== key) return tex.dispose();
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = cena.renderer.capabilities.getMaxAnisotropy();
      const { width, height } = tex.image;
      layer.size = { width: MAP_WIDTH, height: (MAP_WIDTH * height) / width };
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(layer.size.width, layer.size.height),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.receiveShadow = true;
      scene.add(mesh);
      layer.mesh = mesh;
      layer.loaded = true;
      layer.onLoad?.(layer.size);
    });
  };
  return layer;
}
