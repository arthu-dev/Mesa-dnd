import { ler, gravar } from '../guardar.js';
// Música: o mestre transmite o som de uma aba; os jogadores tocam o que chega.
// Codificação Opus pelo WebCodecs, em pacotes independentes (dá para entrar no meio).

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
    if (!('AudioEncoder' in window) || !('AudioWorkletNode' in window)) {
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
    // Captura pelo AudioWorklet (linha de áudio em tempo real), não pela página:
    // assim o desenho da mesa 3D não faz o som se perder.
    const ctx = new AudioContext({ latencyHint: 'interactive', sampleRate: 48000 }); // Opus trabalha em 48 kHz
    await ctx.audioWorklet.addModule('/js/ui/captura-worklet.js');
    const source = ctx.createMediaStreamSource(new MediaStream([track]));
    const node = new AudioWorkletNode(ctx, 'captura', { channelCount: 2, channelCountMode: 'explicit' });
    const mute = ctx.createGain(); mute.gain.value = 0; // mantém o worklet rodando sem tocar o som de novo
    source.connect(node).connect(mute).connect(ctx.destination);
    await ctx.resume();

    let encoder = null, frames = 0;
    node.port.onmessage = ({ data: planes }) => {
      const channels = planes.length, n = planes[0].length;
      if (!encoder) {
        const config = { codec: 'opus', sampleRate: ctx.sampleRate, numberOfChannels: channels };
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
      const data = new Float32Array(channels * n);
      planes.forEach((p, c) => data.set(p, c * n));
      const audio = new AudioData({ format: 'f32-planar', sampleRate: ctx.sampleRate, numberOfFrames: n, numberOfChannels: channels, timestamp: Math.round((frames / ctx.sampleRate) * 1e6), data });
      frames += n;
      encoder.encode(audio);
      audio.close();
    };

    stop = () => {
      stop = null; api.transmitindo = false;
      node.port.onmessage = null;
      track.stop(); ctx.close();
      if (encoder?.state === 'configured') encoder.close();
      net.socket.emit('audio:fim');
      btn.textContent = 'Transmitir som'; btn.classList.add('primario'); estado.textContent = 'Sem música agora.';
    };
    track.addEventListener('ended', () => stop?.());
    btn.textContent = 'Parar'; btn.classList.remove('primario');
    estado.textContent = 'Transmitindo… todos estão ouvindo.';
    api.transmitindo = true;
    return true;
  };
}

function montarOuvinte(net, painel, estado, api) {
  if (net.isDm) return; // o mestre já ouve a aba dele
  const linha = document.createElement('div'); linha.className = 'linha';
  const vol = document.createElement('input'); vol.type = 'range'; vol.id = 'volume'; vol.min = 0; vol.max = 1; vol.step = 0.05; vol.value = ler('mesa:volume', 1);
  const ouvir = document.createElement('button'); ouvir.id = 'ouvir'; ouvir.textContent = 'Parar de ouvir';
  const liberar = document.createElement('button'); liberar.className = 'primario'; liberar.textContent = 'Clique para ouvir a música'; liberar.hidden = true;
  linha.append('Volume', vol, ouvir);
  painel.append(liberar, linha);
  estado.textContent = 'Sem música agora.';

  if (!('AudioDecoder' in window) || !('AudioWorkletNode' in window)) {
    net.socket.on('audio:inicio', () => { estado.textContent = 'Seu navegador não toca a música da mesa. Use Chrome, Edge ou Firefox atualizados.'; });
    return;
  }

  // Tudo do som roda fora da página: decodificação num Worker, reprodução num AudioWorklet.
  const ctx = new AudioContext({ latencyHint: 'playback', sampleRate: 48000 });
  const gain = ctx.createGain(); gain.connect(ctx.destination);
  const worker = new Worker('/js/ui/ouvinte-worker.js', { type: 'module' });
  const pronto = ctx.audioWorklet.addModule('/js/ui/tocador-worklet.js').then(() => {
    const node = new AudioWorkletNode(ctx, 'tocador', { numberOfInputs: 0, outputChannelCount: [2] });
    node.connect(gain);
    const canal = new MessageChannel();
    node.port.postMessage({ port: canal.port1 }, [canal.port1]);
    worker.postMessage({ type: 'porta', port: canal.port2 }, [canal.port2]);
  });
  const mandar = (m, transfer) => pronto.then(() => worker.postMessage(m, transfer));
  worker.onmessage = ({ data }) => {
    if (data.tocados != null) api.tocados = data.tocados;
    if (data.erro) estado.textContent = 'Erro ao tocar a música.';
  };

  const setVol = () => { api.ganho = Number(vol.value); gain.gain.value = api.ganho; gravar('mesa:volume', vol.value); };
  vol.oninput = setVol; setVol();
  let mudo = false, tocando = false;
  ouvir.onclick = () => {
    mudo = !mudo;
    ouvir.textContent = mudo ? 'Voltar a ouvir' : 'Parar de ouvir'; ouvir.classList.toggle('ativo', mudo);
    if (mudo) mandar({ type: 'limpar' });
  };
  const checkSuspended = () => { liberar.hidden = ctx.state !== 'suspended' || !tocando; };
  liberar.onclick = () => ctx.resume().then(checkSuspended);
  ctx.onstatechange = checkSuspended;

  const iniciar = (config) => {
    tocando = true;
    mandar({ type: 'config', config });
    estado.textContent = 'Tocando a música do mestre.';
    checkSuspended();
  };
  net.socket.on('audio:inicio', iniciar);
  if (net.audioConfig) iniciar(net.audioConfig);
  net.socket.on('audio:pacote', (p) => {
    if (!tocando || mudo) return;
    mandar({ type: 'pacote', d: p.d, t: p.t, k: p.k }, [p.d]);
  });
  net.socket.on('audio:fim', () => {
    tocando = false; liberar.hidden = true;
    mandar({ type: 'fim' });
    estado.textContent = 'Sem música agora.';
  });
}
