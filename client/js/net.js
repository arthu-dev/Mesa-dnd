import { io } from 'socket.io-client';

// Conexão com o servidor. Guarda o estado mais recente que o servidor mandou.
export function connect(token, name) {
  return new Promise((resolve, reject) => {
    const socket = io({ auth: { token, name }, transports: ['websocket'] });
    const listeners = {};
    const net = {
      socket, state: null, people: [], sessao: null,
      get me() { return net.state?.me; },
      get isDm() { return net.state?.me.role === 'dm'; },
      on(evt, fn) { (listeners[evt] ??= []).push(fn); },
      emit(evt, ...a) { (listeners[evt] ?? []).forEach((fn) => fn(...a)); },
      send(action) { return new Promise((r) => socket.timeout(10000).emit('acao', action, (err, res) => r(err ? { ok: false, error: 'sem resposta do servidor' } : res))); },
      fileUrl(file) { return `/arquivos/${encodeURIComponent(file)}?s=${net.sessao}`; },
      async upload(tipo, file) {
        const fd = new FormData();
        fd.append('arquivo', file);
        const res = await fetch(`/api/upload/${tipo}`, { method: 'POST', headers: { 'x-sessao': net.sessao }, body: fd });
        const body = await res.json().catch(() => ({ erro: 'resposta inválida do servidor' }));
        if (!res.ok) throw new Error(body.erro ?? 'falha no envio');
        return body;
      },
    };
    let first = true;
    socket.on('sessao', (s) => { net.sessao = s; net.emit('sessao', s); });
    socket.on('estado', (st) => {
      net.state = st;
      if (first) { first = false; resolve(net); }
      net.emit('mudou', st);
    });
    socket.on('pessoas', (p) => { net.people = p; net.emit('pessoas', p); });
    socket.on('foco', (f) => net.emit('foco', f));
    // Guarda se tem música tocando, para quem montar o painel depois de conectar.
    socket.on('audio:inicio', (c) => { net.audioConfig = c; });
    socket.on('audio:fim', () => { net.audioConfig = null; });
    socket.on('connect_error', (e) => {
      if (first) { socket.close(); reject(e); } else net.emit('aviso', 'Reconectando…');
    });
    socket.on('disconnect', () => net.emit('aviso', 'Conexão perdida. Tentando voltar…'));
    socket.io.on('reconnect', () => net.emit('aviso', 'Conectado de novo.'));
  });
}
