import { personColor } from '../cores.js';

// Barra de baixo: quem está na mesa, vista de cima e avisos.
export function montarBarra(net, cena) {
  const el = document.getElementById('pessoas');
  const render = (list) => {
    el.replaceChildren(...list.map((p) => {
      const span = document.createElement('span');
      span.className = 'pessoa' + (p.role === 'dm' ? ' mestre' : '');
      const dot = document.createElement('i'); dot.className = 'cor'; dot.style.background = personColor(net.state, p);
      span.append(dot, p.name);
      if (p.role === 'dm') { const s = document.createElement('small'); s.textContent = 'mestre'; span.append(s); }
      return span;
    }));
  };
  render(net.people);
  net.on('pessoas', render);
  net.on('mudou', () => render(net.people));

  const botoes = document.getElementById('botoes-barra');
  const cima = document.createElement('button');
  cima.id = 'vista-cima';
  cima.textContent = 'Vista de cima';
  cima.title = 'Alterna entre câmera livre e vista de cima';
  cima.onclick = () => { cena.setTopView(!cena.topView); cima.classList.toggle('ativo', cena.topView); };
  botoes.append(cima);

  const aviso = document.getElementById('aviso');
  let t;
  net.on('aviso', (msg) => {
    aviso.textContent = msg; aviso.hidden = false;
    clearTimeout(t); t = setTimeout(() => (aviso.hidden = true), 3500);
  });
}
