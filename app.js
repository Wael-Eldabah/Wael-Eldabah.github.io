import { DEFAULT_MOTION_SPEED } from './src/motion.js?v=8.4';
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let playing = !reduced.matches;
let sceneModule;
let modalWasPlaying = false;
let dispersed = false;
const motionButton = $('#globalMotion');

function updateMotion() {
  document.body.classList.toggle('motion-paused', !playing);
  motionButton.disabled = reduced.matches;
  motionButton.setAttribute('aria-pressed', String(!playing));
  motionButton.setAttribute('aria-label', playing ? 'Pause animation' : 'Play animation');
  motionButton.textContent = playing ? 'Ⅱ' : '▷';
  sceneModule?.setMotion(playing);
  document.dispatchEvent(new CustomEvent('portfolio:motion', { detail: { playing } }));
}
motionButton.addEventListener('click', () => { playing = !playing; updateMotion(); });
reduced.addEventListener('change', () => { playing = !reduced.matches; updateMotion(); });
$('#disperseButton').addEventListener('click', e => {
  dispersed = !dispersed;
  const button = e.currentTarget;
  button.setAttribute('aria-pressed', String(dispersed));
  button.textContent = dispersed ? 'Reassemble' : 'Split sculpture';
  sceneModule?.setSpread(dispersed);
});
// Keep the readable HTML and environment available before loading any 3D code.
let scenesPromise;
const loadScenes = () => scenesPromise ||= (async () => {
  try { sceneModule = await import('./dist/cinematic.js?v=9.0'); sceneModule.initScenes(); sceneModule.setMotion(playing); sceneModule.setSpread(dispersed); }
  catch (e) { $('#disperseButton').hidden = true; $('#dimensionButton').hidden = true; console.warn('Artwork fallback active.', e.message); }
})();
if ('requestIdleCallback' in window) requestIdleCallback(loadScenes, { timeout: 600 }); else setTimeout(loadScenes, 60);

$('#year').textContent = new Date().getFullYear();
const menu = $('#mobileNav');
const menuButton = $('#menuToggle');
menuButton.hidden = false;
function closeMenu() { menu.hidden = true; menuButton.setAttribute('aria-expanded', 'false'); menuButton.setAttribute('aria-label', 'Open navigation'); }
menuButton.addEventListener('click', () => { const open = menu.hidden; menu.hidden = !open; menuButton.setAttribute('aria-expanded', String(open)); menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation'); });
$$('.mobile-nav a').forEach(a => a.addEventListener('click', closeMenu));
addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { closeMenu(); menuButton.focus(); } });
const portrait = $('.portrait-image');
portrait.addEventListener('error', () => portrait.classList.add('is-unavailable'));
if (portrait.complete && !portrait.naturalWidth) portrait.classList.add('is-unavailable');

const useReveals = 'IntersectionObserver' in window;
if (useReveals) {
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('revealed');
      reveal.unobserve(entry.target);
    }
  }, {threshold: .05, rootMargin: '80px'});
  $$('.reveal').forEach(el => reveal.observe(el));
}

const states = [
  { mode: 'Capture packets', caption: 'Related packets form a network flow.', kicker: 'PACKET CAPTURE', title: 'From packets to flows.', description: 'Scapy and PyShark capture packets. EyeGuard groups related traffic into flows and extracts the features used for detection.', tags: ['PYTHON', 'SCAPY', 'PYSHARK'] },
  { mode: 'Detect an anomaly', caption: 'A flow that breaks the pattern becomes a candidate for review.', kicker: 'ANOMALY DETECTION', title: 'Find the unusual flow.', description: 'The project explores Isolation Forest for anomaly detection and compares supervised classifiers, including LightGBM and XGBoost, on benchmark network traffic.', tags: ['ISOLATION FOREST', 'LIGHTGBM', 'XGBOOST'] },
  { mode: 'Enrich an indicator', caption: 'Reputation sources add context to an indicator.', kicker: 'THREAT INTELLIGENCE', title: 'Give the alert context.', description: 'EyeGuard can look up an indicator in sources such as VirusTotal, AlienVault OTX and AbuseIPDB. The extra context helps an analyst decide what to investigate.', tags: ['VIRUSTOTAL', 'OTX', 'ABUSEIPDB'] },
  { mode: 'Review a response', caption: 'Proposed workflow: an analyst reviews the next action.', kicker: 'RESPONSE DESIGN · ROADMAP', title: 'Put the analyst in the loop.', description: 'The response design explores how policy rules and connectors could help an analyst choose a next action. Automated containment is a proposal for future work.', tags: ['ANALYST REVIEW', 'POLICY', 'ROADMAP'] }
];
let stageIndex = -1;
function setStage(i) {
  if (i === stageIndex) return;
  stageIndex = i;
  const s = states[i];
  const colors = ['164,247,223', '207,182,255', '164,222,255', '183,208,255'];
  ['#work', '#research'].forEach(id => $(id).style.setProperty('--signal-rgb', colors[i]));
  $('#socPanel').dataset.step = i;
  // The second period is identical to the first, so the scrolling trace joins cleanly.
  const amplitudes = [3, 8, 5, 2];
  const points = [];
  for (let x = 0; x <= 640; x += 4) {
    const phase = x % 320;
    const peak = i === 1 && phase > 180 && phase < 198 ? (1 - Math.abs(phase-189)/9)*13 : 0;
    const y = 19 + amplitudes[i] * (.6*Math.sin(phase*Math.PI/40) + .4*Math.sin(phase*Math.PI/16)) - peak;
    points.push((x ? 'L' : 'M') + x + ' ' + y.toFixed(1));
  }
  $('#flowWave').setAttribute('d', points.join(' '));
  $('#socModeText').textContent = s.mode;
  $('#workflowCaption').textContent = s.caption;
  $('#researchKicker').textContent = s.kicker; $('#researchTitle').textContent = s.title; $('#researchDescription').textContent = s.description;
  $('#researchTags').replaceChildren(...s.tags.map(t => { const el = document.createElement('span'); el.textContent = t; return el; }));
  $$('.soc-switch,.stage').forEach(button => {
    const selected = Number(button.dataset.index) === i;
    button.classList.toggle('active', selected);
    if (button.classList.contains('stage')) {
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    } else button.setAttribute('aria-pressed', String(selected));
  });
  $('#researchDetail').setAttribute('aria-labelledby', `workflow-1-${i}`);
  document.dispatchEvent(new CustomEvent('portfolio:stage', { detail: { index: i } }));
}
$$('.soc-switches,.research-list').forEach((list, group) => {
  const tabs = $$('button[data-index]', list);
  tabs.forEach((button, i) => {
    button.id = `workflow-${group}-${i}`; button.setAttribute('aria-controls', group ? 'researchDetail' : 'socPanel');
    button.addEventListener('click', () => setStage(i));
    button.addEventListener('keydown', e => {
      let target;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') target = (i + 1) % tabs.length;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') target = (i + tabs.length - 1) % tabs.length;
      if (e.key === 'Home') target = 0;
      if (e.key === 'End') target = tabs.length - 1;
      if (target !== undefined) { e.preventDefault(); setStage(target); tabs[target].focus(); }
    });
  });
});
$('#researchDetail').setAttribute('aria-live', 'polite');

// The same solid sculpture, isolated from the background site's motion state.
const modal = $('#dimensionModal'), sculptureStage = $('#sculptureStage');
let sculpturePlaying = !reduced.matches, sculptureRotation = { x: 0, y: 0 }, sculptureDrag;
function syncSculptureControl() {
  $('#dimensionPause').disabled = reduced.matches;
  $('#dimensionPause').setAttribute('aria-pressed', String(!sculpturePlaying));
  $('#dimensionPause').textContent = sculpturePlaying ? 'PAUSE Ⅱ' : 'PLAY ▷';
  $('#sculpturePulse').disabled = !sculpturePlaying;
  sceneModule?.controlSculpture({ playing: sculpturePlaying });
}
$('#dimensionButton').addEventListener('click', async () => {
  modalWasPlaying = playing; playing = false; updateMotion(); modal.showModal();
  document.dispatchEvent(new CustomEvent('portfolio:modal', { detail: { open: true } }));
  $('#dimensionClose').focus(); sculptureStage.setAttribute('aria-busy','true');
  await loadScenes();
  if (!modal.open) return;
  if (sceneModule) {
    const state = sceneModule.openSculpture($('#dimensionCanvas'));
    sculpturePlaying = state.playing;
    $('#sculptureHint').textContent = state.renderer === 'webgl' ? 'DRAG TO ROTATE · ARROW KEYS TO EXPLORE' : 'DRAG TO SHIFT PERSPECTIVE · ARROW KEYS TO EXPLORE';
    syncSculptureControl();
  } else { $('#sculptureHint').textContent = 'OBSIDIAN / VIOLET / MINT'; }
  sculptureStage.removeAttribute('aria-busy');
});
$('#dimensionClose').addEventListener('click', () => modal.close());
modal.addEventListener('close', () => {
  sceneModule?.closeSculpture(); sculptureDrag = null;
  document.dispatchEvent(new CustomEvent('portfolio:modal', { detail: { open: false } }));
  playing = modalWasPlaying && !reduced.matches; updateMotion(); $('#dimensionButton').focus();
});
modal.addEventListener('click', e => { if (e.target === modal) modal.close(); });
$('#dimensionPause').addEventListener('click', () => { sculpturePlaying = !sculpturePlaying; syncSculptureControl(); });
$('#speedRange').addEventListener('input', e => {
  const speed = Number(e.target.value); $('#speedValue').textContent = `${speed.toFixed(1)}×`; sceneModule?.controlSculpture({ speed });
});
$('#dimensionReset').addEventListener('click', () => {
  sculptureRotation = { x: 0, y: 0 }; $('#speedRange').value = String(DEFAULT_MOTION_SPEED); $('#speedValue').textContent = `${DEFAULT_MOTION_SPEED.toFixed(1)}×`; sceneModule?.resetSculpture();
});
$('#sculpturePulse').addEventListener('click', () => { if (sculpturePlaying) sceneModule?.controlSculpture({ pulse: 1 }); });
function moveSculpture(dx,dy) {
  sculptureRotation.x = Math.max(-.9,Math.min(.9,sculptureRotation.x + dy));
  const is3D = $('#dimensionCanvas').dataset.state === 'webgl';
  sculptureRotation.y = is3D ? sculptureRotation.y + dx : Math.max(-1.4,Math.min(1.4,sculptureRotation.y + dx));
  sceneModule?.controlSculpture({ rotationX: sculptureRotation.x, rotationY: sculptureRotation.y });
}
sculptureStage.addEventListener('pointerdown', e => { sculptureDrag = { x: e.clientX, y: e.clientY }; sculptureStage.setPointerCapture(e.pointerId); });
sculptureStage.addEventListener('pointermove', e => {
  if (!sculptureDrag) return;
  moveSculpture((e.clientX-sculptureDrag.x)*.006,(e.clientY-sculptureDrag.y)*.004);
  sculptureDrag = { x: e.clientX, y: e.clientY };
});
sculptureStage.addEventListener('pointerup', () => { sculptureDrag = null; });
sculptureStage.addEventListener('pointercancel', () => { sculptureDrag = null; });
sculptureStage.addEventListener('keydown', e => {
  const direction = { ArrowLeft: [-.12,0], ArrowRight: [.12,0], ArrowUp: [0,-.08], ArrowDown: [0,.08] }[e.key];
  if (direction) { e.preventDefault(); moveSculpture(...direction); }
});
reduced.addEventListener('change', () => { sculpturePlaying = !reduced.matches; syncSculptureControl(); });
setStage(0); updateMotion();
$('.scene-dock').hidden = false;
if (useReveals) document.documentElement.dataset.ready = 'true';
