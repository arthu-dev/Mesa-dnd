// Painel do mestre: link dos jogadores, mapas, grade, "olhem aqui".
export function montarMestre(net, cena) {
  const painel = document.getElementById('painel-mestre');
  if (!net.isDm) return;
  painel.hidden = false;
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

  // Link dos jogadores
  const link = el('input', { id: 'link-jogadores', readOnly: true });
  const copiar = el('button', { textContent: 'Copiar', onclick: () => { link.select(); navigator.clipboard?.writeText(link.value); net.emit('aviso', 'Link copiado.'); } });
  const nova = el('button', { id: 'nova-chave', textContent: 'Nova chave', title: 'Gera um link novo e desconecta os jogadores (use se o link vazar)' });
  nova.onclick = async () => {
    const r = await fetch('/api/nova-chave', { method: 'POST', headers: { 'x-chave': new URLSearchParams(location.search).get('k') } });
    net.emit('aviso', r.ok ? 'Link novo gerado. Mande para os jogadores.' : 'Não consegui gerar outro link.');
  };
  painel.append(el('h2', { textContent: 'Mestre' }), el('div', { className: 'suave', textContent: 'Link dos jogadores' }), el('div', { className: 'linha' }, link, copiar, nova));

  // Mapas
  const inMapa = el('input', { type: 'file', id: 'enviar-mapa', accept: 'image/png,image/jpeg,image/webp', hidden: true });
  inMapa.onchange = () => { enviarMapa(net, inMapa.files[0]); inMapa.value = ''; };
  const lista = el('ul', { id: 'lista-mapas', className: 'lista' });
  painel.append(el('div', { className: 'linha' }, el('strong', { textContent: 'Mapas' }), el('button', { textContent: 'Enviar mapa', onclick: () => inMapa.click() }), inMapa), lista);

  // Grade
  const num = (id, label, step) => { const i = el('input', { id, type: 'number', step, style: 'width:70px' }); return [i, el('label', { className: 'linha suave' }, label, i)]; };
  const [tam, lTam] = num('grade-tamanho', 'Quadrado', '0.05');
  const [gx, lX] = num('grade-x', 'X', '0.05');
  const [gz, lZ] = num('grade-y', 'Y', '0.05');
  const cor = el('input', { id: 'grade-cor', type: 'color' });
  const op = el('input', { id: 'grade-opacidade', type: 'range', min: 0, max: 1, step: 0.05 });
  const vis = el('input', { id: 'grade-visivel', type: 'checkbox' });
  const campos = [tam, gx, gz, cor, op, vis];
  painel.append(el('strong', { textContent: 'Grade' }), el('div', { className: 'linha' }, lTam, lX, lZ), el('div', { className: 'linha' }, el('label', { className: 'linha suave' }, vis, 'Mostrar'), cor, op));
  let timer = null, pending = {};
  const mandar = (patch) => {
    Object.assign(pending, patch);
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const map = ativo(); if (!map) return;
      const grid = pending; pending = {};
      const r = await net.send({ type: 'map.grid', id: map.id, grid });
      if (!r.ok) net.emit('aviso', r.error);
    }, 80);
  };
  tam.oninput = () => { const v = Number(tam.value); if (v > 0.05) mandar({ cellSize: v }); };
  gx.oninput = () => mandar({ offsetX: Number(gx.value) || 0 });
  gz.oninput = () => mandar({ offsetZ: Number(gz.value) || 0 });
  cor.oninput = () => mandar({ color: cor.value });
  op.oninput = () => mandar({ opacity: Number(op.value) });
  vis.onchange = () => mandar({ visible: vis.checked });

  // Olhem aqui
  const olhem = el('button', { id: 'olhem-aqui', textContent: '👁 Olhem aqui', title: 'Clique e depois clique na mesa: a câmera de todos vai até lá' });
  olhem.onclick = () => { cena.pickMode = !cena.pickMode; olhem.classList.toggle('ativo', cena.pickMode); };
  cena.renderer.domElement.addEventListener('click', async (ev) => {
    if (!cena.pickMode) return;
    cena.pickMode = false; olhem.classList.remove('ativo');
    const p = cena.tablePoint(ev);
    if (p) await net.send({ type: 'focus', x: p.x, z: p.z });
  });
  const exemplos = el('button', { id: 'carregar-exemplos', textContent: 'Carregar exemplos', title: 'Cria um mapa de teste com peças prontas (não apaga nada)' });
  exemplos.onclick = async () => {
    exemplos.disabled = true;
    const r = await net.send({ type: 'exemplos.carregar' });
    exemplos.disabled = false;
    net.emit('aviso', r.ok ? 'Exemplos carregados. O goblin começa escondido.' : r.error);
  };
  painel.append(el('div', { className: 'linha' }, olhem, exemplos));

  const ativo = () => net.state.maps.find((m) => m.id === net.state.activeMapId);
  const render = () => {
    link.value = `${location.origin}/?k=${net.state.playerToken}`;
    lista.replaceChildren(...net.state.maps.map((m) => {
      const isActive = m.id === net.state.activeMapId;
      const li = el('li', {}, el('span', { textContent: (isActive ? '▶ ' : '') + m.name }));
      if (!isActive) li.append(el('button', { textContent: 'Ativar', onclick: () => net.send({ type: 'map.activate', id: m.id }) }));
      const travar = el('button', { textContent: m.locked ? '🔒' : '🔓', title: m.locked ? 'Destravar' : 'Travar', onclick: () => net.send({ type: 'map.lock', id: m.id, locked: !m.locked }) });
      const apagar = el('button', { textContent: '✕', title: 'Remover mapa (e as miniaturas dele)', onclick: () => confirmar(`Remover o mapa "${m.name}" e as miniaturas que estão nele?`) && net.send({ type: 'map.remove', id: m.id }) });
      travar.dataset.acao = 'travar'; apagar.dataset.acao = 'remover';
      if (!isActive) li.querySelector('button').dataset.acao = 'ativar';
      li.append(travar, apagar);
      return li;
    }));
    const m = ativo();
    campos.forEach((c) => (c.disabled = !m || m.locked));
    if (m && document.activeElement?.closest('#painel-mestre') == null) {
      tam.value = m.grid.cellSize; gx.value = m.grid.offsetX; gz.value = m.grid.offsetZ;
      cor.value = m.grid.color; op.value = m.grid.opacity; vis.checked = m.grid.visible;
    }
  };
  render();
  net.on('mudou', render);
}

function confirmar(msg) { return window.confirm(msg); }

export async function enviarMapa(net, file) {
  if (!file) return;
  try {
    const up = await net.upload('mapa', file);
    const r = await net.send({ type: 'map.add', name: up.name, file: up.file });
    if (!r.ok) net.emit('aviso', r.error);
  } catch (e) { net.emit('aviso', e.message); }
}
