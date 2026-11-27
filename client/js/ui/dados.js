import { rollDice } from '/shared/dice.js';
import { ler, gravar } from '../guardar.js';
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
  const nomeRol = document.createElement('input'); nomeRol.id = 'nome-rolagem'; nomeRol.placeholder = 'nome (ex.: Ataque)'; nomeRol.style.flex = '1';
  const salvar = document.createElement('button'); salvar.id = 'salvar-rolagem'; salvar.type = 'button'; salvar.textContent = 'Salvar';
  const linhaSalvar = document.createElement('div'); linhaSalvar.className = 'linha'; linhaSalvar.append(nomeRol, salvar);
  const salvasEl = document.createElement('div'); salvasEl.id = 'rolagens-salvas'; salvasEl.className = 'linha';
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
  painel.append(botoes, form, linhaSalvar, salvasEl, extra, erro, lista);

  // Rolagens salvas: ficam só neste navegador.
  const CHAVE = 'mesa:rolagens';
  const lerSalvas = () => { try { const v = JSON.parse(ler(CHAVE, '[]')); return Array.isArray(v) ? v.filter((x) => x && typeof x.expr === 'string') : []; } catch { return []; } };
  let salvas = lerSalvas();
  const renderSalvas = () => {
    salvasEl.replaceChildren(...salvas.map((r, i) => {
      const grupo = document.createElement('span'); grupo.className = 'salva';
      const b = document.createElement('button'); b.dataset.rolagem = i; b.textContent = r.nome === r.expr ? r.expr : `${r.nome} (${r.expr})`; b.onclick = () => rolar(r.expr);
      const x = document.createElement('button'); x.dataset.apagar = i; x.textContent = '✕'; x.title = 'Apagar';
      x.onclick = () => { salvas.splice(i, 1); gravar(CHAVE, JSON.stringify(salvas)); renderSalvas(); };
      grupo.append(b, x);
      return grupo;
    }));
  };
  salvar.onclick = () => {
    erro.textContent = '';
    const expr = input.value.trim();
    try { rollDice(expr); } catch (e) { erro.textContent = e.message; return; }
    const item = { nome: nomeRol.value.trim() || expr, expr };
    if (!gravar(CHAVE, JSON.stringify([...salvas, item]))) { erro.textContent = 'Este navegador não deixou guardar: não consegui guardar a rolagem.'; return; }
    salvas.push(item); nomeRol.value = ''; renderSalvas();
  };
  renderSalvas();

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
