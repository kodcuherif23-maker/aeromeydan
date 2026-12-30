// Teknik İngilizce (Aviation Technical English): B1/B2 bakım personeline yönelik destek modülü.
// Metinler ve sorular uygulama için yazıldı; onaylı bakım dokümanı değildir.
(function () {
  const GROUPS = {
    "Bakım fiilleri": [
      ["inspect", "muayene etmek"], ["check", "kontrol etmek"], ["remove", "sökmek"], ["install", "takmak"],
      ["replace", "yenisiyle değiştirmek"], ["adjust", "ayarlamak"], ["torque", "torklamak"], ["safety / lockwire", "emniyet teli ile kilitlemek"],
      ["bleed", "havasını almak (hidrolik / yakıt)"], ["drain", "boşaltmak"], ["replenish", "ikmal etmek, tamamlamak"], ["lubricate", "yağlamak"],
      ["deactivate", "devre dışı bırakmak"], ["rig", "kumanda hattını ayarlamak"], ["troubleshoot", "arıza aramak"], ["sign off", "yapılan işi imzalamak"]],
    "Kusur ve hasar": [
      ["crack", "çatlak"], ["dent", "göçük"], ["nick", "kertik, küçük çentik"], ["scratch", "çizik"], ["corrosion", "korozyon"],
      ["chafing", "sürtünme aşınması"], ["delamination", "katman ayrılması"], ["disbond", "yapışma ayrılması"], ["leak", "kaçak"],
      ["loose", "gevşek"], ["worn", "aşınmış"], ["burnt", "yanık"], ["frayed", "tiftiklenmiş (kablo)"], ["out of limits", "limit dışı"]],
    "Parça ve donanım": [
      ["fastener", "bağlayıcı"], ["rivet", "perçin"], ["bolt / nut", "cıvata / somun"], ["washer", "pul, rondela"], ["cotter pin", "kopilya"],
      ["gasket / seal", "conta / keçe"], ["bearing", "rulman, yatak"], ["bracket", "braket"], ["duct", "hava kanalı"], ["hose", "hortum"],
      ["harness", "kablo demeti"], ["circuit breaker", "devre kesici"], ["actuator", "hareket ettirici"], ["sensor / probe", "sensör / prob"]],
    "Doküman ve işlem": [
      ["AMM", "Aircraft Maintenance Manual: bakım el kitabı"], ["SRM", "Structural Repair Manual: yapısal onarım el kitabı"],
      ["FIM", "Fault Isolation Manual: arıza izolasyon el kitabı"], ["IPC", "Illustrated Parts Catalog: resimli parça kataloğu"],
      ["MEL", "Minimum Equipment List: asgari teçhizat listesi"], ["AD", "Airworthiness Directive: uçuşa elverişlilik direktifi"],
      ["SB", "Service Bulletin: servis bülteni"], ["LRU", "Line Replaceable Unit: hatta değiştirilebilen ünite"],
      ["BITE", "Built-In Test Equipment: dahili test sistemi"], ["CRS", "Certificate of Release to Service: hizmete verme sertifikası"]],
    "Uyarı seviyeleri": [
      ["WARNING", "kişiye yaralanma ya da ölüm riski"], ["CAUTION", "uçağa ya da ekipmana hasar riski"], ["NOTE", "işi kolaylaştıran ek bilgi"],
      ["make sure", "emin ol"], ["do not", "yapma"], ["before / after", "önce / sonra"]]
  };
  const ATA = [
    ["21", "Air Conditioning", "The pack outlet temperature is high. Inspect the ram air duct for blockage.", "Pack çıkış sıcaklığı yüksek. Ram air kanalında tıkanma olup olmadığını muayene et."],
    ["24", "Electrical Power", "Open the circuit breaker and attach a safety tag.", "Devre kesiciyi aç ve emniyet etiketi tak."],
    ["27", "Flight Controls", "Install the ground lock before you work near the control surface.", "Kumanda yüzeyi yakınında çalışmadan önce yer kilidini tak."],
    ["28", "Fuel", "Bond the fuel truck to the aircraft before refuelling.", "Yakıt ikmalinden önce tankeri uçakla elektriksel olarak bağla."],
    ["29", "Hydraulic Power", "Depressurize the system and check the fittings for leaks.", "Sistemin basıncını boşalt ve rakorlarda kaçak kontrolü yap."],
    ["32", "Landing Gear", "Make sure the landing gear safety pins are installed.", "İniş takımı emniyet pimlerinin takılı olduğundan emin ol."],
    ["34", "Navigation", "Do not apply pressure to the pitot probe while the heater is hot.", "Isıtıcı sıcakken pitot proba dokunup bastırma."],
    ["49", "Airborne Auxiliary Power", "Let the APU cool down before you open the cowl doors.", "Kaporta kapaklarını açmadan önce APU'nun soğumasını bekle."],
    ["52", "Doors", "Check the door seal for cuts and wear.", "Kapı contasında kesik ve aşınma kontrolü yap."],
    ["72", "Engine", "Record all fan blade nicks and compare them with the AMM limits.", "Fan palindeki tüm çentikleri kaydet ve AMM limitleriyle karşılaştır."]
  ];
  const READINGS = [
    { title: "Hydraulic leak (ATA 29)", text: "During the daily check, a technician finds hydraulic fluid below the left main landing gear.\nShe cleans the area and pressurizes the system. A fitting on the brake line leaks one drop every five seconds.\nShe checks the AMM leak limits. The leak is out of limits, so she records the defect in the technical log and replaces the seal.",
      q: [["Where is the fluid found?", ["Below the left main landing gear", "Below the right engine", "In the cargo compartment"]],
        ["What does she check before deciding?", ["The AMM leak limits", "The weather report", "The passenger list"]],
        ["What does she do about the leak?", ["Records it and replaces the seal", "Ignores it until the next check", "Adds fluid and releases the aircraft"]]] },
    { title: "Intermittent fault (ATA 34)", text: "The crew reports that one airspeed indication was unreliable during climb.\nThe technician follows the FIM. He reads the BITE history, then inspects the pitot probe and its drain hole.\nHe finds the drain hole blocked. After cleaning it as the AMM describes, he performs a leak test of the pitot system.",
      q: [["When was the indication unreliable?", ["During climb", "During pushback", "After landing"]],
        ["Which manual guides the fault isolation?", ["FIM", "IPC", "SRM"]],
        ["What is done after cleaning?", ["A leak test of the pitot system", "An engine run only", "Nothing"]]] }
  ];
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const button = (text, onclick, cls = "btn") => { const b = el("button", cls, text); b.type = "button"; b.onclick = onclick; return b; };
  const mix = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const ALL = () => Object.values(GROUPS).flat();

  function terms(box) {
    const search = el("input"); search.type = "search"; search.placeholder = "Terim ara (ör. leak, sökmek)"; search.setAttribute("aria-label", "Terim ara");
    const list = el("div");
    const draw = () => {
      const q = search.value.trim().toLocaleLowerCase("tr-TR"), low = (s) => [s.toLowerCase(), s.toLocaleLowerCase("tr-TR")];
      list.replaceChildren();
      for (const [name, rows] of Object.entries(GROUPS)) {
        const hit = rows.filter(([en, tr]) => !q || [...low(en), ...low(tr)].some((s) => s.includes(q)));
        if (!hit.length) continue;
        list.append(el("h3", "", name));
        for (const [en, tr] of hit) { const r = el("div", "te-term"); r.append(el("b", "", en), el("span", "", tr)); list.append(r); }
      }
      if (!list.children.length) list.append(el("p", "hint", "Eşleşen terim yok."));
    };
    search.oninput = draw; draw(); box.append(search, list);
  }
  function ata(box) {
    for (const [code, name, en, tr] of ATA) {
      const r = el("div", "te-term"); r.append(el("b", "", `ATA ${code} · ${name}`), el("span", "", en), el("small", "", tr)); box.append(r);
    }
  }
  function reading(box) {
    for (const item of READINGS) {
      const card = el("div", "te-term");
      card.append(el("h3", "", item.title), el("p", "te-read", item.text));
      for (const [question, options] of item.q) {
        card.append(el("b", "", question));
        const result = el("small");
        for (const option of mix(options)) card.append(button(option, (e) => {
          const ok = option === options[0];
          e.currentTarget.style.borderColor = ok ? "var(--ok)" : "var(--warn)";
          result.textContent = ok ? "Doğru ✓" : "Tekrar dene. Cevap metinde.";
        }, "opt"));
        card.append(result);
      }
      box.append(card);
    }
  }
  function cards(box) {
    const deck = mix(ALL()); let i = 0, back = false;
    const count = el("p", "hint"), card = button("", () => { back = !back; draw(); }, "te-flash");
    const row = el("div", "te-row");
    const move = (step) => { i = (i + step + deck.length) % deck.length; back = false; draw(); };
    const draw = () => {
      count.textContent = `Kart ${i + 1} / ${deck.length} · çevirmek için dokun`;
      card.replaceChildren(el("b", "", back ? deck[i][1] : deck[i][0]), el("small", "hint", back ? "Türkçe" : "English"));
    };
    row.append(button("← Önceki", () => move(-1), "btn secondary"), button("Sonraki →", () => move(1)));
    draw(); box.append(count, card, row);
  }
  function test(box) {
    const all = ALL(), questions = mix(all).slice(0, 10); let i = 0, score = 0;
    const area = el("div"); box.append(area);
    const draw = () => {
      if (i === questions.length) {
        area.replaceChildren(el("h3", "", `Sonuç: ${score} / ${questions.length}`), button("Yeni test", () => { area.remove(); test(box); }));
        return;
      }
      const [en, tr] = questions[i];
      const options = mix([tr, ...mix(all.filter((x) => x[1] !== tr)).slice(0, 3).map((x) => x[1])]);
      const next = button(i === questions.length - 1 ? "Sonucu gör" : "Sonraki soru →", () => { i++; draw(); }); next.hidden = true;
      const buttons = options.map((option) => button(option, () => {
        buttons.forEach((b) => { b.disabled = true; if (b.textContent === tr) b.style.borderColor = "var(--ok)"; });
        if (option === tr) score++; else buttons[options.indexOf(option)].style.borderColor = "var(--warn)";
        next.hidden = false;
      }, "opt"));
      area.replaceChildren(el("p", "hint", `Soru ${i + 1} / ${questions.length}`), el("h3", "", `"${en}" ne demek?`), ...buttons, next);
    };
    draw();
  }

  window.amTechEnglish = function (root, back) {
    const card = el("div", "card");
    const top = button("← Akademi", back, "btn secondary"); top.id = "geri";
    const tabs = el("div", "tabs"), box = el("div"); box.style.marginTop = "12px";
    const views = [["Terimler", terms], ["ATA örnekleri", ata], ["Okuma", reading], ["Kartlar", cards], ["Test", test]];
    const open = (n) => {
      [...tabs.children].forEach((t, k) => t.classList.toggle("active", k === n));
      box.replaceChildren(); views[n][1](box);
    };
    views.forEach(([name], n) => tabs.append(button(name, () => open(n), "tab")));
    card.append(top, el("h3", "", "Teknik İngilizce · Aviation Technical English"),
      el("p", "hint", "EASA Part-66 B1/B2 çalışmalarına destek içerik. Bakımda onaylı AMM/SRM/FIM esastır."), tabs, box);
    root.replaceChildren(card);
    open(0);
  };
})();
