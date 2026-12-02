/* GitHub Pages editor transport. Identity is verified by the existing owner service. */
(() => {
  'use strict';
  const server='https://jae-heung-lee.amicablecape64.chatgpt.site';
  const sessionKey='portfolio-owner-session',loginKey='portfolio-login-check';
  let session;try{session=JSON.parse(sessionStorage.getItem(sessionKey)||'null');}catch{}
  const files=new Map();
  const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
  const $=id=>document.getElementById(id);
  async function login(){
    const verifier=random(),state=random(),digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier));
    const challenge=btoa(String.fromCharCode(...new Uint8Array(digest))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
    sessionStorage.setItem(loginKey,JSON.stringify({verifier,state}));
    location.assign(server+'/remote/signin?challenge='+challenge+'&state='+state);
  }
  function showLogin(message='등록한 관리자 계정으로 로그인해 주세요.'){
    session=null;sessionStorage.removeItem(sessionKey);
    if($('editor-login')){$('editor-login').hidden=false;$('login-message').textContent=message;document.querySelector('.editor-shell').hidden=true;}
  }
  async function request(path,options={}){
    if(!session||session.expiresAt<Date.now()){showLogin();throw Object.assign(new Error('다시 로그인해 주세요.'),{status:401});}
    const response=await fetch(server+path,{...options,credentials:'omit',cache:'no-store',headers:{...options.headers,Authorization:'Bearer '+session.token}});
    if(response.status===401)showLogin('로그인이 만료되었습니다. 다시 로그인해 주세요.');
    if(!response.ok){const data=await response.json().catch(()=>({}));throw Object.assign(new Error(data.error||'연결에 실패했습니다. 잠시 후 다시 시도해 주세요.'),{status:response.status});}
    return response;
  }
  const uploadPath=value=>{try{const url=new URL(value,location.origin);return /^\/uploads\/[a-f0-9-]{36}\.(pdf|png|jpg|webp)$/.test(url.pathname)?url.pathname:null;}catch{return null;}};
  async function asset(path){const upload=uploadPath(path);if(!upload)return new URL(path,location.origin).href;if(!files.has(upload))files.set(upload,request('/remote/file?path='+encodeURIComponent(upload)).then(r=>r.blob()).then(blob=>URL.createObjectURL(blob)).catch(error=>{files.delete(upload);throw error;}));return files.get(upload);}
  async function openFile(path){const view=window.open('about:blank','_blank');if(view)view.opener=null;try{const url=await asset(path);if(view)view.location=url;else window.open(url,'_blank','noopener');}catch(e){view?.close();throw e;}}
  async function downloadBackup(){const response=await request('/remote/api/export'),blob=await response.blob(),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='homepage-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
  async function logout(){await request('/remote/logout',{method:'POST'});for(const p of files.values())p.then(URL.revokeObjectURL);files.clear();showLogin('로그아웃했습니다.');location.replace('/admin/');}
  const ready=(async()=>{
    const url=new URL(location.href),code=url.searchParams.get('code'),state=url.searchParams.get('state');
    if(code){
      history.replaceState(null,'',location.pathname+location.hash);
      let check;try{check=JSON.parse(sessionStorage.getItem(loginKey)||'null');}catch{}
      if(!check||check.state!==state){showLogin('로그인 확인을 다시 시작해 주세요.');return false;}
      try{
        const response=await fetch(server+'/remote/session',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({code,state,verifier:check.verifier})});
        const result=await response.json();if(!response.ok)throw new Error(result.error);
        session=result;sessionStorage.setItem(sessionKey,JSON.stringify(session));sessionStorage.removeItem(loginKey);
      }catch(e){showLogin(e.message);return false;}
    }
    if(!session||session.expiresAt<Date.now()){showLogin();return false;}
    if($('editor-login')){$('editor-login').hidden=true;document.querySelector('.editor-shell').hidden=false;}
    return true;
  })();
  window.portfolioRemote={server,ready,login,logout,request,asset,openFile,downloadBackup,isUpload:path=>!!uploadPath(path),url:path=>uploadPath(path)?server+uploadPath(path):new URL(path,location.origin).href,
    api:async(path,body,options={})=>{if(body!==undefined){options={...options,method:'POST',headers:{...options.headers,'Content-Type':'application/json'},body:JSON.stringify(body)};}return(await request('/remote/api/'+path,options)).json();}
  };
  $('login-button')?.addEventListener('click',()=>login().catch(e=>$('login-message').textContent=e.message));
  $('logout-link')?.addEventListener('click',event=>{event.preventDefault();if(confirm('편집 모드에서 로그아웃할까요? 저장하지 않은 내용은 먼저 저장해 주세요.'))logout().catch(e=>alert(e.message));});
})();
