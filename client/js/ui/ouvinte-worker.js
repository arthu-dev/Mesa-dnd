// Decodifica a música fora da página (não disputa tempo com a mesa 3D)
// e entrega o som pronto direto para o tocador (AudioWorklet).
let decoder = null, port = null, tocados = 0, last = 0;

const report = () => {
  const now = performance.now();
  if (now - last > 200) { last = now; postMessage({ tocados }); }
};

function output(data) {
  const n = data.numberOfFrames, ch = data.numberOfChannels;
  const planes = [];
  for (let c = 0; c < ch; c++) {
    const p = new Float32Array(n);
    data.copyTo(p, { planeIndex: c, format: 'f32-planar' });
    planes.push(p);
  }
  data.close();
  port?.postMessage({ planes }, planes.map((p) => p.buffer));
  tocados++; report();
}

onmessage = ({ data: m }) => {
  switch (m.type) {
    case 'porta': port = m.port; break;
    case 'config':
      if (decoder?.state === 'configured') decoder.close();
      decoder = new AudioDecoder({ output, error: () => postMessage({ erro: true }) });
      decoder.configure(m.config);
      port?.postMessage({ limpar: true });
      break;
    case 'pacote':
      if (decoder?.state !== 'configured') return;
      try { decoder.decode(new EncodedAudioChunk({ type: m.k, timestamp: m.t, data: m.d })); } catch { /* pacote ruim */ }
      break;
    case 'limpar':
      port?.postMessage({ limpar: true });
      break;
    case 'fim':
      if (decoder?.state === 'configured') decoder.close();
      decoder = null;
      port?.postMessage({ limpar: true });
      break;
  }
};
