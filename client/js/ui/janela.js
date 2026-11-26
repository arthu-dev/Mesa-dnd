// Janela flutuante que dá para arrastar e redimensionar.
let z = 20;
export function abrirJanela(titulo) {
  const el = document.createElement('div'); el.className = 'janela';
  el.style.zIndex = ++z;
  const topo = document.createElement('div'); topo.className = 'janela-topo';
  const t = document.createElement('strong'); t.textContent = titulo;
  const fechar = document.createElement('button'); fechar.dataset.acao = 'fechar'; fechar.textContent = '✕'; fechar.title = 'Fechar';
  topo.append(t, fechar);
  const corpo = document.createElement('div'); corpo.className = 'janela-corpo';
  el.append(topo, corpo);
  document.getElementById('app').append(el);
  const api = { el, corpo, topo, onClose: null, close() { el.remove(); api.onClose?.(); } };
  fechar.onclick = () => api.close();
  el.addEventListener('pointerdown', () => (el.style.zIndex = ++z));
  topo.addEventListener('pointerdown', (ev) => {
    if (ev.target.closest('button')) return;
    const r = el.getBoundingClientRect(), dx = ev.clientX - r.left, dy = ev.clientY - r.top;
    const move = (e) => { el.style.left = Math.max(0, e.clientX - dx) + 'px'; el.style.top = Math.max(0, e.clientY - dy) + 'px'; };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  });
  return api;
}
