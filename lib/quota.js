// Fotoğraf analizi sayacı: cihaz (ağ adresi) başına dakikalık ve günlük, ayrıca tüm sunucu için günlük sınır
"use strict";
const fs = require("fs");
const path = require("path");

module.exports = function quota(dir, env = process.env) {
  const file = path.join(dir, "identify-usage.json");
  const num = (v, d) => (Number(v) > 0 ? Math.floor(Number(v)) : d);
  const limits = { user: num(env.IDENTIFY_DAILY_LIMIT, 40), total: num(env.IDENTIFY_DAILY_TOTAL, 200), minute: 5 };
  const recent = new Map();
  const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
  let data = { day: today(), total: 0, users: {} };
  try { const saved = JSON.parse(fs.readFileSync(file, "utf8")); if (saved.users) data = saved; } catch {}
  const save = () => { try { fs.writeFileSync(file, JSON.stringify(data)); } catch (e) { console.error("sayaç yazılamadı", e.code); } };
  const roll = () => { if (data.day !== today()) data = { day: today(), total: 0, users: {} }; };
  const state = (id) => ({ used: data.users[id] || 0, limit: limits.user, left: Math.max(0, Math.min(limits.user - (data.users[id] || 0), limits.total - data.total)) });

  return {
    // Hak varsa düşer; yoksa { error } döner
    take(id) {
      roll();
      const now = Date.now(), last = (recent.get(id) || []).filter((t) => now - t < 60000);
      if ((data.users[id] || 0) >= limits.user) return { error: `Bugünkü analiz hakkın doldu (${limits.user}/${limits.user}). Yarın sıfırlanır.` };
      if (data.total >= limits.total) return { error: "Sunucunun bugünkü toplam analiz sınırı doldu. Yarın sıfırlanır." };
      if (last.length >= limits.minute) return { error: `Dakikada en çok ${limits.minute} analiz. ${Math.ceil((60000 - (now - last[0])) / 1000)} sn bekle.` };
      recent.set(id, [...last, now]);
      data.users[id] = (data.users[id] || 0) + 1; data.total += 1; save();
      console.log(`Analiz sayacı: cihaz=${data.users[id]}/${limits.user} toplam=${data.total}/${limits.total}`);
      return { usage: state(id) };
    },
    // Gemini'ye hiç gidilemeyen istekte (bozuk fotoğraf, anahtar hatası) hakkı geri ver
    refund(id) {
      roll();
      if (data.users[id] > 0) { data.users[id] -= 1; data.total = Math.max(0, data.total - 1); save(); }
    }
  };
};
