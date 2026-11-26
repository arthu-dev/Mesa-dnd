import * as pdfjs from 'pdfjs';
import { abrirJanela } from './janela.js';

pdfjs.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/build/pdf.worker.mjs';

// Documentos: enviar PDF (para todos ou uma pessoa), listar e abrir.
export function montarDocumentos(net) {
  const painel = document.getElementById('painel-docs');
  const linha = document.createElement('div'); linha.className = 'linha';
  const para = document.createElement('select'); para.id = 'visivel-para'; para.title = 'Quem pode ver';
  const input = document.createElement('input'); input.type = 'file'; input.accept = 'application/pdf,.pdf'; input.id = 'enviar-pdf'; input.hidden = true;
  const btn = document.createElement('button'); btn.textContent = 'Enviar PDF'; btn.onclick = () => input.click();
  linha.append(btn, 'para', para, input);
  const erro = document.createElement('p'); erro.id = 'erro-docs'; erro.className = 'erro';
  const lista = document.createElement('ul'); lista.id = 'lista-docs'; lista.className = 'lista';
  painel.append(linha, erro, lista);

  const renderPara = () => {
    const atual = para.value || 'todos';
    const opts = [['todos', 'Todos'], ...net.people.filter((p) => p.name !== net.me.name).map((p) => [p.name, p.name + (p.role === 'dm' ? ' (mestre)' : '')])];
    para.replaceChildren(...opts.map(([v, t]) => new Option(t, v, false, v === atual)));
  };
  renderPara();
  net.on('pessoas', renderPara);

  async function enviar(file, visibleTo = para.value) {
    erro.textContent = '';
    if (!file) return;
    try {
      const up = await net.upload('pdf', file);
      const r = await net.send({ type: 'doc.add', name: up.name, file: up.file, visibleTo });
      if (!r.ok) erro.textContent = r.error;
    } catch (e) { erro.textContent = e.message; }
  }
  input.onchange = () => { enviar(input.files[0]); input.value = ''; };
  net.enviarPdf = enviar;

  let shown = '';
  const render = () => {
    const key = JSON.stringify(net.state.docs);
    if (key === shown) return; shown = key;
    lista.replaceChildren(...net.state.docs.map((d) => {
      const li = document.createElement('li');
      const nome = document.createElement('span'); nome.textContent = d.name;
      const info = document.createElement('small'); info.className = 'suave';
      info.textContent = d.visibleTo === 'todos' ? ` · ${d.uploader}` : ` · ${d.uploader} → ${d.visibleTo} 🔒`;
      const abrir = document.createElement('button'); abrir.dataset.acao = 'abrir'; abrir.textContent = 'Abrir';
      abrir.onclick = () => abrirPdf(net, d);
      li.append(nome, info, abrir);
      if (net.isDm || d.uploader === net.me.name) {
        const del = document.createElement('button'); del.dataset.acao = 'apagar'; del.textContent = '✕'; del.title = 'Apagar';
        del.onclick = async () => { const r = await net.send({ type: 'doc.remove', id: d.id }); if (!r.ok) erro.textContent = r.error; };
        li.append(del);
      }
      return li;
    }));
  };
  render();
  net.on('mudou', render);
}

async function abrirPdf(net, doc) {
  const win = abrirJanela(doc.name);
  const barra = document.createElement('div'); barra.className = 'linha janela-barra';
  const ant = document.createElement('button'); ant.dataset.acao = 'anterior'; ant.textContent = '◀';
  const prox = document.createElement('button'); prox.dataset.acao = 'proxima'; prox.textContent = '▶';
  const pags = document.createElement('span'); pags.className = 'paginas';
  const menos = document.createElement('button'); menos.dataset.acao = 'menos'; menos.textContent = '−';
  const mais = document.createElement('button'); mais.dataset.acao = 'mais'; mais.textContent = '+';
  barra.append(ant, pags, prox, menos, mais);
  const area = document.createElement('div'); area.className = 'pdf-area';
  const canvas = document.createElement('canvas'); area.append(canvas);
  win.corpo.append(barra, area);
  pags.textContent = 'Carregando…';

  let pdf, page = 1, zoom = 1, task = null;
  try {
    pdf = await pdfjs.getDocument({ url: net.fileUrl(doc.file) }).promise;
  } catch {
    pags.textContent = 'Não consegui abrir este PDF.';
    return;
  }
  win.onClose = () => pdf.destroy();
  const draw = async () => {
    pags.textContent = `${page} / ${pdf.numPages}`;
    const p = await pdf.getPage(page);
    const base = p.getViewport({ scale: 1 });
    const scale = ((area.clientWidth - 16) / base.width) * zoom * devicePixelRatio;
    const vp = p.getViewport({ scale });
    canvas.width = vp.width; canvas.height = vp.height;
    canvas.style.width = vp.width / devicePixelRatio + 'px';
    task?.cancel();
    task = p.render({ canvasContext: canvas.getContext('2d'), viewport: vp });
    await task.promise.catch(() => {});
  };
  ant.onclick = () => { if (page > 1) { page--; draw(); } };
  prox.onclick = () => { if (page < pdf.numPages) { page++; draw(); } };
  menos.onclick = () => { zoom = Math.max(0.5, zoom - 0.25); draw(); };
  mais.onclick = () => { zoom = Math.min(4, zoom + 0.25); draw(); };
  draw();
}
