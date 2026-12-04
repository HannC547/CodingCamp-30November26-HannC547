/* =====================================================
   HELPER
   ===================================================== */
const $ = (id) => document.getElementById(id);

function load(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : JSON.parse(v);
  } catch (e) { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch (e) { return false; }
}
// gambar kotak 1 pixel (dasar semua pixel art)
function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}
function mulberry32(a) { // angka acak yang konsisten
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const mv = calm ? 0 : 1; // 0 = animasi dimatikan

/* =====================================================
   LIGHT / DARK MODE
   ===================================================== */
let isDark = load("dark", window.matchMedia("(prefers-color-scheme: dark)").matches);
function applyTheme() {
  document.body.classList.toggle("dark", isDark);
  $("theme-toggle").textContent = isDark ? "MODE TERANG" : "MODE GELAP";
}
$("theme-toggle").addEventListener("click", () => {
  isDark = !isDark;
  save("dark", isDark);
  applyTheme();
});
applyTheme();

/* =====================================================
   CUACA (Open-Meteo, tanpa API key)
   ===================================================== */
// Dipakai kalau izin lokasi ditolak. Ganti sesuai kotamu.
const DEFAULT_COORDS = { lat: -8.06, lon: 111.9 };
const LABEL = { clear: "Cerah", cloud: "Berawan", rain: "Hujan", storm: "Badai", fog: "Berkabut" };
const DEMO = ["clear", "cloud", "rain", "storm", "fog"];

let weather = { type: "clear", temp: null, isDay: new Date().getHours() >= 6 && new Date().getHours() < 18, status: "loading" };
let weatherDemo = -1; // -1 = pakai data asli, 0..4 = mode coba (klik badge cuaca)

function currentWeather() {
  if (weatherDemo >= 0) return { type: DEMO[weatherDemo], temp: weather.temp, isDay: weather.isDay, status: "demo" };
  return weather;
}
function codeToType(c) {
  if (c <= 1) return "clear";
  if (c <= 3) return "cloud";
  if (c === 45 || c === 48) return "fog";
  if (c >= 95) return "storm";
  if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return "rain";
  return "cloud";
}

const wctx = $("w-icon").getContext("2d");
function drawIcon(type, isDay) {
  wctx.clearRect(0, 0, 16, 16);
  const cloud = (dy, c1, c2) => {
    rect(wctx, 4, 5 + dy, 9, 5, c1); rect(wctx, 3, 6 + dy, 11, 3, c1);
    rect(wctx, 6, 3 + dy, 5, 3, c1); rect(wctx, 4, 9 + dy, 9, 1, c2);
  };
  if (type === "clear" && isDay) {
    rect(wctx, 5, 5, 6, 6, "#ffd23f"); rect(wctx, 4, 6, 8, 4, "#ffd23f"); rect(wctx, 6, 4, 4, 8, "#ffd23f");
    [[7,1],[7,13],[1,7],[13,7],[3,3],[12,3],[3,12],[12,12]].forEach(([x, y]) => rect(wctx, x, y, 2, 2, "#ff9f1c"));
  } else if (type === "clear") {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const a = (x - 8) ** 2 + (y - 8) ** 2 <= 30;
      const b = (x - 10.5) ** 2 + (y - 6.5) ** 2 <= 20;
      if (a && !b) rect(wctx, x, y, 1, 1, "#f3f6c8");
    }
  } else if (type === "cloud") {
    cloud(2, "#ffffff", "#a9bfdc");
  } else if (type === "rain") {
    cloud(0, "#e8f0fb", "#9db4d6");
    [[5,11],[8,12],[11,11]].forEach(([x, y]) => rect(wctx, x, y, 1, 3, "#38bdf8"));
  } else if (type === "storm") {
    cloud(0, "#8d9bb5", "#66748f");
    rect(wctx, 8, 10, 2, 2, "#ffd23f"); rect(wctx, 7, 12, 2, 2, "#ffd23f"); rect(wctx, 8, 14, 1, 1, "#ffd23f");
  } else { // fog
    cloud(0, "#e8f0fb", "#9db4d6");
    rect(wctx, 2, 11, 9, 1, "#cbd5e1"); rect(wctx, 5, 13, 9, 1, "#cbd5e1");
  }
}
function renderWeather() {
  const w = currentWeather();
  drawIcon(w.type, w.isDay);
  $("w-temp").textContent = (w.temp === null ? "--" : w.temp) + "°C";
  let label = LABEL[w.type];
  if (w.status === "demo") label = "Demo: " + label;
  else if (w.status === "loading") label = "Memuat...";
  else if (w.status === "error") label = "Offline";
  $("w-label").textContent = label;
}
async function fetchWeather(lat, lon) {
  const url = "https://api.open-meteo.com/v1/forecast?latitude=" + lat + "&longitude=" + lon +
    "&current=temperature_2m,weather_code,is_day&timezone=auto";
  try {
    const r = await fetch(url);
    const d = (await r.json()).current;
    weather = { type: codeToType(d.weather_code), temp: Math.round(d.temperature_2m), isDay: d.is_day === 1, status: "ok" };
  } catch (e) {
    weather.status = "error";
  }
  renderWeather();
}
function startWeather() {
  let coords = DEFAULT_COORDS;
  const go = () => { fetchWeather(coords.lat, coords.lon); setInterval(() => fetchWeather(coords.lat, coords.lon), 15 * 60 * 1000); };
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (p) => { coords = { lat: p.coords.latitude, lon: p.coords.longitude }; go(); },
      () => go(),
      { timeout: 6000 }
    );
  } else go();
}
function cycleWeather() {
  weatherDemo = weatherDemo >= DEMO.length - 1 ? -1 : weatherDemo + 1;
  renderWeather();
}
$("weather").addEventListener("click", cycleWeather);
$("weather").addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cycleWeather(); } });
renderWeather();
startWeather();

/* =====================================================
   GREETING: jam, tanggal, sapaan, nama
   ===================================================== */
let userName = load("userName", "");

function getGreeting(hour) {
  if (hour < 11) return "Selamat pagi";
  if (hour < 15) return "Selamat siang";
  if (hour < 19) return "Selamat sore";
  return "Selamat malam";
}
function updateClock() {
  const now = new Date();
  const p = (n) => String(n).padStart(2, "0");
  $("clock").textContent = p(now.getHours()) + ":" + p(now.getMinutes()) + ":" + p(now.getSeconds());
  $("date").textContent = now.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  $("greeting").textContent = getGreeting(now.getHours()) + (userName ? ", " + userName : "");
}
$("name-input").value = userName;
function saveName() {
  userName = $("name-input").value.trim();
  save("userName", userName);
  updateClock();
}
$("name-save").addEventListener("click", saveName);
$("name-input").addEventListener("keydown", (e) => { if (e.key === "Enter") saveName(); });
updateClock();
setInterval(updateClock, 1000);

/* =====================================================
   SKYLINE KOTA (canvas pixel art, bergerak terus)
   ===================================================== */
const SKY_SCALE = 4;                 // 1 pixel gambar = 4 pixel layar
const hero = $("hero"), sky = $("sky"), sx = sky.getContext("2d");
let HW = 0, HH = 0, city = [], stars = [], clouds = [];

function buildSkyline() {
  const r = mulberry32(11);
  city = []; stars = [];
  for (let layer = 0; layer < 2; layer++) {         // 0 = belakang, 1 = depan
    let x = -4;
    while (x < HW) {
      const w = 9 + Math.floor(r() * 9);
      const lo = layer === 0 ? 0.30 : 0.16, hi = layer === 0 ? 0.64 : 0.46;
      const h = Math.floor(HH * (lo + r() * (hi - lo)));
      const cols = Math.floor((w - 2) / 3), rows = Math.floor((h - 3) / 4);
      const lit = [];
      for (let i = 0; i < cols * rows; i++) lit.push(r() < 0.45);
      city.push({ layer, x: Math.floor(x), w, h, cols, lit, antenna: layer === 0 && r() < 0.3 });
      x += w + (layer ? 2 : 0);
    }
  }
  for (let i = 0; i < 40; i++) stars.push({ x: Math.floor(r() * HW), y: Math.floor(r() * HH * 0.55), ph: r() * 6.28 });
}
function resizeSky() {
  HW = Math.ceil(hero.clientWidth / SKY_SCALE);
  HH = Math.ceil(hero.clientHeight / SKY_SCALE);
  sky.width = HW; sky.height = HH;
  sky.style.width = HW * SKY_SCALE + "px";
  sky.style.height = HH * SKY_SCALE + "px";
  buildSkyline();
  drawSky(0);
}
function updateClouds(dt) {
  const type = currentWeather().type;
  const want = type === "clear" ? 3 : type === "fog" ? 5 : 8;
  while (clouds.length < want) clouds.push({ x: Math.random() * HW, y: 3 + Math.random() * HH * 0.35, k: Math.random() < 0.5 ? 1 : 2, v: 2 + Math.random() * 4 });
  if (clouds.length > want) clouds.length = want;
  clouds.forEach((c) => { c.x += c.v * dt * mv; if (c.x > HW + 16 * c.k) c.x = -16 * c.k; });
}
function drawCloud(c, col) {
  const k = c.k, x = Math.round(c.x), y = Math.round(c.y);
  rect(sx, x + 3 * k, y, 6 * k, k, col);
  rect(sx, x + k, y + k, 11 * k, k, col);
  rect(sx, x, y + 2 * k, 14 * k, 2 * k, col);
}
function drawCar(x, y, w) {
  const o = isDark ? "#f472b6" : "#d62839", f = isDark ? "#0a1233" : "#ff6b6b";
  rect(sx, x, y, w, 6, o); rect(sx, x + 1, y + 1, w - 2, 4, f);
  for (let k = 0; k < 3; k++) rect(sx, x + 2 + k * 4, y + 1, 2, 2, isDark ? "#67e8f9" : "#d8f1ff");
  rect(sx, x + 2, y + 6, 2, 1, "#222"); rect(sx, x + w - 4, y + 6, 2, 1, "#222");
}

function drawSky(t) {
  const w = currentWeather();
  const heavy = w.type === "rain" || w.type === "storm";
  const base = HH - 3;
  sx.clearRect(0, 0, HW, HH);

  // bintang (mode gelap)
  if (isDark && !heavy) {
    stars.forEach((s) => {
      sx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.5 + s.ph));
      rect(sx, s.x, s.y, 1, 1, "#e0f2fe");
    });
    sx.globalAlpha = 1;
  }

  // matahari / bulan
  const cx = Math.round(HW * 0.87), cy = 24;
  if (isDark) {
    for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) {
      if (x * x + y * y <= 64 && (x - 4) ** 2 + (y + 3) ** 2 > 42) rect(sx, cx + x, cy + y, 1, 1, "#f3f6c8");
    }
  } else {
    const col = heavy ? "#d9c36a" : "#ffd23f";
    for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) if (x * x + y * y <= 36) rect(sx, cx + x, cy + y, 1, 1, col);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + t * 0.35;
      rect(sx, cx + Math.round(Math.cos(a) * 11) - 1, cy + Math.round(Math.sin(a) * 11) - 1, 2, 2, "#ffb703");
    }
  }

  // awan
  const cloudCol = heavy ? (isDark ? "rgba(60,78,140,.55)" : "#aebbd0") : (isDark ? "rgba(130,150,215,.35)" : "#ffffff");
  clouds.forEach((c) => drawCloud(c, cloudCol));

  // gedung
  const pal = isDark
    ? { 0: { o: "#1e40af", f: "#0a1233", off: "#0f1d52" }, 1: { o: "#38bdf8", f: "#060b22", off: "#0a1440" }, win: ["#67e8f9", "#fde68a"] }
    : { 0: { o: "#7aa6c8", f: "#9cc3df", off: "#86b0d0" }, 1: { o: "#2e5f88", f: "#4a7ca5", off: "#3d6b92" }, win: ["#fff2a8", "#fff2a8"] };
  city.forEach((b) => {
    const c = pal[b.layer], top = base - b.h;
    rect(sx, b.x, top, b.w, b.h, c.o);
    rect(sx, b.x + 1, top + 1, b.w - 2, b.h - 1, c.f);
    for (let i = 0; i < b.lit.length; i++) {
      const col = i % b.cols, row = Math.floor(i / b.cols);
      rect(sx, b.x + 2 + col * 3, top + 3 + row * 4, 2, 2, b.lit[i] ? pal.win[i % 2] : c.off);
    }
    if (b.antenna) {
      const ax = b.x + Math.floor(b.w / 2);
      rect(sx, ax, top - 5, 1, 5, c.o);
      if (Math.floor(t * 1.2) % 2 === 0) rect(sx, ax, top - 6, 1, 1, "#ff4d6d");
    }
  });

  // rel + kereta yang terus lewat
  rect(sx, 0, base, HW, 1, isDark ? "#38bdf8" : "#1d2b53");
  rect(sx, 0, base + 1, HW, 2, isDark ? "#0a1233" : "#33506f");
  const len = 3 * 15, tx = ((t * 16) % (HW + len + 10)) - len;
  for (let i = 0; i < 3; i++) drawCar(Math.floor(tx + i * 15), base - 6, 14);

  // kabut tipis (mode gelap / cuaca berkabut)
  if (isDark || w.type === "fog") {
    const a = w.type === "fog" ? 0.28 : 0.14;
    sx.fillStyle = isDark ? "rgba(150,190,255," + a + ")" : "rgba(255,255,255," + a + ")";
    for (let k = 0; k < 3; k++) for (let x = 0; x < HW; x++) {
      if ((x + k) % 2) continue;
      sx.fillRect(x, Math.round(HH * 0.5 + k * 7 + 3 * Math.sin(x * 0.07 + t * 0.5 + k * 2)), 1, 7 - k);
    }
  }
}
// jendela gedung berkedip pelan-pelan
setInterval(() => {
  if (calm || !city.length) return;
  for (let i = 0; i < 3; i++) {
    const b = city[Math.floor(Math.random() * city.length)];
    if (b.lit.length) { const j = Math.floor(Math.random() * b.lit.length); b.lit[j] = !b.lit[j]; }
  }
}, 700);

/* =====================================================
   FOCUS TIMER — JAM PASIR
   ===================================================== */
let focusMin = load("focusMinutes", 25);
let totalMs = focusMin * 60000;
let remainingMs = totalMs;
let endTs = null;                       // null = timer berhenti

function currentRemaining() { return endTs === null ? remainingMs : Math.max(0, endTs - Date.now()); }

function updateTimerUI() {
  let rem = currentRemaining();
  if (endTs !== null && rem <= 0) {       // waktu habis
    endTs = null; remainingMs = 0; rem = 0;
    $("timer-msg").textContent = "Waktu fokus selesai! Tekan Reset.";
  }
  const sec = Math.ceil(rem / 1000);
  $("timer").textContent = String(Math.floor(sec / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0");
  $("glass-wrap").classList.toggle("running", endTs !== null);
}
function startTimer() {
  if (endTs !== null) return;
  if (remainingMs <= 0) { $("timer-msg").textContent = "Tekan Reset dulu untuk mulai lagi."; return; }
  $("timer-msg").textContent = "";
  endTs = Date.now() + remainingMs;
}
function stopTimer() {
  if (endTs === null) return;
  remainingMs = currentRemaining();
  endTs = null;
}
// jam pasir dibalik, lalu pasir kembali penuh
let flipping = false;
function flipGlass(applyReset) {
  const el = $("glass-wrap");
  if (calm) { applyReset(); return; }
  if (flipping) return;
  flipping = true;
  const rot = (deg) => "perspective(400px) rotateX(" + deg + "deg)";
  el.style.transition = "transform .3s ease-in";
  el.style.transform = rot(90);
  setTimeout(() => {
    applyReset();
    el.style.transition = "none";
    el.style.transform = rot(-90);
    void el.offsetWidth;
    el.style.transition = "transform .35s ease-out";
    el.style.transform = rot(0);
    setTimeout(() => { flipping = false; el.style.transition = ""; el.style.transform = ""; }, 360);
  }, 300);
}
function resetTimer() {
  stopTimer();
  $("timer-msg").textContent = "";
  flipGlass(() => { remainingMs = totalMs; updateTimerUI(); });
}
$("start").addEventListener("click", startTimer);
$("stop").addEventListener("click", stopTimer);
$("reset").addEventListener("click", resetTimer);
$("minutes-input").value = focusMin;
$("minutes-save").addEventListener("click", () => {
  const v = parseInt($("minutes-input").value, 10);
  if (!v || v < 1 || v > 180) { $("timer-msg").textContent = "Isi 1 sampai 180 menit."; return; }
  focusMin = v; totalMs = v * 60000;
  save("focusMinutes", v);
  resetTimer();
});
setInterval(updateTimerUI, 200);
updateTimerUI();

// --- gambar jam pasir (28 x 46 pixel) ---
const gx = $("glass").getContext("2d");
const GCX = 14;
let glassFrame = 0;
function hwAt(y) {                      // setengah lebar bagian dalam kaca di baris y
  const r = y <= 21 ? y - 4 : y >= 24 ? 41 - y : 17;
  const t = r / 17;
  return 1 + Math.round(10 * Math.sqrt(1 - t * t));
}
const rowsTop = [], rowsBot = [];       // dari dasar tabung ke atas
for (let y = 21; y >= 4; y--) rowsTop.push({ y, hw: hwAt(y) });
for (let y = 41; y >= 24; y--) rowsBot.push({ y, hw: hwAt(y) });
const SAND_AREA = rowsTop.reduce((s, r) => s + 2 * r.hw, 0);

function fillSand(rows, amount) {       // mengembalikan baris teratas yang berpasir
  let topY = null;
  for (const r of rows) {
    const take = Math.min(2 * r.hw, amount);
    if (take <= 0) break;
    const x0 = GCX - Math.floor(take / 2);
    for (let i = 0; i < take; i++) rect(gx, x0 + i, r.y, 1, 1, (x0 + i + r.y) % 2 ? "#ffd166" : "#f0a93a");
    amount -= take; topY = r.y;
  }
  return topY;
}
function drawGlass() {
  glassFrame++;
  const p = 1 - currentRemaining() / totalMs;         // 0 = penuh di atas, 1 = habis
  const topAmt = Math.round(SAND_AREA * (1 - p));
  const tint = isDark ? "rgba(125,211,252,.14)" : "rgba(255,255,255,.55)";
  const edge = isDark ? "#7dd3fc" : "#3b6ea5";
  gx.clearRect(0, 0, 28, 46);

  for (let y = 4; y <= 41; y++) rect(gx, GCX - hwAt(y), y, 2 * hwAt(y), 1, tint);
  for (let y = 6; y <= 14; y++) rect(gx, GCX - hwAt(y) + 1, y, 1, 1, isDark ? "rgba(224,242,254,.35)" : "rgba(255,255,255,.9)");

  fillSand(rowsTop, topAmt);
  const surface = fillSand(rowsBot, SAND_AREA - topAmt);

  // aliran pasir
  if (endTs !== null && topAmt > 0) {
    const end = surface === null ? 42 : surface;
    for (let y = 22; y < end; y++) if ((y + glassFrame) % 3) rect(gx, 13, y, 2, 1, "#ffd166");
  }

  // garis kaca
  let prev = hwAt(4);
  for (let y = 4; y <= 41; y++) {
    const hw = hwAt(y), lo = Math.min(hw, prev), hi = Math.max(hw, prev);
    for (let x = GCX - hi - 1; x <= GCX - lo - 1; x++) rect(gx, x, y, 1, 1, edge);
    for (let x = GCX + lo; x <= GCX + hi; x++) rect(gx, x, y, 1, 1, edge);
    prev = hw;
  }

  // bingkai kayu
  rect(gx, 0, 0, 28, 1, "#b9803e"); rect(gx, 0, 1, 28, 2, "#7a4b22"); rect(gx, 0, 3, 28, 1, "#4a2c12");
  rect(gx, 0, 42, 28, 1, "#4a2c12"); rect(gx, 0, 43, 28, 2, "#7a4b22"); rect(gx, 0, 45, 28, 1, "#b9803e");
  rect(gx, 0, 4, 1, 38, "#7a4b22"); rect(gx, 27, 4, 1, 38, "#7a4b22");
}

/* =====================================================
   HUJAN DI KARTU TASKS (miring, pixel art)
   ===================================================== */
const RAIN_SCALE = 3;
const rainCard = $("tasks-card"), rainCanvas = $("rain"), rx = rainCanvas.getContext("2d");
let RW = 0, RH = 0, drops = [];

function rainLevel() {
  const t = currentWeather().type;
  return t === "storm" ? 2.2 : t === "rain" ? 1 : 0;
}
function resizeRain() {
  RW = Math.ceil(rainCard.clientWidth / RAIN_SCALE);
  RH = Math.ceil(rainCard.clientHeight / RAIN_SCALE);
  rainCanvas.width = RW; rainCanvas.height = RH;
  rainCanvas.style.width = RW * RAIN_SCALE + "px";
  rainCanvas.style.height = RH * RAIN_SCALE + "px";
  drops = [];
  const max = Math.floor(RW * RH / 110 * 2.2) + 1;
  for (let i = 0; i < max; i++) drops.push({ x: Math.random() * (RW + RH * 0.5) - RH * 0.5, y: Math.random() * RH, v: 1.6 + Math.random() * 1.2 });
}
function drawRain(step) {
  rx.clearRect(0, 0, RW, RH);
  const lvl = rainLevel();
  if (!lvl) return;
  const n = Math.min(drops.length, Math.floor(RW * RH / 110 * lvl));
  const c1 = isDark ? "#8be0ff" : "#2f6fe4", c2 = isDark ? "rgba(139,224,255,.45)" : "rgba(47,111,228,.4)";
  for (let i = 0; i < n; i++) {
    const d = drops[i];
    d.y += d.v * step * mv; d.x += d.v * 0.45 * step * mv;      // jatuh miring ke kanan-bawah
    if (d.y > RH + 2 || d.x > RW + 2) { d.y = -3 - Math.random() * 6; d.x = Math.random() * (RW + RH * 0.5) - RH * 0.5; }
    rect(rx, d.x, d.y, 1, 1, c1); rect(rx, d.x - 1, d.y - 1, 1, 1, c1); rect(rx, d.x - 2, d.y - 2, 1, 1, c2);
  }
}

/* =====================================================
   LOOP ANIMASI UTAMA
   ===================================================== */
let last = performance.now(), accSky = 0, accGlass = 0, accRain = 0;
function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  accSky += dt; accGlass += dt; accRain += dt;
  if (accSky >= 1 / 12) { updateClouds(accSky); drawSky(now / 1000 * mv); accSky = 0; }
  if (accGlass >= 1 / 12) { drawGlass(); accGlass = 0; }
  if (accRain >= 1 / 30) { drawRain(accRain * 30); accRain = 0; }
  requestAnimationFrame(loop);
}
new ResizeObserver(resizeSky).observe(hero);
new ResizeObserver(resizeRain).observe(rainCard);
resizeSky(); resizeRain();
requestAnimationFrame(loop);

/* =====================================================
   TO-DO LIST (tersimpan di Local Storage: "tasks")
   ===================================================== */
let tasks = load("tasks", []); // [{id, text, done}]

function renderTasks() {
  const list = $("task-list");
  list.innerHTML = "";
  if (!tasks.length) {
    const li = document.createElement("li");
    li.className = "empty"; li.textContent = "Belum ada tugas. Tulis satu di atas.";
    list.appendChild(li);
  }
  tasks.forEach((task) => {
    const li = document.createElement("li");
    if (task.done) li.className = "done";

    const check = document.createElement("input");
    check.type = "checkbox"; check.checked = task.done;
    check.setAttribute("aria-label", "Selesai");
    check.addEventListener("change", () => { task.done = check.checked; save("tasks", tasks); renderTasks(); });

    const text = document.createElement("span");
    text.className = "text"; text.textContent = task.text;

    const editBtn = document.createElement("button");
    editBtn.className = "btn small alt"; editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => editTask(li, task));

    const delBtn = document.createElement("button");
    delBtn.className = "btn small danger"; delBtn.textContent = "Delete";
    delBtn.addEventListener("click", () => {
      tasks = tasks.filter((t) => t.id !== task.id);
      save("tasks", tasks); renderTasks();
    });

    li.append(check, text, editBtn, delBtn);
    list.appendChild(li);
  });
}
function editTask(li, task) {
  li.innerHTML = "";
  const input = document.createElement("input");
  input.type = "text"; input.value = task.text;
  const saveBtn = document.createElement("button");
  saveBtn.className = "btn small"; saveBtn.textContent = "Save";
  const commit = () => {
    const v = input.value.trim();
    if (v) task.text = v;
    save("tasks", tasks); renderTasks();
  };
  saveBtn.addEventListener("click", commit);
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") commit(); });
  li.append(input, saveBtn);
  input.focus();
}
function addTask() {
  const v = $("task-input").value.trim();
  if (!v) return;
  tasks.push({ id: Date.now(), text: v, done: false });
  save("tasks", tasks);
  $("task-input").value = "";
  renderTasks();
}
$("task-add").addEventListener("click", addTask);
$("task-input").addEventListener("keydown", (e) => { if (e.key === "Enter") addTask(); });
renderTasks();

/* =====================================================
   QUICK LINKS (tersimpan di Local Storage: "links")
   ===================================================== */
const DEFAULT_LINKS = [
  { id: 1, name: "Google", url: "https://google.com/" },
  { id: 2, name: "Gmail", url: "https://mail.google.com/" },
  { id: 3, name: "Calendar", url: "https://calendar.google.com/" },
];
let links = load("links", null);
if (!Array.isArray(links)) {            // kunjungan pertama: simpan link bawaan ke Local Storage
  links = DEFAULT_LINKS;
  save("links", links);
}

function normalizeUrl(input) {
  let u = input.trim();
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(u)) u = "https://" + u;
  try {
    const url = new URL(u);
    const okProto = url.protocol === "http:" || url.protocol === "https:";
    const okHost = url.hostname.includes(".") || url.hostname === "localhost";
    return okProto && okHost ? url.href : null;
  } catch (e) { return null; }
}
function renderLinks() {
  const box = $("link-list");
  box.innerHTML = "";
  links.forEach((l) => {
    const item = document.createElement("div");
    item.className = "link-item";

    const a = document.createElement("a");
    a.href = l.url; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = l.name;

    const del = document.createElement("button");
    del.textContent = "X"; del.setAttribute("aria-label", "Hapus " + l.name);
    del.addEventListener("click", () => {
      links = links.filter((x) => x.id !== l.id);
      save("links", links); renderLinks();
    });

    item.append(a, del);
    box.appendChild(item);
  });
}
function addLink() {
  const name = $("link-name").value.trim();
  const url = normalizeUrl($("link-url").value);
  if (!name) { $("link-msg").textContent = "Isi nama link dulu."; return; }
  if (!url) { $("link-msg").textContent = "URL tidak valid. Contoh: github.com"; return; }
  links.push({ id: Date.now(), name, url });
  if (!save("links", links)) { $("link-msg").textContent = "Gagal menyimpan. Local Storage browser mati?"; return; }
  $("link-msg").textContent = "";
  $("link-name").value = ""; $("link-url").value = "";
  renderLinks();
}
$("link-add").addEventListener("click", addLink);
$("link-url").addEventListener("keydown", (e) => { if (e.key === "Enter") addLink(); });
renderLinks();
