export class ForestAudio {
  ctx?: AudioContext;
  enabled = true;
  unlock() {
    if (!this.enabled) return;
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext());
      const buf = c.createBuffer(1, c.sampleRate * 3, c.sampleRate),
        d = buf.getChannelData(0);
      let a = 0;
      for (let i = 0; i < d.length; i++)
        d[i] = a = (a + 0.08 * (Math.random() - 0.5)) * 0.985;
      let n = c.createBufferSource(),
        g = c.createGain();
      n.buffer = buf;
      n.loop = true;
      g.gain.value = 0.18;
      n.connect(g).connect(c.destination);
      n.start();
    }
    void this.ctx.resume();
  }
  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) this.unlock();
    else void this.ctx?.suspend();
  }
  tone(
    hz: number,
    to: number,
    duration = 0.16,
    gain = 0.06,
    delay = 0,
    wave: OscillatorType = "sine",
  ) {
    if (!this.ctx || !this.enabled) return;
    const c = this.ctx,
      t = c.currentTime + delay,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(hz, t);
    o.frequency.exponentialRampToValueAtTime(to, t + duration);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + duration);
  }
  ambient(night: boolean) {
    if (night) this.tone(88, 42, 3, 0.04);
    else
      for (let i = 0; i < 3; i++)
        this.tone(1700 + i * 120, 2900, 0.21, 0.012, i * 0.14);
  }
}
