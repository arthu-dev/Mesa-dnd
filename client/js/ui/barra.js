// Barra de baixo: quem está na mesa e avisos.
export function montarBarra(net) {
  const el = document.getElementById('pessoas');
  const render = (list) => {
    el.replaceChildren(...list.map((p) => {
      const span = document.createElement('span');
      span.className = 'pessoa' + (p.role === 'dm' ? ' mestre' : '');
      span.textContent = p.name;
      if (p.role === 'dm') { const s = document.createElement('small'); s.textContent = 'mestre'; span.append(s); }
      return span;
    }));
  };
  render(net.people);
  net.on('pessoas', render);

  const aviso = document.getElementById('aviso');
  let t;
  net.on('aviso', (msg) => {
    aviso.textContent = msg; aviso.hidden = false;
    clearTimeout(t); t = setTimeout(() => (aviso.hidden = true), 3500);
  });
}
