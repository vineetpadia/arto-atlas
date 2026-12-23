const T=THREE;
const palette={'#647d93':'#607e9c','#e56b39':'#f36b32','#eeb54c':'#f6b449','#78828f':'#70859a','#39888c':'#168e93','#c6923a':'#e9a63a'};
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
class AtlasScene{
  constructor(canvas,thumb=false){
    this.thumb=thumb;this.canvas=canvas;
    this.renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:thumb});
    this.renderer.setPixelRatio(thumb?1:Math.min(2,devicePixelRatio));
    this.scene=new T.Scene();this.scene.environment=studio();
    this.camera=new T.OrthographicCamera(-1,1,1,-1,.01,10000);
    this.camera.position.z=2000;
    this.root=new T.Group();this.body=new T.Group();this.root.add(this.body);
    this.scene.add(this.root,new T.HemisphereLight(0xffffff,0xced8eb,1.05));
    for(const [x,y,z,power] of [[-4,7,4,2.15],[4,2,3,.72],[4,5,-5,1.6]]){
      const l=new T.DirectionalLight(0xffffff,power);l.position.set(x,y,z);this.scene.add(l);
    }
    this.q=new T.Quaternion();this.vec=new T.Vector3();
    this.zoom=1;this.wire=false;
  }
  pose(fraction){
    for(const p of this.body.children){
      const track=p.userData.track, frame=fraction*(track.length-1);
      const index=Math.floor(frame),mix=frame-index, left=track[index],right=track[index+1]||left;
      p.position.fromArray(left).lerp(this.vec.fromArray(right),mix);
      p.quaternion.fromArray(left,3).slerp(this.q.fromArray(right,3),mix);
      p.scale.fromArray(left,7).lerp(this.vec.fromArray(right,7),mix);
    }
  }
  load(entry,data){
    for(const p of this.body.children){p.geometry.dispose();p.material.dispose()}
    this.body.clear();this.entry=entry;
    for(const [name,m,c,vertices,indices] of data.parts){
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();
      const mat=new T.MeshStandardMaterial({color:palette[c]||c,metalness:.33,roughness:.35,side:T.DoubleSide,wireframe:this.wire});
      const p=new T.Mesh(g,mat);p.name=name;p.userData.track=data.tracks[m];this.body.add(p);
    }
    this.moving=data.tracks.some(t=>t.length>1);
    this.home();
  }
  home(){
    const e=this.entry;this.zoom=1;
    if(e.view){
      const [right,up]=e.view.map(v=>new T.Vector3(...v).normalize()),front=new T.Vector3().crossVectors(right,up).normalize();
      up.crossVectors(front,right);
      this.root.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right,up,front)).invert()
        .premultiply(new T.Quaternion().setFromEuler(new T.Euler(.24,-.30,0)));
    }else this.root.rotation.set(...(e.flat?[.24,-.30,.06]:e.volume===2?[-1.03,.18,-.55]:[.47,-.59,.02]));
    this.measure();this.resize();
  }
  measure(){
    const box=new T.Box3(),b=new T.Box3();
    this.body.position.set(0,0,0);
    for(let i=0;i<=(this.thumb?0:24);i++){
      this.pose(i/24);this.root.updateMatrixWorld(true);
      for(const p of this.body.children)box.union(b.copy(p.geometry.boundingBox).applyMatrix4(p.matrixWorld));
    }
    this.body.position.copy(box.getCenter(new T.Vector3())).negate().applyQuaternion(this.root.quaternion.clone().invert());
    this.size=box.getSize(new T.Vector3());this.pose(0);
  }
  resize(){
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight;
    if(!w||!h||!this.size)return;
    this.renderer.setSize(w,h,false);
    const scale=Math.max(this.size.x/w,this.size.y/h,this.size.z*.24/w)/(this.thumb?.92:.83)/this.zoom;
    Object.assign(this.camera,{left:-w*scale/2,right:w*scale/2,top:h*scale/2,bottom:-h*scale/2});
    this.camera.updateProjectionMatrix();
  }
  draw(t){this.pose(t);this.renderer.render(this.scene,this.camera)}
}
