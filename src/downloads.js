// Keep the native, user-activated anchor click, including when preparation fails.
export function prepareDownloads(links) {
  if (!('IntersectionObserver' in window) || !URL.createObjectURL) return;
  const originals = new Map(links.map(link => [link, link.href]));
  const prepared = new Map();
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      prepare(target);
    }
  }, {rootMargin:'300px'});

  async function prepare(link) {
    if (prepared.has(link)) return;
    prepared.set(link, null);
    try {
      const response = await fetch(originals.get(link));
      if (!response.ok) throw Error('PDF unavailable');
      const file = await response.blob();
      if (await file.slice(0, 5).text() !== '%PDF-') throw Error('Invalid document');
      const url = URL.createObjectURL(new Blob([file], {type:'application/octet-stream'}));
      link.href = url;
      prepared.set(link, url);
    } catch {
      prepared.delete(link);
    }
  }

  for (const link of links) {
    observer.observe(link);
    link.addEventListener('focus', () => prepare(link));
  }
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    observer.disconnect();
    for (const url of prepared.values()) if (url) URL.revokeObjectURL(url);
  });
}

// Keep a direct PDF link for modified clicks, unsupported browsers and failed previews.
export function installPreviews(links) {
  const modal=document.querySelector('#cvPreview');
  if (typeof modal.showModal!=='function') return;
  const pages=document.querySelector('#previewPages');
  const original=document.querySelector('#previewPdf');
  let sequence=0;
  for (const link of links) {
    link.addEventListener('click', async event=>{
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const edition=link.closest('article').classList.contains('academic')?'academic':'industry';
      const request=++sequence;
      document.querySelector('#previewTitle').textContent=link.closest('article').querySelector('h3').textContent+' CV';
      original.href=link.href;
      pages.textContent='Loading document…';
      modal.showModal();
      modal.querySelector('button').focus();
      try {
        const response=await fetch('cv/previews/'+edition+'.json');
        if (!response.ok) throw Error('Preview unavailable');
        const sheets=await response.json();
        if (!modal.open || request!==sequence) return;
        const fragment=document.createDocumentFragment();
        sheets.forEach(({image,text},i)=>{
          const page=document.createElement('section');
          page.setAttribute('aria-label','Page '+(i+1)+' of '+sheets.length);
          const img=new Image();
          img.src=image; img.alt=''; img.width=1131; img.height=1600;
          const transcript=document.createElement('p');
          transcript.className='page-transcript'; transcript.textContent=text;
          page.append(img,transcript);fragment.append(page);
        });
        pages.replaceChildren(fragment);
        pages.scrollTop=0;
      } catch {
        if (modal.open && request===sequence) pages.textContent='Use Open original PDF to read the document.';
      }
    });
  }
  modal.addEventListener('click',e=>{if(e.target===modal)modal.close();});
}
