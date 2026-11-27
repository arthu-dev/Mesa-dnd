import { connect } from '../net.js';
import { ler, gravar } from '../guardar.js';

// Tela de entrada: lê a chave do link e pede o nome.
export function entrar() {
  return new Promise((resolve) => {
    const token = new URLSearchParams(location.search).get('k') ?? '';
    const form = document.getElementById('form-entrada');
    const nome = document.getElementById('nome');
    const erro = document.getElementById('erro-entrada');
    nome.value = ler('mesa:nome', '');
    if (!token) erro.textContent = 'Abra a mesa pelo link que o mestre mandou.';
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      erro.textContent = '';
      try {
        const net = await connect(token, nome.value);
        gravar('mesa:nome', net.me.name);
        document.getElementById('entrada').hidden = true;
        document.getElementById('app').hidden = false;
        resolve(net);
      } catch (err) {
        erro.textContent = err.message === 'xhr poll error' || err.message === 'websocket error' ? 'Não foi possível conectar ao servidor.' : err.message;
      }
    });
  });
}
