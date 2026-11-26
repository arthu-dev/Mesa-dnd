// Música: o mestre transmite o som de uma aba; os jogadores tocam o que chega.
// Codificação Opus pelo WebCodecs, em pacotes independentes (dá para entrar no meio).
const LATENCIA = 0.3; // segundos de folga antes de tocar
const MAX_ATRASO = 1.5; // se acumular mais que isso, pula para o ao vivo

export function montarMusica(net) {
  const painel = document.getElementById('painel-musica');
  const estado = document.createElement('p'); estado.id = 'estado-musica'; estado.className = 'suave';
  painel.append(estado);
  const api = { tocados: 0, ganho: 1, transmitindo: false };
  window.__mesa.musica = api;

  if (net.isDm) montarMestre(net, painel, estado, api);
  montarOuvinte(net, painel, estado, api);
}

function montarMestre(net, painel, estado, api) {
  const btn = document.createElement('button'); btn.id = 'transmitir'; btn.className = 'primario'; btn.textContent = 'Transmitir som';
  const dica = document.createElement('p'); dica.className = 'suave';
  dica.textContent = 'Escolha a aba da música (ex.: YouTube) e marque "Compartilhar áudio da aba".';
  painel.append(btn, dica);
  estado.textContent = 'Sem música agora.';
  let stop = null;

  btn.onclick = async () => {
    if (stop) return stop();
    if (!('AudioEncoder' in window) || !('MediaStreamTrackProcessor' in window)) {
      return net.emit('aviso', 'Para transmitir música, use o Chrome ou o Edge atualizados.');
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: true, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        selfBrowserSurface: 'exclude', systemAudio: 'include',
      });
    } catch { return; }
    stream.getVideoTracks().forEach((t) => t.stop());
    if (!stream.getAudioTracks().length) return net.emit('aviso', 'Sem som: marque "Compartilhar áudio da aba" na janela de escolha.');
    api.transmitir(stream);
  };

  api.transmitir = async (stream) => {
    const track = stream.getAudioTracks()[0];
    if (!track) return false;
    const reader = new MediaStreamTrackProcessor({ track }).readable.getReader();
    let encoder = null, running = true;
    stop = () => {
      running = false; stop = null; api.transmitindo = false;
      track.stop(); reader.cancel().catch(() => {});
      if (encoder?.state === 'configured') encoder.close();
      net.socket.emit('audio:fim');
      btn.textContent = 'Transmitir som'; btn.classList.add('primario'); estado.textContent = 'Sem música agora.';
    };
    track.addEventListener('ended', () => stop?.());
    btn.textContent = 'Parar'; btn.classList.remove('primario');
    estado.textContent = 'Transmitindo… todos estão ouvindo.';
    api.transmitindo = true;
    (async () => {
      while (running) {
        const { value: data, done } = await reader.read().catch(() => ({ done: true }));
        if (done || !running) { data?.close(); break; }
        if (!encoder) {
          const config = { codec: 'opus', sampleRate: data.sampleRate, numberOfChannels: Math.min(2, data.numberOfChannels) };
          encoder = new AudioEncoder({
            output: (chunk) => {
              const buf = new ArrayBuffer(chunk.byteLength); chunk.copyTo(buf);
              net.socket.emit('audio:pacote', { d: buf, t: chunk.timestamp, k: chunk.type });
            },
            error: (e) => { net.emit('aviso', 'Erro na transmissão: ' + e.message); stop?.(); },
          });
          encoder.configure({ ...config, bitrate: 128000 });
          net.socket.emit('audio:inicio', config);
        }
        encoder.encode(data);
        data.close();
      }
    })();
    return true;
  };
}

function montarOuvinte(net, painel, estado, api) {
  if (net.isDm) return; // o mestre já ouve a aba dele
  const linha = document.createElement('div'); linha.className = 'linha';
  const vol = document.createElement('input'); vol.type = 'range'; vol.id = 'volume'; vol.min = 0; vol.max = 1; vol.step = 0.05; vol.value = localStorage.getItem('mesa:volume') ?? 1;
  const ouvir = document.createElement('button'); ouvir.id = 'ouvir'; ouvir.textContent = 'Parar de ouvir';
  const liberar = document.createElement('button'); liberar.className = 'primario'; liberar.textContent = 'Clique para ouvir a música'; liberar.hidden = true;
  linha.append('Volume', vol, ouvir);
  painel.append(liberar, linha);
  estado.textContent = 'Sem música agora.';

  const ctx = new AudioContext({ latencyHint: 'playback' });
  const gain = ctx.createGain(); gain.connect(ctx.destination);
  const setVol = () => { api.ganho = Number(vol.value); gain.gain.value = api.ganho; localStorage.setItem('mesa:volume', vol.value); };
  vol.oninput = setVol; setVol();
  let mudo = false, decoder = null, next = 0;
  ouvir.onclick = () => { mudo = !mudo; ouvir.textContent = mudo ? 'Voltar a ouvir' : 'Parar de ouvir'; ouvir.classList.toggle('ativo', mudo); };
  const checkSuspended = () => { liberar.hidden = ctx.state !== 'suspended' || !decoder; };
  liberar.onclick = () => ctx.resume().then(checkSuspended);
  ctx.onstatechange = checkSuspended;

  const tocar = (data) => {
    if (mudo) { data.close(); return; }
    const buf = ctx.createBuffer(data.numberOfChannels, data.numberOfFrames, data.sampleRate);
    for (let c = 0; c < data.numberOfChannels; c++) {
      const arr = new Float32Array(data.numberOfFrames);
      data.copyTo(arr, { planeIndex: c, format: 'f32-planar' });
      buf.copyToChannel(arr, c);
    }
    data.close();
    const now = ctx.currentTime;
    if (next < now + 0.05 || next > now + MAX_ATRASO) next = now + LATENCIA;
    const src = ctx.createBufferSource(); src.buffer = buf; src.connect(gain); src.start(next);
    next += buf.duration;
    api.tocados++;
  };

  const iniciar = (config) => {
    if (!('AudioDecoder' in window)) { estado.textContent = 'Seu navegador não toca a música da mesa. Use Chrome, Edge ou Firefox atualizados.'; return; }
    if (decoder?.state === 'configured') decoder.close();
    decoder = new AudioDecoder({ output: tocar, error: () => { estado.textContent = 'Erro ao tocar a música.'; } });
    decoder.configure(config);
    next = 0;
    estado.textContent = 'Tocando a música do mestre.';
    checkSuspended();
  };
  net.socket.on('audio:inicio', iniciar);
  if (net.audioConfig) iniciar(net.audioConfig);
  net.socket.on('audio:pacote', (p) => {
    if (!decoder || decoder.state !== 'configured' || mudo) return;
    try { decoder.decode(new EncodedAudioChunk({ type: p.k, timestamp: p.t, data: p.d })); } catch { /* pacote ruim: ignora */ }
  });
  net.socket.on('audio:fim', () => {
    if (decoder?.state === 'configured') decoder.close();
    decoder = null; liberar.hidden = true;
    estado.textContent = 'Sem música agora.';
  });
}
