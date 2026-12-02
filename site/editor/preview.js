(async()=>{
  const remote=window.portfolioRemote;
  if(!await remote.ready){document.body.textContent='미리보기를 열려면 관리자 화면에서 로그인해 주세요.';return;}
  try{
    const path=new URL(location.href).searchParams.get('path')||'/index.html';
    const result=await(await remote.request('/remote/preview?path='+encodeURIComponent(path))).json();
    const doc=new DOMParser().parseFromString(result.html,'text/html');
    doc.querySelector('[data-research-tabs]')?.removeAttribute('data-research-tabs');
    for(const element of doc.querySelectorAll('[href],[src]'))for(const attr of ['href','src']){
      const value=element.getAttribute(attr);if(!value)continue;
      if(remote.isUpload(value))element.setAttribute(attr,await remote.asset(value));
      else if(value.startsWith('/preview/')){const target=new URL(value,location.origin);element.setAttribute(attr,'/admin/preview.html?path='+encodeURIComponent(target.pathname.slice(8))+(target.search?'&'+target.search.slice(1):'')+target.hash);}
      else if(value==='/admin')element.setAttribute(attr,'/admin/');
    }
    // Only our known stylesheet and script are executed; page text is server-escaped.
    document.title='초안 미리보기 · '+doc.title;
    document.documentElement.lang=doc.documentElement.lang;
    for(const stylesheet of doc.querySelectorAll('link[rel="stylesheet"]'))document.head.append(stylesheet.cloneNode(true));
    document.body.className=doc.body.className;document.body.innerHTML=doc.body.innerHTML;
    const script=document.createElement('script');script.src='/assets/site.js';document.body.append(script);
  }catch(e){document.body.textContent=e.message;}
})();
