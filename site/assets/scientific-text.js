// Shared by the public renderer and the visual editor. Only sub/sup are markup.
const escapeText = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#x27;'}[c]));
const subChars = '₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ';
const subBase = '0123456789+-=()aehijklmnoprstuvx';
const supChars = '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁱⁿ';
const supBase = '0123456789+-=()in';
const elements = new Set('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' '));

function unicodeScripts(text) {
  for (const [chars, base, tag] of [[subChars,subBase,'sub'],[supChars,supBase,'sup']]) {
    const pattern = new RegExp('['+chars+']+(?:[.·]['+chars+']+)*','g');
    text = text.replace(pattern, run => '<'+tag+'>'+[...run].map(c => chars.includes(c)?base[chars.indexOf(c)]:c).join('')+'</'+tag+'>');
  }
  return text;
}

function formula(value) {
  let pos=0, atoms=0, amounts=0;
  function sequence(nested=false) {
    let html='';
    while(pos<value.length && value[pos]!==')') {
      if(value[pos]==='(') { pos++;const inner=sequence(true);if(inner===null||value[pos]!==')')return null;pos++;html+='('+inner+')'; }
      else { const m=value.slice(pos).match(/^[A-Z][a-z]?/);if(!m||(!elements.has(m[0])&&!(m[0]==='M'&&/^M(?:6C|23C6)$/.test(value))))return null;atoms++;pos+=m[0].length;html+=m[0]; }
      const n=value.slice(pos).match(/^(?:\d+(?:\.\d+)?|[xyz])/);
      if(n){pos+=n[0].length;amounts++;html+='<sub>'+n[0]+'</sub>';}
    }
    return !nested&&pos!==value.length?null:html;
  }
  if(/^(?:FCC|BCC|HCP)\d/.test(value))return null;
  const html=sequence();return html!==null&&atoms>=2&&amounts?html:null;
}

function autoText(text) {
  text=text.replace(/\bL1_?([02])\b/g,'L1<sub>$1</sub>');
  return text.replace(/(?<![\p{L}\p{N}_])(?:\([A-Z][A-Za-z0-9.]*\)[\d.]*|[A-Z][A-Za-z0-9.]*)(?:\([A-Z][A-Za-z0-9.]*\)[\d.]*[A-Za-z0-9.]*)*/gu, token => {
    const tail=token.endsWith('.')?'.':'', core=tail?token.slice(0,-1):token;
    return (formula(core)||core)+tail;
  });
}

export function normalizeScientificNotation(value,{automatic=true}={}) {
  // Respect explicit formatting; never create nested script elements.
  let depth=0;
  return unicodeScripts(String(value??'')).split(/(<\/?(?:sub|sup)>)/g).map(part=>{
    if(/^<(?:sub|sup)>$/.test(part)){depth++;return part;}
    if(/^<\/(?:sub|sup)>$/.test(part)){depth=Math.max(0,depth-1);return part;}
    return depth||!automatic?part:autoText(part);
  }).join('');
}

export function scientificHtml(value,options) {
  return normalizeScientificNotation(value,options).split(/(<\/?(?:sub|sup)>)/g)
    .map(p=>/^<\/?(?:sub|sup)>$/.test(p)?p:escapeText(p)).join('');
}

export function plainScientificText(value) {
  return String(value??'').replace(/<\/?(?:sub|sup)>/g,'');
}

export function formatScientificDocument(html) {
  const opaque=new Set(['script','style','textarea','title','code','pre']);
  let skip=0,scriptDepth=0;
  return html.split(/(<[^>]*>)/g).map(part=>{
    if(part.startsWith('<')) {
      const m=part.match(/^<(\/?)([a-z][a-z0-9-]*)\b/i);
      if(m){const tag=m[2].toLowerCase();if(opaque.has(tag))skip+=m[1]?-1:1;if(tag==='sub'||tag==='sup')scriptDepth+=m[1]?-1:1;}
      // Accessibility labels and metadata use readable, unmarked text.
      return part.replace(/&lt;\/?(?:sub|sup)&gt;/g,'');
    }
    if(skip||scriptDepth)return part;
    const marked=part.replace(/&lt;(\/?(?:sub|sup))&gt;/g,'<$1>');
    return normalizeScientificNotation(marked);
  }).join('');
}
