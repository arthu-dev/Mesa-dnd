import { snapToCell, SIZE_SQUARES } from '/shared/grid.js';
import { enviarMapa } from './mestre.js';

const EXT = (n) => n.toLowerCase().split('.').pop();

// Arrastar arquivos para a mesa: imagem = mapa (mestre), modelo 3D = miniatura, PDF = documento.
export function montarSoltar(net, cena) {
  const mesa = document.getElementById('mesa');
  mesa.addEventListener('dragover', (e) => { e.preventDefault(); mesa.classList.add('soltando'); });
  mesa.addEventListener('dragleave', () => mesa.classList.remove('soltando'));
  mesa.addEventListener('drop', async (e) => {
    e.preventDefault(); mesa.classList.remove('soltando');
    for (const file of e.dataTransfer.files) {
      const ext = EXT(file.name);
      if (['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
        // Mestre: imagem solta na mesa vira mapa. Jogador: vira ficha dele.
        if (net.isDm) await enviarMapa(net, file); else await adicionarMini(net, cena, file, e);
      } else if (['glb', 'gltf', 'stl'].includes(ext)) {
        await adicionarMini(net, cena, file, e);
      } else if (ext === 'pdf') {
        await net.enviarPdf(file, 'todos');
      } else net.emit('aviso', `Não sei o que fazer com .${ext}`);
    }
  });

  const input = Object.assign(document.createElement('input'), { type: 'file', accept: '.glb,.gltf,.stl,.png,.jpg,.jpeg,.webp', hidden: true, id: 'enviar-mini' });
  const btn = Object.assign(document.createElement('button'), { textContent: 'Adicionar miniatura', title: 'Modelo 3D (.glb, .gltf, .stl) ou imagem (ficha redonda). Também dá para arrastar para a mesa.' });
  btn.onclick = () => input.click();
  input.onchange = () => { adicionarMini(net, cena, input.files[0]); input.value = ''; };
  document.getElementById('botoes-barra').prepend(btn, input);
}

async function adicionarMini(net, cena, file, ev) {
  if (!file) return;
  const map = net.state.maps.find((m) => m.id === net.state.activeMapId);
  if (!map) return net.emit('aviso', 'O mestre ainda não colocou um mapa.');
  let cell = { col: 0, row: 0 };
  const p = ev && cena.tablePoint(ev);
  if (p) cell = snapToCell(p.x, p.z, map.grid);
  try {
    const up = await net.upload('mini', file);
    const r = await net.send({ type: 'mini.add', name: up.name, file: up.file, format: ['png', 'jpg', 'jpeg', 'webp'].includes(EXT(up.file)) ? 'imagem' : EXT(up.file), col: cell.col, row: cell.row });
    if (!r.ok) net.emit('aviso', r.error);
  } catch (e) { net.emit('aviso', e.message); }
}
