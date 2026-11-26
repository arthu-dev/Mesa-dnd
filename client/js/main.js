import { entrar } from './ui/entrada.js';
import { montarBarra } from './ui/barra.js';
import { createScene } from './mesa/cena.js';
import { createMapLayer } from './mesa/mapa.js';
import { createGridLayer } from './mesa/grade.js';

const net = await entrar();
const cena = createScene(document.getElementById('mesa'));
cena.mapa = createMapLayer(cena);
cena.grade = createGridLayer(cena);
window.__mesa = { net, cena };

montarBarra(net, cena);

const activeMap = () => net.state.maps.find((m) => m.id === net.state.activeMapId) ?? null;
const syncTable = () => {
  const map = activeMap();
  cena.mapa.show(map, map && net.fileUrl(map.file));
  if (cena.mapa.loaded || !map) cena.grade.draw(map?.grid, map && cena.mapa.size);
};
cena.mapa.onLoad = () => syncTable();
net.on('mudou', syncTable);
net.on('sessao', syncTable);
net.on('foco', ({ x, z }) => cena.focus(x, z));
syncTable();
