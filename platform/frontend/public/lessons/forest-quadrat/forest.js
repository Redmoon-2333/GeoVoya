import {stand,rootStand,barkKind,barkTile,rootPaths,viewDistance,shapeIndex,spray,fern,bole,shadePatch,taper,lean as shift,compass} from './woodland.js';
import * as THREE from './assets/three.module.js';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), PI=Math.PI;
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
function rng(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}
let R=rng(8123), rand=(a,b)=>a+(b-a)*R();
function texture(kind){const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');let base=kind==='bark'?'#74604b':'#71664b';g.fillStyle=base;g.fillRect(0,0,256,256);
 if(kind==='bark'){for(let j=0;j<3500;j++){g.strokeStyle=['#514a39','#927451','#a48b6d','#504735','#716653'][j%5];g.globalAlpha=rand(.07,.65);const x=R()*256,y=R()*256;g.lineWidth=rand(.4,3);g.beginPath();g.moveTo(x,y);g.lineTo(x+rand(-2,2),y+rand(3,50));g.stroke();}}
 else{for(let j=0;j<10000;j++){g.fillStyle=['#957553','#483e30','#9e865c','#657345','#51452f','#839065'][j%6];g.globalAlpha=rand(.15,.65);g.beginPath();g.ellipse(R()*256,R()*256,rand(.3,2.8),rand(.3,1.3),R()*6.28,0,6.28);g.fill();}}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t;}
function paint(c){const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
function grove(scene,plane,img,instances,shadow=true){
 const map=paint(img)
 const mat=new THREE.MeshLambertMaterial({map,side:THREE.DoubleSide,alphaTest:.28})
 const mesh=new THREE.InstancedMesh(plane,mat,instances.length)
 mesh.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map,alphaTest:.4,side:THREE.DoubleSide})
 instances.forEach(([M,C],i)=>{mesh.setMatrixAt(i,M);mesh.setColorAt(i,C)})
 mesh.castShadow=shadow;mesh.receiveShadow=true;scene.add(mesh);return mesh
}
function labelSprite(text,highlight=false){const c=document.createElement('canvas');c.width=256;c.height=80;const ctx=c.getContext('2d');ctx.fillStyle=highlight?'#e1c877':'#20392d';ctx.beginPath();ctx.roundRect(5,10,246,60,16);ctx.fill();ctx.fillStyle=highlight?'#20392d':'#f2f8e4';ctx.font='bold 31px Microsoft Yahei, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,128,40);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthTest:false}));s.scale.set(2.1,.66,1);return s;}
function matrixAt(pos,scale,quaternion=new THREE.Quaternion()){return new THREE.Matrix4().compose(pos,quaternion,scale)}
// Mesh of irregular, tapered buttresses, built in terrain space. Its small end disappears into the humus.
function rootsFor(t,ground,material){
 const verts=[],uv=[],faces=[],tints=[],sides=8
 for(const path of rootPaths(t,ground)){
  const offset=verts.length/3
  let arc=0
  for(let i=0;i<path.length;i++){
   const p=path[i],pre=path[Math.max(0,i-1)],next=path[Math.min(i+1,path.length-1)]
   arc+=Math.hypot(p.x-pre.x,p.y-pre.y,p.z-pre.z)
   const tangent=V(next.x-pre.x,next.y-pre.y,next.z-pre.z).normalize()
   const side=V(tangent.z,0,-tangent.x).normalize(),up=tangent.clone().cross(side).normalize()
   for(let j=0;j<=sides;j++){
    const a=j*2*PI/sides,w=p.w*(1+.065*Math.cos(3*a+i*.55)),h=1+Math.max(0,1-i*.28)*.74
    const v=V(p.x,p.y,p.z).addScaledVector(side,Math.cos(a)*w).addScaledVector(up,Math.sin(a)*w*h)
    verts.push(v.x,v.y,v.z)
    uv.push(j/sides*.58,.15+arc*1.65)
    const f=.58+.35*Math.sin(a)
    tints.push(f*.86,f*.94,f*.72)
    if(i&&j<sides){
     let b=offset+i*(sides+1)+j,a0=b-(sides+1)
     faces.push(a0,a0+1,b,b,a0+1,b+1)
    }
   }
  }
 }
 const geo=new THREE.BufferGeometry()
 geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3))
 geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
 geo.setAttribute('color',new THREE.Float32BufferAttribute(tints,3))
 geo.setIndex(faces);geo.computeVertexNormals()
 const obj=new THREE.Mesh(geo,material)
 obj.receiveShadow=obj.castShadow=true;obj.userData.treeId=t.id
 return obj
}
function stemFor(t,levels,rad){
 const rings=t.outside?9:28
 const geo=new THREE.LatheGeometry(levels.map(h=>new THREE.Vector2(rad*taper(t.height,h),h/t.height-.5)),rings)
 const {position:p,uv}=geo.attributes,tints=[],seed=t.num||0
 for(let i=0;i<p.count;i++){
  const h=levels[i%levels.length],u=uv.getX(i),a=u*PI*2,foot=Math.pow(Math.max(0,1-h/.86),3)
  const f=1+foot*(.095+.115*Math.sin(6*a+seed)+.043*Math.cos(4*a+seed*2))+
    .019*Math.sin(8*a+.5*h+seed)*Math.min(1,Math.abs(1.3-h)*5)
  p.setXYZ(i,p.getX(i)*f,p.getY(i),p.getZ(i)*f)
  uv.setXY(i,2*u+(seed%3)*.25,h/Math.max(.52,rad*4.7)+seed*.313)
  const moss=foot*(.65+.3*Math.sin(seed+4*a))
  tints.push(.95-.60*moss,.98-.32*moss,.96-.69*moss)
 }
 geo.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));geo.computeVertexNormals()
 return geo
}
export class Forest {
 constructor(canvas,data,terrain,callbacks={}){
  R=rng(8123);this.canvas=canvas;this.data=data;this.terrain=terrain;this.cb=callbacks;this.destroyed=false;this.selected=null;this.mode='walk';this.yaw=0;this.pitch=0;this.keys=new Set();this.tween=null;this.route=[];this.now=0;this.lastNear=null;this.pickables=[];this.treeObjects=new Map();this.animations=[];
  this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.10;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  this.scene=new THREE.Scene();this.scene.background=new THREE.Color('#d4e5e1');this.scene.fog=new THREE.FogExp2('#c8d8bd',.026);
  this.camera=new THREE.PerspectiveCamera(64,1,.08,110);this.camera.rotation.order='YXZ';
  this.scene.add(new THREE.HemisphereLight('#f4f8df','#43503e',2.2));
  const light=new THREE.DirectionalLight('#fff2cb',2.4);light.position.set(-14,32,-14);light.castShadow=true;light.shadow.mapSize.set(2048,2048);Object.assign(light.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:2,far:80});light.shadow.bias=-.00045;light.shadow.normalBias=.035;this.scene.add(light);this.light=light;this.renderer.shadowMap.autoUpdate=false;this.renderer.shadowMap.needsUpdate=true;
  this.buildTerrain();this.buildTrees();this.buildGrid();this.buildUnderstory();this.buildHelpers();
  this.camera.position.set(-8,this.ground(-8,-11)+1.68,-11);this.lookAt(V(-6,2,-6));
  this.resize();this.events=[];this.bind();this.ro=new ResizeObserver(()=>this.resize());this.ro.observe(canvas);this.clock=new THREE.Clock();this.raf=requestAnimationFrame(()=>this.loop());
 }
 ground(x,z){const g=this.terrain.grid;const n=g.length;const gx=clamp((x+10)/20*(n-1),0,n-1), gz=clamp((z+10)/20*(n-1),0,n-1);const ix=Math.min(n-2,Math.floor(gx)),iz=Math.min(n-2,Math.floor(gz)),tx=gx-ix,tz=gz-iz;let h=g[iz][ix]*(1-tx)*(1-tz)+g[iz][ix+1]*tx*(1-tz)+g[iz+1][ix]*(1-tx)*tz+g[iz+1][ix+1]*tx*tz;
 if(Math.abs(x)>10||Math.abs(z)>10) h+=Math.sin(x*.3)*Math.cos(z*.22)*.25;return h;}
 buildTerrain(){const geo=new THREE.PlaneGeometry(70,70,140,140);geo.rotateX(-PI/2);const p=geo.attributes.position, colors=[];const c=new THREE.Color();
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,this.ground(x,z));let f=.5+.3*Math.sin(x*.65)*Math.cos(z*.38)+rand(-.13,.13);c.setHSL(.17+rand(-.03,.03),.14+f*.14,.61+f*.26);colors.push(c.r,c.g,c.b);}
 geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();const tex=texture('ground');tex.repeat.set(23,23);const mat=new THREE.MeshStandardMaterial({map:tex,vertexColors:true,roughness:1});const mesh=new THREE.Mesh(geo,mat);mesh.receiveShadow=true;this.scene.add(mesh);this.groundMesh=mesh;
 }
 buildTrees(){
  const species=new Map(this.data.species.map(s=>[s.name,s]));const wood=[0,1,2,3].map(i=>{
    const tex=paint(barkTile(i));tex.wrapS=tex.wrapT=THREE.MirroredRepeatWrapping
    return new THREE.MeshStandardMaterial({map:tex,bumpMap:tex,bumpScale:i===1?.009:.023,roughness:.96,vertexColors:true})
  })
  const foliage=new Map(),q=new THREE.Quaternion(),e=new THREE.Euler(),branchGeo=new THREE.CylinderGeometry(.53,1,1,6),branchMat=new THREE.MeshStandardMaterial({map:wood[0].map,color:0xaaa289,roughness:1}),branches=[];
  const floorShade=[],shadeMat=new THREE.MeshBasicMaterial({map:paint(shadePatch()),transparent:true,depthWrite:false,opacity:.73})
  let type=0,current;const branchNames=[];this.batches=[];this.trunks=[];
  const addBranch=(a,b,rad)=>{let d=b.clone().sub(a),len=d.length();let quat=new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize());branchNames.push(current.id);branches.push(matrixAt(a.clone().add(b).multiplyScalar(.5),V(rad,len,rad),quat));};
  const addLeaves=(pos,sx,sy,sz,color,rot=0)=>{
   const id=type*2+Math.floor(rand(0,2));if(!foliage.has(id))foliage.set(id,[])
   const pale=new THREE.Color(color).lerp(new THREE.Color('#ffffff'),.8).multiplyScalar(rand(.91,1.5))
   const pine=type===1||type===8,ht=Math.min(sy*1.96,2.25*(current.g+current.height-pos.y))
   if(ht<.07)return
   for(let j=0;j<3;j++){
    q.setFromEuler(e.set(j===2?-1.48:rand(-.4,.4),rot+j*1.58,rand(-.28,.28),'YXZ'))
    foliage.get(id).push([matrixAt(pos,V((j===1?sz:sx)*2.75,j===2?sz*2.65:ht*(pine?.78:1),1),q),pale,current.id])
   }
  };
  const outside=[];for(let j=0;j<76;j++){let a=j/76*PI*2+rand(-.08,.08),r=rand(16,31),x=Math.cos(a)*r,z=Math.sin(a)*r;outside.push({id:'OUT'+j,px:x,pz:z,height:rand(9,24),dbh:rand(19,52),crownX:rand(3,6),crownZ:rand(3,6),species:['紫楠','朴树','杉木','短尾柯'][j%4],growth:'好',outside:true});}
  for(const t of [...this.data.trees,...outside]){
   const sp=species.get(t.species)||this.data.species[0],g=this.ground(t.px,t.pz),height=t.height,rad=t.dbh/200,root=V(t.px,g,t.pz);const lean=t.growth==='微倾伏'?.035*height:0;const trunkTop=V(t.px+lean,g+height,t.pz);const direction=trunkTop.clone().sub(root);
   type=shapeIndex(sp.shape,t.species);current={g,height,id:t.id}
   floorShade.push(matrixAt(root.clone().add(V(0,.048,0)),V(rad*12+1.3,rad*12+1.3,1),new THREE.Quaternion().setFromEuler(new THREE.Euler(-PI/2,0,0))))
   const levels=[-.085,0,.09,.22,.40,.7,1.3,...[.2,.4,.6,.8,1].map(u=>1.3+u*(height-1.3))];
   const trunkGeo=stemFor(t,levels,rad)
   // Tapered trunk with root flare, width at 1.3 m has simulation DBH.
   const trunk=new THREE.Mesh(trunkGeo,wood[barkKind(t)]);trunk.position.copy(root.clone().add(trunkTop).multiplyScalar(.5));trunk.quaternion.setFromUnitVectors(V(0,1,0),direction.clone().normalize());trunk.scale.set(1,direction.length(),1);trunk.castShadow=true;trunk.receiveShadow=true;trunk.userData.treeId=t.id;this.scene.add(trunk);this.trunks.push(trunk);
   if(!t.outside){this.pickables.push(trunk);const hit=new THREE.Mesh(new THREE.CylinderGeometry(Math.max(rad,.25),Math.max(rad,.25),Math.min(height,6),6),new THREE.MeshBasicMaterial({visible:false}));hit.position.set(t.px,g+Math.min(height,6)/2,t.pz);hit.userData.treeId=t.id;this.scene.add(hit);this.pickables.push(hit);}
   if(!t.outside){
     const roots=rootsFor(t,(x,z)=>this.ground(x,z),wood[barkKind(t)])
     this.scene.add(roots);this.trunks.push(roots)
   }
   let rx=t.crownX/2,rz=t.crownZ/2;let shape=sp.shape;
   if(shape==='conifer'){
    const start=height*.37,tiers=10;for(let k=0;k<tiers;k++){let f=k/tiers,yy=start+(height-start)*(f+.04),rr=(1-f)*.9+.08;
     for(let j=0;j<7;j++){let a=j/7*2*PI+k*1.15+rand(-.3,.3),dx=Math.cos(a)*rx*rr,dz=Math.sin(a)*rz*rr;let b=V(t.px+dx,g+yy,t.pz+dz);
      addBranch(V(t.px,g+yy+.2,t.pz),b,Math.max(.018,rad*.12*rr));for(let m=0;m<3;m++){const ff=.45+m*.24;addLeaves(V(t.px+dx*ff,g+yy+rand(-.25,.32),t.pz+dz*ff),Math.max(.15,rx*rr*.38),Math.max(.18,height*.037),Math.max(.15,rz*rr*.38),sp.color,a);}}
    }addLeaves(V(t.px+lean,g+height-.35,t.pz),.22,.45,.22,sp.color);
   }else{
    const cy=g+height*(shape==='small'?.70:.75), cHeight=height*(shape==='ginkgo'?.29:.29);const n=shape==='small'?8:12;
    for(let k=0;k<n;k++){const a=k*2.399+rand(-.3,.3), f=rand(.38,.83),dx=Math.cos(a)*rx*f,dz=Math.sin(a)*rz*f,by=cy+rand(-cHeight*.32,cHeight*.32);let b=V(t.px+dx+lean*.68,by,t.pz+dz);
     const start=V(t.px+lean*.50,g+height*rand(.41,.56),t.pz),elbow=start.clone().lerp(b,.47);elbow.y-=height*.05;
     addBranch(start,elbow,Math.max(.021,rad*rand(.16,.3)));addBranch(elbow,b,Math.max(.013,rad*.13));
     for(let j=0;j<(t.outside?3:t.growth==='差'?4:t.growth==='一般'?7:9);j++){let aj=rand(0,PI*2),rr=rand(.07,.34),lx=dx+Math.cos(aj)*rx*rr,lz=dz+Math.sin(aj)*rz*rr;let sz=rand(.15,.31);let hh=rand(.17,.48);addLeaves(V(t.px+lx+lean*.68,by+rand(-cHeight*.3,cHeight*.3),t.pz+lz),Math.max(.18,rx*sz),Math.max(.15,cHeight*hh),Math.max(.20,rz*sz),sp.color,aj);}
    }
    const top=V(t.px+lean,g+height-cHeight*.23,t.pz);for(let k=0;k<10;k++){const a=k*2.399;addLeaves(top.clone().add(V(Math.cos(a)*rx*.37,rand(-cHeight*.10,cHeight*.10),Math.sin(a)*rz*.37)),Math.max(.21,rx*.34),Math.max(.19,cHeight*.27),Math.max(.21,rz*.34),sp.color,a);}
   }
   if(!t.outside){const ring=new THREE.Mesh(new THREE.TorusGeometry(Math.max(rad+.13,.21),.022,8,40),new THREE.MeshBasicMaterial({color:'#e3c77a'}));ring.rotation.x=PI/2;ring.position.set(t.px,g+.11,t.pz);ring.visible=false;this.scene.add(ring);const tag=labelSprite(t.id,true);tag.scale.set(.95,.30,1);tag.position.set(t.px,g+2.25,t.pz);tag.visible=false;this.scene.add(tag);this.treeObjects.set(t.id,{t,root,top:V(t.px+lean,g+height,t.pz),highlight:ring,label:tag,trunk});}
  }
  const plane=new THREE.PlaneGeometry(1,1)
  for(const [id,batch] of foliage)this.batches.push({mesh:grove(this.scene,plane,spray(Math.floor(id/2),id%2),batch),owners:batch.map(v=>v[2])})
  const shadows=new THREE.InstancedMesh(plane,shadeMat,floorShade.length);floorShade.forEach((m,i)=>shadows.setMatrixAt(i,m));this.scene.add(shadows)
  const bm=new THREE.InstancedMesh(branchGeo,branchMat,branches.length);branches.forEach((m,i)=>bm.setMatrixAt(i,m));bm.castShadow=true;bm.receiveShadow=true;this.scene.add(bm);this.batches.push({mesh:bm,owners:branchNames});
 }
 focusCrown(only){
  this.trunks.forEach(m=>m.visible=!only||m.userData.treeId===this.selected)
  for(const group of this.batches){
    const {mesh,owners}=group, buf=mesh.instanceMatrix.array
    if(only){
      group.all??=buf.slice()
      for(let i=0;i<owners.length;i++)if(owners[i]!==this.selected)buf[i*16+13]=-1500
    }else if(group.all)buf.set(group.all)
    mesh.instanceMatrix.needsUpdate=true
  }
 }
 buildGrid(){const mat=new THREE.LineBasicMaterial({color:'#d4d9a0',transparent:true,opacity:.68});const pts=[];for(let i=-10;i<=10;i+=5){for(let j=-10;j<10;j+=.4){pts.push(V(i,this.ground(i,j)+.045,j),V(i,this.ground(i,j+.4)+.045,j+.4));pts.push(V(j,this.ground(j,i)+.045,i),V(j+.4,this.ground(j+.4,i)+.045,i));}}
 this.grid=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts),mat);this.scene.add(this.grid);
 const ropeMat=new THREE.MeshStandardMaterial({color:'#e7d88b',roughness:1});const stakeMat=new THREE.MeshStandardMaterial({color:'#b9a271',roughness:1});const stakeGeo=new THREE.CylinderGeometry(.035,.05,.8,7);
 for(let i=-10;i<=10;i+=5)for(let j=-10;j<=10;j+=5){const stake=new THREE.Mesh(stakeGeo,stakeMat);stake.position.set(i,this.ground(i,j)+.4,j);stake.castShadow=true;this.scene.add(stake);
 const cap=new THREE.Mesh(new THREE.CylinderGeometry(.04,.041,.135,8),new THREE.MeshStandardMaterial({color:'#b94521'}));cap.position.copy(stake.position);cap.position.y+=.34;this.scene.add(cap);}
 const linePts=[];for(let i=-10;i<=10;i+=5){for(let d=0;d<20;d+=.4){linePts.push(V(-10+d,this.ground(-10+d,i)+.35,i),V(-10+d+.4,this.ground(-10+d+.4,i)+.35,i));linePts.push(V(i,this.ground(i,-10+d)+.35,-10+d),V(i,this.ground(i,-10+d+.4)+.35,-10+d+.4));}}
 this.ropes=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(linePts),new THREE.LineBasicMaterial({color:'#d4c58b',transparent:true,opacity:.62}));this.scene.add(this.ropes);
 this.cellMarkers=[];for(let x=1;x<=4;x++)for(let y=1;y<=4;y++){const wx=-12.5+y*5,wz=-12.5+x*5;const m=labelSprite('('+x+','+y+')');m.position.set(wx,this.ground(wx,wz)+.65,wz);m.scale.set(1,.3,1);m.visible=false;this.scene.add(m);this.cellMarkers.push(m);}
 const corners=[[-10,-10],[10,-10],[10,10],[-10,10]]
 const pts4=corners.map(([x,z],i)=>{const m=labelSprite('ABCD'[i]+' 桩',true);m.position.set(x,this.ground(x,z)+.8,z);m.scale.set(2.2,.78,1);m.visible=false;this.scene.add(m);this.cellMarkers.push(m);return m.position})
 const bounds=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts4),new THREE.LineBasicMaterial({color:'#ffdb92',transparent:true,opacity:.95,depthTest:false}));bounds.renderOrder=2;bounds.visible=false;this.scene.add(bounds);this.cellMarkers.push(bounds)
 this.pathLine=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:'#ffe09a',transparent:true,opacity:.8}));this.scene.add(this.pathLine);
 }
 buildUnderstory(){
 const plane=new THREE.PlaneGeometry(1,1)
 for(let k=0;k<4;k++){
 const batch=[]
 for(let j=0;j<(k===3?350:560);j++){
 let x=rand(-25,25),z=rand(-25,25),sz=.17+.65*R()**2
 if(k===3){if(Math.abs(x)<14&&Math.abs(z)<14)continue;sz=rand(1,3.5)}
 const a=rand(0,PI),color=new THREE.Color().setScalar(rand(.69,1.32))
 for(let w=0;w<3;w++){
 const quat=new THREE.Quaternion().setFromEuler(new THREE.Euler(rand(-.28,.28),a+1.05*w,0,'YXZ'))
 batch.push([matrixAt(V(x,this.ground(x,z)+sz*.4,z),V(sz*1.3,sz,1),quat),color])
 }
 }
 grove(this.scene,plane,k===3?spray(4,1):fern(k),batch,false)
 }
 const rockGeo=new THREE.IcosahedronGeometry(1,0),rocks=new THREE.InstancedMesh(rockGeo,new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,flatShading:true}),170);for(let j=0;j<170;j++){const x=rand(-22,22),z=rand(-22,22),r=rand(.035,.28);rocks.setMatrixAt(j,matrixAt(V(x,this.ground(x,z)+r*.18,z),V(r, r*.5,r*rand(.6,1.3))));rocks.setColorAt(j,new THREE.Color().setHSL(.1,rand(.03,.12),rand(.25,.43)));}rocks.receiveShadow=true;this.scene.add(rocks);
 }
 buildHelpers(){this.helpers=new THREE.Group();this.scene.add(this.helpers);this.laser=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0xff4935,depthTest:false,transparent:true,opacity:.9}));this.laser.visible=false;this.scene.add(this.laser);this.marker=new THREE.Mesh(new THREE.SphereGeometry(.075,12,8),new THREE.MeshBasicMaterial({color:'#ffd16c',depthTest:false}));this.marker.visible=false;this.scene.add(this.marker);}
 resize(){const w=Math.max(1,this.canvas.clientWidth),h=Math.max(1,this.canvas.clientHeight);this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
 listen(el,event,fn,opts){el.addEventListener(event,fn,opts);this.events.push([el,event,fn,opts]);}
 bind(){let dragging=false,sx=0,sy=0,lastX=0,lastY=0,dist=0;
  this.listen(this.canvas,'pointerdown',e=>{dragging=true;sx=lastX=e.clientX;sy=lastY=e.clientY;dist=0;this.canvas.setPointerCapture(e.pointerId);this.tween=null;});
  this.listen(this.canvas,'pointermove',e=>{if(!dragging)return;const dx=e.clientX-lastX,dy=e.clientY-lastY;lastX=e.clientX;lastY=e.clientY;dist+=Math.abs(dx)+Math.abs(dy);if(this.mode==='overview'){this.orbitAz-=dx*.007;this.orbitEl=clamp(this.orbitEl+dy*.005,.23,1.46);this.updateOrbit();}else{this.yaw-=dx*.0045;this.pitch=clamp(this.pitch-dy*.0045,-1.50,1.54);this.setRotation();}});
  this.listen(this.canvas,'pointerup',e=>{dragging=false;if(dist<8){const rect=this.canvas.getBoundingClientRect();const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),this.camera);const hits=ray.intersectObjects(this.pickables,false);if(hits.length)this.cb.select?.(hits[0].object.userData.treeId);else if(this.mode==='overview'){const gs=ray.intersectObject(this.groundMesh,false);if(gs.length){let p=gs[0].point;if(p.x>=-10&&p.x<10&&p.z>=-10&&p.z<10)this.cb.cell?.(Math.floor((p.z+10)/5)+1,Math.floor((p.x+10)/5)+1);}}}});
  this.listen(this.canvas,'wheel',e=>{e.preventDefault();this.tween=null;if(this.mode==='overview'){this.orbitDist=clamp(this.orbitDist+e.deltaY*.035,14,58);this.updateOrbit();}else{let d=e.deltaY>0?-.8:.8;this.move(d,0);}}, {passive:false});
  this.listen(window,'keydown',e=>{if(document.querySelector('.worklayer,dialog[open]')||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))return;let k=e.key.toLowerCase();if(['w','s','a','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){e.preventDefault();this.keys.add(k);}});
  this.listen(window,'keyup',e=>this.keys.delete(e.key.toLowerCase()));this.listen(window,'blur',()=>this.keys.clear());}
 setRotation(){this.camera.rotation.set(this.pitch,this.yaw,0,'YXZ');}
 lookAt(p){this.camera.lookAt(p);const eu=new THREE.Euler().setFromQuaternion(this.camera.quaternion,'YXZ');this.yaw=eu.y;this.pitch=eu.x;}
 move(forward,side){let x=this.camera.position.x+(-Math.sin(this.yaw)*forward+Math.cos(this.yaw)*side),z=this.camera.position.z+(-Math.cos(this.yaw)*forward-Math.sin(this.yaw)*side);x=clamp(x,-12,12);z=clamp(z,-12,12);for(const t of this.data.trees){let dx=x-t.px,dz=z-t.pz,r=t.dbh/200+.24;if(dx*dx+dz*dz<r*r){const len=Math.hypot(dx,dz)||.1;x=t.px+dx/len*r;z=t.pz+dz/len*r;}}this.camera.position.set(x,this.ground(x,z)+1.68,z);}
 flyTo(x,z,target,duration=.85){this.mode='walk';this.cellMarkers.forEach(m=>m.visible=false);let start=this.camera.position.clone(),end=V(clamp(x,-12,12),this.ground(x,z)+1.68,clamp(z,-12,12));this.tween={start,end,target,duration,elapsed:0};}
 goCell(x,y){let wx=(y-1)*5-7.5,wz=(x-1)*5-7.5;this.route.push(V(wx,this.ground(wx,wz)+.08,wz));const points=[];for(let i=1;i<this.route.length;i++){const a=this.route[i-1],b=this.route[i],n=20;for(let j=0;j<=n;j++){let p=a.clone().lerp(b,j/n);p.y=this.ground(p.x,p.z)+.09;points.push(p);}}this.pathLine.geometry.dispose();this.pathLine.geometry=new THREE.BufferGeometry().setFromPoints(points);this.flyTo(wx,wz+1.9,V(wx,this.ground(wx,wz)+2,wz),.9);}
 selectTree(id,move=true){const o=this.treeObjects.get(id);if(!o)return;this.treeObjects.forEach((a,k)=>{a.highlight.visible=k===id;a.label.visible=k===id;});this.selected=id;if(move){const [x,z]=stand(o.t,this.data.trees,[this.camera.position.x,this.camera.position.z],4.3);this.flyTo(x,z,V(o.t.px,o.root.y+1.77,o.t.pz),.69);}}
 overview(){this.clearVisual();this.mode='overview';this.cellMarkers.forEach(m=>m.visible=true);this.tween=null;this.orbitDist=40;this.orbitAz=.75;this.orbitEl=.82;this.updateOrbit();}
 updateOrbit(){this.camera.position.set(Math.sin(this.orbitAz)*Math.cos(this.orbitEl)*this.orbitDist,Math.sin(this.orbitEl)*this.orbitDist+7,Math.cos(this.orbitAz)*Math.cos(this.orbitEl)*this.orbitDist);this.lookAt(V(0,8,0));}
 inspect(leaf){
  const o=this.treeObjects.get(this.selected);if(!o)return
  const {t,root}=o;this.clearVisual()
  const [x,z]=leaf?stand(t,this.data.trees,[this.camera.position.x,this.camera.position.z],Math.max(2,t.crownX*.54)):rootStand(t,this.data.trees,(x,z)=>this.ground(x,z))
  this.flyTo(x,z,V(t.px,root.y+(leaf?t.height*.74:.25),t.pz),.82)
  if(!leaf)this.tween.end.y=this.ground(x,z)+1.02
  o.highlight.visible=o.label.visible=false
 }
 walk(){this.mode='walk';if(this.selected)this.selectTree(this.selected);else this.goCell(1,1);}
 canopy(x,z){this.clearVisual();this.mode='walk';this.cellMarkers.forEach(m=>m.visible=false);this.tween=null;this.camera.position.set(x,this.ground(x,z)+1.68,z);this.yaw=0;this.pitch=1.53;this.setRotation();}
 focusHeight(which){const o=this.treeObjects.get(this.selected);if(!o)return;this.clearVisual();const target=which==='base'?o.root:o.top;if(which==='base'||!this.station)this.station=stand(o.t,this.data.trees,[this.camera.position.x,this.camera.position.z],clamp(o.t.height*.5,6,10));const [x,z]=this.station;o.label.visible=false;this.flyTo(x,z,target,.7);
  this.laser.visible=true;this.marker.visible=true;this.marker.position.copy(target);this.laserTarget=target.clone();}
 clearVisual(){const prev=this.treeObjects.get(this.selected);if(prev)prev.label.visible=true;for(const ob of this.helpers.children.slice()){this.helpers.remove(ob);ob.traverse(x=>{if(x.geometry)x.geometry.dispose();if(x.material&&!Array.isArray(x.material)){x.material.map?.dispose();x.material.dispose()}});}this.animations=[];this.laser.visible=false;this.marker.visible=false;this.laserTarget=null;}
 tape(height){const o=this.treeObjects.get(this.selected);if(!o)return;this.clearVisual();const g=o.root.y+height,r=o.t.dbh/200+.003,xx=o.t.px+shift(o.t)*height/o.t.height;o.label.visible=false;
 const [x,z]=stand(o.t,this.data.trees,[this.camera.position.x,this.camera.position.z],1.1);this.flyTo(x,z,V(xx,g,o.t.pz),.54)
 const n=160,geo=new THREE.CylinderGeometry(r,r,.048,n,1,true)
 const c=document.createElement('canvas');c.width=1024;c.height=64;const ctx=c.getContext('2d');ctx.fillStyle='#ffebad';ctx.fillRect(0,0,1024,64)
 ctx.fillStyle='#2f221a';for(let i=0;i<Math.ceil(2*PI*r*100);i++){let v=i*1024/(200*PI*r);ctx.fillRect(v,0,2,i%5===0?34:16)}
 geo.setDrawRange(0,0);const tape=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:paint(c),side:THREE.DoubleSide}));tape.position.set(xx,g,o.t.pz);tape.rotation.y=Math.atan2(x-xx,z-o.t.pz);this.helpers.add(tape)
 this.animations.push({time:0,duration:.8,tick:f=>geo.setDrawRange(0,6*Math.ceil(f*n))})
 const stake=new THREE.Mesh(new THREE.CylinderGeometry(.008,.008,height,8),new THREE.MeshBasicMaterial({color:'#ffe498'}));stake.position.set(xx+r,g-height/2,o.t.pz);this.helpers.add(stake)
 }
 avatar(color){const group=new THREE.Group();const mat=new THREE.MeshStandardMaterial({color,roughness:.95}),pants=new THREE.MeshStandardMaterial({color:'#343b36'}),skin=new THREE.MeshStandardMaterial({color:'#c7a27a'});const body=new THREE.Mesh(new THREE.CapsuleGeometry(.20,.40,5,8),mat);body.position.y=1.05;group.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.135,12,10),skin);head.position.y=1.51;group.add(head);const cap=new THREE.Mesh(new THREE.SphereGeometry(.14,12,8,0,PI*2,0,PI/2),new THREE.MeshStandardMaterial({color:'#cbbf82'}));cap.position.y=1.56;group.add(cap);
 for(let i of [-1,1]){const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.075,.50,5,7),pants);leg.position.set(i*.105,.41,0);group.add(leg);const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.055,.34,5,7),mat);arm.position.set(i*.119,1.14,.17);arm.quaternion.setFromUnitVectors(V(0,1,0),V(-.142*i,-.30,.37).normalize());group.add(arm);
 const boot=new THREE.Mesh(new THREE.BoxGeometry(.14,.11,.22),pants);boot.position.set(.105*i,.07,.03);group.add(boot)
 const hand=new THREE.Mesh(new THREE.SphereGeometry(.06,8,5),skin);hand.position.set(.048*i,.99,.355);group.add(hand)}
 const pack=new THREE.Mesh(new THREE.BoxGeometry(.335,.42,.17),new THREE.MeshStandardMaterial({color:'#6a4724'}));pack.position.set(0,1.08,-.198);group.add(pack)
 const visor=new THREE.Mesh(new THREE.CylinderGeometry(.19,.19,.024,16),cap.material);visor.position.set(0,1.56,.035);group.add(visor)
 return group;}
 crown(axis){const o=this.treeObjects.get(this.selected);if(!o)return;this.clearVisual();const dx=axis==='x'?o.t.crownX/2:0,dz=axis==='z'?o.t.crownZ/2:0;const p1=V(o.t.px-dx,this.ground(o.t.px-dx,o.t.pz-dz)+.06,o.t.pz-dz),p2=V(o.t.px+dx,this.ground(o.t.px+dx,o.t.pz+dz)+.06,o.t.pz+dz);const a=this.avatar('#c09251'),b=this.avatar('#60846e');this.helpers.add(a,b);a.position.copy(o.root);b.position.copy(o.root);a.rotation.y=axis==='x'?PI/2:0;b.rotation.y=a.rotation.y+PI;const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([o.root,o.root]),new THREE.LineBasicMaterial({color:'#f4d779',depthTest:false}));this.helpers.add(line);
 const poles=[a,b].map(()=>{const rod=new THREE.Mesh(new THREE.CylinderGeometry(.021,.021,1,8),new THREE.MeshLambertMaterial({color:0xffedb5}));const tip=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.1,8),new THREE.MeshBasicMaterial({color:0xd9582c}));this.helpers.add(rod,tip);return {rod,tip}}); const projection=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([p1,V(p1.x,o.root.y+o.t.height*.76,p1.z),p2,V(p2.x,o.root.y+o.t.height*.76,p2.z)]),new THREE.LineDashedMaterial({color:'#fff5b0',dashSize:.17,gapSize:.12,transparent:true,opacity:.75}));projection.computeLineDistances();this.helpers.add(projection);
 const look=V(o.t.px,o.root.y+1.05,o.t.pz),[cx,cz]=stand(o.t,this.data.trees,[this.camera.position.x,this.camera.position.z],viewDistance(o.t,this.camera.aspect),axis);o.label.visible=false;this.flyTo(cx,cz,look,.75);
 this.animations.push({time:0,duration:1.25,tick:(f)=>{a.position.copy(o.root).lerp(p1,f);b.position.copy(o.root).lerp(p2,f);a.position.y=this.ground(a.position.x,a.position.z);b.position.y=this.ground(b.position.x,b.position.z);const horizontalY=Math.max(a.position.y,b.position.y)+.98;line.geometry.attributes.position.setXYZ(0,a.position.x,horizontalY,a.position.z);line.geometry.attributes.position.setXYZ(1,b.position.x,horizontalY,b.position.z);line.geometry.attributes.position.needsUpdate=true;line.frustumCulled=false;
 for(const [i,avatar] of [a,b].entries()){
  const {rod,tip}=poles[i],p=avatar.position;
  rod.scale.y=Math.max(1.38,horizontalY+.16-p.y);rod.position.set(p.x,p.y+rod.scale.y/2,p.z);tip.position.set(p.x,horizontalY,p.z);
  const offset=V(0,0,-.355).applyQuaternion(avatar.quaternion);p.add(offset);p.y=this.ground(p.x,p.z);
 }}});
 }
 showLayer(layer,x,y){this.clearVisual();const px=(y-1)*5-9,pz=(x-1)*5-9,sz=layer==='shrub'?2:1;const points=[];for(let i=0;i<4;i++){const [a,b]=[[0,0],[sz,0],[sz,sz],[0,sz]][i];points.push(V(px+a,this.ground(px+a,pz+b)+.07,pz+b));}points.push(points[0]);const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:'#ffe391',depthTest:false}));this.helpers.add(line);this.flyTo(px+2.3,pz+2.5,V(px+sz/2,this.ground(px,pz)+.4,pz+sz/2));}
 loop(){if(this.destroyed)return;this.raf=requestAnimationFrame(()=>this.loop());const dt=Math.min(.05,this.clock.getDelta());if(this.tween){const t=this.tween;t.elapsed+=dt;const f=clamp(t.elapsed/t.duration,0,1),ease=f*f*(3-2*f);this.camera.position.copy(t.start).lerp(t.end,ease);this.lookAt(t.target);if(f>=1)this.tween=null;}
 else if(this.mode==='walk'&&this.keys.size){const f=(this.keys.has('w')||this.keys.has('arrowup')?1:0)-(this.keys.has('s')||this.keys.has('arrowdown')?1:0),s=(this.keys.has('d')||this.keys.has('arrowright')?1:0)-(this.keys.has('a')||this.keys.has('arrowleft')?1:0);this.move(f*dt*3.4,s*dt*3.4);}
 if(this.laserTarget){let p=V(.12,-.095,-.19).applyQuaternion(this.camera.quaternion).add(this.camera.position);this.laser.geometry.dispose();this.laser.geometry=new THREE.BufferGeometry().setFromPoints([p,this.laserTarget]);}
 for(const an of this.animations){an.time+=dt;an.tick(clamp(an.time/an.duration,0,1));}this.animations=this.animations.filter(a=>a.time<a.duration);
 if(this.mode==='walk'&&this.keys.size&&!this.tween&&!this.laserTarget&&this.helpers.children.length===0){let closest=null,best=2;for(const t of this.data.trees){const d=Math.hypot(this.camera.position.x-t.px,this.camera.position.z-t.pz);if(d<best){best=d;closest=t.id;}}if(closest&&closest!==this.lastNear){this.lastNear=closest;this.cb.near?.(closest);}if(!closest)this.lastNear=null;}
 compass(this.canvas,this.yaw);this.scene.fog.density=this.mode==='overview'?.009:.026;
 this.renderer.render(this.scene,this.camera);
 }
 destroy(){this.destroyed=true;cancelAnimationFrame(this.raf);this.ro.disconnect();for(const [el,e,f,o] of this.events)el.removeEventListener(e,f,o);this.scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){const m=Array.isArray(o.material)?o.material:[o.material];m.forEach(m=>{m.map?.dispose();m.dispose()});o.customDepthMaterial?.dispose();o.dispose?.();}});this.renderer.dispose();}
}
