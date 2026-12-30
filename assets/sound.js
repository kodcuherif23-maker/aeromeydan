// Sesler Web Audio ile üretilir; ses dosyası yok. Varsayılan KAPALI, tercih cihazda saklanır.
(function () {
  const KEY = "am_sound";
  let on = false, ctx = null, lastChime = 0;
  try { on = localStorage.getItem(KEY) === "1"; } catch {}
  function audio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx ||= new AC();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }
  function tone(freq, at, length, volume, end) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
    o.type = "sine";
    o.frequency.setValueAtTime(freq, t);
    if (end) o.frequency.exponentialRampToValueAtTime(end, t + length);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + length + 0.05);
  }
  // Sonar: tek "ping" ve sönük bir yankı
  function ping() {
    if (!on || !audio()) return;
    tone(1250, 0, 0.7, 0.14, 1100);
    tone(1180, 0.32, 0.6, 0.04, 1080);
  }
  // SELCAL tarzı: art arda iki çift ton
  function chime() {
    if (!on || !audio() || Date.now() - lastChime < 1500) return;
    lastChime = Date.now();
    for (const [at, a, b] of [[0, 587, 880], [0.34, 698, 1047]]) { tone(a, at, 0.3, 0.07); tone(b, at, 0.3, 0.06); }
  }
  const ICON = (muted) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/>${muted ? '<path d="m16 9 5 6M21 9l-5 6"/>' : '<path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'}</svg>`;
  window.amSound = { ping, chime, get on() { return on; } };
  const btn = document.getElementById("soundBtn");
  const paint = () => {
    btn.innerHTML = ICON(!on);
    btn.setAttribute("aria-pressed", on);
    btn.setAttribute("aria-label", on ? "Sesi kapat" : "Sesi aç");
    btn.title = on ? "Ses açık" : "Ses kapalı";
  };
  btn.addEventListener("click", () => {
    on = !on;
    try { localStorage.setItem(KEY, on ? "1" : "0"); } catch {}
    paint(); if (on) ping();
  });
  // Uçuşu tanı'ya giden her düğme ve tanıma düğmesi ping verir
  document.addEventListener("click", (e) => { if (e.target.closest('[data-tab="ucus"], #idGo, #idCameraBtn, #idGalleryBtn')) ping(); });
  // iPhone sesi yalnız dokunuştan sonra açar
  document.addEventListener("pointerdown", () => { if (on) audio(); }, { passive: true });
  paint();
})();
