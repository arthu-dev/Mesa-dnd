// Roda na linha de áudio em tempo real: junta o som em blocos de 20 ms
// e manda para a página. Não depende do desenho da mesa 3D.
class Captura extends AudioWorkletProcessor {
  constructor() {
    super();
    this.size = Math.round(sampleRate * 0.02);
    this.buf = null; this.n = 0;
  }
  process(inputs) {
    const input = inputs[0];
    if (!input || input.length === 0) return true;
    const ch = Math.min(2, input.length);
    if (!this.buf || this.buf.length !== ch) { this.buf = Array.from({ length: ch }, () => new Float32Array(this.size)); this.n = 0; }
    const frames = input[0].length;
    let off = 0;
    while (off < frames) {
      const take = Math.min(frames - off, this.size - this.n);
      for (let c = 0; c < ch; c++) this.buf[c].set(input[c].subarray(off, off + take), this.n);
      this.n += take; off += take;
      if (this.n === this.size) {
        this.port.postMessage(this.buf, this.buf.map((b) => b.buffer));
        this.buf = Array.from({ length: ch }, () => new Float32Array(this.size)); this.n = 0;
      }
    }
    return true;
  }
}
registerProcessor('captura', Captura);
