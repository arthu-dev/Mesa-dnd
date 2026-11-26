// Painel da miniatura selecionada.
export function montarPainelMini(net, cena) {
  const el = document.createElement('div');
  el.id = 'painel-mini'; el.className = 'painel-flutuante'; el.hidden = true;
  document.getElementById('mesa').append(el);

  const btn = (acao, texto, fn, title) => {
    const b = document.createElement('button');
    b.dataset.acao = acao; b.textContent = texto; if (title) b.title = title;
    b.onclick = async () => { const r = await fn(); if (r && !r.ok) net.emit('aviso', r.error); };
    return b;
  };
  const update = (patch) => net.send({ type: 'mini.update', id: cena.selected().id, patch });

  cena.onSelect = (m) => {
    if (!m) { el.hidden = true; return; }
    const isOwner = m.ownerName === net.me.name;
    const canHandle = net.isDm || (isOwner && !m.locked);
    el.replaceChildren();
    const h = document.createElement('strong'); h.textContent = m.name; el.append(h);
    if (net.isDm) { const s = document.createElement('div'); s.className = 'suave'; s.textContent = m.ownerName ? `de ${m.ownerName}` : 'do mestre'; el.append(s); }
    const row = document.createElement('div'); row.className = 'linha';
    if (canHandle) {
      row.append(btn('girar-esq', '↺', () => cena.rotateMini(m, -45), 'Girar (Q)'), btn('girar-dir', '↻', () => cena.rotateMini(m, 45), 'Girar (E)'));
    }
    if (net.isDm) {
      row.append(
        btn('esconder', m.hidden ? 'Revelar' : 'Esconder', () => update({ hidden: !m.hidden })),
        btn('travar', m.locked ? 'Destravar' : 'Travar', () => update({ locked: !m.locked })),
      );
    }
    el.append(row);
    if (net.isDm) {
      const dono = document.createElement('select');
      dono.dataset.acao = 'dono';
      const opts = [['', 'Ninguém (mestre)'], ...net.people.filter((p) => p.role === 'player').map((p) => [p.name, p.name])];
      if (m.ownerName && !opts.some(([v]) => v === m.ownerName)) opts.push([m.ownerName, m.ownerName]);
      for (const [v, t] of opts) dono.add(new Option(t, v, false, v === (m.ownerName ?? '')));
      dono.onchange = () => update({ ownerName: dono.value || null });
      const tam = document.createElement('select');
      tam.dataset.acao = 'tamanho';
      for (const [v, t] of [['pequeno', 'Pequeno'], ['medio', 'Médio'], ['grande', 'Grande'], ['enorme', 'Enorme'], ['imenso', 'Imenso']]) tam.add(new Option(t, v, false, v === m.size));
      tam.onchange = () => update({ size: tam.value });
      const r2 = document.createElement('div'); r2.className = 'linha'; r2.append('Dono', dono); el.append(r2);
      const r3 = document.createElement('div'); r3.className = 'linha'; r3.append('Tamanho', tam);
      if (m.format === 'stl') {
        const cor = document.createElement('input'); cor.type = 'color'; cor.value = m.color; cor.dataset.acao = 'cor';
        cor.onchange = () => update({ color: cor.value });
        r3.append(cor);
      }
      el.append(r3);
    }
    if (canHandle) el.append(btn('apagar', 'Apagar', () => net.send({ type: 'mini.remove', id: m.id })));
    el.hidden = false;
  };
}
