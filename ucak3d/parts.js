// Bilgi kartı verileri. Her parçanın kartı ve kamera bakış yönü (sol taraf için).
export const PARTS = {
  fuselage: { title: "Gövde (Fuselage)", code: "53", ata: "ATA 53", view: [1, 0.35, 0.45], items: [
    ["Görevi", "Kokpit, kabin ve kargo bölümlerini taşır; kanat ve kuyruğu birbirine bağlar."],
    ["Yapı", "Kaplama (skin), çerçeveler (frames), stringer'lar ve basınç bölmelerinden (bulkhead) oluşan yarı monokok yapı. Uçuşta basınçlandırılır."],
    ["Bakımda", "Korozyon, çatlak, ezik (dent) ve perçin hasarı; kapı çerçevesi köşeleri ve alt gövde. Hasar limitleri SRM'den okunur."],
  ] },
  engine: { title: "Motor (CFM56-7B)", code: "72", ata: "ATA 71–80", view: [0.55, 0.12, 1], items: [
    ["Görevi", "İtki üretir; ayrıca elektrik, hidrolik ve bleed havası sistemlerini besler."],
    ["Yapı", "İki şaftlı, yüksek bypass turbofan. 61 inç fan, 3 kademe LPC, 9 kademe HPC, 1 kademe HPT, 4 kademe LPT."],
    ["Değerler", "Varyanta göre 19.500–27.300 lb itki, 5,1–5,5 bypass oranı."],
    ["ATA dağılımı", "71 Power Plant, 72 Engine, 73 Fuel and Control, 74 Ignition, 75 Air, 76 Engine Controls, 77 Indicating, 78 Exhaust, 79 Oil, 80 Starting."],
    ["Bakımda", "Fan pallerinde FOD, yağ seviyesi ve sızıntı, chip detector, boroskop kontrolü."],
  ] },
  nacelle: { title: "Motor kaportası (Nacelle)", code: "71", ata: "ATA 71 · 78", view: [1, 0.05, 0.75], items: [
    ["Görevi", "Havayı fana düzgün yönlendirir, motoru ve aksesuarlarını korur, gürültüyü azaltır."],
    ["Yapı", "Hava alığı (inlet cowl), fan kaportaları, thrust reverser ve egzoz. 737'nin alt kısmı yere yakınlık nedeniyle yassıdır."],
    ["Bakımda", "Fan cowl mandallarının kapalı ve kilitli olduğu, inlet dudağında ezik, akustik panellerde hasar, reverser kilitleri."],
  ] },
  gearN: { title: "Burun iniş takımı (Nose Landing Gear)", code: "32", ata: "ATA 32", view: [1, 0.05, 0.55], items: [
    ["Görevi", "Uçağın ön kısmını taşır ve yerde yönlendirmeyi sağlar."],
    ["Yapı", "Çift tekerlekli, yönlendirilebilir tek dikme; öne doğru katlanır."],
    ["Hidrolik", "Açma-kapama ve nose wheel steering normalde A sistemi; steering için alternatif B sistemi."],
    ["Bakımda", "Lastik basıncı ve aşınması, amortisör (strut) uzaması, sızıntı, steering elemanları, towing sonrası hasar."],
  ] },
  gearM: { title: "Ana iniş takımı (Main Landing Gear)", code: "32", ata: "ATA 32", view: [1, -0.05, -0.55], items: [
    ["Görevi", "İnişte darbeyi emer, uçağın ağırlığının büyük bölümünü taşır ve frenlemeyi yapar."],
    ["Yapı", "Her tarafta çift tekerlekli dikme. Tam kapak yoktur; lastiğin dış yüzü kapanınca gövde altının parçası olur."],
    ["Hidrolik", "Açma-kapama A sistemi. Normal fren B, alternatif fren A sistemi; autobrake yalnız normal frende çalışır. Anti-skid ikisinde de vardır."],
    ["Acil durum", "Manuel (mekanik) indirme sistemi bulunur."],
    ["Bakımda", "Fren aşınma pimleri, lastik kesikleri, strut uzaması, hidrolik sızıntı, iniş takımı pimleri."],
  ] },
  wing: { title: "Kanat ve yakıt tankları", code: "57", ata: "ATA 57 · 28", view: [0.45, 1, 0.25], items: [
    ["Görevi", "Taşıma kuvvetini üretir, motorları, ana iniş takımını ve yakıtı taşır."],
    ["Yapı", "Spar, rib ve kaplama panelleri. Wet wing: yapının içi doğrudan yakıt tankıdır."],
    ["Yakıt", "Her kanatta bir ana tank, gövde altındaki kanat kutusunda merkez tank. Toplam yaklaşık 26.000 litre (20.894 kg)."],
    ["Bakımda", "Yakıt kaçağı izleri, yıldırım çarpması, erişim panelleri, static discharger'lar. Tanka girişte yakıt tankı güvenlik prosedürü uygulanır."],
  ] },
  winglet: { title: "Blended Winglet", code: "57", ata: "ATA 57", view: [1, 0.3, -0.35], items: [
    ["Görevi", "Kanat ucu girdabını zayıflatarak indüklenmiş sürüklemeyi azaltır."],
    ["Kazanç", "737-800'de görev yakıtında yaklaşık %4 tasarruf ve menzil artışı."],
    ["Bakımda", "Bağlantı bölgesi, boya ve kompozit hasarı, seyrüsefer ışıkları, yer araçlarının çarpma izleri."],
  ] },
  flap: { title: "Flap", code: "27", ata: "ATA 27 · 57", view: [0.3, 0.75, -1], items: [
    ["Görevi", "Kalkış ve inişte kanat alanını ve kamburluğunu artırıp düşük hızda taşıma sağlar."],
    ["Yapı", "Motorun içinde ve dışında çift yarıklı (double slotted) firar kenarı flapları."],
    ["Güç", "Normalde B hidrolik; yedek olarak elektrik motoru."],
    ["Bakımda", "Flap track ve fairing'ler, vidalı mil (jackscrew) yağlaması, asimetri ve boşluk kontrolü."],
  ] },
  slat: { title: "Slat", code: "27", ata: "ATA 27 · 57", view: [0.3, 0.75, 1], items: [
    ["Görevi", "Hücum kenarında yarık açarak yüksek hücum açısında akışın kopmasını geciktirir."],
    ["Yapı", "Her kanatta 4 slat, motorun dış tarafında."],
    ["Güç", "Normalde B hidrolik; yedek olarak standby sistemi."],
    ["Bakımda", "Track ve actuator'lar, hücum kenarında ezik ve erozyon, kapanma boşlukları."],
  ] },
  krueger: { title: "Krueger flap", code: "27", ata: "ATA 27 · 57", view: [0.55, 0.8, 1], items: [
    ["Görevi", "Kanat kökünde düşük hız taşımasını artırır."],
    ["Yapı", "Her kanatta 2 adet, motorun iç tarafında. Slatlarla birlikte çalışır; ara konumu yoktur."],
    ["Bakımda", "Menteşe ve actuator'lar, yuvada yabancı madde, panel hasarı."],
  ] },
  aileron: { title: "Aileron (kanatçık)", code: "27", ata: "ATA 27 · 57", view: [0.35, 0.85, -1], items: [
    ["Görevi", "Uçağın yatış (roll) hareketini kontrol eder; iki kanatta zıt yönde çalışır."],
    ["Güç", "A ve B hidrolik. İkisi de kaybolursa kokpitten mekanik olarak (manual reversion), daha ağır kuvvetle kumanda edilir."],
    ["Bakımda", "Menteşe boşluğu, balance tab, PCU sızıntısı, static discharger'lar."],
  ] },
  stab: { title: "Yatay stabilizer", code: "55", ata: "ATA 55 · 27", view: [0.45, 0.9, -0.45], items: [
    ["Görevi", "Yunuslama (pitch) dengesini sağlar; tüm yüzeyin açısı değişerek trim yapar."],
    ["Trim", "Elektrik motoruyla (trim düğmeleri veya otopilot) ya da kokpitteki trim tekerleğinden kabloyla."],
    ["Bakımda", "Jackscrew durumu ve yağlaması, hücum kenarı hasarı, kuş çarpması."],
  ] },
  elevator: { title: "Elevator", code: "27", ata: "ATA 27 · 55", view: [0.35, 0.75, -1], items: [
    ["Görevi", "Burnu yukarı veya aşağı hareket ettirir (pitch kontrolü)."],
    ["Güç", "A ve B hidrolik; ikisi de kaybolursa levyeden mekanik kumanda."],
    ["Bakımda", "Menteşeler, balance tab boşluğu, PCU sızıntısı, static discharger'lar."],
  ] },
  fin: { title: "Dikey stabilizer", code: "55", ata: "ATA 55", view: [1, 0.15, -0.1], items: [
    ["Görevi", "Yön (yaw) kararlılığını sağlar ve rudder'ı taşır."],
    ["Yapı", "Spar, rib ve kaplamadan oluşur; hücum kenarı gövdeye dorsal fin ile bağlanır."],
    ["Bakımda", "Hücum kenarında kuş çarpması, yıldırım izi, bağlantı ve erişim panelleri."],
  ] },
  rudder: { title: "Rudder", code: "27", ata: "ATA 27 · 55", view: [0.8, 0.2, -0.75], items: [
    ["Görevi", "Sapma (yaw) kontrolü; tek motor arızasında asimetrik itkiyi dengeler."],
    ["Güç", "A ve B hidrolik, yedek standby rudder PCU. Üzerinde tab yoktur."],
    ["İlgili sistem", "Yaw damper dutch roll'u sönümler."],
    ["Bakımda", "Menteşe boşluğu, PCU ve sızıntı, kompozit hasarı."],
  ] },
  winCabin: { title: "Kabin pencereleri (Cabin Windows)", code: "56", ata: "ATA 56", view: [1, 0.15, 0.1], items: [
    ["Yapı", "Üç katmanlı; orta ve dış katman yapısal yük taşır."],
    ["Bakımda", "Çizik ve craze (ince çatlak ağı), katmanlar arasında buğu, conta."],
  ] },
  winCockpit: { title: "Kokpit camları (Cockpit Windows)", code: "56", ata: "ATA 56", view: [0.5, 0.35, 1], items: [
    ["Yapı", "6 cam; ortadan itibaren sağda ve solda 1, 2, 3 numaralı."],
    ["Isıtma", "1 ve 2 numaralı camlar anti-ice için elektrikle ısıtılır."],
    ["Acil durum", "2 numaralı camlar içeriden açılır; dışarıdan yalnız sağdaki (2R) açılır."],
    ["Bakımda", "Çatlak, delaminasyon, ısıtma arızası (arcing), conta durumu."],
  ] },
  doorPax: { title: "Yolcu (entry) kapısı", code: "52", ata: "ATA 52", view: [1, 0.12, 0.2], items: [
    ["Yeri", "Sol tarafta, önde ve arkada."],
    ["Yapı", "Basınçla yerine oturan plug-type kapı; her birinde kaçış kaydırağı (slide) vardır."],
    ["Bakımda", "Conta, menteşe ve kilit mekanizması, slide şişe basıncı."],
  ] },
  doorService: { title: "Servis kapısı (Service Door)", code: "52", ata: "ATA 52", view: [1, 0.12, 0.2], items: [
    ["Yeri", "Sağ tarafta, önde ve arkada; ikram ve servis için kullanılır, acil çıkıştır."],
    ["Yapı", "Yolcu kapıları gibi plug-type ve slide'lı."],
    ["Bakımda", "Servis aracı çarpma hasarı, conta, kilit, slide basıncı."],
  ] },
  doorExit: { title: "Kanat üstü acil çıkış (Overwing Emergency Exit)", code: "52", ata: "ATA 52", view: [1, 0.85, 0.2], items: [
    ["Yeri", "Her tarafta 2, toplam 4."],
    ["Yapı", "Yukarı doğru açılan hatch. Flight lock; uçuşta, kalkış güç ayarında, motor çalışırken veya 4 ana kapıdan 3'ü kapalıyken otomatik kilitler."],
    ["Bakımda", "Flight lock testi, conta, kol kapağı, açma mekanizması."],
  ] },
  doorCargo: { title: "Kargo kapısı (Cargo Door)", code: "52", ata: "ATA 52", view: [1, -0.12, 0.25], items: [
    ["Yeri", "Sağ tarafta; FWD ve AFT olmak üzere iki adet."],
    ["İkaz", "Kapalı değilse FWD CARGO veya AFT CARGO ışığı yanar."],
    ["Bakımda", "Kapı çerçevesinde yükleme aracı hasarı, conta, kilit ve sensörler."],
  ] },
};

// Kapılar: [kimlik, tip, taraf(+1 sol), z0, z1, y0, y1] — model koordinatı, burun +Z
export const DOORS = [
  ["L1", "doorPax", 1, 8.05, 8.55, -1.85, -0.85], ["R1", "doorService", -1, 8.05, 8.55, -1.85, -0.85],
  ["L2", "doorPax", 1, -6.99, -6.58, -1.84, -0.9], ["R2", "doorService", -1, -6.99, -6.58, -1.84, -0.9],
  ["ExL1", "doorExit", 1, 1.28, 1.66, -1.5, -0.88], ["ExL2", "doorExit", 1, 0.72, 1.1, -1.5, -0.88],
  ["ExR1", "doorExit", -1, 1.28, 1.66, -1.5, -0.88], ["ExR2", "doorExit", -1, 0.72, 1.1, -1.5, -0.88],
  ["CF", "doorCargo", -1, 5.87, 6.57, -2.68, -2.14], ["CA", "doorCargo", -1, -4.98, -4.26, -2.56, -2.0]
];
