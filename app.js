import { TARGET, QUARTS, BELLS, BEAT, MUSIC_1, SPECTRO, MUSIC_2 } from './timeline.js';
import { Sound } from './audio.js';

const $ = (id) => document.getElementById(id);
const GUARD = -90; // a rehearsal can never run into the real thing

// ---- time: a rehearsal just shifts the clock ----
let offset = 0;
const realT = () => (Date.now() - TARGET) / 1000;
const time = () => realT() + offset;

const startAt = new URLSearchParams(location.search).get('t'); // e.g. ?t=-60, for testing
if (startAt !== null && realT() < GUARD) offset = Number(startAt) - realT();

function jump(newOffset) {
  offset = newOffset;
  sound?.reset();
  rockets.length = sparks.length = 0;
  $('rehearsal').hidden = !offset;
}

// ---- the clock ----
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return parent.appendChild(e);
};
const polar = (r, deg) => [r * Math.sin(deg * Math.PI / 180), -r * Math.cos(deg * Math.PI / 180)];
const clock = $('clock');
clock.insertAdjacentHTML('beforeend', `<defs><radialGradient id="g" cx=".36" cy=".3" r=".8">
  <stop offset="0" stop-color="#f4f9c4"/><stop offset=".35" stop-color="#cfdf72"/><stop offset="1" stop-color="#7d9a2b"/></radialGradient></defs>`);

// Trencadís: a ring of broken tile, Park Güell style
{
  const glaze = ['#1d5fa8', '#2f8fc4', '#f2ead3', '#f2ead3', '#e8a317', '#d2502b', '#2f9c86', '#7fc4b0', '#fcd21c', '#b3202a'];
  const N = 60, radii = [404, 434, 464, 494];
  const jig = (v) => (Math.random() - 0.5) * v;
  el('circle', { r: 496, fill: '#0a211b' }, clock);
  const pts = radii.map((r, i) => Array.from({ length: N }, (_, k) =>
    polar(r + (i % 3 ? jig(16) : 0), (k + jig(0.55)) * 360 / N)));
  const tile = (...p) => el('polygon', {
    points: p.map((q) => q.join()).join(' '), fill: glaze[Math.floor(Math.random() * glaze.length)],
    stroke: '#0a211b', 'stroke-width': 4, 'stroke-linejoin': 'round',
  }, clock);
  for (let i = 0; i < 3; i++) for (let k = 0; k < N; k++) {
    const a = pts[i][k], b = pts[i][(k + 1) % N], c = pts[i + 1][(k + 1) % N], d = pts[i + 1][k];
    if (Math.random() < 0.45) { tile(a, b, c); tile(a, c, d); } else tile(a, b, c, d);
  }
}
el('circle', { r: 402, fill: '#0d3329' }, clock);

// Barcelona's panot flower: one petal per quart
el('circle', { r: 236, fill: '#1c4639', stroke: '#143a2f', 'stroke-width': 8 }, clock);
const petals = QUARTS.map((_, i) => {
  const g = el('g', { class: 'petal', transform: `rotate(${45 + i * 90})` }, clock);
  el('path', { d: 'M0-34C62-60 128-140 62-196Q30-222 0-206Q-30-222-62-196C-128-140-62-60 0-34Z' }, g);
  el('path', { d: 'M0-72C30-92 66-136 34-166Q16-180 0-168Q-16-180-34-166C-66-136-30-92 0-72Z' }, g);
  return g;
});

const grapes = BELLS.map((_, i) => {
  const [x, y] = polar(320, (i + 1) * 30);
  const at = el('g', { transform: `translate(${x} ${y})` }, clock);
  el('circle', { r: 50, class: 'stub' }, at);
  const g = el('g', { class: 'grape' }, at);
  el('circle', { r: 66, fill: 'url(#g)' }, g);
  el('ellipse', { cx: -24, cy: -30, rx: 15, ry: 9, fill: '#fff', opacity: 0.75, transform: 'rotate(-35 -24 -30)' }, g);
  el('text', { y: 17 }, g).textContent = i + 1;
  return g;
});
const hand = (len, w, color) => el('line', { y1: len * 0.14, y2: -len, class: 'hand', 'stroke-width': w, ...(color && { style: `stroke:${color}` }) }, clock);
const hands = { h: hand(140, 18), m: hand(218, 11), s: hand(228, 5, '#da121a') };
el('circle', { r: 17, fill: '#da121a' }, clock);

function moveHands(t) {
  const d = new Date(TARGET + t * 1000);
  const s = d.getSeconds(), m = d.getMinutes() + s / 60;
  hands.s.setAttribute('transform', `rotate(${s * 6})`);
  hands.m.setAttribute('transform', `rotate(${m * 6})`);
  hands.h.setAttribute('transform', `rotate(${(d.getHours() % 12 + m / 60) * 30})`);
}

// ---- what to say, second by second ----
const two = (n) => String(n).padStart(2, '0');
function countdown(t) {
  const s = Math.ceil(-t);
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}
const passed = (list, t) => list.filter((x) => t >= x).length;

function script(t) {
  const q = passed(QUARTS, t), b = passed(BELLS, t);
  if (t >= 0) return { phase: 'party' };
  if (b) return { phase: 'bells', lead: 'Campanada · Bell', big: b, ca: 'Menja un gra de raïm!', en: 'Eat one grape!' };
  if (t >= QUARTS[3] + 2.6) return { phase: 'hold', lead: 'Ara venen les bones · The real ones are next', big: countdown(t), ca: 'Primer gra a la mà!', en: 'First grape in hand!' };
  if (q) return { phase: 'quarts', lead: 'Només són els quarts · Just the warm-up chimes', big: `Quart ${q}`, ca: 'No mengeu encara!', en: 'Don’t eat yet!' };
  if (t >= -60) return { phase: 'ready', lead: 'Falten · Time left', big: countdown(t), ca: 'Atenció als quarts!', en: 'Four ding-dongs first. Don’t eat on those!' };
  if (t >= -300) return { phase: 'wait', lead: 'Falten · Time left', big: countdown(t), ca: 'Teniu els dotze grans de raïm?', en: 'Everyone needs 12 grapes. Now!' };
  return { phase: 'wait', lead: 'Falten · Time left', big: countdown(t), ca: 'per al 2027', en: 'until 2027' };
}

const shown = {};
function setText(id, value) {
  if (shown[id] === value) return;
  shown[id] = value;
  $(id).textContent = value;
}

// ---- Mica ----
const stars = [36, 38, 41, 11, 74, 3, 62, 34, 27, 61, 21, 53];
const rest = Array.from({ length: 74 }, (_, i) => i + 1).filter((n) => !stars.includes(n)).sort(() => Math.random() - 0.5);
const photos = [...stars, ...rest].map((n) => {
  const img = new Image();
  img.src = `assets/mica/mica-${two(n)}.jpg`;
  img.alt = 'La Mica';
  return img;
});
const photo = (i) => photos[i % photos.length].cloneNode();

const QUOTES = [
  ['Un altre any. Tant se val.', 'Another year. Whatever.'],
  ['Dotze grans de raïm i cap per a mi. Típic.', 'Twelve grapes and none for me. Typical.'],
  ['El temps és un cercle. Com el meu llit.', 'Time is a circle. Like my bed.'],
  ['Res no té sentit. Excepte el salmó.', 'Nothing has meaning. Except salmon.'],
  ['Els coets són el buit fent soroll.', 'Fireworks are just the void making noise.'],
  ['Propòsit d’any nou: dormir més.', 'New year’s resolution: sleep more.'],
  ['Us estimo. No ho digueu a ningú.', 'I love you all. Tell no one.'],
];
const slots = [...document.querySelectorAll('.slot')];
const rows = [3, 4, 3, 2];
const bunch = rows.flatMap((n, r) => Array.from({ length: n }, (_, c) => {
  const d = document.createElement('div');
  d.className = 'mica';
  d.style.left = `calc(var(--d) * ${(4 - n) / 2 + c})`;
  d.style.top = `calc(var(--d) * ${0.62 + r * 0.87})`;
  document.querySelector('.bunch').append(d);
  return d;
}));
function place(box, img) {
  box.append(img);
  while (box.children.length > 2) box.firstChild.remove();
}

let step = { slot: -1, bunch: -1, quote: -1 };
function finale(t) {
  const scene = t < MUSIC_1.start ? 's-boom' : t < SPECTRO.start - 0.3 ? 's-photos'
    : t < MUSIC_2.start ? 's-spectro' : 's-bunch';
  if (shown.scene !== scene) {
    shown.scene = scene;
    document.querySelectorAll('.scene').forEach((s) => s.classList.toggle('on', s.id === scene));
  }
  if (scene === 's-photos') {
    const k = Math.floor((t - MUSIC_1.start) / (2 * BEAT)) + 3; // one photo changes every two beats
    if (k !== step.slot) {
      const first = step.slot < 0 ? k - 2 : k;
      for (let i = first; i <= k; i++) place(slots[i % 3], photo(i - 1));
      step.slot = k;
    }
  }
  if (scene === 's-spectro') {
    const p = Math.min(1, Math.max(0, (t - SPECTRO.start) / SPECTRO.dur)) * 100;
    document.querySelector('.plate img').style.clipPath = `inset(0 ${100 - p}% 0 0)`;
    document.querySelector('.plate span').style.left = `${p}%`;
  }
  if (scene === 's-bunch') {
    const k = Math.floor((t - MUSIC_2.start) / (2 * BEAT));
    if (step.bunch < 0) bunch.forEach((b, i) => place(b, photo(i)));
    else if (k !== step.bunch) place(bunch[(k * 5) % 12], photo(k + 11));
    step.bunch = k;
  }
  const q = Math.floor(t / 7) % QUOTES.length;
  if (q !== step.quote) {
    step.quote = q;
    document.querySelectorAll('.quote').forEach((n) => { n.children[0].textContent = QUOTES[q][0]; n.children[1].textContent = QUOTES[q][1]; });
  }
}

// ---- fireworks and grape juice ----
const fx = $('fx'), g2 = fx.getContext('2d');
const rockets = [], sparks = [];
const COLORS = ['#fcd21c', '#ff3b3b', '#fff3c4', '#c6d765', '#5fd3c0', '#ff9a3c'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const resize = () => { fx.width = innerWidth; fx.height = innerHeight; };
addEventListener('resize', resize); resize();

function burst(x, y, n, speed, color, life) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random() * 0.65);
    sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color: color || pick(COLORS), life, age: 0 });
  }
}
function launch(x = Math.random() * fx.width) {
  rockets.push({ x, y: fx.height, vx: (Math.random() - 0.5) * 80, vy: -fx.height * (0.85 + Math.random() * 0.3), fuse: 0.7 + Math.random() * 0.25 });
}
let nextRocket = 0, inked = false;
function drawFx(dt, t) {
  const quiet = shown.scene === 's-spectro';
  if (t >= 0 && !quiet && t > nextRocket) {
    // Leave Mica's face alone: with the grape bunch, fireworks stay on the left
    launch(shown.scene === 's-bunch' ? Math.random() * fx.width * 0.45 : undefined);
    if (t < 5) launch();
    nextRocket = t + (t < 5 ? 0.18 : t < 40 ? 3 : t < 190 ? 1.3 : 4) * (0.6 + Math.random() * 0.8);
  }
  if (!rockets.length && !sparks.length && !inked) return;
  inked = rockets.length + sparks.length > 0;
  if (!inked) return g2.clearRect(0, 0, fx.width, fx.height);
  g2.globalCompositeOperation = 'destination-out';
  g2.fillStyle = `rgba(0,0,0,${1 - Math.exp(-dt * 9)})`;
  g2.fillRect(0, 0, fx.width, fx.height);
  g2.globalCompositeOperation = 'lighter';
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i];
    r.fuse -= dt; r.x += r.vx * dt; r.y += r.vy * dt; r.vy *= Math.exp(-dt * 0.6);
    g2.fillStyle = '#ffe9a8'; g2.fillRect(r.x - 2, r.y, 4, 14);
    if (r.fuse <= 0) {
      rockets.splice(i, 1);
      burst(r.x, r.y, 110, fx.height * 0.5, Math.random() < 0.7 ? pick(COLORS) : null, 1.7);
      if (on() && Math.random() < 0.6) sound.boom(undefined, t < 5 ? 0.35 : 0.13);
    }
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.age += dt;
    if (s.age > s.life) { sparks[i] = sparks[sparks.length - 1]; sparks.pop(); continue; }
    const drag = Math.exp(-dt * 2.2);
    s.vx *= drag; s.vy = s.vy * drag + 190 * dt;
    s.x += s.vx * dt; s.y += s.vy * dt;
    g2.globalAlpha = 1 - s.age / s.life;
    g2.fillStyle = s.color;
    g2.beginPath(); g2.arc(s.x, s.y, 2.6, 0, 7); g2.fill();
  }
  g2.globalAlpha = 1;
}

// ---- main loop ----
const replay = (node, cls) => { node.classList.remove(cls); node.getBoundingClientRect(); node.classList.add(cls); };
let last = performance.now(), prev = { q: 0, b: 0, party: false };
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = time();
  const s = script(t), q = passed(QUARTS, t), b = passed(BELLS, t), party = s.phase === 'party';

  if (shown.phase !== s.phase) document.body.dataset.phase = shown.phase = s.phase;
  if (!party) { for (const id of ['lead', 'big', 'ca', 'en']) setText(id, String(s[id])); moveHands(t); }

  if (q !== prev.q) petals.forEach((p, i) => p.classList.toggle('on', i < q));
  if (b !== prev.b || q !== prev.q) grapes.forEach((g, i) => {
    g.classList.toggle('eaten', i < b);
    g.classList.toggle('next', i === b && q === 4);
  });
  if (b > prev.b && b < 12) {
    replay(clock, 'swing');
    const r = grapes[b - 1].getBoundingClientRect();
    burst(r.x + r.width / 2, r.y + r.height / 2, 45, 520, '#c6d765', 0.8);
  }
  if (party !== prev.party) {
    $('finale').hidden = !party;
    shown.scene = null; nextRocket = 0;
    step = { slot: -1, bunch: -1, quote: -1 };
    if (party && t < 1) replay($('flash'), 'go');
  }
  prev = { q, b, party };
  if (party) finale(t);
  drawFx(dt, t);
  requestAnimationFrame(frame);
}

// ---- sound: scheduled from a timer so it survives a hidden tab ----
let sound = null;
const on = () => sound?.ctx.state === 'running';
function housekeeping() {
  if (offset && realT() > GUARD && realT() < 0) jump(0);
  const t = time();
  if (on()) sound.tick(t);
  const b = $('btn-sound');
  b.classList.toggle('ok', on());
  const label = on() ? 'Sound is on <small>So activat. Click to test</small>' : 'Turn on sound <small>Activa el so</small>';
  if (shown.sound !== label) b.innerHTML = shown.sound = label;
  $('btn-late').hidden = on() || t < -600;
  $('btn-rehearse').disabled = realT() > GUARD && realT() < 0;
}
async function enableSound() {
  if (!sound) {
    sound = new Sound(new AudioContext());
    sound.loadMica('assets/mica-in-music.wav').catch((e) => console.error('Mica sound', e));
  }
  await sound.ctx.resume();
  keepAwake();
  housekeeping();
}
async function keepAwake() {
  try { await navigator.wakeLock?.request('screen'); } catch { /* start.sh keeps the Mac awake too */ }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { keepAwake(); sound?.ctx.resume(); } });

$('btn-sound').onclick = async () => { await enableSound(); if (time() < -65) sound.campanada(sound.ctx.currentTime + 0.05); };
$('btn-late').onclick = enableSound;
$('btn-rehearse').onclick = async () => { await enableSound(); jump(-62 - realT()); };
$('btn-exit').onclick = () => jump(0);
$('btn-full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());

function barcelona() {
  const now = new Date(Date.now());
  const hm = now.toLocaleTimeString('ca', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hour12: false });
  const year = now.toLocaleString('en', { timeZone: 'Europe/Madrid', year: 'numeric' });
  $('bcn').textContent = year === '2027' ? `It’s ${hm} in Barcelona, and already 2027 there!` : `It’s ${hm} in Barcelona.`;
}
barcelona(); setInterval(barcelona, 5000);
$('rehearsal').hidden = !offset;
setInterval(housekeeping, 200); housekeeping();
requestAnimationFrame(frame);
