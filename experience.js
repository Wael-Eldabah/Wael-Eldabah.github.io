import { DEFAULT_MOTION_SPEED, RenderBudget } from './src/motion.js?v=11.1';
import { credentials } from './src/credentials.js?v=8.4.1';
// Cinematic enhancements keep navigation native and all content readable without JS.
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
let motion = !document.body.classList.contains('motion-paused');
const motionButton = $('#globalMotion');

const chapters = $$('.chapter-rail a').map(link => ({
  id: link.hash.slice(1),
  name: link.getAttribute('aria-label'),
  element: document.getElementById(link.hash.slice(1))
}));
const scrollLine = $('#scrollLine');
const navLinks = $$('.desktop-nav a, .mobile-nav a, .header-cv, .chapter-rail a');
let activeChapter = -1, scrollFrame = 0;
// Pause decorative CSS work in sections outside the viewport, as well as canvases.
if ('IntersectionObserver' in window) {
  const sectionVisibility = new IntersectionObserver(entries => {
    for (const entry of entries) entry.target.classList.toggle('is-offscreen', !entry.isIntersecting);
  }, {rootMargin: '80px'});
  chapters.forEach(({element}) => sectionVisibility.observe(element));
}
const rail=$('.chapter-rail');
rail.hidden=false;
const milestones=$$('.experience-row');
const artSections=chapters.filter(c=>c.element.querySelector('.chapter-art')).map(c=>({...c,art:c.element.querySelector('.chapter-art')}));
const chapterTints = {
  home:[136,209,194], work:[123,216,207], kraken:[165,138,216],
  experience:[145,195,186], credentials:[185,161,202], research:[156,147,214],
  about:[144,183,201], cv:[169,192,192], contact:[148,221,194]
};
let tint=chapterTints.home.slice(), targetTint=tint;
let hoveredSurface;
function updateChapters() {
  scrollFrame = 0;
  const viewport = innerHeight;
  const range = document.documentElement.scrollHeight - viewport;
  const offset = scrollY;
  const tops = chapters.map(chapter => chapter.element.getBoundingClientRect().top);
  let current = 0;
  for (let i = 1; i < tops.length && tops[i] < viewport * .38; i++) current = i;
  const progress = range > 0 ? Math.min(1, Math.max(0, offset / range)) : 0;
  const marker=viewport*.59;
  const rows=milestones.map(el=>el.getBoundingClientRect().top+16);
  const spine=$('.timeline-energy').getBoundingClientRect();
  const clamp01=v=>Math.min(1,Math.max(0,v));
  hoveredSurface?.();
  rail.style.setProperty('--progress',progress);
  $('.timeline-energy').style.setProperty('--spine',clamp01((marker-spine.top)/Math.max(1,spine.height)));
  milestones.forEach((el,i)=>el.classList.toggle('milestone-lit',rows[i]<=marker));
  for (const section of artSections) {
    const index=chapters.findIndex(c=>c.id===section.id);
    const height=tops[index+1]-tops[index];
    const fraction=clamp01((viewport-tops[index])/(viewport+height));
    section.art.style.setProperty('--chapter-offset',motion && !reduced.matches ? (32*fraction-16).toFixed(1)+'px':'0px');
  }
  scrollLine.style.transform = `scaleX(${progress})`;
  if (current === 0 || activeChapter === 0) {
    const lift = motion && !reduced.matches ? Math.min(23, Math.max(0, -tops[0] * .04)) : 0;
    chapters[0].element.style.setProperty('--hero-lift', `${lift}px`);
  }
  if (current === activeChapter) return;
  activeChapter = current;
  targetTint=chapterTints[chapters[current].id];
  requestAmbient();
  document.body.style.setProperty('--chapter-tint','rgb('+targetTint.join(',')+')');
  const nextIndex = (current + 1) % chapters.length;
  const next = chapters[nextIndex];
  $('#chapterNumber').textContent = String(nextIndex + 1).padStart(2, '0');
  $('#chapterName').textContent = next.id === 'home' ? 'Back to top' : next.name;
  $('.dock-next-label').textContent = next.id === 'home' ? 'Top' : 'Next';
  $('.dock-arrow').textContent = next.id === 'home' ? '↑' : '↓';
  $('#nextChapter').href = `#${next.id}`;
  $('#nextChapter').setAttribute('aria-label', `Continue to ${next.name.toLowerCase()}`);
  navLinks.forEach(a => {
    const projectNav = chapters[current].id === 'kraken' && a.hash === '#work' && !a.closest('.chapter-rail');
    const selected = projectNav || a.hash === `#${chapters[current].id}`;
    a.classList.toggle('is-active', selected);
    if (selected) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
  });
  document.body.dataset.chapter = chapters[current].id;
  if (motion && !reduced.matches) {
    for (const control of $$('.dock-hero, #dockStage, #dockEmail, #dockTop')) {
      control.getAnimations().forEach(animation => animation.cancel());
      control.animate([{opacity:.35,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}], {duration:180,easing:'ease-out'});
    }
  }
}
function requestChapterUpdate() { if (!scrollFrame) scrollFrame = requestAnimationFrame(updateChapters); }
addEventListener('scroll', requestChapterUpdate, { passive: true, capture: true });
addEventListener('resize', requestChapterUpdate, { passive: true });
$$('.story-grid,.resume-options,.experience-list').forEach(grid => [...grid.children].forEach((card, i) => card.style.setProperty('--reveal-delay', `${Math.min(i * 65, 195)}ms`)));

// The target geometry is sampled on entry. Each active surface owns a finite easing loop.
const resetPointers = [];
for (const surface of $$('[data-tilt], .exam-card, .training-tile, .resume-option, .mint-button')) {
  let frame = 0, last = 0, bounds, point;
  let x = 0, y = 0, targetX = 0, targetY = 0;
  const magnetic = surface.classList.contains('mint-button');
  function paint() {
    surface.style.setProperty('--hx', (50 + x * 50) + '%');
    surface.style.setProperty('--hy', (50 + y * 50) + '%');
    if (surface.hasAttribute('data-tilt')) {
      surface.style.setProperty('--rx', (-y * 2.3) + 'deg');
      surface.style.setProperty('--ry', (x * 2.8) + 'deg');
    }
    if (magnetic) {
      surface.style.setProperty('--pull-x', (x * 5) + 'px');
      surface.style.setProperty('--pull-y', (y * 5) + 'px');
    }
  }
  function settle(ms) {
    frame = 0;
    const dt = last ? Math.min(ms - last, 50) : 16.7;
    const blend = 1 - Math.exp(-dt / 105);
    last = ms;
    x += (targetX - x) * blend;
    y += (targetY - y) * blend;
    if (Math.hypot(targetX - x, targetY - y) < .004) {
      x = targetX; y = targetY; last = 0;
    } else frame = requestAnimationFrame(settle);
    paint();
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(settle); }
  function refreshBounds() {
    if (!point || !motion || reduced.matches) return;
    bounds=surface.getBoundingClientRect();
    updateTarget(point);
  }
  function updateTarget(e) {
    targetX = Math.max(-1, Math.min(1, 2 * (e.clientX - bounds.left) / bounds.width - 1));
    targetY = Math.max(-1, Math.min(1, 2 * (e.clientY - bounds.top) / bounds.height - 1));
    if (magnetic) {
      const length = Math.max(1, Math.hypot(targetX, targetY));
      targetX /= length; targetY /= length;
    }
    schedule();
  }
  surface.addEventListener('pointermove',e=>{
    if (e.pointerType!=='mouse' || !finePointer.matches || !motion || reduced.matches) return;
    point={clientX:e.clientX,clientY:e.clientY};
    hoveredSurface=refreshBounds;
    if (!bounds) refreshBounds(); else updateTarget(point);
  },{passive:true});
  surface.addEventListener('pointerleave', () => {
    if(hoveredSurface===refreshBounds)hoveredSurface=null;
    point=bounds=null; targetX = targetY = 0;
    if (x || y || frame) schedule();
  });
  resetPointers.push(() => {
    cancelAnimationFrame(frame); frame = last = x = y = targetX = targetY = 0;
    paint();
  });
}
document.addEventListener('portfolio:stage', e => {
  const detail = $('#researchDetail');
  if (motion && !reduced.matches && detail.animate) {
    detail.getAnimations().forEach(animation => animation.cancel());
    detail.animate([{ opacity: .8, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }],
      { duration: 220, easing: 'ease-out' });
  }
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
}));
function stepCredential(direction) { renderCredential(credentialKeys[(activeCredential + direction + credentialKeys.length) % credentialKeys.length]); }
$('#credentialPrevious').addEventListener('click', () => stepCredential(-1));
$('#credentialNext').addEventListener('click', () => stepCredential(1));
$('#credentialClose').addEventListener('click', () => credentialModal.close());
credentialModal.addEventListener('click', e => { if (e.target === credentialModal) credentialModal.close(); });
credentialModal.addEventListener('close', () => {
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
if ('ResizeObserver' in window) new ResizeObserver(updateTrainingScroll).observe(trainingGallery);
else addEventListener('resize', updateTrainingScroll, {passive:true});
requestAnimationFrame(updateTrainingScroll);

// A low-resolution atmosphere: projected geometric fragments, dust, and signal paths.
// It sits behind the HTML; it never captures pointer or keyboard input.
const canvas = $('#atmosphereCanvas'), ctx = canvas.getContext('2d');
const ambientRock = new Image(); ambientRock.src = 'assets/obsidian-shard-288.webp'; ambientRock.addEventListener('load', requestAmbient);
let frame = 0, lastTime = 0, time = 0, width = 1, height = 1, ratio = 1;
const ambientBudget = new RenderBudget();
const particles = Array.from({ length: 52 }, (_, i) => ({ x: ((i * .61803398875) % 1), y: ((i * .41421356237) % 1), depth: .3 + (i % 7) / 10, phase: i * 2.39996 }));
const smallScreen = matchMedia('(max-width: 800px)');
const dock = $('.scene-dock');
document.addEventListener('focusin', ({target}) => {
  if (!smallScreen.matches || dock.contains(target) || !target.closest('main, footer')) return;
  if (!target.matches(':is(a, button, input, select, textarea):focus-visible')) return;
  const control = target.getBoundingClientRect();
  const capsule = dock.getBoundingClientRect();
  if (control.left < capsule.right && control.right > capsule.left && control.top < capsule.bottom && control.bottom > capsule.top) {
    window.scrollBy({top: Math.ceil(control.bottom - capsule.top + 8), behavior: 'instant'});
  }
});
function resizeAtmosphere() {
  stopAmbient();
  if (smallScreen.matches) {
    canvas.width = canvas.height = 0;
    return;
  }
  width = innerWidth; height = innerHeight; ratio = Math.min(devicePixelRatio || 1, 1, 960 / Math.max(1, width));
  canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
  requestAmbient(); requestChapterUpdate();
}
function stopAmbient() { cancelAnimationFrame(frame); frame = 0; lastTime = 0; }
function requestAmbient() { if (ctx && !smallScreen.matches && !frame && !document.hidden && !document.body.classList.contains('dialog-open')) frame = requestAnimationFrame(drawAtmosphere); }
function drawAtmosphere(ms) {
  frame = 0; if (document.hidden || !ctx) return;
  if (motion && lastTime) ambientBudget.sample(ms-lastTime);
  const animateDust = motion && !document.documentElement.classList.contains('reduced-compositing');
  const dt = lastTime ? Math.min((ms - lastTime) / 1000, .05) : 0;
  lastTime = ms;
  if (animateDust) time += dt * DEFAULT_MOTION_SPEED;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.clearRect(0, 0, width, height);
  const t = time, offset = scrollY * .035;
  const blend=animateDust && !reduced.matches ? 1-Math.exp(-dt*3) : 1;
  tint=tint.map((channel,i)=>channel+(targetTint[i]-channel)*blend);
  const particleTint=tint.map(Math.round).join(',');
  for (const p of particles) {
    const x = p.x * width + Math.sin(t * .12 + p.phase) * 18;
    const y = ((p.y * height + t * 3 * p.depth - offset) % height + height) % height;
    const alpha = .18 + Math.sin(t * .7 + p.phase) * .1;
    ctx.fillStyle = `rgba(${p.depth > .65 ? particleTint : '148,191,188'},${alpha})`;
    ctx.fillRect(x, y, p.depth > .7 ? 1.6 : .8, p.depth > .7 ? 1.6 : .8);
  }
  if (ambientRock.complete && ambientRock.naturalWidth) for (let j = 0; j < 3; j++) {
    const cx = width * [.93,.055,.77][j], cy = height * [.35,.76,.94][j] + Math.sin(t*.2+j)*19;
    const size = Math.min(width*.24,245) * (1-j*.14);
    ctx.save(); ctx.translate(cx,cy); ctx.rotate(t*.017+j*2.1); ctx.globalAlpha = .13;
    ctx.drawImage(ambientRock,-size/2,-size/2,size,size); ctx.restore();
  }
  if (animateDust) requestAmbient();
}
function syncMotion() {
  motion = !document.body.classList.contains('motion-paused');
  if (!motion) $('#researchDetail').getAnimations?.().forEach(animation => animation.cancel());
  if (!motion || reduced.matches) resetPointers.forEach(reset => reset());
  stopAmbient(); requestAmbient(); requestChapterUpdate();
}

document.addEventListener('portfolio:motion', syncMotion);
document.addEventListener('portfolio:modal', () => {stopAmbient();requestAmbient();});
document.addEventListener('visibilitychange', () => { document.body.classList.toggle('page-hidden', document.hidden); stopAmbient(); if (!document.hidden) requestAmbient(); });
addEventListener('resize', resizeAtmosphere, { passive: true });
reduced.addEventListener('change', syncMotion);
resizeAtmosphere(); syncMotion(); updateChapters();

// Only continuous ambience accelerates; readable entrances and UI transitions keep their timing.
let speedFrame = 0;
function syncAmbientSpeed() {
  if (speedFrame) return;
  speedFrame = requestAnimationFrame(() => {
    speedFrame = 0;
    for (const animation of document.getAnimations?.() || []) {
      if (animation.effect?.getTiming().iterations === Infinity && animation.playbackRate !== DEFAULT_MOTION_SPEED) {
        animation.updatePlaybackRate(DEFAULT_MOTION_SPEED);
      }
    }
  });
}
syncAmbientSpeed();
document.addEventListener('animationstart', syncAmbientSpeed);
document.addEventListener('portfolio:motion', syncAmbientSpeed);
