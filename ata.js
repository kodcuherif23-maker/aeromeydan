/* AeroMeydan - ATA Chapter listesi (kaynak dosya)
 * Gruplar ve bölüm adları kullanıcının verdiği ATA listesine göre. "Unlabeled" bölümler çıkarıldı.
 * Türkçe karşılıklar mesleki teknik dile göre yazıldı; yayından önce teknisyen onayı önerilir.
 */
(function () {
  var GROUPS = [
    { id: "gen", title: "GENERAL", range: "00 – 18", items: [
      ["00", "Introduction", "Giriş"],
      ["01", "Maintenance Policy", "Bakım Politikası"],
      ["02", "Operations", "Operasyonlar"],
      ["03", "Support Equipment", "Destek Ekipmanı"],
      ["04", "Airworthiness Limitations", "Uçuşa Elverişlilik Sınırlamaları"],
      ["05", "Time Limits/Maintenance Checks", "Zaman Limitleri / Bakım Kontrolleri"],
      ["06", "Dimensions and Areas", "Boyutlar ve Alanlar"],
      ["07", "Lifting and Shoring", "Kaldırma ve Destekleme"],
      ["08", "Leveling and Weighing", "Seviyelendirme ve Tartma"],
      ["09", "Towing and Taxiing", "Çekme ve Taksi"],
      ["10", "Parking, Mooring, Storage", "Park Etme, Bağlama, Depolama"],
      ["11", "Placards and Markings", "Levha ve İşaretlemeler"],
      ["12", "Servicing – Routine Maintenance", "Servis – Rutin Bakım"],
      ["16", "Doors", "Kapılar"],
      ["17", "Flight Deck / Crew Compartment", "Uçuş Güvertesi / Mürettebat Kabini"],
      ["18", "Vibration and Noise Analysis", "Titreşim ve Gürültü Analizi"]
    ]},
    { id: "air", title: "AIRFRAME SYSTEMS", range: "20 – 50", items: [
      ["20", "Standard Practices (Airframe)", "Standart Uygulamalar (Gövde)"],
      ["21", "Air Conditioning", "Klima (Hava Koşullandırma)"],
      ["22", "Auto Flight", "Otomatik Uçuş"],
      ["23", "Communications", "Haberleşme"],
      ["24", "Electrical Power", "Elektrik Gücü"],
      ["25", "Equipment / Furnishings", "Ekipman ve Donanım"],
      ["26", "Fire Protection", "Yangından Korunma"],
      ["27", "Flight Controls", "Uçuş Kontrolleri"],
      ["28", "Fuel System", "Yakıt Sistemi"],
      ["29", "Hydraulic Power", ""],
      ["30", "Ice and Rain Protection", "Buz ve Yağmur Koruma"],
      ["31", "Indicating and Recording Systems", "Gösterge ve Kayıt Sistemleri"],
      ["32", "Landing Gear", "İniş Takımı"],
      ["33", "Lights", "Aydınlatma"],
      ["34", "Navigation", "Seyrüsefer"],
      ["35", "Oxygen System", ""],
      ["36", "Pneumatic System", ""],
      ["37", "Vacuum System", ""],
      ["38", "Water / Waste System", "Su ve Atık Sistemi"],
      ["39", "Electrical – Static Protection", "Elektrik – Statik Koruma"],
      ["41", "Water Ballast", "Su Balastı"],
      ["42", "Integrated Modular Avionics", "Entegre Modüler Aviyonik"],
      ["44", "Cabin Systems", "Kabin Sistemleri"],
      ["45", "Central Maintenance System", "Merkezi Bakım Sistemi"],
      ["46", "Information Systems", "Bilgi Sistemleri"],
      ["47", "Inert Gas Systems", "Atıl Gaz Sistemleri"],
      ["49", "Airborne Auxiliary Power (APU)", "Havada Yardımcı Güç (APU)"],
      ["50", "Cargo and Accessory Compartments", "Kargo ve Aksesuar Bölmeleri"]
    ]},
    { id: "str", title: "STRUCTURES", range: "51 – 57", items: [
      ["51", "Standard Practices (Structures)", "Standart Uygulamalar (Yapılar)"],
      ["52", "Doors", "Kapılar"],
      ["53", "Fuselage", "Gövde"],
      ["54", "Nacelles / Pylons", ""],
      ["55", "Stabilizers", ""],
      ["56", "Windows", "Pencereler"],
      ["57", "Wings", "Kanatlar"]
    ]},
    { id: "prp", title: "PROPULSION", range: "60 – 83", items: [
      ["60", "Standard Practices (Propellers/Rotor)", "Standart Uygulamalar (Pervane / Rotor)"],
      ["61", "Propellers / Propulsion", "Pervaneler / İtki"],
      ["62", "Main Rotors", "Ana Rotorlar"],
      ["63", "Rotor Drives", "Rotor Tahrikleri"],
      ["64", "Tail Rotors", "Kuyruk Rotorları"],
      ["65", "Tail Rotor Drive", "Kuyruk Rotor Tahriki"],
      ["66", "Folding Blades / Pylons", "Katlanır Kanatlar / Pilonlar"],
      ["67", "Rotors Flight Controls", "Rotor Uçuş Kontrolleri"],
      ["70", "Standard Practices (Engines)", "Standart Uygulamalar (Motor)"],
      ["71", "Powerplant", "Güç Ünitesi"],
      ["72", "Engine – Turbine / Turboprop / Turbofan", "Motor – Türbin / Turboprop / Turbofan"],
      ["73", "Engine Fuel and Control", "Motor Yakıt ve Kontrol"],
      ["74", "Ignition System", "Ateşleme Sistemi"],
      ["75", "Air System", "Hava Sistemi"],
      ["76", "Engine Controls", "Motor Kontrolleri"],
      ["77", "Engine Indicating", "Motor Göstergeleri"],
      ["78", "Exhaust System", ""],
      ["79", "Oil System", "Yağ Sistemi"],
      ["80", "Starting System", "Çalıştırma Sistemi"],
      ["81", "Turbine Engine Air", "Türbin Motor Havası"],
      ["82", "Water Injection", "Su Enjeksiyonu"],
      ["83", "Accessory Gearboxes", "Aksesuar Redüktörleri"]
    ]}
  ];

  var CHAPTERS = [];
  GROUPS.forEach(function (g) {
    g.items.forEach(function (it) {
      CHAPTERS.push({ code: it[0], en: it[1], tr: it[2], group: g.id, groupTitle: g.title, range: g.range });
    });
  });

  function norm(s) { return String(s).replace(/İ/g, "i").replace(/I/g, "ı").toLowerCase(); }

  window.AeroMeydanATA = {
    groups: function () { return GROUPS.map(function (g) { return { id: g.id, title: g.title, range: g.range }; }); },
    all: function () { return CHAPTERS.slice(); },
    search: function (q) {
      q = String(q || "").trim().toLowerCase();
      var qn = norm(q);
      if (!q) return CHAPTERS.slice();
      return CHAPTERS.filter(function (c) {
        return c.code.indexOf(q) === 0 ||
          (c.en.toLowerCase().indexOf(q) !== -1 || norm(c.en).indexOf(qn) !== -1) ||
          (c.tr.toLowerCase().indexOf(q) !== -1 || norm(c.tr).indexOf(qn) !== -1);
      });
    },
    get: function (code) {
      for (var i = 0; i < CHAPTERS.length; i++) if (CHAPTERS[i].code === String(code)) return CHAPTERS[i];
      return null;
    },
    count: function () { return CHAPTERS.length; }
  };
})();
