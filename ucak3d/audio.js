// Dosyasız, Web Audio ile üretilen kısa mekanik sesler
const KEY = "am3d-sound";

export function createAudio() {
  let ctx = null, out = null, noise = null, last = 0;
  let on = true;
  try { on = localStorage.getItem(KEY) !== "0"; } catch { /* depolama kapalıysa varsayılan açık */ }

  function ensure() {
    if (!on) return false;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      out = ctx.createGain(); out.gain.value = 0.5; out.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx.state === "running";
  }
  function env(peak, attack, decay, t) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(out);
    return g;
  }
  function burst(t, freq, q, peak, attack, decay, sweepTo) {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    src.buffer = noise; f.type = "bandpass"; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + attack + decay);
    src.connect(f); f.connect(env(peak, attack, decay, t));
    src.start(t); src.stop(t + attack + decay + 0.05);
  }
  function tone(t, freq, peak, decay, type = "sine") {
    const o = ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    o.connect(env(peak, 0.002, decay, t));
    o.start(t); o.stop(t + decay + 0.05);
  }
  return {
    get on() { return on; },
    get ready() { return !!ctx && ctx.state === "running"; },
    ensure,
    toggle() {
      on = !on;
      try { localStorage.setItem(KEY, on ? "1" : "0"); } catch { /* yalnız bu oturumda geçerli */ }
      if (!on && ctx) ctx.suspend().catch(() => {});
      return on;
    },
    snap() { // yumuşak metalik oturma tıkı
      if (!ensure() || ctx.currentTime - last < 0.07) return;
      const t = (last = ctx.currentTime);
      burst(t, 2600, 6, 0.35, 0.002, 0.05);
      tone(t, 190 + Math.random() * 30, 0.28, 0.09, "triangle");
      tone(t + 0.012, 1450 + Math.random() * 120, 0.05, 0.13);
    },
    whoosh() {
      if (!ensure()) return;
      burst(ctx.currentTime, 260, 1.1, 0.22, 0.22, 0.38, 2400);
    },
    click() {
      if (!ensure()) return;
      tone(ctx.currentTime, 2100, 0.09, 0.035, "square");
    }
  };
}
