import {scientificHtml} from '../assets/scientific-text.js';
import {createScientificField} from './rich-field.js';
/* Private owner editor. All publishing and authorization are enforced on the server. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  let state, data, dirty = false, busy = false, page = 'dashboard';
  const selections = {}, filters = {};
  const sections = [ ['dashboard','시작'], ['about','소개 · 프로필'], ['research','연구'], ['papers','논문'], ['talks','발표'], ['projects','과제'], ['awards','수상 · 장학'], ['patents','특허'], ['cv','CV · 파일'], ['history','백업 · 복원'] ];
  const paperGroups = [['first','제1저자'],['co','공동저자'],['review','투고 원고']];
  const talkTypes = [['invited','초청강연'],['oral','구두발표'],['poster','포스터']];
  const talkLabels = {invited:{en:'Invited talk',ko:'초청강연'},oral:{en:'Oral presentation',ko:'구두발표'},poster:{en:'Poster presentation',ko:'포스터발표'}};
  const pair = () => ({en:'',ko:''});
  const uid = prefix => prefix + '-' + crypto.randomUUID();
  const allPapers = () => [...data.catalog.first,...data.catalog.co];
  const allStudies = () => data.research.areas.flatMap(a=>a.studies);
  const abs = path => window.portfolioRemote ? window.portfolioRemote.url(path) : '/' + String(path || '').replace(/^\//,'');
  const dateText = value => value ? new Date(value).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}) : '첫 게시본';
  const titleOf = item => typeof item.title === 'object' ? item.title.ko || item.title.en || '새 항목' : item.title || item.country?.ko || item.country?.en || '새 항목';
  const el = (tag, cls, text) => { const n=document.createElement(tag); if(cls)n.className=cls; if(text!==undefined)n.innerHTML=scientificHtml(text); return n; };
  function button(text, run, cls='button') { const n=el('button',cls,text); n.type='button'; n.addEventListener('click',()=>{if(!busy)Promise.resolve(run()).catch(report);}); return n; }
  function link(text,href) { const n=el('a','',text); n.href=href; n.target='_blank'; n.rel='noopener'; if(window.portfolioRemote?.isUpload(href))n.addEventListener('click',event=>{event.preventDefault();window.portfolioRemote.openFile(href).catch(report);});if(window.portfolioRemote&&href==='/admin/api/export')n.addEventListener('click',event=>{event.preventDefault();window.portfolioRemote.downloadBackup().catch(report);});return n; }
  function message(text,error=false) { const box=$('message'); box.replaceChildren(); box.className=error?'error':'success'; if(text)box.append(el('p','',text)); }
  function report(error) { message(error.message || String(error),true); if(error.status===401&&!window.portfolioRemote){const a=link('다시 로그인','/signin-with-chatgpt?return_to=/admin');a.target='_top';$('message').append(a);} }
  function status() {
    $('status').textContent = busy ? '처리 중입니다…' : dirty ? '저장하지 않은 변경 사항이 있습니다.' : state?.draftRevision !== state?.publishedRevision ? '초안 저장됨 · 아직 공개되지 않았습니다.' : '공개 홈페이지와 같은 내용입니다.';
    for(const id of ['save-btn','preview-btn','publish-btn'])$(id).disabled=busy||!state;
    $('save-btn').disabled ||= !dirty;
    $('publish-btn').disabled ||= !dirty && state?.draftRevision===state?.publishedRevision;
    $('app').inert=busy;
    $('nav').inert=busy;
  }
  function change(){dirty=true;status();}
  async function api(path,body,options={}) {
    if(window.portfolioRemote)return window.portfolioRemote.api(path,body,options);
    const opts={credentials:'same-origin',...options,headers:{...options.headers}};
    if(body!==undefined){opts.method='POST';opts.headers['Content-Type']='application/json';opts.body=JSON.stringify(body);}
    if(opts.method==='POST')opts.headers['X-Editor-Action']='1';
    const response=await fetch('/admin/api/'+path,opts);
    const result=await response.json().catch(()=>({error:'서버 응답을 읽지 못했습니다. 잠시 후 다시 시도해 주세요.'}));
    if(!response.ok){const error=new Error(result.error||'요청을 처리하지 못했습니다.');error.status=response.status;throw error;}
    return result;
  }
  async function task(fn){busy=true;status();try{return await fn();}finally{busy=false;status();}}
  function accept(next){state=next;data=next.data;dirty=false;status();}
  async function save(){if(!dirty)return;await task(async()=>{accept(await api('save',{baseRevision:state.draftRevision,data}));message('초안을 저장했습니다. 공개 홈페이지는 게시를 누르면 바뀝니다.');});render();}
  async function publish(){if(!confirm('현재 내용을 공개 홈페이지에 게시할까요?'))return;await save();await task(async()=>{accept(await api('publish',{baseRevision:state.draftRevision}));message('게시했습니다. 공개 홈페이지에 반영되었습니다.');});render();}
  async function preview(){const view=window.open('about:blank','_blank');const target=window.portfolioRemote?'/admin/preview.html':'/preview/index.html';if(view)view.opener=null;try{await save();if(view)view.location=target;else{message('미리보기를 열 준비가 되었습니다.');$('message').append(link('저장된 초안 보기',target));}}catch(e){view?.close();throw e;}}
  function field(parent,label,value,set,{type='text',rows=0,placeholder='',help='',rich=true}={}) {
    if(rich&&type==='text'&&!/^(?:DOI|연도|온라인 공개 연도|권·페이지|과제 \/ 실험 번호|연락 이메일|Google Scholar|ResearchGate|Scopus|LinkedIn|ORCID|승인 시점|출원.*번호|등록.*번호)/.test(label)){
      const {box,input}=createScientificField({label,value,rows,placeholder,change:v=>{set(v);change();}});
      if(help)box.append(el('span','help',help));parent.append(box);return input;
    }
    const wrap=el('label','field'),caption=el('span','field-label',label),input=el(rows?'textarea':'input');
    if(rows)input.rows=rows;else input.type=type;
    input.value=value??'';input.placeholder=placeholder;input.addEventListener('input',()=>{set(input.value);change();});
    wrap.append(caption,input);if(help)wrap.append(el('span','help',help));parent.append(wrap);return input;
  }
  function bilingual(parent,label,obj,key,rows=0) {
    if(!obj[key])obj[key]=pair();const box=el('fieldset');box.append(el('legend','',label));const grid=el('div','pair');
    for(const lang of ['en','ko'])field(grid,lang==='en'?'English':'한국어',obj[key][lang],v=>obj[key][lang]=v,{rows,rich:!/(기간|날짜|일자)/.test(label)});
    box.append(grid);parent.append(box);return box;
  }
  function select(parent,label,value,choices,set) {
    const wrap=el('label','field');wrap.append(el('span','field-label',label));const input=el('select');
    for(const [v,t]of choices){const option=el('option','',t);option.value=v;input.append(option);}input.value=value;
    input.addEventListener('change',()=>{set(input.value);change();});wrap.append(input);parent.append(wrap);return input;
  }
  function check(parent,label,value,set) {
    const wrap=el('label','checkbox-field'),input=el('input');input.type='checkbox';input.checked=!!value;
    input.addEventListener('change',()=>{set(input.checked);change();});wrap.append(input,el('span','',label));parent.append(wrap);return input;
  }
  function panel(title,help='') {const box=el('section','panel'),heading=el('div','panel-heading');heading.append(el('h2','',title));if(help)heading.append(el('p','help',help));box.append(heading);$('app').append(box);return box;}
  function tabBar(parent,choices,current,run) {const bar=el('div','section-tabs');for(const[k,t]of choices){const b=button(t,()=>run(k),'');b.setAttribute('aria-selected',String(current===k));bar.append(b);}parent.append(bar);}
  function listEditor(parent,key,items,edit,{create,remove,meta=()=>'',reorder=true}={}) {
    const toolbar=el('div','toolbar');const search=el('input');search.type='search';search.placeholder='목록에서 검색';search.setAttribute('aria-label','목록 검색');search.value=filters[key]||'';toolbar.append(search);
    if(create)toolbar.append(button('＋ 항목 추가',()=>{items.unshift(create());selections[key]=0;filters[key]='';change();render();}));parent.append(toolbar);
    if(!items.length){parent.append(el('p','empty','등록된 항목이 없습니다. 항목 추가를 눌러 주세요.'));return;}
    let index=Math.min(selections[key]||0,items.length-1);const layout=el('div','list-editor'),list=el('div','item-list'),form=el('div','form-card');layout.append(list,form);parent.append(layout);
    function rows(){list.replaceChildren();const query=search.value.toLowerCase();items.forEach((item,i)=>{if(query&&!JSON.stringify(item).toLowerCase().includes(query))return;const b=button('',()=>{selections[key]=i;render();},'item-row'+(i===index?' active':''));b.append(el('span','item-title',titleOf(item)),el('span','item-meta',meta(item)));if(i===index)b.setAttribute('aria-current','true');list.append(b);});}
    search.addEventListener('input',()=>{filters[key]=search.value;rows();});rows();form.append(el('h3','',titleOf(items[index])));edit(form,items[index],index);
    const actions=el('div','actions');
    if(reorder)for(const[step,label]of [[-1,'↑ 위로'],[1,'↓ 아래로']]){const b=button(label,()=>{const to=index+step;[items[index],items[to]]=[items[to],items[index]];selections[key]=to;change();render();},'button small');b.disabled=index+step<0||index+step>=items.length;actions.append(b);}
    if(remove!==false)actions.append(button('항목 삭제',()=>{if(!confirm('이 항목을 초안에서 삭제할까요? 게시 전에는 공개 홈페이지가 바뀌지 않습니다.'))return;if(typeof remove==='function')remove(items[index]);items.splice(index,1);selections[key]=Math.max(0,index-1);change();render();},'button small danger'));
    form.append(actions);form.addEventListener('input',()=>{rows();form.querySelector('h3').innerHTML=scientificHtml(titleOf(items[index]));});
  }
  function imageUpload(parent,label,obj,key,{optional=false}={}) {
    const box=el('div','file-card');box.append(el('h3','',label));const value=obj[key];
    if(value?.src){const img=el('img','preview-image');img.alt=label;box.append(img);if(window.portfolioRemote)window.portfolioRemote.asset(value.src).then(src=>img.src=src).catch(report);else img.src=abs(value.src);}
    else box.append(el('p','help','아직 등록된 이미지가 없습니다.'));
    const input=el('input');input.type='file';input.accept='image/png,image/jpeg,image/webp';input.setAttribute('aria-label',label+' 파일 선택');
    input.addEventListener('change',async()=>{const file=input.files[0];if(!file)return;try{const upload=await sendFile(file);obj[key]={src:upload.src,width:upload.width,height:upload.height,alt:value?.alt||pair()};change();message('이미지를 올렸습니다. 초안 저장 후 미리보기에서 확인해 주세요.');render();}catch(e){input.value='';report(e);}});box.append(input,el('p','help','PNG · JPG · WebP / 20MB 이하. 원본 비율을 유지합니다.'));
    if(optional&&value)box.append(button('이미지 제거',()=>{delete obj[key];change();render();},'button small'));
    parent.append(box);if(value)bilingual(parent,'이미지 설명 (접근성)',value,'alt',2);
  }
  async function sendFile(file){if(file.size>20*1024*1024)throw new Error('20MB 이하의 파일을 선택해 주세요.');return task(()=>api('upload',undefined,{method:'POST',body:file,headers:{'Content-Type':file.type,'X-File-Name':encodeURIComponent(file.name)}}));}
  function recordFields(parent,item){bilingual(parent,'기간 / 날짜',item,'period');bilingual(parent,'제목',item,'title',2);bilingual(parent,'설명',item,'body',3);}
  function newRecord(prefix){return{id:uid(prefix),period:pair(),title:pair(),body:pair()};}
  function movePaper(p,oldGroup,newGroup){if(oldGroup===newGroup)return;if(newGroup==='review'){unlinkPaper(p);p.status='submitted';}else{p.year ||= String(new Date().getFullYear());delete p.status;}data.catalog[oldGroup].splice(data.catalog[oldGroup].indexOf(p),1);data.catalog[newGroup].unshift(p);selections.paperGroup=newGroup;selections['paper-'+newGroup]=0;change();render();}
  function unlinkPaper(p){if(!p.doi)return;data.content.featured=data.content.featured.filter(d=>d!==p.doi);delete data.content.featuredStudies[p.doi];for(const s of allStudies())s.papers=s.papers.filter(d=>d!==p.doi);}
  function updateDOI(p,value){const old=p.doi;p.doi=value.trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i,'');if(typeof old==='string'&&old!==p.doi){data.content.featured=data.content.featured.map(d=>d===old?p.doi:d);if(data.content.featuredStudies[old]){data.content.featuredStudies[p.doi]=data.content.featuredStudies[old];delete data.content.featuredStudies[old];}for(const s of allStudies())s.papers=s.papers.map(d=>d===old?p.doi:d);}}
  function paperForm(parent,p,group){
    select(parent,'논문 구분',group,paperGroups,v=>movePaper(p,group,v));
    field(parent,'논문 제목',p.title,v=>p.title=v,{rows:3});field(parent,'저자',p.authors,v=>p.authors=v,{rows:2,help:'쉼표로 구분합니다. 본인 이름을 J.H. Lee로 입력하면 홈페이지에서 굵게 표시됩니다.'});
    field(parent,'학술지',p.journal,v=>p.journal=v);
    if(group==='review')select(parent,'원고 상태',p.status,[['submitted','Submitted'],['review','Under review'],['revision','Under revision']],v=>p.status=v);
    else{const grid=el('div','field-grid');field(grid,'인용 연도',p.year,v=>p.year=v,{placeholder:'2027',rich:false,help:'출판사 인용 정보의 연도. 권·호가 아직 없으면 온라인 공개 연도를 사용하세요.'});field(grid,'권·페이지 / 논문 번호',p.reference,v=>p.reference=v,{placeholder:'000, 123456'});parent.append(grid);field(parent,'DOI',p.doi,v=>updateDOI(p,v),{placeholder:'10.1016/…',help:'DOI 주소 전체를 붙여 넣어도 됩니다.'});check(parent,'게재 승인 상태 (Accepted)',p.accepted,v=>p.accepted=v);field(parent,'승인 시점 (선택)',p.acceptedAt,v=>p.acceptedAt=v,{placeholder:'December 2026'});field(parent,'온라인 공개 연도 (선택)',p.onlineYear,v=>p.onlineYear=v,{help:'기록용입니다. 공개 목록의 연도는 위의 인용 연도로 통일됩니다.'});}
    if(group!=='review'){const extra=el('details');extra.append(el('summary','','Graphical abstract · 홈 대표 논문'));imageUpload(extra,'Graphical abstract',p,'featuredImage',{optional:!data.content.featured.includes(p.doi)});bilingual(extra,'홈에서 보여줄 짧은 설명',p,'featuredSummary',2);
      const selected=data.content.featured.includes(p.doi);check(extra,'About의 Selected publications에 표시',selected,v=>{if(v){if(!p.doi||!p.featuredImage){message('먼저 DOI와 graphical abstract를 등록해 주세요.',true);render();return;}if(data.content.featured.length>=6){message('홈 대표 논문은 최대 6편까지 선택할 수 있습니다.',true);render();return;}data.content.featured.push(p.doi);data.content.featuredStudies[p.doi] ||= allStudies()[0].id;}else{data.content.featured=data.content.featured.filter(x=>x!==p.doi);delete data.content.featuredStudies[p.doi];}render();});
      select(extra,'연결할 연구 주제',data.content.featuredStudies[p.doi]||allStudies()[0].id,allStudies().map(s=>[s.id,s.title.ko||s.title.en]),v=>{if(p.doi)data.content.featuredStudies[p.doi]=v;});parent.append(extra);}
    const coverage=el('details');coverage.append(el('summary','','언론 기사 링크'));p.mediaCoverage ||= [];p.mediaCoverage.forEach((article,i)=>{const box=el('fieldset');box.append(el('legend','','기사 '+(i+1)));for(const[k,label]of [['publisher','매체'],['title','기사 제목'],['url','기사 주소'],['date','날짜']])field(box,label,article[k],v=>article[k]=v,{type:k==='date'?'date':k==='url'?'url':'text'});box.append(button('기사 삭제',()=>{p.mediaCoverage.splice(i,1);change();render();},'button small danger'));coverage.append(box);});coverage.append(button('＋ 기사 링크 추가',()=>{p.mediaCoverage.push({publisher:'',title:'',url:'',date:''});change();render();},'button small'));parent.append(coverage);
  }
  function dashboard(){const box=panel('홈페이지 관리','항목을 수정한 뒤 초안 저장 → 미리보기 → 게시 순서로 반영하세요.');const stats=el('div','stats');for(const [n,label]of [[allPapers().length,'게재·승인 논문'],[data.catalog.first.length,'제1저자 논문'],[data.catalog.review.length,'투고 원고'],[data.presentations.entries.length,'학회 발표']]){const s=el('div','stat',label);s.prepend(el('strong','',n));stats.append(s);}box.append(stats);const actions=el('div','actions');actions.append(button('최신 CV 올리기',()=>go('cv'),'button primary'),button('논문 추가 · 수정',()=>go('papers')),button('연구 대표 이미지 교체',()=>go('research')));box.append(actions);const guide=el('ol');for(const text of ['왼쪽 메뉴에서 내용을 수정합니다. 영어와 한국어는 각각 입력합니다.','초안 저장을 누르면 다른 PC에서도 이어서 편집할 수 있습니다.','미리보기로 확인한 뒤 게시를 누릅니다. 그때 공개 홈페이지가 바뀝니다.','실수했다면 백업 · 복원에서 이전 저장본을 불러올 수 있습니다.'])guide.append(el('li','',text));box.append(guide,el('p','help','논문 수와 목록 번호는 자동으로 계산됩니다. 투고 원고는 게재·승인 논문 수에 포함하지 않습니다.'),el('p','muted','최근 초안 저장: '+dateText(state.savedAt)+' · 최근 게시: '+dateText(state.publishedAt)));}
  function about(){const box=panel('소개 · 프로필','문장과 프로필 링크를 수정할 수 있습니다. 글꼴과 색상은 현재 디자인을 유지합니다.');
    for(const[key,label,rows]of [['name','이름',0],['homePosition','소속',0],['homeLead','첫 소개 문장',3],['homeIntro','연구 소개',4],['footerIdentity','하단 이름 · 소속',0]]){const fields=el('fieldset');fields.append(el('legend','',label));const grid=el('div','pair');for(const lang of ['en','ko'])field(grid,lang==='en'?'English':'한국어',data.content.labels[lang][key],v=>data.content.labels[lang][key]=v,{rows});fields.append(grid);box.append(fields);}
    box.append(el('p','help','글자를 선택한 뒤 X₂(아래첨자), X²(위첨자)를 누르세요. Enter로 넣은 줄바꿈과 빈 줄도 홈페이지에 반영됩니다.'));
    imageUpload(box,'기본 프로필 사진',data.content,'portrait');
    imageUpload(box,'전환할 일상 사진 (선택)',data.content,'portraitAlternate',{optional:true});
    box.append(el('p','help','일상 사진을 등록하면 홈페이지에서 사진을 클릭하거나 터치해 두 사진을 전환할 수 있습니다. 기본 프로필 사진이 먼저 보이며, 사진은 잘리지 않게 표시됩니다. 초안 저장 후 미리보기에서 확인하고 게시하세요.'));
    field(box,'연락 이메일',data.content.links.email,v=>data.content.links.email=v,{type:'email'});
    for(const[k,t]of [['scholar','Google Scholar'],['researchgate','ResearchGate'],['scopus','Scopus'],['linkedin','LinkedIn'],['orcid','ORCID']])field(box,t,data.content.links[k],v=>data.content.links[k]=v,{type:'url'});
    const featured=el('div','file-card');featured.append(el('h3','','홈 대표 논문 순서'),el('p','help','논문 메뉴의 Graphical abstract · 홈 대표 논문에서 표시할 논문을 선택합니다.'));
    data.content.featured.forEach((doi,i)=>{const p=allPapers().find(p=>p.doi===doi);const row=el('div','history-row');row.append(el('span','',p?.title||doi));const actions=el('div','actions');for(const[step,t]of [[-1,'↑'],[1,'↓']]){const b=button(t,()=>{const arr=data.content.featured;[arr[i],arr[i+step]]=[arr[i+step],arr[i]];change();render();},'button small');b.disabled=i+step<0||i+step>=data.content.featured.length;b.setAttribute('aria-label',step<0?'대표 논문 위로':'대표 논문 아래로');actions.append(b);}row.append(actions);featured.append(row);});box.append(featured);
  }
  function research(){const box=panel('연구','각 주제의 대표 이미지 한 장, 설명과 연결 논문을 수정합니다.');const areas=data.research.areas;const key=selections.area||areas[0].id;tabBar(box,areas.map(a=>[a.id,a.tab.ko||a.tab.en]),key,k=>{selections.area=k;render();});const area=areas.find(a=>a.id===key)||areas[0];const headings=el('details');headings.append(el('summary','','분야 제목 · 소개'));for(const[k,t]of [['tab','탭 이름'],['title','분야 제목'],['intro','분야 소개']])bilingual(headings,t,area,k,k==='intro'?2:0);box.append(headings);
    listEditor(box,'study-'+area.id,area.studies,(form,s)=>{bilingual(form,'연구 주제',s,'title');bilingual(form,'연구 설명',s,'body',9);imageUpload(form,'대표 이미지',s.figures,0);const details=el('fieldset');details.append(el('legend','','연결 논문'),el('p','help','함께 보여줄 논문을 모두 선택하세요.'));const list=el('div','check-list');for(const p of allPapers().filter(p=>p.doi))check(list,p.journal+' · '+p.title,s.papers.includes(p.doi),v=>{s.papers=v?[...s.papers,p.doi]:s.papers.filter(x=>x!==p.doi);});details.append(list);form.append(details);},{remove:false});
  }
  function papers(){const box=panel('논문','논문을 추가하면 편수와 번호가 자동으로 갱신됩니다. 게재 승인 후에는 논문 구분을 제1저자 또는 공동저자로 옮기세요.');const group=selections.paperGroup||'first';tabBar(box,paperGroups.map(([k,t])=>[k,t+' ('+data.catalog[k].length+')']),group,k=>{selections.paperGroup=k;render();});listEditor(box,'paper-'+group,data.catalog[group],(f,p)=>paperForm(f,p,group),{create:()=>group==='review'?{title:'',authors:'',journal:'',status:'submitted'}:{title:'',authors:'J.H. Lee',journal:'',year:String(new Date().getFullYear()),reference:'',doi:''},remove:unlinkPaper,meta:p=>[p.journal,p.year||p.status].filter(Boolean).join(' · ')});}
  function talks(){const box=panel('발표','International / Domestic 구분과 발표 형식을 선택합니다. 같은 연도의 표시 순서는 위·아래 버튼으로 바꿀 수 있습니다.');listEditor(box,'talks',data.presentations.entries,(form,p)=>{select(form,'학회 구분',p.scope,[['international','International conference'],['domestic','Domestic conference']],v=>p.scope=v);select(form,'발표 형식',p.type,talkTypes,v=>{p.type=v;p.typeLabel=structuredClone(talkLabels[v]);});field(form,'발표 연월',p.date.slice(0,7),v=>{p.date=v;p.period={en:v.replace('-','.'),ko:v.replace('-','.')};},{type:'month'});for(const[k,t,r]of [['title','발표 제목',3],['event','학회명',2],['location','장소',0],['award','수상 (선택)',0]])bilingual(form,t,p,k,r);},{create:()=>({id:uid('talk'),date:new Date().toISOString().slice(0,7),period:{en:new Date().toISOString().slice(0,7).replace('-','.'),ko:new Date().toISOString().slice(0,7).replace('-','.')},scope:'international',type:'oral',typeLabel:structuredClone(talkLabels.oral),title:pair(),event:pair(),location:pair()}),meta:p=>p.date+' · '+(p.scope==='international'?'International':'Domestic')});}
  function projects(){const box=panel('과제','기간, 과제명, 역할과 내용을 수정합니다.');const groups=data.career.projectGroups,key=selections.projectGroup||groups[0].id;tabBar(box,groups.map(g=>[g.id,g.title.ko]),key,k=>{selections.projectGroup=k;render();});const group=groups.find(g=>g.id===key)||groups[0];listEditor(box,'project-'+key,group.entries,(form,e)=>{recordFields(form,e);field(form,'과제 / 실험 번호 (선택)',e.identifier,v=>e.identifier=v);field(form,'외부 링크 (선택)',e.url,v=>e.url=v,{type:'url'});bilingual(form,'링크 표시 문구',e,'urlLabel');},{create:()=>newRecord('project'),meta:e=>e.period.ko||e.period.en});}
  function awards(){const box=panel('수상 · 장학','Fellowship은 항상 맨 위에 표시됩니다. 상장 이미지를 교체하거나 수상 내역을 추가할 수 있습니다.');const key=selections.awardGroup||'fellowship';tabBar(box,[['fellowship','Fellowship'],...data.career.awards.map(g=>[g.id,g.title.ko])],key,k=>{selections.awardGroup=k;render();});if(key==='fellowship'){recordFields(box,data.career.fellowship);return;}const group=data.career.awards.find(g=>g.id===key);listEditor(box,'award-'+key,group.entries,(form,e)=>{recordFields(form,e);if(key!=='team')imageUpload(form,'상장 이미지',e,'certificate',{optional:true});},{create:()=>newRecord('award'),meta:e=>e.period.ko||e.period.en});}
  function patents(){const box=panel('특허','현재 특허군의 제목·발명자와 국가별 출원·등록 내역을 관리합니다.');const patent=data.career.patent;for(const[k,t]of [['title','특허명'],['inventors','발명자'],['owner','출원인']])bilingual(box,t,patent,k,2);listEditor(box,'patents',patent.records,(form,p)=>{for(const[k,t]of [['country','국가'],['status','상태'],['detail','날짜 · 상세 정보']])bilingual(form,t,p,k);field(form,'출원 / 등록 번호',p.number,v=>p.number=v);field(form,'조회 링크',p.url,v=>p.url=v,{type:'url'});},{create:()=>({country:pair(),status:pair(),detail:pair(),number:'',url:''}),meta:p=>p.number});}
  function cv(){const box=panel('CV · 파일','최신 CV를 PDF로 올리세요. 파일명이나 링크를 직접 고칠 필요가 없습니다.');const fileCard=el('div','file-card');fileCard.append(el('h3','','Research CV'),link('초안에 연결된 CV 열기',abs(data.content.links.cv)),el('p','help','공개 홈페이지의 모든 CV 아이콘은 이 파일 하나에 연결됩니다.'));const input=el('input');input.type='file';input.accept='application/pdf,.pdf';input.setAttribute('aria-label','최신 CV PDF 선택');input.addEventListener('change',async()=>{const file=input.files[0];if(!file)return;try{if(file.type!=='application/pdf'&&!file.name.toLowerCase().endsWith('.pdf'))throw new Error('PDF 파일을 선택해 주세요.');const result=await sendFile(file.type?file:new File([file],file.name,{type:'application/pdf'}));data.content.links.cv=result.src;data.content.cvFileName=file.name;change();message('“'+file.name+'”을 올렸습니다. 초안 저장 → 미리보기 → 게시로 반영하세요.');render();}catch(e){input.value='';report(e);}});fileCard.append(input,el('p','help','PDF / 20MB 이하. 업로드만으로 공개 파일이 바뀌지는 않습니다.'));if(data.content.cvFileName)fileCard.append(el('p','',data.content.cvFileName));box.append(fileCard,link('현재 공개 중인 CV 열기',abs(state.publishedCV)),el('p','help','사진과 연구 그림은 소개 · 프로필 / 연구 메뉴에서, graphical abstract는 논문 메뉴에서 교체합니다.'));}
  function history(){const box=panel('백업 · 복원','최근 30개 저장본을 보관합니다. 복원은 새로운 초안으로 저장되며, 게시 전에는 공개 홈페이지가 바뀌지 않습니다.');box.append(link('현재 저장된 초안 백업 다운로드','/admin/api/export'));if(dirty)box.append(el('p','help','현재 입력 중인 변경 사항은 먼저 초안 저장을 눌러야 백업에 포함됩니다.'));const restore=async revision=>{if(!confirm('이 저장본을 새 초안으로 불러올까요? 저장하지 않은 입력 내용은 사라집니다.'))return;await task(async()=>{accept(await api('restore',{baseRevision:state.draftRevision,revision}));message('이전 저장본을 초안으로 복원했습니다. 확인한 뒤 게시해 주세요.');});render();};for(const h of [...state.history,{revision:'initial',createdAt:null,kind:'initial'}]){const row=el('div','history-row'),copy=el('div');copy.append(el('strong','',dateText(h.createdAt)));const flags=[h.kind==='restore'?'복원한 저장본':h.kind==='initial'?'최초 홈페이지':'저장본'];if(h.revision===state.draftRevision)flags.push('현재 초안');if(h.revision===state.publishedRevision)flags.push('현재 공개');copy.append(el('span','muted',flags.join(' · ')));const b=button('이 저장본 복원',()=>restore(h.revision),'button small');b.disabled=h.revision===state.draftRevision;row.append(copy,b);box.append(row);}}
  const screens={dashboard,about,research,papers,talks,projects,awards,patents,cv,history};
  function go(key){page=key;historyReplace(key);render();$('app').focus({preventScroll:true});window.scrollTo({top:0});}
  function historyReplace(key){window.history.replaceState(null,'','#'+key);}
  function render(){if(!data)return;const opened=new Set([...$('app').querySelectorAll('details[open] > summary')].map(n=>n.textContent));$('app').replaceChildren();$('nav').replaceChildren();for(const[key,title]of sections){const b=button(title,()=>go(key),'');if(key===page)b.setAttribute('aria-current','page');$('nav').append(b);}screens[page]();for(const details of $('app').querySelectorAll('details'))if(opened.has(details.querySelector('summary')?.textContent))details.open=true;status();}
  $('save-btn').addEventListener('click',()=>save().catch(report));$('preview-btn').addEventListener('click',()=>preview().catch(report));$('publish-btn').addEventListener('click',()=>publish().catch(report));
  window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
  document.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key==='s'){event.preventDefault();if(!busy)save().catch(report);}});
  (async()=>{try{if(window.portfolioRemote&&!await window.portfolioRemote.ready)return;accept(await api('state'));const wanted=location.hash.slice(1);if(screens[wanted])page=wanted;render();}catch(e){$('app').replaceChildren(el('p','error','편집 자료를 불러오지 못했습니다.'));report(e);status();}})();
})();
