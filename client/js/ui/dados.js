// Painel de dados: botões, campo de texto, vantagem/desvantagem e histórico.
const NOMES = { '2d20kh1': 'vantagem', '2d20kl1': 'desvantagem' };

export function montarDados(net) {
  const painel = document.getElementById('painel-dados');
  const botoes = document.createElement('div'); botoes.className = 'linha dados-botoes';
  for (const d of [4, 6, 8, 10, 12, 20, 100]) {
    const b = document.createElement('button'); b.dataset.dado = d; b.textContent = 'd' + d;
    b.onclick = () => rolar('1d' + d);
    botoes.append(b);
  }
  const form = document.createElement('form'); form.className = 'linha';
  const input = document.createElement('input'); input.id = 'expr-dados'; input.placeholder = 'ex.: 2d6+3'; input.style.flex = '1';
  const ir = document.createElement('button'); ir.type = 'submit'; ir.textContent = 'Rolar';
  form.append(input, ir);
  form.onsubmit = (e) => { e.preventDefault(); if (input.value.trim()) rolar(input.value).then((ok) => ok && (input.value = '')); };
  const extra = document.createElement('div'); extra.className = 'linha';
  const vant = document.createElement('button'); vant.id = 'vantagem'; vant.textContent = 'Vantagem'; vant.onclick = () => rolar('2d20kh1');
  const desv = document.createElement('button'); desv.id = 'desvantagem'; desv.textContent = 'Desvantagem'; desv.onclick = () => rolar('2d20kl1');
  extra.append(vant, desv);
  let secreta = null;
  if (net.isDm) {
    const l = document.createElement('label'); l.className = 'linha suave';
    secreta = document.createElement('input'); secreta.type = 'checkbox'; secreta.id = 'secreta';
    l.append(secreta, 'Rolagem secreta');
    extra.append(l);
  }
  const erro = document.createElement('p'); erro.id = 'erro-dados'; erro.className = 'erro';
  const lista = document.createElement('ul'); lista.id = 'historico-dados'; lista.className = 'historico';
  painel.append(botoes, form, extra, erro, lista);

  async function rolar(expr) {
    erro.textContent = '';
    const r = await net.send({ type: 'dice.roll', expr, secret: secreta?.checked === true });
    if (!r.ok) erro.textContent = r.error;
    return r.ok;
  }

  let shown = '';
  const render = () => {
    const log = net.state.diceLog;
    const key = log.map((r) => r.id).join();
    if (key === shown) return;
    shown = key;
    lista.replaceChildren(...log.slice(-50).reverse().map((r) => {
      const li = document.createElement('li');
      const quem = document.createElement('span'); quem.className = 'quem'; quem.textContent = (r.secret ? '🔒 ' : '') + r.who;
      const total = document.createElement('strong'); total.className = 'total'; total.textContent = r.total;
      const det = document.createElement('div'); det.className = 'suave';
      const kept = r.kept.length !== r.rolls.length ? ` → ${r.kept.join(', ')}` : '';
      const mod = r.modifier ? (r.modifier > 0 ? ` + ${r.modifier}` : ` − ${-r.modifier}`) : '';
      det.textContent = `${NOMES[r.expr] ?? r.expr}: [${r.rolls.join(', ')}]${kept}${mod}`;
      const top = document.createElement('div'); top.className = 'linha'; top.append(quem, total);
      li.append(top, det);
      return li;
    }));
  };
  render();
  net.on('mudou', render);
}
