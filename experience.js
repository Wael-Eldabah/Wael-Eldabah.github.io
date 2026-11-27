import { DEFAULT_MOTION_SPEED } from './src/motion.js?v=8.4';
import { credentials } from './src/credentials.js?v=8.4.1';
// Cinematic enhancements keep navigation native and all content readable without JS.
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
let motion = !document.body.classList.contains('motion-paused');
const motionButton = $('#motionButton');
const globalMotion = $('#globalMotion');
const chapters = [
  ['home', 'INTRODUCTION'], ['work', 'EYEGUARD'], ['credentials', 'CREDENTIALS'],
  ['about', 'THE APPROACH'], ['research', 'UNDER THE SIGNAL'], ['experience', 'EXPERIENCE'],
  ['cv', 'CVs'], ['contact', 'OPEN CHANNEL']
].map(([id, name]) => ({ element: document.getElementById(id), id, name }));
const scrollLine = $('#scrollLine');
const navLinks = $$('.desktop-nav a, .mobile-nav a, .header-cv');
let activeChapter = -1, scrollFrame = 0;
// Pause decorative CSS work in sections outside the viewport, as well as canvases.
const sectionVisibility = new IntersectionObserver(entries => {
  for (const entry of entries) entry.target.classList.toggle('is-offscreen', !entry.isIntersecting);
}, { rootMargin: '80px' });
chapters.forEach(({ element }) => sectionVisibility.observe(element));
function updateChapters() {
  scrollFrame = 0;
  const viewport = innerHeight;
  const range = document.documentElement.scrollHeight - viewport;
  const offset = scrollY;
  const tops = chapters.map(chapter => chapter.element.getBoundingClientRect().top);
  let current = 0;
  for (let i = 1; i < tops.length && tops[i] < viewport * .38; i++) current = i;
  const progress = range > 0 ? Math.min(1, Math.max(0, offset / range)) : 0;
  scrollLine.style.transform = `scaleX(${progress})`;
  if (current === 0 || activeChapter === 0) {
    const lift = motion && !reduced.matches ? Math.min(23, Math.max(0, -tops[0] * .04)) : 0;
    chapters[0].element.style.setProperty('--hero-lift', `${lift}px`);
  }
  if (current === activeChapter) return;
  activeChapter = current;
  $('#chapterNumber').textContent = String(current + 1).padStart(2, '0');
  $('#chapterName').textContent = chapters[current].name;
  const next = chapters[(current + 1) % chapters.length];
  $('#nextChapter').href = `#${next.id}`;
  $('#nextChapter').setAttribute('aria-label', `Continue to ${next.name.toLowerCase()}`);
  navLinks.forEach(a => {
    const selected = a.hash === `#${chapters[current].id}`;
    a.classList.toggle('is-active', selected);
    if (selected) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
  });
  document.body.dataset.chapter = chapters[current].id;
}
function requestChapterUpdate() { if (!scrollFrame) scrollFrame = requestAnimationFrame(updateChapters); }
addEventListener('scroll', requestChapterUpdate, { passive: true });
addEventListener('resize', requestChapterUpdate, { passive: true });
$$('.story-grid,.credential-grid,.cv-grid').forEach(grid => [...grid.children].forEach((card, i) => card.style.setProperty('--reveal-delay', `${Math.min(i * 65, 195)}ms`)));

// A small reflective response to a mouse; touch scrolling is never intercepted.
$$('[data-tilt]').forEach(card => {
  let pending = 0, last;
  card.addEventListener('pointermove', e => {
    if (!motion || reduced.matches || !finePointer.matches || e.pointerType !== 'mouse') return;
    last = { x: e.clientX, y: e.clientY };
    if (pending) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      if (!motion || reduced.matches) return;
      const r = card.getBoundingClientRect();
      const x = (last.x - r.left) / r.width, y = (last.y - r.top) / r.height;
      card.style.setProperty('--rx', `${(0.5 - y) * 5}deg`);
      card.style.setProperty('--ry', `${(x - .5) * 6}deg`);
      card.style.setProperty('--hx', `${x * 100}%`); card.style.setProperty('--hy', `${y * 100}%`);
    });
  }, { passive: true });
  card.addEventListener('pointerleave', () => { cancelAnimationFrame(pending); pending = 0; card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); });
});
document.addEventListener('portfolio:stage', e => {
  const detail = $('#researchDetail'); detail.classList.remove('is-changing');
  if (motion && !reduced.matches) requestAnimationFrame(() => detail.classList.add('is-changing'));
  $('.research-orbit').dataset.stage = e.detail.index;
});

// The evidence viewer distinguishes an exam credential, training, recognition and education.
const credentialModal = $('#credentialModal');
const credentialKeys = Object.keys(credentials);
let credentialTrigger, credentialWasPlaying = false, activeCredential = 0;
function renderCredential(key) {
  const record = credentials[key];
  if (!record) return;
  activeCredential = credentialKeys.indexOf(key);
  credentialModal.dataset.kind = record.kind;
  const art = $('#credentialArt'); art.replaceChildren();
  if (record.image) {
    const image = document.createElement('img'); image.src = record.image; image.alt = record.alt; image.decoding = 'async';
    image.className = record.photo ? 'credential-document is-photo' : 'credential-document'; art.append(image);
  } else {
    const badge = document.createElement('span'); badge.className = 'academic-display'; badge.textContent = record.badge; art.append(badge);
  }
  $('#credentialIssuer').textContent = record.issuer; $('#credentialTitle').textContent = record.title; $('#credentialDescription').textContent = record.description;
  $('#credentialTags').replaceChildren(...record.tags.map(text => { const span = document.createElement('span'); span.textContent = text; return span; }));
  $('#credentialLink').href = record.href || record.image; $('#credentialLink').textContent = record.link || (record.photo ? 'OPEN FULL PHOTO ↗' : 'OPEN FULL CERTIFICATE ↗');
  const imageLink = $('#credentialImageLink'); imageLink.hidden = !(record.href && record.image);
  if (record.image) imageLink.href = record.image;
  $('#credentialCounter').textContent = `${String(activeCredential + 1).padStart(2,'0')} / ${String(credentialKeys.length).padStart(2,'0')}`;
}
$$('[data-credential]').forEach(button => button.addEventListener('click', () => {
  if (!credentials[button.dataset.credential]) return;
  credentialTrigger = button; renderCredential(button.dataset.credential);
  credentialWasPlaying = !document.body.classList.contains('motion-paused');
  if (credentialWasPlaying) motionButton.click();
  credentialModal.showModal(); $('#credentialClose').focus();
  document.dispatchEvent(new CustomEvent('portfolio:modal', { detail: { open: true } }));
}));
function stepCredential(direction) { renderCredential(credentialKeys[(activeCredential + direction + credentialKeys.length) % credentialKeys.length]); }
$('#credentialPrevious').addEventListener('click', () => stepCredential(-1));
$('#credentialNext').addEventListener('click', () => stepCredential(1));
$('#credentialClose').addEventListener('click', () => credentialModal.close());
credentialModal.addEventListener('click', e => { if (e.target === credentialModal) credentialModal.close(); });
credentialModal.addEventListener('close', () => {
  document.dispatchEvent(new CustomEvent('portfolio:modal', { detail: { open: false } }));
  if (credentialWasPlaying && !reduced.matches && document.body.classList.contains('motion-paused')) motionButton.click();
  credentialTrigger?.focus();
});
const trainingGallery = $('#trainingGallery');
function updateTrainingScroll() {
  const maximum = Math.max(0, trainingGallery.scrollWidth - trainingGallery.clientWidth);
  $('#trainingPrevious').disabled = trainingGallery.scrollLeft <= 2;
  $('#trainingNext').disabled = trainingGallery.scrollLeft >= maximum - 2;
}
for (const [id,direction] of [['#trainingPrevious',-1],['#trainingNext',1]]) $(id).addEventListener('click', () => {
  trainingGallery.scrollBy({left: direction * Math.max(140, trainingGallery.clientWidth * .78), behavior: motion && !reduced.matches ? 'smooth' : 'auto'});
});
trainingGallery.addEventListener('scroll', updateTrainingScroll, {passive:true});
new ResizeObserver(updateTrainingScroll).observe(trainingGallery);
requestAnimationFrame(updateTrainingScroll);

// A low-resolution atmosphere: projected geometric fragments, dust, and signal paths.
// It sits behind the HTML; it never captures pointer or keyboard input.
const canvas = $('#atmosphereCanvas'), ctx = canvas.getContext('2d');
const ambientRock = new Image(); ambientRock.src = 'assets/obsidian-shard.webp'; ambientRock.addEventListener('load', requestAmbient);
let frame = 0, lastTime = 0, time = 0, width = 1, height = 1, ratio = 1;
const particles = Array.from({ length: 52 }, (_, i) => ({ x: ((i * .61803398875) % 1), y: ((i * .41421356237) % 1), depth: .3 + (i % 7) / 10, phase: i * 2.39996 }));
const smallScreen = matchMedia('(max-width: 800px)');
function resizeAtmosphere() {
  stopAmbient();
  if (smallScreen.matches) {
    canvas.width = canvas.height = 0;
    return;
  }
  width = innerWidth; height = innerHeight; ratio = Math.min(devicePixelRatio || 1, 1.2);
  canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
  requestAmbient(); requestChapterUpdate();
}
function stopAmbient() { cancelAnimationFrame(frame); frame = 0; lastTime = 0; }
function requestAmbient() { if (ctx && !smallScreen.matches && !frame && !document.hidden) frame = requestAnimationFrame(drawAtmosphere); }
function drawAtmosphere(ms) {
  frame = 0; if (document.hidden || !ctx) return;
  if (motion && lastTime && ms - lastTime < 32) { requestAmbient(); return; }
  const dt = lastTime ? Math.min(ms - lastTime, 80) : 16; lastTime = ms;
  if (motion) time += dt * .001 * DEFAULT_MOTION_SPEED;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.clearRect(0, 0, width, height);
  const t = time, offset = scrollY * .035;
  for (const p of particles) {
    const x = p.x * width + Math.sin(t * .12 + p.phase) * 18;
    const y = ((p.y * height + t * 3 * p.depth - offset) % height + height) % height;
    const alpha = .18 + Math.sin(t * .7 + p.phase) * .1;
    ctx.fillStyle = `rgba(${p.depth > .65 ? '178,142,255' : '148,235,216'},${alpha})`;
    ctx.fillRect(x, y, p.depth > .7 ? 1.6 : .8, p.depth > .7 ? 1.6 : .8);
  }
  if (ambientRock.complete && ambientRock.naturalWidth) for (let j = 0; j < 3; j++) {
    const cx = width * [.93,.055,.77][j], cy = height * [.35,.76,.94][j] + Math.sin(t*.2+j)*19;
    const size = Math.min(width*.24,245) * (1-j*.14);
    ctx.save(); ctx.translate(cx,cy); ctx.rotate(t*.017+j*2.1); ctx.globalAlpha = .13;
    ctx.drawImage(ambientRock,-size/2,-size/2,size,size); ctx.restore();
  }
  if (motion) requestAmbient();
}
function syncMotion() {
  motion = !document.body.classList.contains('motion-paused');
  globalMotion.textContent = motion ? 'Ⅱ' : '▷'; globalMotion.setAttribute('aria-pressed', String(!motion));
  globalMotion.setAttribute('aria-label', motion ? 'Pause site animation' : 'Play site animation');
  if (!motion) $$('[data-tilt]').forEach(card => { card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); });
  stopAmbient(); requestAmbient(); requestChapterUpdate();
}
globalMotion.addEventListener('click', () => motionButton.click());
document.addEventListener('portfolio:motion', syncMotion);
document.addEventListener('visibilitychange', () => { document.body.classList.toggle('page-hidden', document.hidden); stopAmbient(); if (!document.hidden) requestAmbient(); });
addEventListener('resize', resizeAtmosphere, { passive: true });
reduced.addEventListener('change', syncMotion);
resizeAtmosphere(); syncMotion(); updateChapters();

// Only continuous ambience accelerates; readable entrances and UI transitions keep their timing.
function syncAmbientSpeed() {
  for (const animation of document.getAnimations?.() || []) {
    if (animation.effect?.getTiming().iterations === Infinity) animation.playbackRate = DEFAULT_MOTION_SPEED;
  }
}
requestAnimationFrame(syncAmbientSpeed);
document.addEventListener('portfolio:motion', syncAmbientSpeed);
