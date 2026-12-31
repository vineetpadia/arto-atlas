'use strict';
// Display settings panel. Choices are kept in this browser.
const OPTIONS=[
 ['Quick looks',[['preset','Preset',[['','Custom'],['studio','Studio (default)'],['fusion','CAD: Fusion-like'],['solidworks','CAD: SolidWorks-like'],['drawing','Line drawing'],['blueprint','Blueprint'],['xray','X-ray']]]]],
 ['Visual style',[
  ['style','Style',[['shadedEdges','Shaded with edges'],['shaded','Shaded'],['hiddenEdges','Shaded with hidden edges'],['hidden','Hidden lines removed'],['wireframe','Wireframe'],['xray','X-ray']]],
  ['material','Material',[['satin','Satin'],['metal','Polished metal'],['plastic','Gloss plastic'],['matte','Matte'],['flat','Flat colour']]],
  ['brightness','Brightness',{min:.5,max:1.6,step:.05}],
  ['reveal','Reveal enclosed parts automatically','check'],
  ['frameOpacity','Frame and housing opacity',{min:.08,max:1,step:.04}]]],
 ['Part colouring',[
  ['colors','Scheme',[['original','Original'],['distinct','Auto: distinct by part'],['motion','Auto: by moving link'],['vivid','Vivid'],['pastel','Pastel'],['colorblind','Colour-blind safe'],['steel','CAD steel'],['white','All white']]]]],
 ['Edge lines',[
  ['edgeWidth','Thickness',{min:.6,max:3.5,step:.1}],
  ['edgeColor','Colour','color'],
  ['crease','Sharp-edge angle',{min:8,max:60,step:1,unit:'°'}],
  ['silhouette','Silhouette edges','check'],
  ['tangent','Tangent edges','check']]],
 ['Section view',[
  ['section','Cut the model open','check'],
  ['sectionAxis','Cutting plane',[['front','Front'],['side','Side'],['top','Top']]],
  ['sectionDepth','Position',{min:-50,max:50,step:.5}],
  ['sectionFlip','Flip side','check']]],
 ['Scene',[
  ['background','Background',[['paper','Dotted paper'],['white','White'],['fusion','Soft grey gradient'],['solidworks','Blue gradient'],['dark','Dark'],['blueprint','Blueprint']]],
  ['projection','Projection',[['ortho','Orthographic'],['perspective','Perspective']]],
  ['shadow','Floor shadow','check'],
  ['occlusion','Ambient occlusion (orthographic)','check'],
  ['axes','Axis indicator','check'],
  ['turntable','Turntable rotation','check'],
  ['quality','Render quality',[['1','Fast'],['2','High'],['3','Ultra']]]]]
];
const PRESETS={
 studio:{},
 fusion:{colors:'steel',material:'satin',background:'fusion',edgeWidth:1.3},
 solidworks:{material:'plastic',background:'solidworks',edgeWidth:1.4,tangent:true},
 drawing:{style:'hidden',background:'white',edgeWidth:1.5,shadow:false},
 blueprint:{style:'hidden',background:'blueprint',edgeColor:'#d7e6ff',shadow:false},
 xray:{style:'xray',colors:'vivid'}
};
const KEEP=['reveal','section','sectionAxis','sectionDepth','sectionFlip','turntable','quality','projection'];
let display=Object.assign({},DISPLAY_DEFAULTS);
try{
  const stored=JSON.parse(localStorage.getItem('arto-display')||'{}');
  for(const k in DISPLAY_DEFAULTS)if(typeof stored[k]===typeof DISPLAY_DEFAULTS[k]&&k!=='section')display[k]=stored[k];
}catch{}
function storeDisplay(){try{localStorage.setItem('arto-display',JSON.stringify(display))}catch{}}
function paintPage(){
  document.body.dataset.bg=display.background;
  document.getElementById('shadow').hidden=!display.shadow;
  document.getElementById('axes').style.display=display.axes?'':'none';
}
function setDisplay(changes){
  Object.assign(display,changes);storeDisplay();paintPage();syncPanel();
  if(scene){Object.assign(scene.o,display);scene.apply();draw()}
  if(typeof syncReveal==='function')syncReveal();
  if(typeof syncButtons==='function')syncButtons();
}
function syncPanel(){
  for(const el of document.querySelectorAll('#settingsBody [data-key]')){
    const k=el.dataset.key;if(k==='preset')continue;
    if(el.type==='checkbox')el.checked=display[k];else el.value=String(display[k]);
    const out=el.parentElement.querySelector('output');
    if(out)out.textContent=(Math.round(display[k]*100)/100)+(el.dataset.unit||'');
  }
}
function buildPanel(){
  const root=document.getElementById('settingsBody');
  for(const [heading,rows] of OPTIONS){
    const h=document.createElement('h3');h.textContent=heading;root.append(h);
    for(const [key,label,type] of rows){
      const row=document.createElement('div');row.className='opt';
      const name=document.createElement('label');name.textContent=label;name.htmlFor='opt-'+key;row.append(name);
      let el;
      if(Array.isArray(type)){
        el=document.createElement('select');
        for(const [v,t] of type)el.add(new Option(t,v));
      }else{
        el=document.createElement('input');
        if(type==='check')el.type='checkbox';
        else if(type==='color')el.type='color';
        else{el.type='range';Object.assign(el,{min:type.min,max:type.max,step:type.step});if(type.unit)el.dataset.unit=type.unit}
      }
      el.id='opt-'+key;el.dataset.key=key;row.append(el);
      if(type.min!==undefined)row.append(document.createElement('output'));
      el.addEventListener(el.type==='range'||el.type==='color'?'input':'change',()=>{
        if(key==='preset'){
          if(!(el.value in PRESETS))return;
          const next=Object.assign({},DISPLAY_DEFAULTS);
          for(const k of KEEP)next[k]=display[k];
          setDisplay(Object.assign(next,PRESETS[el.value]));return;
        }
        document.getElementById('opt-preset').value='';
        const value=el.type==='checkbox'?el.checked:typeof DISPLAY_DEFAULTS[key]==='number'?Number(el.value):el.value;
        setDisplay({[key]:value});
      });
      root.append(row);
    }
  }
  document.getElementById('opt-preset').value='';
  syncPanel();
}
