// Repassa o som que o mestre transmite. O servidor não decodifica nada:
// só guarda a configuração (para quem entra no meio) e repassa os pacotes.
const MAX_PACKET = 64 * 1024;

function validConfig(c) {
  return c && c.codec === 'opus' && [44100, 48000].includes(c.sampleRate) && [1, 2].includes(c.numberOfChannels);
}

export function installAudio(ctx) {
  let live = null; // { config, from: socket.id }

  const end = (socket) => {
    if (!live || live.from !== socket.id) return;
    live = null;
    socket.broadcast.emit('audio:fim');
  };

  ctx.onConnection.push((socket) => {
    const isDm = () => socket.data.user.role === 'dm';
    if (live) socket.emit('audio:inicio', live.config);

    socket.on('audio:inicio', (config) => {
      if (!isDm() || !validConfig(config)) return;
      live = { config: { codec: 'opus', sampleRate: config.sampleRate, numberOfChannels: config.numberOfChannels }, from: socket.id };
      socket.broadcast.emit('audio:inicio', live.config);
    });
    socket.on('audio:pacote', (p) => {
      if (!isDm() || !live || live.from !== socket.id) return;
      if (!p || !(p.d instanceof Buffer || p.d instanceof ArrayBuffer) || p.d.byteLength > MAX_PACKET) return;
      if (typeof p.t !== 'number' || (p.k !== 'key' && p.k !== 'delta')) return;
      socket.broadcast.volatile.emit('audio:pacote', { d: p.d, t: p.t, k: p.k });
    });
    socket.on('audio:fim', () => end(socket));
    socket.on('disconnect', () => end(socket));
  });
}
