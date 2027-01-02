const T=THREE;
// Display options. The settings panel edits these; thumbnails use the defaults.
const DISPLAY_DEFAULTS={
  style:'shadedEdges',edgeWidth:1.2,edgeColor:'#0b1220',crease:30,tangent:false,silhouette:true,
  colors:'original',material:'satin',brightness:1,frameOpacity:1,reveal:true,
  background:'white',shadow:false,occlusion:false,axes:false,
  projection:'ortho',quality:2,turntable:false,
  section:false,sectionAxis:'front',sectionDepth:0,sectionFlip:false
};
const palette={'#647d93':'#607e9c','#e56b39':'#f36b32','#eeb54c':'#f6b449','#78828f':'#70859a','#39888c':'#168e93','#c6923a':'#e9a63a'};
const SCHEMES={
  pastel:['#9ec1e6','#f4b6a6','#b9ddb0','#f6d58e','#cdb8e8','#a8dcd9','#f3bcd4','#d5d99a','#b8c3d9','#e6c7a5'],
  colorblind:['#0072b2','#e69f00','#009e73','#cc79a7','#56b4e9','#d55e00','#f0e442','#666666'],
  vivid:['#1f6feb','#e5484d','#2da44e','#f5a300','#8e4ec6','#00a2b8','#e93d82','#7cb305','#f76808','#3e63dd']
};
const MATERIALS={satin:[.33,.35],metal:[.75,.28],plastic:[0,.22],matte:[0,.9],flat:null};
const FRAME=/\b(frame|pedestal|bracket|housing|base|stand|bed|casing|support|foundation|body|bearings?)\b/i;
async function getAssembly(entry,signal){
  const r=await fetch('models/'+entry.id+'.bin?v='+entry.version,{signal});
  if(!r.ok)throw Error('Could not load model');
  return JSON.parse(fflate.strFromU8(fflate.gunzipSync(new Uint8Array(await r.arrayBuffer()))));
}
function studio(){
  const c=document.createElement('canvas');c.width=512;c.height=256;
  const ctx=c.getContext('2d'),g=ctx.createLinearGradient(0,0,0,256);
  for(const [n,k] of [[0,'#f8fcff'],[.42,'#dce4f2'],[.5,'#939ea9'],[.52,'#475059'],[.85,'#a6afbd'],[1,'#fefefe']])g.addColorStop(n,k);
  ctx.fillStyle=g;ctx.fillRect(0,0,512,256);
  ctx.fillStyle='white';ctx.fillRect(12,32,95,100);ctx.fillRect(222,8,52,184);ctx.fillRect(390,52,76,82);
  ctx.fillStyle='#233346';ctx.fillRect(295,40,23,136);
  const env=new T.CanvasTexture(c);env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.SRGBColorSpace;
  return env;
}
function distinctColors(bodies,id){
  const pinColors=['#e99a42','#b85431','#f3c571','#a96a35','#ee7852']
  const bearingColors=['#32a9a0','#5278cc','#75d5bf','#56629f','#52badd']
  const bodyColors=['#538cda','#e46a59','#8d72c5','#54aa78','#e5ad43','#c65d92','#569fb2','#9ab461','#536c90','#c1c9d2']
  const fixedColors=['#b8c2cf','#7f92aa','#d5c6b3','#637788']
  const range=(n,h,w)=>Array.from({length:n},(_,i)=>{
    const hue=h+w*((i*.61803398875)%1)
    const color=new T.Color().setHSL(hue/360,.44+.11*(i%4),.39+.085*(i%6),T.SRGBColorSpace)
    return '#'+color.getHexString()
  })
  // OKLab distances compare visible lightness as well as hue.
  function swatch(hex){
    const {r,g,b}=new T.Color(hex)
    const l=Math.cbrt(.412221*r+.536333*g+.051446*b)
    const m=Math.cbrt(.211903*r+.680700*g+.107397*b)
    const s=Math.cbrt(.088302*r+.281719*g+.629979*b)
    return {hex,L:.210454*l+.793618*m-.004072*s,
      a:1.977998*l-2.428592*m+.450594*s,b:.025904*l+.782772*m-.808676*s}
  }
  const count=Math.max(36,bodies.length*3)
  const pools={
    pin:[...pinColors,...range(count,-10,66)].map(swatch),
    bearing:[...bearingColors,...range(count,100,205)].map(swatch),
    frame:[...fixedColors,...bodyColors,...range(count,0,360)].map(swatch),
    link:[...bodyColors,...range(count,0,360)].map(swatch)
  }
  // Keep pin hues away from the bearings, even on densely populated races.
  // Process the largest bodies first. Intersecting bounds get more contrast.
  const nodes=bodies.map(({label,motion,geometry},i)=>{
    const text=label.replace(/^.*?·\s*/,'')
    const pin=/\b(pins?|dowels?|axles?|rivets?|studs?|hinge bolts?)\b/i.test(text)||/^[A-Z]$/.test(label)
    const bearing=/\b(races?|bearings?|bushings?|rollers?|rolling elements|balls?)\b/i.test(text)
    const role=pin?'pin':bearing?'bearing':motion==='fixed'?'frame':'link'
    geometry.computeBoundingBox()
    return {i,role,box:geometry.boundingBox,size:geometry.boundingBox.getSize(new T.Vector3()).length()}
  })
  const priority={frame:0,link:1,pin:2,bearing:3}
  nodes.sort((a,b)=>priority[a.role]-priority[b.role]||b.size-a.size||a.i-b.i)
  const used=new Set(),colors=[]
  for(const [i,node] of nodes.entries()){
    const neighbors=nodes.slice(0,i).map(other=>{
      const adjacent=node.box.intersectsBox(other.box)
      return {c:other.color,weight:adjacent?1:.44}
    })
    let best=-Infinity
    for(const [j,c] of pools[node.role].entries()){
      if(used.has(c.hex))continue
      let min=1
      for(const {c:d,weight} of neighbors){
        const delta=(c.L-d.L)**2+(c.a-d.a)**2+(c.b-d.b)**2
        min=Math.min(min,delta/weight)
      }
      const preferred=node.role==='frame'?fixedColors.length:node.role==='link'?bodyColors.length:5
      const bonus=j<preferred ? .1 : 0
      const tie=((id*17+node.i*13+j*31)%47)/4700
      const score=Math.min(.29,Math.sqrt(min))+bonus+tie-.0004*j
      if(score>best){best=score;node.color=c}
    }
    colors[node.i]=node.color.hex
    used.add(node.color.hex)
  }
  return colors
}


// Edge segments are classified once: sharp creases, tangent boundaries between
// CAD faces (faces keep their own vertices), and smooth edges that can become
// silhouettes as the view turns.
function edgeSegments(geometry){
  const xyz=geometry.attributes.position,index=geometry.index.array,count=xyz.count,weld=new Map(),id=new Int32Array(count);
  for(let i=0;i<count;i++){
    const key=xyz.getX(i)+','+xyz.getY(i)+','+xyz.getZ(i);
    if(!weld.has(key))weld.set(key,i);
    id[i]=weld.get(key);
  }
  const open=new Map(),data=[];
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  const emit=(i,j,n,m,split)=>data.push({i,j,n,m,dot:m?n.dot(m):-2,split});
  function edge(p,q,n){
    const i=id[p],j=id[q];if(i===j)return;
    const key=Math.min(i,j)*count+Math.max(i,j),prev=open.get(key);
    if(prev){
      emit(i,j,n,prev.n,!((p===prev.p&&q===prev.q)||(p===prev.q&&q===prev.p)));open.delete(key);
    }else open.set(key,{n,p,q,i,j});
  }
  for(let k=0;k<index.length;k+=3){
    const i=index[k],j=index[k+1],l=index[k+2];
    a.fromBufferAttribute(xyz,i);b.fromBufferAttribute(xyz,j);c.fromBufferAttribute(xyz,l);
    const n=new T.Vector3().crossVectors(b.sub(a),c.sub(a));
    if(n.lengthSq()<1e-18)continue;
    n.normalize();edge(i,j,n);edge(j,l,n);edge(l,i,n);
  }
  for(const e of open.values())emit(e.i,e.j,e.n,null,true);
  return data;
}
function edgeMaterial(hidden){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,clipping:true,side:T.DoubleSide,
    depthFunc:hidden?T.GreaterDepth:T.LessEqualDepth,
    uniforms:{resolution:{value:new T.Vector2(1,1)},width:{value:1.2},bias:{value:.1},
      tint:{value:new T.Color()},dash:{value:hidden?1:0},alpha:{value:hidden?.42:1}},
    vertexShader:`
      #include <clipping_planes_pars_vertex>
      uniform vec2 resolution;uniform float width,bias;
      attribute vec3 startPoint,endPoint;
      varying float across,along;
      void main(){
        vec4 p=modelViewMatrix*vec4(startPoint,1.),q=modelViewMatrix*vec4(endPoint,1.);
        p.z+=bias;q.z+=bias;
        vec4 cp=projectionMatrix*p,cq=projectionMatrix*q;
        vec2 ray=(cq.xy/cq.w-cp.xy/cp.w)*resolution*.5;
        float len=length(ray);vec2 dir=ray/max(len,.00001);
        vec4 mvPosition=mix(p,q,position.x);
        gl_Position=mix(cp,cq,position.x);
        float half_=width*.5+.6;
        across=position.y*half_;along=position.x*len;
        gl_Position.xy+=(vec2(-dir.y,dir.x)*across+dir*(position.x-.5)*width*.6)*2./resolution*gl_Position.w;
        #include <clipping_planes_vertex>
      }`,
    fragmentShader:`
      #include <clipping_planes_pars_fragment>
      uniform vec3 tint;uniform float width,dash,alpha;
      varying float across,along;
      void main(){
        #include <clipping_planes_fragment>
        if(dash>.5&&mod(along,9.)>5.)discard;
        float a=clamp(width*.5+.5-abs(across),0.,1.)*alpha;
        if(a<=0.)discard;
        gl_FragColor=vec4(tint,a);
        #include <colorspace_fragment>
      }`
  });
}
// Lines for one part. Only the segments visible from this direction are uploaded.
function makeEdges(geometry,segments,material,hiddenMaterial){
  const geo=new T.InstancedBufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([0,-1,0,1,-1,0,0,1,0,1,1,0],3));
  geo.setIndex([0,1,2,2,1,3]);
  const active=new T.InstancedInterleavedBuffer(new Float32Array(Math.max(1,segments.length)*6),6);
  active.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('startPoint',new T.InterleavedBufferAttribute(active,3,0));
  geo.setAttribute('endPoint',new T.InterleavedBufferAttribute(active,3,3));
  geo.instanceCount=0;
  const lines=new T.Mesh(geo,material),hidden=new T.Mesh(geo,hiddenMaterial);
  for(const o of [lines,hidden]){o.layers.set(1);o.frustumCulled=false}
  lines.renderOrder=3;hidden.renderOrder=2;
  const xyz=geometry.attributes.position,inverse=new T.Matrix4(),eye=new T.Vector3();
  let last='';
  lines.update=(camera,o)=>{
    const e=lines.matrixWorld.elements,persp=camera.isPerspectiveCamera;
    if(persp)eye.copy(camera.position).applyMatrix4(inverse.copy(lines.matrixWorld).invert());
    else eye.set(e[2],e[6],e[10]);
    const key=[eye.x,eye.y,eye.z,o.crease,o.tangent,o.silhouette,persp].join();
    if(key===last)return;last=key;
    const crease=Math.cos(o.crease*Math.PI/180),out=active.array;let k=0;
    for(const s of segments){
      let show=!s.m||s.dot<crease||(o.tangent&&s.split&&s.dot<.9999999);
      if(!show&&o.silhouette&&s.dot<.9999999){
        const x=persp?eye.x-xyz.getX(s.i):eye.x,y=persp?eye.y-xyz.getY(s.i):eye.y,z=persp?eye.z-xyz.getZ(s.i):eye.z;
        show=(s.n.x*x+s.n.y*y+s.n.z*z>0)!==(s.m.x*x+s.m.y*y+s.m.z*z>0);
      }
      if(!show)continue;
      out[k++]=xyz.getX(s.i);out[k++]=xyz.getY(s.i);out[k++]=xyz.getZ(s.i);
      out[k++]=xyz.getX(s.j);out[k++]=xyz.getY(s.j);out[k++]=xyz.getZ(s.j);
    }
    geo.instanceCount=k/6;
    active.clearUpdateRanges();if(k)active.addUpdateRange(0,k);
    active.needsUpdate=true;
  };
  return [lines,hidden];
}
// Cut faces: count front and back surfaces per part in the stencil, then hatch.
function makeSection(renderer){
  const plane=new T.Plane(new T.Vector3(0,0,-1),0),ink=new T.Scene(),caps=new T.Scene();
  const surface=(side,op)=>{
    const m=new T.MeshBasicMaterial({depthWrite:false,depthTest:false,colorWrite:false,stencilWrite:true,
      stencilFunc:T.AlwaysStencilFunc,side,stencilFail:op,stencilZFail:op,stencilZPass:op,clippingPlanes:[plane]});
    const o=new T.Mesh(new T.BufferGeometry(),m);o.matrixAutoUpdate=false;o.frustumCulled=false;ink.add(o);return o;
  };
  const front=surface(T.FrontSide,T.DecrementWrapStencilOp),back=surface(T.BackSide,T.IncrementWrapStencilOp);
  const hatch=new T.ShaderMaterial({
    stencilWrite:true,stencilRef:0,stencilFunc:T.NotEqualStencilFunc,side:T.DoubleSide,
    uniforms:{tint:{value:new T.Color()},slope:{value:1},spacing:{value:1}},
    vertexShader:'varying vec2 uvCut;void main(){uvCut=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:`uniform vec3 tint;uniform float slope,spacing;varying vec2 uvCut;
      void main(){
        float r=(uvCut.x+slope*uvCut.y)*spacing;
        float edge=abs(mod(r+5.,10.)-5.);
        float stripe=1.-smoothstep(.15,.15+clamp(fwidth(r),.7,3.),edge);
        gl_FragColor=vec4(mix(mix(tint,vec3(1.),.5),tint*.32,stripe),1.);
        #include <colorspace_fragment>
      }`
  });
  const cap=new T.Mesh(new T.PlaneGeometry(1,1),hatch);caps.add(cap);
  const bounds=new T.Sphere(),z=new T.Vector3(0,0,1);
  return {plane,caps(camera,group,span,pixels){
    cap.scale.setScalar(span*3);
    cap.position.copy(plane.normal).multiplyScalar(-plane.constant);
    cap.quaternion.setFromUnitVectors(z,plane.normal);
    hatch.uniforms.spacing.value=span*3*pixels;
    renderer.autoClear=false;
    let i=0;
    for(const part of group.children){
      i++;
      if(!part.visible||part.material.transparent)continue;
      bounds.copy(part.geometry.boundingSphere).applyMatrix4(part.matrixWorld);
      if(!plane.intersectsSphere(bounds))continue;
      front.geometry=back.geometry=part.geometry;
      front.matrix.copy(part.matrixWorld);back.matrix.copy(part.matrixWorld);
      front.matrixWorldNeedsUpdate=back.matrixWorldNeedsUpdate=true;
      renderer.clearStencil();
      renderer.render(ink,camera);
      hatch.uniforms.tint.value.copy(part.material.color);
      hatch.uniforms.slope.value=i%2?-1:1;
      renderer.render(caps,camera);
    }
    renderer.clearStencil();renderer.autoClear=true;
  }};
}
// Soft shading in recesses and at joints, from the depth buffer (orthographic).
function makeOcclusion(renderer){
  const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)});
  const depthOnly=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide});
  const layer=new T.Scene(),screen=new T.OrthographicCamera(-1,1,1,-1,0,2),size=new T.Vector2();
  const uniforms={depthMap:{value:target.depthTexture},px:{value:new T.Vector2()},scale:{value:0},radius:{value:0}};
  layer.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    transparent:true,depthTest:false,depthWrite:false,uniforms,
    vertexShader:'varying vec2 point;void main(){point=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 point;uniform sampler2D depthMap;uniform vec2 px;uniform float scale,radius;
      float depth(vec2 uv){return texture2D(depthMap,uv).x;}
      float slope(vec2 s,float here){float a=here-depth(point+s),b=depth(point-s)-here;return (abs(a)<abs(b)?a:b)*scale;}
      void main(){
        float z=depth(point);if(z>=1.)discard;
        vec3 n=normalize(vec3(-slope(vec2(px.x,0.),z),-slope(vec2(0.,px.y),z),1.));
        float occlusion=0.;vec2 direction=vec2(1.,0.);
        for(int i=0;i<24;i++){
          direction=mat2(-.73737,.67549,-.67549,-.73737)*direction;
          float t=(float(i)+.5)/24.;
          vec2 offset=direction*(2.+radius*t*t),uv=point+offset*px;
          if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))continue;
          vec3 delta=vec3(offset,(z-depth(uv))*scale);float len=length(delta);
          occlusion+=max(0.,dot(n,delta)/len-.075)*(1.-smoothstep(.15,1.3,len/radius));
        }
        gl_FragColor=vec4(.025,.046,.073,min(.47,occlusion*.085));
      }`
  })));
  return (scene,camera,planes,span)=>{
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x,size.y);
    const unit=size.x*camera.zoom/(camera.right-camera.left);
    uniforms.px.value.set(1/size.x,1/size.y);
    uniforms.scale.value=(camera.far-camera.near)*unit;
    uniforms.radius.value=Math.min(span*.085*unit,90*renderer.getPixelRatio());
    depthOnly.clippingPlanes=planes;
    scene.overrideMaterial=depthOnly;camera.layers.disable(1);
    renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,camera);
    renderer.setRenderTarget(null);scene.overrideMaterial=null;camera.layers.enable(1);
    renderer.autoClear=false;renderer.render(layer,screen);renderer.autoClear=true;
  };
}
// Interpolate a rigid displacement, not its origin and orientation separately.
// In the plane normal to the relative rotation axis the endpoint chord must
// be multiplied by (exp(i*t*angle)-1)/(exp(i*angle)-1). Translation along
// the axis stays linear. This preserves off-origin pivots without guessing
// a joint from the part's shape, and works with either quaternion sign.
function sampleMotion(p,fraction,q,v){
  const {track,times}=p.userData;
  const last=track.length-1;
  let i=0,t=0;
  if(times){
    // Extra samples at fast turns and path changes. Equal timestamps mark
    // two sides of a cut (e.g. recycling a link at a cropped chain end).
    let hi=last+1;
    while(i+1<hi){const m=(i+hi)>>1;if(times[m]<=fraction)i=m;else hi=m}
    if(i<last)t=(fraction-times[i])/(times[i+1]-times[i]);
  }else{
    const frame=fraction*last;
    i=Math.floor(frame);t=frame-i;
  }
  const a=track[i],b=track[i+1];
  p.position.fromArray(a);p.quaternion.fromArray(a,3).normalize();p.scale.fromArray(a,7);
  if(!t||!b)return;
  p.scale.lerp(v.fromArray(b,7),t);
  const d=v.fromArray(b).sub(p.position);
  q.fromArray(b,3).normalize();
  const left=p.quaternion;
  const sign=left.dot(q)<0?-1:1;
  // Vector part of q * inverse(left), in world coordinates.
  const x=sign*(q.x*left.w-q.w*left.x-q.y*left.z+q.z*left.y);
  const y=sign*(q.y*left.w-q.w*left.y-q.z*left.x+q.x*left.z);
  const z=sign*(q.z*left.w-q.w*left.z-q.x*left.y+q.y*left.x);
  const sinHalf=Math.hypot(x,y,z);
  if(sinHalf<1e-8 || a[7]!==b[7] || a[8]!==b[8] || a[9]!==b[9]){
    p.position.addScaledVector(d,t);
  }else{
    const half=Math.atan2(sinHalf,Math.abs(left.dot(q)));
    const scale=Math.sin(t*half)/sinHalf;
    const real=scale*Math.cos((t-1)*half),imag=scale*Math.sin((t-1)*half)/sinHalf;
    const axial=(t-real)*(x*d.x+y*d.y+z*d.z)/(sinHalf*sinHalf);
    p.position.x+=real*d.x+axial*x+imag*(y*d.z-z*d.y);
    p.position.y+=real*d.y+axial*y+imag*(z*d.x-x*d.z);
    p.position.z+=real*d.z+axial*z+imag*(x*d.y-y*d.x);
  }
  left.slerp(q,t);
}

class AtlasScene{
  constructor(canvas,thumb=false,options={}){
    this.thumb=thumb;this.canvas=canvas;
    this.o=Object.assign({},DISPLAY_DEFAULTS,thumb?{style:'shaded'}:options);
    this.renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,stencil:true,preserveDrawingBuffer:thumb});
    this.renderer.localClippingEnabled=true;
    this.scene=new T.Scene();this.scene.environment=studio();
    this.ortho=new T.OrthographicCamera(-1,1,1,-1,.01,10000);
    this.persp=new T.PerspectiveCamera(24,1,.1,100000);
    for(const c of [this.ortho,this.persp]){c.position.z=2000;c.layers.enable(1)}
    this.camera=this.ortho;
    this.root=new T.Group();this.body=new T.Group();this.root.add(this.body);
    this.scene.add(this.root);
    this.lights=[[new T.HemisphereLight(0xffffff,0xced8eb),1.05]];
    for(const [x,y,z,power] of [[-4,7,4,2.15],[4,2,3,.72],[4,5,-5,1.6]]){
      const l=new T.DirectionalLight(0xffffff);l.position.set(x,y,z);this.lights.push([l,power]);
    }
    for(const [l] of this.lights)this.scene.add(l);
    this.lines=edgeMaterial(false);this.hiddenLines=edgeMaterial(true);
    this.section=makeSection(this.renderer);this.occlusion=makeOcclusion(this.renderer);
    this.q=new T.Quaternion();this.vec=new T.Vector3();this.center=new T.Vector3();
    this.zoom=1;this.pan={x:0,y:0};this.custom={};
  }
  pose(fraction){
    const elapsed=Math.max(0,fraction), t=this.continuous&&elapsed>1?elapsed%1:Math.min(1,elapsed);
    for(const p of this.body.children){
      const {cycle,orbit}=p.userData;
      if(orbit){
        // Train rotation moves the ball centre; spin about its own axis moves the surface.
        const turn=2*Math.PI*elapsed;
        this.q.setFromAxisAngle(orbit.shaft,turn*orbit.rate);
        p.quaternion.setFromAxisAngle(orbit.axis,turn*orbit.spin).premultiply(this.q);
        p.position.copy(orbit.center).applyQuaternion(this.q)
          .sub(this.vec.copy(orbit.center).applyQuaternion(p.quaternion));
      }else if(cycle){
        const [intro,period]=cycle;
        const u=elapsed<intro?elapsed:intro+(elapsed-intro)%period;
        sampleMotion(p,u/(intro+period),this.q,this.vec);
        // A clutch can advance by a non-integer pitch count. Carry completed
        // cycles about the fixed shaft instead of snapping back at the seam.
        if(cycle.length===5 && elapsed>=intro+period){
          const [, ,advance,cx,cz]=cycle;
          const angle=advance*Math.floor((elapsed-intro)/period);
          this.q.set(0,Math.sin(angle/2),0,Math.cos(angle/2));
          const pivot=this.vec.set(cx,0,cz);
          p.position.sub(pivot).applyQuaternion(this.q).add(pivot);
          p.quaternion.premultiply(this.q);
        }
      }else sampleMotion(p,t,this.q,this.vec);
    }
  }
  // Crop straight, constant-section feed bars to the drawing window. The original
  // track still advances at full speed; the recycled ends stay outside the view.
  framePose(t){
    this.pose(t);
    if(!this.entry.feed)return;
    const [left,right,...indices]=this.entry.feed;
    for(const i of indices){
      const p=this.body.children[i],{min,max}=p.geometry.boundingBox;
      const lo=Math.max(left,min.x+p.position.x),hi=Math.min(right,max.x+p.position.x);
      p.userData.offscreen=hi<=lo;
      p.visible=!p.userData.offscreen&&!p.userData.hidden;
      if(hi>lo){p.scale.x=(hi-lo)/(max.x-min.x);p.position.x=lo-p.scale.x*min.x}
    }
  }
  dispose(){
    for(const p of this.body.children){
      p.geometry.dispose();p.material.dispose();
      if(p.children[0])p.children[0].geometry.dispose();
    }
    this.body.clear();
  }
  load(entry,data){
    this.dispose();this.entry=entry;this.sectionBounds=null;
    this.revealParts=new Set(entry.home?.slice(3)||[]);
    for(const [name,m,c,vertices,indices] of data.parts){
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
      const p=new T.Mesh(g,new T.MeshStandardMaterial());p.name=name;p.userData.track=data.tracks[m];
      p.userData.times=data.times?.[m];
      p.userData.cycle=data.cycles?.[m];
      const orbit=data.orbits?.[m];
      if(orbit)p.userData.orbit={shaft:new T.Vector3(1,0,0),axis:new T.Vector3().fromArray(orbit).normalize(),
        center:new T.Vector3().fromArray(orbit,3),spin:orbit[6],rate:orbit[7]};
      p.userData.source=palette[c]||c;p.userData.group=m;
      p.userData.fixed=data.tracks[m].length===1;
      this.body.add(p);
    }
    this.continuous=!!(Object.keys(data.cycles||{}).length||Object.keys(data.orbits||{}).length);
    this.moving=data.tracks.some(t=>t.length>1);
    this.apply();this.home();
  }
  colors(){
    const parts=this.body.children,o=this.o;
    let list;
    if(o.colors==='distinct'){
      list=distinctColors(parts.map(p=>({label:p.name,motion:p.userData.fixed?'fixed':'moving',geometry:p.geometry})),this.entry.id);
    }else if(SCHEMES[o.colors]){
      let k=0;const c=SCHEMES[o.colors];
      list=parts.map(p=>p.userData.fixed?'#a9b4c2':c[k++%c.length]);
    }else if(o.colors==='motion'){
      const groups=[],c=SCHEMES.vivid;
      list=parts.map(p=>{
        if(p.userData.fixed)return '#aab4c0';
        if(!groups.includes(p.userData.group))groups.push(p.userData.group);
        return c[groups.indexOf(p.userData.group)%c.length];
      });
    }else if(o.colors==='steel')list=parts.map(p=>p.userData.fixed?'#8d99a8':'#c3ccd6');
    else if(o.colors==='white')list=parts.map(()=>'#f4f5f7');
    else list=parts.map(p=>p.userData.source);
    return list.map((c,i)=>this.custom[parts[i].name]||c);
  }
  // Rebuild materials and edge lines from the current options.
  apply(){
    const o=this.o;
    this.renderer.setPixelRatio(this.thumb?1:Math.min(o.quality,Math.max(devicePixelRatio,o.quality)));
    const perspective=o.projection==='perspective';
    this.camera=perspective?this.persp:this.ortho;
    for(const [l,power] of this.lights)l.intensity=power*o.brightness;
    if(!this.entry)return;
    const colors=this.colors(),style=o.style;
    const linesOnly=style==='wireframe'||style==='hidden';
    const dark=o.background==='dark'||o.background==='blueprint';
    this.body.children.forEach((p,i)=>{
      const frame=p.userData.fixed&&(FRAME.test(p.name)||this.body.children.length<3);
      // Only selected enclosures. Manual sections and drawing modes take priority.
      const reveal=o.reveal&&!o.section&&this.revealParts.has(i)&&
        (style==='shaded'||style==='shadedEdges');
      p.userData.revealed=reveal;
      let opacity=style==='xray'?.22:reveal?Math.min(.16,o.frameOpacity):frame?o.frameOpacity:1;
      let color=colors[i];
      const flat=o.material==='flat'||style==='hidden';
      if(style==='hidden')color={dark:'#1a2334',blueprint:'#12386b'}[o.background]||'#ffffff';
      const params={color,side:o.section?T.FrontSide:T.DoubleSide,transparent:opacity<1,opacity,depthWrite:opacity>=1,
        polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1,colorWrite:style!=='wireframe',
        clippingPlanes:o.section?[this.section.plane]:[]};
      if(style==='wireframe'){params.depthWrite=false}
      p.material.dispose();
      if(flat)p.material=new T.MeshBasicMaterial(params);
      else{
        const [metalness,roughness]=MATERIALS[o.material]||MATERIALS.satin;
        p.material=new T.MeshStandardMaterial(Object.assign(params,{metalness,roughness,envMapIntensity:o.brightness}));
      }
      const wantsEdges=style!=='shaded';
      if(wantsEdges&&!p.userData.segments){
        p.userData.segments=edgeSegments(p.geometry);
        p.add(...makeEdges(p.geometry,p.userData.segments,this.lines,this.hiddenLines));
      }
      if(p.children[0]){
        p.children[0].visible=wantsEdges&&!reveal;
        p.children[1].visible=style==='hiddenEdges'||style==='xray';
      }
    });
    let ink=o.edgeColor;
    if(dark&&linesOnly&&ink===DISPLAY_DEFAULTS.edgeColor)ink='#d7e6ff';
    for(const m of [this.lines,this.hiddenLines]){
      m.uniforms.tint.value.set(ink);
      m.uniforms.width.value=o.edgeWidth;
      m.clippingPlanes=o.section?[this.section.plane]:[];m.needsUpdate=true;
    }
    this.resize();
  }
  basis(){
    const e=this.entry,q=new T.Quaternion();
    if(e.view){
      const [right,up]=e.view.map(v=>new T.Vector3(...v).normalize()),front=new T.Vector3().crossVectors(right,up).normalize();
      up.crossVectors(front,right);
      q.setFromRotationMatrix(new T.Matrix4().makeBasis(right,up,front)).invert();
    }else if(e.volume===2)q.setFromEuler(new T.Euler(-Math.PI/2,0,0));
    return q;
  }
  view(name){
    const tilt={front:[0,0,0],back:[0,Math.PI,0],top:[Math.PI/2,0,0],right:[0,-Math.PI/2,0],iso:[.6155,-Math.PI/4,0]}[name];
    this.zoom=1;this.pan={x:0,y:0};
    if(tilt)this.root.quaternion.copy(this.basis()).premultiply(new T.Quaternion().setFromEuler(new T.Euler(...tilt)));
    else{
      const e=this.entry;
      // Home and alternate are relative to the drawing basis, never the current orbit.
      const angles=name==='alternate'&&e.alternate?e.alternate:e.home;
      if(angles)this.root.quaternion.copy(this.basis()).premultiply(new T.Quaternion().setFromEuler(new T.Euler(...angles.slice(0,3))));
      else if(e.view)this.root.quaternion.copy(this.basis()).premultiply(new T.Quaternion().setFromEuler(new T.Euler(.24,-.30,0)));
      else this.root.rotation.set(...(e.flat?[.24,-.30,.06]:e.volume===2?[-1.03,.18,-.55]:[.47,-.59,.02]));
    }
    this.measure();this.resize();
  }
  home(){this.view('home')}
  measure(){
    const box=new T.Box3(),b=new T.Box3();
    // Section controls use the model's swept bounds, not its projected camera fit.
    const local=this.sectionBounds?null:new T.Box3();
    this.body.position.set(0,0,0);
    for(let i=0;i<=(this.thumb?0:24);i++){
      this.framePose(i/24);this.root.updateMatrixWorld(true);
      for(const p of this.body.children){
        if(p.userData.offscreen)continue;
        box.union(b.copy(p.geometry.boundingBox).applyMatrix4(p.matrixWorld));
        if(local)local.union(b.copy(p.geometry.boundingBox).applyMatrix4(p.matrix));
      }
    }
    if(local)this.sectionBounds={center:local.getCenter(new T.Vector3()),span:local.getSize(new T.Vector3()).length()};
    this.center.copy(box.getCenter(new T.Vector3())).applyQuaternion(this.root.quaternion.clone().invert());
    this.body.position.copy(this.center).negate();
    this.size=box.getSize(new T.Vector3());this.framePose(0);
  }
  resize(){
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight;
    if(!w||!h||!this.size)return;
    this.renderer.setSize(w,h,false);
    const scale=Math.max(this.size.x/w,this.size.y/h,this.size.z*.24/w)/(this.thumb?.92:.83)/this.zoom;
    this.unit=scale;
    const span=this.size.length();
    if(this.camera===this.ortho){
      Object.assign(this.ortho,{left:-w*scale/2,right:w*scale/2,top:h*scale/2,bottom:-h*scale/2,near:2000-span*2,far:2000+span*2});
      this.ortho.position.set(this.pan.x,this.pan.y,2000);
    }else{
      const distance=h*scale/2/Math.tan(this.persp.fov*Math.PI/360);
      Object.assign(this.persp,{aspect:w/h,near:Math.max(.1,distance-span*2),far:distance+span*3});
      this.persp.position.set(this.pan.x,this.pan.y,distance);
    }
    this.camera.updateProjectionMatrix();
    for(const m of [this.lines,this.hiddenLines]){
      m.uniforms.resolution.value.set(w,h);
      m.uniforms.bias.value=span*.0025;
    }
  }
  draw(t){
    if(!this.entry)return;
    const o=this.o;
    this.framePose(t);
    this.root.updateMatrixWorld(true);
    if(o.section){
      // The kept half is fixed to the model, so orbiting never changes the cut.
      const basis=this.basis().invert();
      const axis={front:new T.Vector3(0,0,1),side:new T.Vector3(1,0,0),top:new T.Vector3(0,1,0)}[o.sectionAxis].applyQuaternion(basis);
      const normal=axis.multiplyScalar(o.sectionFlip?1:-1);
      const point=this.sectionBounds.center.clone().addScaledVector(normal,-o.sectionDepth*this.sectionBounds.span/200);
      this.section.plane.setFromNormalAndCoplanarPoint(normal,point).applyMatrix4(this.body.matrixWorld);
    }
    for(const p of this.body.children){
      if(p.visible&&p.children[0]&&p.children[0].visible)p.children[0].update(this.camera,o);
    }
    this.renderer.render(this.scene,this.camera);
    if(o.section&&o.style!=='wireframe')this.section.caps(this.camera,this.body,this.size.length(),1/this.unit);
    if(o.occlusion&&!this.thumb&&this.camera===this.ortho&&o.style!=='wireframe'&&o.style!=='xray')
      this.occlusion(this.scene,this.camera,o.section?[this.section.plane]:[],this.size.length());
  }
}
