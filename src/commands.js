const palette = document.querySelector('#commandPalette');
const trigger = document.querySelector('#commandOpen');
const search = document.querySelector('#commandSearch');
const list = document.querySelector('#commandList');
const status = document.querySelector('#commandStatus');
const closeButton = document.querySelector('#commandClose');
const motion = document.querySelector('#globalMotion');
const email = document.querySelector('a[href^="mailto:"]').href.slice(7);
const destinations = [
  ['Home', '#home'], ['Projects · EyeGuard', '#work'], ['Project · Kraken', '#kraken'],
  ['Credentials', '#credentials'], ['About', '#about'], ['Research · EyeGuard method', '#research'],
  ['Experience', '#experience'], ['CVs', '#cv'], ['Contact', '#contact'],
  ['Open Industry CV', document.querySelector('[aria-label="View Industry CV"]').getAttribute('href')],
  ['Open Academic & Research CV', document.querySelector('[aria-label="View Academic and Research CV"]').getAttribute('href')],
  ['Verify eJPT on INE', document.querySelector('.exam-actions a').href]
];
let opener;
let destinationFocus;
function render() {
  const query = search.value.trim().toLowerCase();
  const fragment = document.createDocumentFragment();
  const actions = [...destinations, ['Copy email address', 'copy'], [motion.getAttribute('aria-pressed') === 'true' ? 'Play animation' : 'Pause animation', 'motion']];
  for (const [name, target] of actions) {
    if (!(name + ' ' + (target === 'copy' ? email : '')).toLowerCase().includes(query)) continue;
    const action = target === 'copy' || target === 'motion';
    const el = document.createElement(action ? 'button' : 'a');
    if (action) { el.type = 'button'; el.dataset.action = target; }
    else el.setAttribute('href', target);
    el.textContent = name;
    fragment.append(el);
  }
  list.replaceChildren(fragment);
  status.textContent = list.childElementCount ? '' : 'No matching actions.';
}
function openPalette() {
  if (document.querySelector('dialog[open]')) return;
  opener = document.activeElement;
  destinationFocus = null;
  search.value = '';
  render();
  palette.showModal();
  search.focus();
}
trigger.addEventListener('click', openPalette);
closeButton.addEventListener('click', () => palette.close());
palette.addEventListener('click', event => { if (event.target === palette) palette.close(); });
palette.addEventListener('close', () => {
  if (destinationFocus) {
    destinationFocus.setAttribute('tabindex', '-1');
    destinationFocus.focus({preventScroll:true});
    destinationFocus = null;
  } else if (opener?.isConnected) opener.focus({preventScroll:true});
});
search.addEventListener('input', render);
list.addEventListener('click', async event => {
  const item = event.target.closest('a,button');
  if (!item) return;
  if (item.dataset.action === 'copy') {
    try { await navigator.clipboard.writeText(email); status.textContent = 'Email address copied.'; }
    catch { status.textContent = 'Email: ' + email; }
    return;
  }
  if (item.dataset.action === 'motion') {
    if (motion.disabled) { status.textContent = 'Your device prefers reduced motion.'; return; }
    motion.click(); palette.close(); return;
  }
  const href = item.getAttribute('href');
  if (href?.startsWith('#')) destinationFocus = document.getElementById(href.slice(1));
  palette.close();
});
palette.addEventListener('keydown', event => {
  const options = Array.from(list.children);
  if (!options.length) return;
  const i = options.indexOf(document.activeElement);
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    const next = event.key === 'ArrowDown' ? (i+1) % options.length : (i <= 0 ? options.length-1 : i-1);
    options[next].focus();
  } else if (event.key === 'Enter' && event.target === search) {
    event.preventDefault(); options[0].click();
  }
});
document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'k') {
    if (!palette.open && document.querySelector('dialog[open]')) return;
    event.preventDefault();
    if (palette.open) palette.close(); else openPalette();
  }
});
if (typeof palette.showModal === 'function') trigger.hidden = false;
