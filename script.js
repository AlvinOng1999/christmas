{
const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(done => setTimeout(done, calm ? 0 : ms));

/* ---------- moving between scenes ---------- */
function go(id) {
  for (const s of document.querySelectorAll('.scene')) s.hidden = s.id !== id;
  scrollTo(0, 0);
  const title = [...$(id).querySelectorAll('h1')].find(h => h.offsetParent);
  if (title) title.focus({ preventScroll: true });
}
for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => go(b.dataset.go);

$('env').onclick = async () => {
  if ($('env').classList.contains('open')) return;
  $('env').classList.add('open');
  await wait(1500);
  go('letter');
};

/* ---------- the tree ---------- */
const PHOTOS = 10;
const spots = [[50, 25], [40, 42.5], [60, 42.5], [30, 60.5], [50, 60.5], [70, 60.5], [20, 79], [40, 79], [60, 79], [80, 79]];
const lit = new Set();
let now = 1;

const bulbs = [];
for (const [y, half, count, sag] of [[162, 62, 5, 9], [247, 96, 7, 11], [334, 128, 9, 12], [420, 160, 11, 12]]) {
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1) * 2 - 1;
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('cx', 200 + t * half);
    c.setAttribute('cy', y - 14 + sag * (1 - t * t));
    c.setAttribute('r', 4);
    c.setAttribute('class', 'bulb');
    $('lights').append(c);
    bulbs.push(c);
  }
}

const balls = spots.map(([x, y], i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'ball';
  b.style.left = x + '%';
  b.style.top = y + '%';
  b.setAttribute('aria-label', `Photo ${i + 1} of ${PHOTOS}`);
  const img = new Image();
  img.src = `images/bauble${i + 1}.jpg`;
  img.alt = '';
  b.append(img);
  b.onclick = () => show(i + 1);
  $('fir').append(b);
  return b;
});

function show(n) {
  now = n;
  $('big').src = `images/photo${n}.jpg`;
  $('big').alt = `Photo ${n} of us`;
  lit.add(n);
  balls[n - 1].classList.add('on');
  const on = Math.round(bulbs.length * lit.size / PHOTOS);
  bulbs.forEach((b, i) => b.classList.toggle('on', i >= bulbs.length - on));
  const all = lit.size === PHOTOS;
  $('fir').classList.toggle('all', all);
  $('count').textContent = all ? 'Every light is on. It looks beautiful.' : `${lit.size} of ${PHOTOS} lights on`;
  $('next').textContent = all ? 'See the tree' : 'Next photo';
  if (!$('view').open) $('view').showModal();
}
$('next').onclick = () => {
  if (lit.size === PHOTOS) return $('view').close();
  let n = now;
  do n = n % PHOTOS + 1; while (lit.has(n));
  show(n);
};
$('close').onclick = () => $('view').close();
$('view').onclick = e => { if (e.target === $('view')) $('view').close(); };
let cheered = false;
$('view').onclose = () => {
  if (lit.size === PHOTOS && !cheered) { cheered = true; burst(.5, .3); }
};

/* ---------- Santa's question ---------- */
const quips = ['That button is a little shy.', 'Santa saw that.', 'Nope, try the other one.', 'You are far too nice for that button.', 'So close!', 'Okay, the button gives up.'];
let dodges = 0, last = 0;

function dodge() {
  if (dodges >= quips.length || performance.now() - last < 260) return;
  last = performance.now();
  const no = $('no'), r = no.getBoundingClientRect(), yes = $('yes').getBoundingClientRect();
  const [, dx, dy] = (no.style.transform.match(/translate\((-?[\d.]+)px,\s*(-?[\d.]+)px\)/) || [0, 0, 0]).map(Number);
  const homeX = r.left - dx, homeY = r.top - dy;
  $('quip').textContent = quips[dodges++];
  if (dodges === quips.length) {
    no.style.transform = '';
    no.textContent = 'Fine, yes';
    return;
  }
  for (let i = 0; i < 40; i++) {
    const x = 12 + Math.random() * (innerWidth - r.width - 24), y = 12 + Math.random() * (innerHeight - r.height - 24);
    const clearOfYes = x > yes.right + 16 || x + r.width < yes.left - 16 || y > yes.bottom + 16 || y + r.height < yes.top - 16;
    const moved = Math.hypot(x - r.left, y - r.top) > 110;
    if (clearOfYes && moved) { no.style.transform = `translate(${(x - homeX).toFixed(1)}px, ${(y - homeY).toFixed(1)}px)`; break; }
  }
}
async function nice() {
  $('tick').classList.add('on');
  $('quip').textContent = 'Santa agrees.';
  $('no').style.transform = '';
  await wait(1100);
  go('present');
}
$('yes').onclick = nice;
$('no').onpointerenter = dodge;
$('no').onclick = () => dodges >= quips.length && performance.now() - last > 260 ? nice() : dodge();

/* ---------- the present and the gift ---------- */
function gift({ qr, link }, i, all) {
  const one = document.createElement('div');
  one.className = 'one';
  if (all.length > 1) {
    const h = document.createElement('h2');
    h.textContent = `Gift ${i + 1} of ${all.length}`;
    one.append(h);
  }
  const img = new Image();
  img.alt = "Touch 'n Go eWallet Money Packet QR code";
  img.src = qr;
  one.append(img);
  if (link) {
    const a = document.createElement('a');
    a.className = 'btn';
    a.href = link;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = 'Open my gift';
    one.append(a);
  }
  return img.decode().then(() => one);
}

// gift.json holds the gift, locked with a password. It is null until a gift has been added.
const fetchGift = () => fetch('gift.json', { cache: 'no-store' })
  .then(r => r.ok ? r.json() : Promise.reject(r.status))
  .then(g => { locked = g; }, () => {});
let locked;
fetchGift();

const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function unlock(typed) {
  // Capitals, spaces and punctuation don't matter. tools/lock.mjs tidies the password the same way.
  const word = typed.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(word), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(locked.salt), iterations: locked.rounds }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const open = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(locked.iv) }, key, bytes(locked.data));
  return JSON.parse(new TextDecoder().decode(open));
}
function panel(id) {
  for (const p of document.querySelectorAll('#gift .sheet')) p.hidden = p.id !== id;
  go('gift');
}

$('box').onclick = async () => {
  if ($('box').classList.contains('off')) return;
  $('box').classList.add('off');
  burst(.5, .5);
  await Promise.all([locked === undefined && fetchGift(), wait(1000)]);
  panel(locked ? 'lock' : locked === null ? 'wait' : 'lost');
};
$('form').onsubmit = async e => {
  e.preventDefault();
  $('unlock').disabled = true;
  $('say').textContent = 'Opening...';
  try {
    const gifts = await unlock($('word').value);
    $('gifts').replaceChildren(...await Promise.all(gifts.map(gift)));
    $('tap').hidden = !gifts.every(g => g.link);
    panel('ready');
    burst(.5, .4);
  } catch {
    $('say').textContent = "That's not it. Check the spelling and try again.";
    $('word').select();
  }
  $('unlock').disabled = false;
};
$('again').onclick = () => location.reload();

/* ---------- snow, and the paper that flies out ---------- */
const cv = $('snow'), cx = cv.getContext('2d');
let W, H, flakes = [], bits = [];
function size() {
  const d = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  cv.width = W * d; cv.height = H * d;
  cx.setTransform(d, 0, 0, d, 0, 0);
  const n = Math.min(110, Math.round(W * H / 6500));
  while (flakes.length < n) flakes.push({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.6, v: .25 + Math.random() * .6, p: Math.random() * 7 });
  flakes.length = n;
}
function burst(x, y) {
  if (calm) return;
  const colours = ['#ffd27a', '#c5283d', '#fffaf0', '#2f936f'];
  for (let i = 0; i < 110; i++) {
    const a = Math.random() * Math.PI * 2, s = 3 + Math.random() * 9;
    bits.push({ x: x * W, y: y * H, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 5, w: 5 + Math.random() * 7, a, c: colours[i % 4] });
  }
  cv.classList.add('front');
}
let before = 0;
function draw(t) {
  const k = Math.min((t - before) / 16.7, 3) || 1;
  before = t;
  cx.clearRect(0, 0, W, H);
  cx.fillStyle = '#f4f8f6';
  cx.globalAlpha = .8;
  cx.beginPath();
  for (const f of flakes) {
    f.y += f.v * k / H * 1.4;
    if (f.y > 1.02) { f.y = -.02; f.x = Math.random(); }
    const x = f.x * W + Math.sin(t / 1600 + f.p) * 14, y = f.y * H;
    cx.moveTo(x + f.r, y);
    cx.arc(x, y, f.r, 0, 7);
  }
  cx.fill();
  cx.globalAlpha = 1;
  for (const b of bits) {
    b.vy += .22 * k; b.vx *= .985; b.x += b.vx * k; b.y += b.vy * k; b.a += .12 * k;
    cx.save(); cx.translate(b.x, b.y); cx.rotate(b.a); cx.fillStyle = b.c; cx.fillRect(-b.w / 2, -b.w / 3, b.w, b.w * .66); cx.restore();
  }
  if (bits.length) { bits = bits.filter(b => b.y < H + 20); if (!bits.length) cv.classList.remove('front'); }
  if (!calm) requestAnimationFrame(draw);
}
addEventListener('resize', () => { size(); if (calm) draw(0); });
size();
requestAnimationFrame(draw);
}
