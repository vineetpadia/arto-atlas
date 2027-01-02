'use strict';
const $=id=>document.getElementById(id);
const icons={
 menu:'M3 6h18M3 12h18M3 18h18',x:'M6 6l12 12M18 6 6 18',
 sliders:'M4 6h10m4 0h2M4 12h2m4 0h10M4 18h12m4 0h0M16 4v4M8 10v4M18 16v4',
 edges:'M4 8l8-4 8 4v8l-8 4-8-4ZM4 8l8 4 8-4M12 12v8',
 cut:'M12 2 3 7v10l9 5 9-5V7ZM4 19 20 5',
 camera:'M4 8h3l2-3h6l2 3h3v11H4ZM15.5 13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.3',
 shuffle:'M3 6h2c6 0 8 12 14 12h2m-3-3 3 3-3 3M3 18h2c2 0 3.5-1.4 5-3.4m4-5.2C15.5 7.4 17 6 19 6h2m-3-3 3 3-3 3',
 link:'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 1 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 1 0 7 7l1.7-1.7',
 bookmark:'M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-4.5Z',
 search:'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0M16 16l5 5',
 down:'M6 9l6 6 6-6',layers:'M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
 cube:'M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5M12 12v10',
 wire:'M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5M12 12v10M12 2v10l9 5M12 12l-9 5M3 7l9 15 9-15',
 plus:'M12 4v16M4 12h16',minus:'M4 12h16',
 reset:'M3 4v6h6M3 10a9 9 0 1 1 1.6 7',
 expand:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
 shrink:'M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5',
 prev:'M5 5v14M19 5 8 12l11 7Z',next:'M19 5v14M5 5l11 7-11 7Z',
 play:'M6 4.8a1 1 0 0 1 1.6-.9l11.7 7.2a1 1 0 0 1 0 1.8L7.6 20a1 1 0 0 1-1.6-.8Z',
 pause:'M6 5h3v14H6ZM15 5h3v14h-3Z',
 mouse:'M5 10a7 7 0 0 1 14 0v4a7 7 0 0 1-14 0ZM12 7v4',
 orbit:'M18 5a10 10 0 1 0 3 11M18 2v4h-4M5 10c-6 2-3 6 7 6 8 0 14-3 8-6'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" fill="'+(['play','pause','prev','next'].includes(k)?'currentColor':'none')+'"><path d="'+icons[k]+'"/></svg>';
document.querySelectorAll('[data-i]').forEach(el=>el.innerHTML=icon(el.dataset.i));
const volumeNames=['','I','II','III','IV','V'];
const pad=n=>String(n).padStart(3,'0');
let entries=[],visible=[],active,scene,controller,playing=false,phase=0,ready=false,savedOnly=false,toastTimer;
let saved=new Set();
try{saved=new Set(JSON.parse(localStorage.getItem('arto-favorites')||'[]'))}catch{}
const pressed=(el,on)=>$(el).setAttribute('aria-pressed',on);
function toast(msg){
  clearTimeout(toastTimer);$('toast').textContent=msg;$('toast').hidden=false;
  toastTimer=setTimeout(()=>$('toast').hidden=true,2300);
}
const mobileLibrary=matchMedia('(max-width: 800px)');
mobileLibrary.addEventListener('change',()=>showLibrary(false));
function showLibrary(open){
  const drawer=open&&mobileLibrary.matches;
  document.body.classList.toggle('open',drawer);
  $('menu').setAttribute('aria-expanded',drawer);
  $('stage').inert=document.querySelector('header').inert=drawer;
  if(open){reveal();$('search').focus()}
  else if(mobileLibrary.matches&&$('library').contains(document.activeElement))$('menu').focus();
}
function reveal(){
  const el=$('list').querySelector('.active');
  const list=$('list');
  if(el){
    const r=el.getBoundingClientRect(),b=list.getBoundingClientRect();
    if(r.top<b.top||r.bottom>b.bottom)list.scrollTop+=r.top-b.top-(b.height-r.height)/2;
  }
}
function updateNavigation(){
  const disabled=!visible.length||(visible.length===1&&active===visible[0]);
  for(const id of ['prev','next','random'])$(id).disabled=disabled;
}
function filter(){
  const q=$('search').value.toLowerCase().trim().replace(/^#/,''),vol=+$('volume').value;
  visible=entries.filter(e=>(!vol||e.volume===vol)&&(!savedOnly||saved.has(e.id))&&
    (pad(e.id).includes(q)||e.title.toLowerCase().includes(q)));
  if($('sort').value==='name')visible.sort((a,b)=>a.title.localeCompare(b.title));
  if($('sort').value==='parts')visible.sort((a,b)=>b.parts-a.parts);
  $('list').replaceChildren(...visible.map(e=>e.el));$('list').scrollTop=0;
  $('count').textContent=visible.length;$('empty').hidden=!!visible.length;$('list').hidden=!visible.length;
  $('empty').querySelector('p').textContent=savedOnly&&!saved.size?'Select Save on a mechanism to keep it here.':'Try another name, number or volume.';
  updateNavigation();
  $('search').nextElementSibling.hidden=!!q;
}
function item(e){
  const b=document.createElement('button');b.className='item';b.title=e.title;
  b.innerHTML='<img alt="" loading="lazy" src="thumbs/'+e.id+'.webp?v='+e.version+'-views2"><span><span class="num">'+pad(e.id)+'</span><span class="name"></span></span><i class="pin" hidden>'+icon('bookmark')+'</i>';
  b.querySelector('.name').textContent=e.title;
  b.lastElementChild.hidden=!saved.has(e.id);
  b.onclick=()=>select(e);return b;
}
function saveState(){
  const yes=saved.has(active.id);
  pressed('save',yes);$('save').title=yes?'Remove from saved':'Save model';
  active.el.lastElementChild.hidden=!yes;
}
function play(on){
  playing=!!(on&&ready&&scene?.moving);
  $('play').dataset.i=playing?'pause':'play';$('play').innerHTML=icon($('play').dataset.i);
  $('play').title=(playing?'Pause':'Play')+' (Space)';
  $('play').setAttribute('aria-label',playing?'Pause':'Play');
}
function syncReveal(){
  $('restart').hidden=!ready||!scene?.continuous;
  const el=$('reveal');
  el.hidden=!ready||!scene?.revealParts?.size||display.section||!['shadedEdges','shaded'].includes(display.style);
  pressed('reveal',display.reveal);
  if(!el.hidden){
    const names=scene.body.children.filter((p,i)=>scene.revealParts.has(i)).map(p=>p.name);
    el.title=(display.reveal?'Restore opacity: ':'Make translucent: ')+names.join(', ');
  }
}
$('reveal').onclick=()=>setDisplay({reveal:!display.reveal});
function showParts(){
  $('partList').replaceChildren();
  for(const p of scene.body.children){
    const label=document.createElement('label'),box=document.createElement('input'),colour=document.createElement('input');
    box.type='checkbox';box.checked=!p.userData.hidden;
    colour.type='color';colour.className='swatch';colour.title='Change colour';
    colour.value='#'+p.material.color.getHexString();
    label.append(box,colour,document.createTextNode(p.name));
    box.onchange=()=>{p.userData.hidden=!box.checked;p.visible=box.checked;draw()};
    colour.oninput=()=>{scene.custom[p.name]=colour.value;scene.apply();draw()};
    $('partList').append(label);
  }
}
function parts(open){
  if(open){settings(false);showParts()}
  $('parts').hidden=!open;$('pieces').setAttribute('aria-expanded',open);
  if(open)$('parts').style.top=($('intro').offsetTop+$('intro').offsetHeight+8)+'px';
}
function controls(on){
  for(const k of ['pieces','zoomIn','zoomOut','reset','front','topView','side','iso','recommended','alternate','shot'])$(k).disabled=!on;
  for(const k of ['time','play','speed'])$(k).disabled=!on||!scene?.moving;
}
let descriptions={}, studyId;
function showDescription(){
  const text=descriptions[studyId];
  $('description').textContent=text||'';
  $('how').hidden=!text;
}
async function select(e,fromHistory=false){
  if(!e)return;
  showLibrary(false);parts(false);play(false);phase=0;scrubTurn=null;ready=false;controls(false);timeline();
  syncReveal();
  controller?.abort();const {signal}=controller=new AbortController();
  active?.el.classList.remove('active');active?.el.removeAttribute('aria-current');
  if(scene)scene.custom={};
  active=e;e.el.classList.add('active');e.el.setAttribute('aria-current','true');
  reveal();saveState();
  updateNavigation();
  if(!fromHistory&&location.hash!=='#'+e.id)history.pushState(null,'','#'+e.id);
  $('meta').innerHTML='Volume '+volumeNames[e.volume]+'<span></span>No. '+pad(e.id);
  document.title=e.title+' · Arto';$('title').textContent=e.title;
  const studyNotes={4714:'The drum selects transformer taps. Electrical connections are not shown.',3383:'The load returns to its starting height at replay.',3318:'The carrier advances 375.65° and resets at replay.',4647:'Float cord and electrical connections are not shown.',4650:'Float cords and electrical connections are not shown.',4651:'The meter receives an amplified electrical signal. Wiring is not shown.'};
  const studyNote=e.note||studyNotes[e.id];
  if(studyNote){
    const note=document.createElement('small');note.style.cssText='display:block;font:400 12px/1.35 system-ui;letter-spacing:0;margin-top:3px';
    note.textContent=studyNote;$('title').append(note);
  }
  $('title').classList.toggle('long',e.title.length>35);
  studyId=e.id;
  showDescription();
  $('partCount').textContent=e.parts+(e.parts===1?' part':' parts');
  $('notice').hidden=true;$('model').style.visibility='hidden';
  $('fallback').src='thumbs/'+e.id+'.webp?v='+e.version+'-views2';$('fallback').hidden=true;
  const timer=setTimeout(()=>{if(!signal.aborted&&!ready){$('notice').textContent='Loading model…';$('notice').hidden=false}},300);
  try{
    if(!scene)throw Error('WebGL unavailable');
    const data=await getAssembly(e,signal);
    if(signal.aborted)return;
    scene.load(e,data);ready=true;syncReveal();showParts();controls(true);$('notice').hidden=true;
    $('model').style.visibility='visible';draw();axes();
    if(!scene.moving)toast('Static model');
  }catch(err){
    if(signal.aborted)return;
    $('fallback').hidden=false;$('notice').hidden=true;
    toast(scene?'Model unavailable. Select again to retry.':'3D requires WebGL. Showing a preview.');
  }finally{clearTimeout(timer)}
}
function advance(step){
  const index=visible.indexOf(active),n=visible.length;
  if(n)select(visible[index<0?(step>0?0:n-1):(index+step+n)%n]);
}
function timeline(turn=phase>1?phase%1:phase){
  $('time').value=Math.round(turn*1000);
  $('time').style.setProperty('--pct',turn*100+'%');
  $('progress').textContent=Math.round(turn*100)+'%';
}
function draw(){if(ready)scene.draw(phase)}
let last=0;
function tick(now){
  let dirty=false;
  if(playing){
    scrubTurn=null;
    phase+=Math.min(70,now-last)*Number($('speed').value)/6500;
    if(!scene.continuous)phase%=1;
    timeline();dirty=true;
  }
  if(display.turntable&&ready&&!pointers.size){
    scene.root.rotateOnWorldAxis(new T.Vector3(0,1,0),Math.min(70,now-last)*.0004);dirty=true;axes();
  }
  if(dirty)draw();
  last=now;requestAnimationFrame(tick);
}
function axes(){
  if(!ready)return;
  const dirs=['X','Y','Z'].map((axis,i)=>{
    const v=new T.Vector3().setComponent(i,1).applyQuaternion(scene.root.quaternion);
    const x=v.x*34,y=-v.y*34,c=['#db5057','#26a278','#386fe4'][i];
    return {z:v.z,svg:'<path d="M0 0L'+x+' '+y+'" stroke="'+c+'" stroke-width="2.4"/><circle cx="'+x+'" cy="'+y+'" r="9" fill="'+c+'"/><text x="'+x+'" y="'+(y+3.7)+'" font-size="11" text-anchor="middle" font-weight="600" fill="white">'+axis+'</text>'};
  });
  $('axes').innerHTML=dirs.sort((a,b)=>a.z-b.z).map(a=>a.svg).join('')+'<circle r="3.8" fill="#fff" stroke="#8090a4"/>';
}
function zoom(factor){
  if(!ready)return;scene.zoom=Math.max(.3,Math.min(7,scene.zoom*factor));scene.resize();draw();
}
function syncButtons(){
  if(ready&&!$('parts').hidden)showParts();
}
function settings(open){
  if(open)parts(false);
  $('settings').hidden=!open;$('settingsButton').setAttribute('aria-expanded',open);
  document.body.classList.toggle('tuning',open);
  requestAnimationFrame(()=>{scene?.resize();draw()});
}
function resetFilters(){
  savedOnly=false;pressed('saved',false);$('search').value='';$('volume').value='0';$('sort').value='id';filter();reveal();
}
$('menu').onclick=()=>showLibrary(true);
$('closeLib').onclick=$('scrim').onclick=()=>showLibrary(false);
$('clear').onclick=resetFilters;
$('saved').onclick=()=>{savedOnly=!savedOnly;pressed('saved',savedOnly);filter()};
$('save').onclick=()=>{
  if(!active)return;
  if(saved.has(active.id))saved.delete(active.id);else saved.add(active.id);
  try{localStorage.setItem('arto-favorites',JSON.stringify([...saved]))}catch{toast('Saved for this visit only')}
  saveState();if(savedOnly)filter();
};
$('search').oninput=filter;
$('search').onkeydown=e=>{
  if(e.key==='Enter'&&visible.length){e.preventDefault();select(visible.find(e=>e.id===Number($('search').value.replace(/^#/,'')))||visible[0]);$('search').blur()}
};
$('volume').onchange=$('sort').onchange=filter;
$('next').onclick=()=>advance(1);$('prev').onclick=()=>advance(-1);
$('random').onclick=()=>{
  const choices=visible.filter(e=>e!==active);
  if(choices.length)select(choices[Math.floor(Math.random()*choices.length)]);
};
$('play').onclick=()=>play(!playing);
// Keep the current revolution while dragging, including after touching 100%.
let scrubTurn=null;
$('time').oninput=()=>{
  play(false);
  if(scrubTurn===null)scrubTurn=scene.continuous&&phase>1?Math.floor(phase):0;
  phase=scrubTurn+$('time').value/1000;
  timeline($('time').value/1000);draw();
};
// Paused keyboard seeks retain the selected revolution at both endpoints.
$('restart').onclick=()=>{scrubTurn=null;phase=0;timeline();draw()};
$('reset').onclick=()=>{scene.home();draw();axes()};
$('zoomIn').onclick=()=>zoom(1.24);$('zoomOut').onclick=()=>zoom(1/1.24);
$('settingsButton').onclick=()=>settings($('settings').hidden);
$('closeSettings').onclick=()=>settings(false);
$('defaults').onclick=()=>{if(scene)scene.custom={};$('opt-preset').value='';setDisplay(Object.assign({},DISPLAY_DEFAULTS))};
for(const [id,name] of [['front','front'],['topView','top'],['side','right'],['iso','iso'],['recommended','home'],['alternate','alternate']])$(id).onclick=()=>{scene.view(name);draw();axes()};
$('shot').onclick=()=>{
  // Draw and copy in the same task, before the browser clears the canvas.
  draw();
  const sheet=document.createElement('canvas');sheet.width=canvas.width;sheet.height=canvas.height;
  const ctx=sheet.getContext('2d');
  ctx.fillStyle={dark:'#111827',blueprint:'#12386b'}[display.background]||'#fff';ctx.fillRect(0,0,sheet.width,sheet.height);
  ctx.drawImage(canvas,0,0);
  const a=document.createElement('a');a.download='arto-'+pad(active.id)+'.png';a.href=sheet.toDataURL('image/png');a.click();
};
$('pieces').onclick=()=>parts($('parts').hidden);
$('closeParts').onclick=()=>parts(false);
$('allParts').onclick=()=>{for(const p of scene.body.children){p.userData.hidden=false;p.visible=true}showParts();draw()};

$('info').onclick=()=>{play(false);$('about').showModal()};
$('closeInfo').onclick=()=>$('about').close();
$('share').onclick=async()=>{
  const url=location.href.split('#')[0]+'#'+active.id;
  try{await navigator.clipboard.writeText(url);toast('Link copied')}catch{window.prompt('Copy this link',url)}
};
window.addEventListener('popstate',()=>select(entries.find(e=>e.id===+location.hash.slice(1))||entries[8],true));
window.addEventListener('keydown',e=>{
  if($('about').open||e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.key==='Escape'){
    if(document.body.classList.contains('open'))showLibrary(false);
    else if(!$('settings').hidden)settings(false);
    else if(!$('parts').hidden)parts(false);
    return;
  }
  if(['INPUT','SELECT'].includes(e.target.tagName))return;
  if(e.key==='/'){e.preventDefault();showLibrary(true)}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();advance(e.key==='ArrowLeft'?-1:1)}
  if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();play(!playing)}
  if(e.key.toLowerCase()==='s'&&!e.repeat)$('random').click();
  if(e.key.toLowerCase()==='r')$('reset').click();
  if(ready&&e.key.toLowerCase()==='v')$('alternate').click();
  if(e.key.toLowerCase()==='d')$('settingsButton').click();
  if(ready&&e.key.toLowerCase()==='e')setDisplay({style:display.style==='shaded'?'shadedEdges':'shaded'});
  if(ready&&e.key.toLowerCase()==='x')setDisplay({section:!display.section});
});
const canvas=$('model'),pointers=new Map();
function pan(dx,dy){scene.pan.x-=dx*scene.unit;scene.pan.y+=dy*scene.unit;scene.resize();draw()}
canvas.oncontextmenu=e=>e.preventDefault();
function gap(){const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)}
canvas.onpointerdown=e=>{
  parts(false);canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
};
canvas.onpointermove=e=>{
  const p=pointers.get(e.pointerId);if(!ready||!p)return;
  const d=pointers.size===2?gap():0,dx=e.clientX-p.x,dy=e.clientY-p.y;
  p.x=e.clientX;p.y=e.clientY;
  if(d>0){zoom(gap()/d);pan(dx/2,dy/2);return}
  if(e.shiftKey||e.buttons&6){pan(dx,dy);return}
  scene.root.rotateOnWorldAxis(new T.Vector3(0,1,0),dx*.009);
  scene.root.rotateOnWorldAxis(new T.Vector3(1,0,0),dy*.009);
  draw();axes();
};
canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>pointers.delete(e.pointerId);
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0012))};
canvas.ondblclick=()=>$('reset').click();
canvas.addEventListener('webglcontextrestored',()=>requestAnimationFrame(()=>{scene?.resize();draw()}));
if(navigator.maxTouchPoints)$('zoomHint').textContent='Pinch to zoom';
async function init(){
  buildPanel();paintPage();
  try{scene=new AtlasScene(canvas,false,display)}catch{canvas.hidden=true}
  syncButtons();
  new ResizeObserver(()=>{scene?.resize();draw()}).observe($('area'));
  $('how').open=matchMedia('(min-width: 760px) and (min-height: 650px)').matches;
  new ResizeObserver(()=>{
    const top=$('intro').offsetTop+$('intro').offsetHeight+8;
    $('area').style.top=$('how').offsetHeight?top+'px':'';
    if($('pieces').getAttribute('aria-expanded')==='true')$('parts').style.top=top+'px';
  }).observe($('intro'));
  fetch('descriptions.json?v=how1').then(r=>r.json()).then(data=>{
    descriptions=data;showDescription();
  }).catch(()=>{/* The model remains usable without the optional text. */});
  entries=await (await fetch('catalog.json?v=atlas4403')).json();
  const counts=new Map();
  for(const e of entries)counts.set(e.volume,(counts.get(e.volume)||0)+1);
  const coverage=[];
  for(const [v,count] of counts){
    const name='Volume '+volumeNames[v];
    $('volume').add(new Option(name,String(v)));
    coverage.push(name+' ('+count+')');
  }
  $('total').textContent=entries.length.toLocaleString('en-US');
  $('coverage').textContent=coverage.join(' · ')+'.';
  entries.forEach(e=>e.el=item(e));filter();
  await select(entries.find(e=>e.id===+location.hash.slice(1))||entries[8],true);
  requestAnimationFrame(tick);
}
init().catch(()=>{$('notice').textContent='Unable to open the library. Refresh to retry.';$('notice').hidden=false});
