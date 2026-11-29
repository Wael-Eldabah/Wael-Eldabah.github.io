import {copyEmail} from './src/contact.js';
import {bindRotation} from './src/rotation.js';
import { DEFAULT_MOTION_SPEED } from './src/motion.js?v=11.1';
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let playing = !reduced.matches;
let sceneModule;
let modalWasPlaying = false;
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
// Suspend the exhibition behind any native dialog, including keyboard-opened ones.
function syncDialogState() {
  const open = Boolean(document.querySelector('dialog[open]'));
  document.body.classList.toggle('dialog-open', open);
  document.dispatchEvent(new CustomEvent('portfolio:modal', {detail:{open}}));
}
const dialogObserver=new MutationObserver(syncDialogState);
for (const dialog of $$('dialog')) dialogObserver.observe(dialog,{attributes:true,attributeFilter:['open']});
// Load the painted motion layers after the document can be read.
let scenesPromise;
const loadScenes = () => scenesPromise ||= (async () => {
  try { sceneModule = await import('./dist/cinematic.js?v=11.1'); sceneModule.initScenes(); sceneModule.setKrakenStage(coreStep); syncDialogState(); sceneModule.setMotion(playing); }
  catch (e) { $('#dimensionButton').hidden = true; console.warn('Artwork fallback active.', e.message); }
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
let stageIndex = -1, cipherFrame=0;
const kicker=$('#researchKicker');
function displayKicker(label,animate) {
  cancelAnimationFrame(cipherFrame);
  kicker.textContent=label;
  kicker.dataset.display=label;
  if (!animate || !playing || reduced.matches) return;
  const start=performance.now();
  function decode(now) {
    const fraction=Math.min(1,(now-start)/150);
    kicker.dataset.display=Array.from(label,(c,i)=>c===' ' || i<label.length*fraction ? c : '01·:+'[(i+Math.floor(now/30))%5]).join('');
    if(fraction<1 && playing && !reduced.matches) cipherFrame=requestAnimationFrame(decode);
    else kicker.dataset.display=label;
  }
  cipherFrame=requestAnimationFrame(decode);
}
$('#dockStage').addEventListener('click',()=>setStage((stageIndex+1)%states.length));
$('#dockEmail').addEventListener('click',copyEmail);
function setStage(i) {
  if (i === stageIndex) return;
  const animate=stageIndex>=0; stageIndex = i;
  const s = states[i];
  const colors = ['164,247,223', '207,182,255', '164,222,255', '183,208,255'];
  ['#work', '#research'].forEach(id => $(id).style.setProperty('--signal-rgb', colors[i]));
  $('#socPanel').dataset.step = i;
  // The second period is identical to the first, so the scrolling trace joins cleanly.
  const points=[];
  const amplitude=[8,6,10,4][i];
  for (let x=0; x<=640; x+=2) {
    const phase=(x%320)/320;
    const envelope=.2+.8*Math.sin(phase*Math.PI)**2;
    const signal=Math.sin(phase*Math.PI*12)+.55*Math.sin(phase*Math.PI*28);
    const spike=i===1 ? 28*Math.exp(-((phase-.56)**2)/.00035) : 0;
    const echo=i===2 ? 6*Math.sin(phase*Math.PI*36) : 0;
    points.push((x?'L':'M')+x+' '+(45-(signal*amplitude+echo)*envelope-spike).toFixed(2));
  }
  const curve=points.join(' ');
  $('#flowWave').setAttribute('d',curve);
  $('#traceArea').setAttribute('d',curve+' L640 76 H0 Z');
  if (animate && playing && !reduced.matches) {
    const scope=$('.signal-scope svg');
    scope.getAnimations().forEach(effect=>effect.cancel());
    scope.animate([{opacity:.35},{opacity:1}],{duration:260,easing:'ease-out'});
  }
  $('#traceLabel').textContent=['FLOW CAPTURE','ANOMALY SIGNAL','INDICATOR CONTEXT','RESPONSE REVIEW'][i];
  $('#socModeText').textContent = s.mode;
  $('#workflowCaption').textContent = s.caption;
  displayKicker(s.kicker,animate); $('#dockStage span').textContent=String(i+1).padStart(2,'0')+'/04'; $('#researchTitle').textContent = s.title; $('#researchDescription').textContent = s.description;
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
let sculpturePlaying = !reduced.matches, sculptureRotation = {x:0,y:0};
let focusRenderer, openSequence=0;
const primaryCanvas=$('#dimensionCanvas');
function syncView() {
  focusRenderer?.controlSculpture({speed:Number($('#speedRange').value),zoom:Number($('#zoomRange').value)/100,rotationX:sculptureRotation.x,rotationY:sculptureRotation.y,playing:sculpturePlaying});
}
const drag=bindRotation(sculptureStage,{
  allowCoast:()=>modal.open && sculpturePlaying && !reduced.matches,
  rotate(dx,dy){
    sculptureRotation.y=Math.max(-1,Math.min(1,sculptureRotation.y+dx));
    sculptureRotation.x=Math.max(-1,Math.min(1,sculptureRotation.x+dy));
    focusRenderer?.controlSculpture({rotationX:sculptureRotation.x,rotationY:sculptureRotation.y});
  }
});
function syncSculptureControl() {
  $('#dimensionPause').disabled = reduced.matches;
  $('#dimensionPause').setAttribute('aria-pressed', String(!sculpturePlaying));
  $('#dimensionPause').textContent = sculpturePlaying ? 'PAUSE Ⅱ' : 'PLAY ▷';
  $('#sculpturePulse').disabled = !sculpturePlaying;
  focusRenderer?.controlSculpture({ playing: sculpturePlaying });
}
$('#dimensionButton').addEventListener('click', async () => {
  modalWasPlaying = playing; playing = false; updateMotion(); modal.showModal();
  $('#dimensionClose').focus(); sculptureStage.setAttribute('aria-busy','true');
  const sequence=++openSequence;
  sculpturePlaying=modalWasPlaying && !reduced.matches;
  $('#sculptureHint').textContent='Opening sculpture…';
  await loadScenes();
  if (!modal.open || sequence!==openSequence) return;
  focusRenderer=sceneModule;
  focusRenderer?.openSculpture(primaryCanvas);
  $('#sculptureHint').textContent='Drag or use arrow keys to tilt the artwork.';
  syncView();syncSculptureControl();
  sculptureStage.removeAttribute('aria-busy');
});
$('#dimensionClose').addEventListener('click', () => modal.close());
modal.addEventListener('close', () => {
  ++openSequence; drag.stop(); focusRenderer?.closeSculpture(); focusRenderer=null;
  sculptureStage.removeAttribute('aria-busy');
  playing = modalWasPlaying && !reduced.matches; updateMotion(); if ($('#dimensionButton').getClientRects().length) $('#dimensionButton').focus(); else $('#commandOpen').focus();
});
modal.addEventListener('click', e => { if (e.target === modal) modal.close(); });
$('#dimensionPause').addEventListener('click', () => { sculpturePlaying = !sculpturePlaying; syncSculptureControl(); });
const speedRange = $('#speedRange');
const speedValue = $('#speedValue');
const speedFormat = new Intl.NumberFormat('en', {minimumFractionDigits:1, maximumFractionDigits:2});
function setSculptureSpeed(speed) {
  speedRange.value = String(speed);
  speedValue.value = speedFormat.format(speed) + '×';
  focusRenderer?.controlSculpture({speed});
}
setSculptureSpeed(DEFAULT_MOTION_SPEED);
speedRange.addEventListener('input', () => setSculptureSpeed(speedRange.valueAsNumber));
$('#zoomRange').addEventListener('input', event => {
  $('#zoomValue').textContent=event.target.value+'%';
  focusRenderer?.controlSculpture({zoom:Number(event.target.value)/100});
});
$('#dimensionReset').addEventListener('click', () => {
  $('#zoomRange').value='100'; $('#zoomValue').textContent='100%';
  drag.stop(); sculptureRotation = { x: 0, y: 0 }; setSculptureSpeed(DEFAULT_MOTION_SPEED); focusRenderer?.resetSculpture();
});
$('#sculpturePulse').addEventListener('click', () => { if (sculpturePlaying) focusRenderer?.controlSculpture({ pulse: 1 }); });
reduced.addEventListener('change', () => { sculpturePlaying = !reduced.matches; syncSculptureControl(); });
setStage(0); updateMotion();
$('.scene-dock').hidden = false;
if (useReveals) document.documentElement.dataset.ready = 'true';

const architecture=$('#architecture');
const nodes=$$('.core-nodes button');
const descriptions=$$('li',architecture);
const coreReadout=$('#coreReadout');
const compactDock=matchMedia('(max-width: 800px)');
function showCoreReading() {
  if (compactDock.matches) coreReadout.scrollIntoView({block:'nearest', inline:'nearest', behavior:'instant'});
}
let coreStep=0;
function selectCore(index) {
  if (coreStep===index) return;
  coreStep=index;
  sceneModule?.setKrakenStage(index);
  nodes.forEach((node,i)=>node.setAttribute('aria-pressed',String(i===index)));
  $('h3',coreReadout).textContent=$('h3',descriptions[index]).textContent;
  $('p',coreReadout).textContent=$('p',descriptions[index]).textContent;
}
nodes.forEach((node,i)=>{
  node.addEventListener('focus',()=>{
    selectCore(i);
    if (node.matches(':focus-visible')) showCoreReading();
  });
  node.addEventListener('click',()=>{ selectCore(i); showCoreReading(); });
  node.addEventListener('keydown', event => {
    let next;
    if (event.key==='ArrowRight') next=(i+1)%nodes.length;
    if (event.key==='ArrowLeft') next=(i+nodes.length-1)%nodes.length;
    if (event.key==='Home') next=0;
    if (event.key==='End') next=nodes.length-1;
    if (next!==undefined) { event.preventDefault(); nodes[next].focus(); }
  });
});
$('.core-nodes').hidden=false;
const showArchitecture=$('#openArchitecture');
showArchitecture.hidden=typeof architecture.showModal!=='function';
showArchitecture.addEventListener('click',()=>architecture.showModal());
architecture.addEventListener('click',e=>{if(e.target===architecture)architecture.close();});

import {prepareDownloads, installPreviews} from './src/downloads.js';
prepareDownloads($$('#cv a[download]'));
installPreviews($$('#cv .resume-view'));
