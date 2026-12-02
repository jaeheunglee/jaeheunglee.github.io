// GitHub serves the design and baseline HTML. Only the published revision is read.
(async()=>{
  const server='https://jae-heung-lee.amicablecape64.chatgpt.site';
  try{
    const response=await fetch(server+'/public/page?path='+encodeURIComponent(location.pathname),{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(6000)});
    if(!response.ok)throw new Error('Content service unavailable');
    const result=await response.json();
    // Rendering fixes can change HTML without changing the owner's saved content.
    // Always apply the current published render, including those presentation fixes.
    {
      const {formatScientificDocument}=await import('/assets/scientific-text.js');
      const page=new DOMParser().parseFromString(formatScientificDocument(result.html),'text/html');
      document.title=page.title;document.documentElement.lang=page.documentElement.lang;
      document.body.className=page.body.className;
      document.querySelector('.shell').replaceWith(page.querySelector('.shell'));
      document.querySelector('.figure-dialog')?.replaceWith(page.querySelector('.figure-dialog'));
      const description=page.querySelector('meta[name="description"]');if(description)document.querySelector('meta[name="description"]').content=description.content;
    }
    document.documentElement.dataset.contentRevision=result.revision;
  }catch{document.documentElement.dataset.contentFallback='true';}
  finally{
    const script=document.createElement('script');script.src='/assets/site.js';document.body.append(script);
    document.documentElement.dataset.contentReady='true';
  }
})();
