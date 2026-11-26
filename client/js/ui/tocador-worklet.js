// Toca o som decodificado com uma pequena reserva (para aguentar oscilações da rede)
// e sem deixar o atraso crescer: se acumular demais, pula para o ao vivo.
const RESERVA = 0.3;   // segundos guardados antes de começar a tocar
const MAXIMO = 1.0;    // acima disso, descarta o mais antigo

class Tocador extends AudioWorkletProcessor {
  constructor() {
    super();
    this.cap = Math.ceil(sampleRate * 4);
    this.buf = [new Float32Array(this.cap), new Float32Array(this.cap)];
    this.r = 0; this.w = 0; this.size = 0; this.playing = false;
    const onData = ({ data }) => {
      if (data.port) { data.port.onmessage = onData; return; }
      if (data.limpar) { this.size = 0; this.r = this.w; this.playing = false; return; }
      if (data.planes) this.push(data.planes);
    };
    this.port.onmessage = onData;
  }
  push(planes) {
    const n = planes[0].length;
    for (let i = 0; i < n; i++) {
      this.buf[0][this.w] = planes[0][i];
      this.buf[1][this.w] = (planes[1] ?? planes[0])[i];
      this.w = (this.w + 1) % this.cap;
    }
    this.size += n;
    const max = MAXIMO * sampleRate;
    if (this.size > max) { const drop = this.size - RESERVA * sampleRate; this.r = (this.r + drop) % this.cap; this.size -= drop; }
    if (!this.playing && this.size >= RESERVA * sampleRate) this.playing = true;
  }
  process(_in, outputs) {
    const out = outputs[0], n = out[0].length;
    if (!this.playing) return true;
    for (let i = 0; i < n; i++) {
      if (this.size === 0) { this.playing = false; break; } // acabou a reserva: espera encher de novo
      out[0][i] = this.buf[0][this.r];
      if (out[1]) out[1][i] = this.buf[1][this.r];
      this.r = (this.r + 1) % this.cap; this.size--;
    }
    return true;
  }
}
registerProcessor('tocador', Tocador);
