// Transmet le son du micro tel quel, par paquets d'environ 85 ms.
class Voix extends AudioWorkletProcessor {
  constructor() { super(); this.p = [new Float32Array(4096), new Float32Array(4096)]; this.i = 0; }
  process([e]) {
    if (!e?.length) return true;
    const a = e[0], b = e[1] || e[0];
    for (let k = 0; k < a.length; k++) {
      this.p[0][this.i] = a[k]; this.p[1][this.i++] = b[k];
      if (this.i === 4096) { this.port.postMessage(this.p, this.p.map((x) => x.buffer)); this.p = [new Float32Array(4096), new Float32Array(4096)]; this.i = 0; }
    }
    return true;
  }
}
registerProcessor('voix', Voix);
