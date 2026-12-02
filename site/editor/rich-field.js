import {scientificHtml,plainScientificText} from '../assets/scientific-text.js';

// A small visual editor for plain text plus real subscript/superscript.
// Other pasted HTML, attributes, links and executable content are never retained.
export function serializeScientificField(root) {
  const walk=(node,script='')=>{
    if(node.nodeType===3)return node.nodeValue;
    if(node.nodeType!==1&&node.nodeType!==11)return '';
    const tag=node.nodeName.toLowerCase();
    if(['script','style','iframe','object','img','svg','math'].includes(tag))return '';
    if(tag==='br')return node.hasAttribute('data-editor-tail')?'':'\n';
    const next=tag==='sub'||tag==='sup'?tag:script;
    let value=[...node.childNodes].map(n=>walk(n,next)).join('');
    if((tag==='sub'||tag==='sup')&&tag!==script)value='<'+tag+'>'+value+'</'+tag+'>';
    if(['div','p','li'].includes(tag)&&node!==root&&node.nextSibling&&!value.endsWith('\n'))value+='\n';
    return value;
  };
  return walk(root).replace(/\u200b/g,'');
}

export function createScientificField({label,value,rows=0,placeholder='',change}) {
  const box=document.createElement('div');box.className='field scientific-field';
  const caption=document.createElement('span');caption.className='field-label';caption.id='field-'+crypto.randomUUID();caption.textContent=label;
  const input=document.createElement('div');input.className='scientific-input';input.contentEditable='true';input.spellcheck=false;
  input.setAttribute('role','textbox');input.setAttribute('aria-labelledby',caption.id);input.setAttribute('aria-multiline',String(!!rows));input.dataset.placeholder=placeholder;
  input.style.minHeight=(rows?Math.min(rows,6)*1.6+1.2:3.05)+'rem';
  const paint=(value,automatic=true)=>{input.innerHTML=scientificHtml(value,{automatic}).replace(/\n/g,'<br>')+(plainScientificText(value).endsWith('\n')?'<br data-editor-tail>':'');};
  paint(value);
  const toolbar=document.createElement('div');toolbar.className='scientific-toolbar';toolbar.setAttribute('role','toolbar');toolbar.setAttribute('aria-label',label+' 글자 서식');
  const hint=document.createElement('span');hint.className='scientific-hint';hint.setAttribute('aria-live','polite');
  let saved={start:0,end:0},history=[],historyIndex=-1,lastInputAt=0;
  function positions(){
    const selection=window.getSelection();if(!selection.rangeCount)return saved;
    const range=selection.getRangeAt(0);if(!input.contains(range.startContainer)||!input.contains(range.endContainer))return saved;
    const prefix=document.createRange();prefix.selectNodeContents(input);prefix.setEnd(range.startContainer,range.startOffset);
    const start=plainScientificText(serializeScientificField(prefix.cloneContents())).length;
    prefix.setEnd(range.endContainer,range.endOffset);
    return saved={start,end:plainScientificText(serializeScientificField(prefix.cloneContents())).length};
  }
  function select(start,end=start){
    const points=[];let offset=0;
    const visit=node=>{if(node.nodeType===3){points.push({node,start:offset,end:offset+node.length});offset+=node.length;}else if(node.nodeName==='BR'){if(node.hasAttribute('data-editor-tail'))return;const parent=node.parentNode,index=[...parent.childNodes].indexOf(node);points.push({node:parent,start:offset,end:offset+1,br:index});offset++;}else for(const child of node.childNodes)visit(child);};visit(input);
    const locate=n=>{for(const p of points)if(n<=p.end)return p.br===undefined?[p.node,Math.max(0,n-p.start)]:[p.node,p.br+(n>p.start?1:0)];return [input,input.childNodes.length];};
    const range=document.createRange(),a=locate(start),b=locate(end);range.setStart(...a);range.setEnd(...b);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);saved={start,end};
  }
  function commit(force=false){
    const value=serializeScientificField(input),selection=positions(),now=Date.now();
    if(historyIndex>=0&&history[historyIndex].value===value)return;
    history=history.slice(0,historyIndex+1);
    if(!force&&history.length>1&&now-lastInputAt<750)history[history.length-1]={value,selection};else history.push({value,selection});
    if(history.length>100)history.shift();historyIndex=history.length-1;lastInputAt=force?0:now;change(value);
  }
  function undo(step){const next=historyIndex+step;if(next<0||next>=history.length)return;historyIndex=next;const entry=history[next];paint(entry.value,false);input.focus();select(entry.selection.start,entry.selection.end);change(entry.value);}
  const initial=serializeScientificField(input);history.push({value:initial,selection:saved});historyIndex=0;
  function segments(value=serializeScientificField(input)){
    const result=[];let style='';
    for(const token of value.split(/(<\/?(?:sub|sup)>)/g)){
      if(/^<(sub|sup)>$/.test(token))style=token.slice(1,-1);else if(/^<\//.test(token))style='';else for(const char of token.split(''))result.push({char,style:char==='\n'?'':style});
    }return result;
  }
  function paintSegments(chars){
    let html='',style='';for(const item of chars){if(item.style!==style){if(style)html+='</'+style+'>';style=item.style;if(style)html+='<'+style+'>';}html+=scientificHtml(item.char,{automatic:false});}if(style)html+='</'+style+'>';
    input.innerHTML=html.replace(/\n/g,'<br>')+(chars.at(-1)?.char==='\n'?'<br data-editor-tail>':'');
  }
  function format(kind){
    const {start,end}=positions();
    if(start===end){hint.textContent='서식을 바꿀 글자를 먼저 선택해 주세요.';input.focus();select(start,end);return;}
    const chars=segments();for(let i=start;i<end&&i<chars.length;i++)chars[i].style=kind;
    paintSegments(chars);input.focus();select(start,end);hint.textContent='';commit(true);
  }
  function addButton(text,title,run){const b=document.createElement('button');b.type='button';b.className='script-button';b.textContent=text;b.title=title;b.setAttribute('aria-label',title);b.addEventListener('mousedown',e=>e.preventDefault());b.addEventListener('click',run);toolbar.append(b);}
  addButton('X₂','아래첨자',()=>format('sub'));addButton('X²','위첨자',()=>format('sup'));addButton('일반','일반 글자로',()=>format(''));
  addButton('조성식 정리','조성식 아래첨자 자동 정리',()=>{const pos=positions();paint(serializeScientificField(input));input.focus();select(pos.start,pos.end);hint.textContent='합금 조성과 L1₂ 표기를 정리했습니다.';commit(true);});
  function insert(value){
    const chars=segments(),inserted=segments(value),end=saved.start+inserted.length;chars.splice(saved.start,saved.end-saved.start,...inserted);paintSegments(chars);input.focus();select(end,end);commit(true);
  }
  input.addEventListener('input',()=>commit());
  for(const event of ['keyup','mouseup','touchend','blur'])input.addEventListener(event,positions);
  input.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo(e.shiftKey?1:-1);}
    else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();undo(1);}
    else if(e.key==='Enter'){e.preventDefault();positions();if(rows)insert('\n');}
  });
  input.addEventListener('beforeinput',e=>{if(e.inputType==='historyUndo'||e.inputType==='historyRedo'){e.preventDefault();undo(e.inputType==='historyUndo'?-1:1);}});
  input.addEventListener('paste',e=>{e.preventDefault();positions();const html=e.clipboardData.getData('text/html');let text=e.clipboardData.getData('text/plain');if(html){const template=document.createElement('template');template.innerHTML=html;text=serializeScientificField(template.content);}if(!rows)text=text.replace(/\n/g,' ');insert(text);});
  input.addEventListener('drop',e=>e.preventDefault());
  const header=document.createElement('div');header.className='scientific-field-header';header.append(caption,toolbar);box.append(header,input,hint);
  return {box,input};
}
