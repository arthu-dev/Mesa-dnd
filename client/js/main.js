import { entrar } from './ui/entrada.js';
import { montarBarra } from './ui/barra.js';
import { createScene } from './mesa/cena.js';
import { createMapLayer } from './mesa/mapa.js';
import { createGridLayer } from './mesa/grade.js';
import { createMiniLayer } from './mesa/minis.js';
import { montarPainelMini } from './ui/painel-mini.js';
import { montarDados } from './ui/dados.js';
import { montarMusica } from './ui/musica.js';
import { montarDocumentos } from './ui/documentos.js';
import { montarMestre } from './ui/mestre.js';
import { montarSoltar } from './ui/soltar.js';

const net = await entrar();
const cena = createScene(document.getElementById('mesa'));
cena.mapa = createMapLayer(cena);
cena.grade = createGridLayer(cena);
window.__mesa = { net, cena };
montarPainelMini(net, cena);
const minis = createMiniLayer(cena, net);

montarBarra(net, cena);
montarDados(net);
montarMusica(net);
montarDocumentos(net);
montarMestre(net, cena);
montarSoltar(net, cena);

const activeMap = () => net.state.maps.find((m) => m.id === net.state.activeMapId) ?? null;
const syncTable = () => {
  const map = activeMap();
  cena.mapa.show(map, map && net.fileUrl(map.file));
  if (cena.mapa.loaded || !map) cena.grade.draw(map?.grid, map && cena.mapa.size);
  if (net.sessao) minis.sync();
};
cena.mapa.onLoad = () => syncTable();
net.on('mudou', syncTable);
net.on('sessao', syncTable);
net.on('foco', ({ x, z }) => cena.focus(x, z));
syncTable();
