// Canlı konum: tek bir watchPosition, uçuş haritası ve fotoğraf tanıma birlikte kullanır
let watch = null, fix = null, problem = "";
const listeners = new Set();
const emit = () => listeners.forEach((f) => f(fix, problem));

const TEXT = {
  insecure: "Konum alınamıyor: bu adres http. Konum yalnız https (tünel adresi) ya da localhost adresinde çalışır.",
  denied: "Konum izni kapalı. Tarayıcıda bu siteye konum izni ver. iPhone: Ayarlar > Gizlilik ve Güvenlik > Konum Servisleri. Mac: Sistem Ayarları > Gizlilik ve Güvenlik > Konum Servisleri.",
  none: "Bu tarayıcı konum vermiyor.",
  waiting: "Konum henüz bulunamadı, aranıyor… Açık alana çıkmayı dene."
};

export function subscribe(f) { listeners.add(f); f(fix, problem); }
export function start() {
  if (watch != null) return;
  if (!window.isSecureContext) { problem = TEXT.insecure; return emit(); }
  if (!navigator.geolocation) { problem = TEXT.none; return emit(); }
  watch = navigator.geolocation.watchPosition(
    (p) => { fix = { lat: p.coords.latitude, lon: p.coords.longitude, accuracy: Math.round(p.coords.accuracy), time: Date.now() }; problem = ""; emit(); },
    (e) => {
      problem = e.code === 1 ? TEXT.denied : TEXT.waiting;
      if (e.code === 1) { fix = null; stop(); } // izin sonradan açılırsa start() yeniden dener
      emit();
    },
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
}
export function stop() {
  if (watch != null) navigator.geolocation.clearWatch(watch);
  watch = null;
}
// Taze konum (en çok 60 sn'lik) varsa hemen, yoksa ilk gelen; süre dolarsa ya da izin yoksa null
export function current(wait = 12000) {
  start();
  const fresh = () => fix && Date.now() - fix.time < 60000;
  return new Promise((resolve) => {
    if (fresh()) return resolve(fix);
    if (watch == null) return resolve(null);
    const done = (value) => { clearTimeout(timer); listeners.delete(on); resolve(value); };
    const on = () => { if (fresh()) done(fix); else if (watch == null) done(null); };
    const timer = setTimeout(() => done(fix), wait); // sabit duran cihaz yeni kayıt göndermeyebilir
    listeners.add(on);
  });
}
