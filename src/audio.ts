export class ForestAudio {
  ctx?: AudioContext;
  effects = 0.8;
  music = 0.5;
  private buses?: Record<"effects" | "music", GainNode>;
  private phrase = 0;
  volume(channel: "effects" | "music", value: number) {
    this[channel] = value;
    if (this.buses && this.ctx)
      this.buses[channel].gain.setTargetAtTime(
        value,
        this.ctx.currentTime,
        0.015,
      );
  }
  unlock() {
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext());
      this.buses = { effects: c.createGain(), music: c.createGain() };
      for (const key of ["music", "effects"] as const) {
        this.buses[key].gain.value = this[key];
        this.buses[key].connect(c.destination);
      }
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
      n.connect(g).connect(this.buses.effects);
      n.start();
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }
  tone(
    hz: number,
    to: number,
    duration = 0.16,
    gain = 0.06,
    delay = 0,
    wave: OscillatorType = "sine",
    channel: "music" | "effects" = "effects",
  ) {
    if (!this.ctx || !this.buses || !this[channel]) return;
    const c = this.ctx,
      t = c.currentTime + delay,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(hz, t);
    o.frequency.exponentialRampToValueAtTime(to, t + duration);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(g).connect(this.buses[channel]);
    o.start(t);
    o.stop(t + duration);
  }
  ambient(night: boolean) {
    const root = (
      night ? [110, 130.81, 98, 82.41] : [146.83, 196, 164.81, 130.81]
    )[this.phrase++ % 4];
    [1, 1.5, 2, night ? 2.4 : 2.5, 1.5].forEach((ratio, i) =>
      this.tone(
        root * ratio,
        root * ratio,
        2.4,
        0.038,
        i * 0.75,
        "sine",
        "music",
      ),
    );
    if (night) this.tone(88, 42, 3, 0.04);
    else
      for (let i = 0; i < 3; i++)
        this.tone(1700 + i * 120, 2900, 0.21, 0.012, i * 0.14);
  }
}
