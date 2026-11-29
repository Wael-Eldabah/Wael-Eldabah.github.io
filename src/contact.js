let clearTimer;
export async function copyEmail() {
  const address=document.querySelector('a[href^="mailto:"]').href.slice(7);
  const toast=document.querySelector('#copyToast');
  // Keep feedback inside the top layer while a modal is open.
  (document.querySelector('dialog[open]') || document.body).append(toast);
  let message;
  try { await navigator.clipboard.writeText(address); message='Email address copied'; }
  catch { message=address; }
  toast.textContent=message;
  toast.classList.add('visible');
  clearTimeout(clearTimer);
  clearTimer=setTimeout(()=>{toast.classList.remove('visible');toast.textContent='';},2500);
}
