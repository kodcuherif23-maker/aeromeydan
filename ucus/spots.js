// Spot defteri: yalnızca bu tarayıcıda saklanır (profil sayfası da aynı anahtarı okur)
const KEY = "aeromeydan_spots_v1";
let memory = [];
export const getSpots = () => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return memory; } };
function save(list) { memory = list; try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* yalnız bu oturum */ } }
export const addSpot = (s) => save([s, ...getSpots()].slice(0, 100));
export const removeSpot = (i) => save(getSpots().filter((_, j) => j !== i));
