import {stand,rootStand,barkKind,rootPaths,viewDistance,shapeIndex,random,lean,taper,shadePatch,forestFloor,bole,fern,spray,compass} from './woodland.js';
// Lightweight CPU perspective renderer; preserves the world coordinates, navigation and instrument geometry.
const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));const PI=Math.PI;
function rnd(n){let v=Math.sin(n*12.9898+78.233)*43758.5453;return v-Math.floor(v)}
function shade(hex,n){let x=parseInt(hex.replace('#',''),16);return 'rgb('+[x>>16,(x>>8)&255,x&255].map(c=>clamp(Math.round(c*n),0,255)).join(',')+')'}
export class SoftForest{
 constructor(canvas,data,terrain,cb){this.canvas=canvas;this.ctx=canvas.getContext('2d');if(!this.ctx)throw Error('Canvas unavailable');this.data=data;this.terrain=terrain;this.cb=cb;this.mode='walk';this.yaw=0;this.pitch=0;this.pos=[-8,0,-11];this.pos[1]=this.ground(-8,-11)+1.68;this.look([-6,2,-6]);this.selected=null;this.route=[];this.keys=new Set();this.visual=null;this.lastNear=null;this.events=[];this.tween=null;this.last=performance.now();this.dirty=true;this.spp=Object.fromEntries(data.species.map(s=>[s.name,s]));this.trees=[...data.trees];
 for(let j=0;j<112;j++){let a=j/112*PI*2,r=17+rnd(j+40)*16;this.trees.push({id:'OUT'+j,px:Math.cos(a)*r,pz:Math.sin(a)*r,height:12+rnd(j+72)*14,dbh:30+rnd(j+82)*22,crownX:4+rnd(j+88)*3,crownZ:4+rnd(j+133)*3,species:['紫楠','朴树','杉木','短尾柯'][j%4],growth:'好',outside:true});}
 this.mesh=this.trees.map((t,i)=>this.makeTree(t,i));const stock=this.trees.length
 this.herbs=[];this.floor=[];this.groundTiles=[]
 const R=random(452)
 for(let i=0;i<2600;i++){let x=R()*52-26,z=R()*52-26,y=this.ground(x,z)
 if(i<1500)this.floor.push({p:[x,y+.015,z],w:1+2*R(),img:forestFloor(i%4)})
 let shrub=Math.max(Math.abs(x),Math.abs(z))>14&&R()<.38
 this.herbs.push({type:'herb',p:[x,y,z],sz:shrub?1+3*R():.13+.78*R()**2,img:shrub?spray(i%2?4:0,i%4):fern(i%3)})
 }
 for(let x=-32;x<32;x+=1.6)for(let z=-32;z<32;z+=1.6){
 const pts=[[x,z],[x+1.6,z],[x+1.6,z+1.6],[x,z+1.6]].map(([a,b])=>[a,this.ground(a,b)-.03,b])
 this.groundTiles.push({pts,color:shade('#716d43',.86+Math.cos(x*.48)*Math.sin(z*.53)*.12+Math.sin(z*1.3+x)*.065+R()*.05)})
 }
this.bind();this.ro=new ResizeObserver(()=>{this.resize();this.dirty=true});this.ro.observe(canvas);this.resize();this.loop();}
 ground(x,z){const g=this.terrain.grid,n=g.length,gx=clamp((x+10)/20*(n-1),0,n-1),gz=clamp((z+10)/20*(n-1),0,n-1),i=Math.min(n-2,Math.floor(gx)),j=Math.min(n-2,Math.floor(gz)),u=gx-i,v=gz-j;return g[j][i]*(1-u)*(1-v)+g[j][i+1]*u*(1-v)+g[j+1][i]*(1-u)*v+g[j+1][i+1]*u*v;}

 makeTree(t,i){
 const type=shapeIndex(this.spp[t.species]?.shape,t.species),pine=type===1||type===8,h=t.height,r=t.dbh/200,g=this.ground(t.px,t.pz),root=[t.px,g,t.pz],top=[t.px+lean(t),g+h,t.pz],leaf=[],branch=[],R=random(i*377+35)
 const n=t.outside?12:pine?53:t.growth==='差'?24:t.growth==='一般'?38:46
 const rx=t.crownX/2,rz=t.crownZ/2
 for(let j=0;j<n;j++){
 let a=j*2.4+R()*.64,e=j/(n-1),u=pine?.33+e*.63:.60+e*.35
 let f=(pine?1-e:Math.sqrt(1-(e*1.7-.76)**2))*(.38+R()*.58)
 let x=t.px+lean(t)*u+Math.cos(a)*rx*f,z=t.pz+Math.sin(a)*rz*f,y=g+h*u
 let rad=(rx+rz)*(t.outside?.35:pine?.16:.22)*(.73+R()*.69)*(pine?1-e*.76:1)
 rad=Math.min(rad,(h+g-y)*1.73)
 const base=pine?u-.06:u*.72,flex=R()*.26+.39,bend=[t.px+(x-t.px)*flex,g+h*(base+(u-base)*.27),t.pz+(z-t.pz)*flex]
 if(!t.outside||j%4===1)branch.push({a:[t.px+lean(t)*base,g+h*base,t.pz],b:bend,r:r*(pine?.085:.14)},{a:bend,b:[x,y,z],r:r*.068})
 leaf.push({p:[x,y,z],rad,sy:pine?.58:.92+R()*.27,img:spray(type,j%4)})
 }
 const tip=Math.min(rx,rz,h*.078)*.56
 leaf.push({p:[top[0],top[1]-tip,top[2]],rad:tip,sy:1,img:spray(type,1)})
 return {t,type,root,top,r,branch,leaf,bark:bole(barkKind(t),i%3),roots:rootPaths(t,(x,z)=>this.ground(x,z))}
 }
 resize(){let d=Math.min(devicePixelRatio,1.5);this.w=this.canvas.clientWidth||640;this.h=this.canvas.clientHeight||450;this.canvas.width=this.w*d;this.canvas.height=this.h*d;this.ctx.setTransform(d,0,0,d,0,0);this.f=this.h*.79;this.dirty=true;}
 look(target){let [x,y,z]=target.map((v,i)=>v-this.pos[i]);this.yaw=Math.atan2(x,z);this.pitch=Math.atan2(y,Math.hypot(x,z));}
 proj(p){const dx=p[0]-this.pos[0],dy=p[1]-this.pos[1],dz=p[2]-this.pos[2],sin=Math.sin(this.yaw),cos=Math.cos(this.yaw),r=dx*cos-dz*sin,forward=dx*sin+dz*cos,ct=Math.cos(this.pitch),st=Math.sin(this.pitch),depth=forward*ct+dy*st,up=dy*ct-forward*st;if(depth<.09)return null;return {x:this.w/2+r*this.f/depth,y:this.h*.5-up*this.f/depth,z:depth,k:this.f/depth};}
 line(a,b,col,width=1,cap='round'){let p=this.proj(a),q=this.proj(b);if(!p||!q)return;let g=this.ctx;g.strokeStyle=col;g.lineWidth=clamp(width,1,150);g.lineCap=cap;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(q.x,q.y);g.stroke();}
 polygon(ps,col,stroke){let p=ps.map(a=>this.proj(a));if(p.some(a=>!a))return;let g=this.ctx;g.fillStyle=col;g.beginPath();p.forEach((a,i)=>i?g.lineTo(a.x,a.y):g.moveTo(a.x,a.y));g.closePath();g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=1;g.stroke()}}

 earth(){
 const {ctx:g,w,h}=this
 if(this.pitch>1.06)return
 const sin=Math.sin(this.yaw),cos=Math.cos(this.yaw),ct=Math.cos(this.pitch),st=Math.sin(this.pitch)
 const depth=([x,y,z])=>((x-this.pos[0])*sin+(z-this.pos[2])*cos)*ct+(y-this.pos[1])*st
 const faces=[]
 for(let f of this.groundTiles){
 let pts=[],p=f.pts[3],a=depth(p)
 for(let q of f.pts){let b=depth(q)
 if((a>.15)!==(b>.15))pts.push(this.proj(p.map((v,i)=>v+(q[i]-v)*(.15-a)/(b-a))))
 if(b>.15)pts.push(this.proj(q))
 p=q;a=b}
 if(pts.length<3||pts.every(t=>t.x<0)||pts.every(t=>t.x>w)||pts.every(t=>t.y<0)||pts.every(t=>t.y>h))continue
 faces.push({pts,d:pts[0].z,color:f.color})
 }
 faces.sort((a,b)=>b.d-a.d);g.lineWidth=1.6
 for(let f of faces){let a=f.pts;g.fillStyle=g.strokeStyle=f.color;g.beginPath();g.moveTo(a[0].x,a[0].y);for(let j=1;j<a.length;j++)g.lineTo(a[j].x,a[j].y);g.closePath();g.fill();g.stroke()}
 const patch=shadePatch()
 for(let a of this.floor){let p=this.proj(a.p);if(!p||p.z<.55||p.z>34)continue
 let side=Math.min(840,a.w*p.k),hh=side*Math.min(.7,.16+1.05/p.z)
 if(p.x+side<0||p.x-side>w||p.y-hh>h||p.y+hh<0)continue
 g.globalAlpha=.51;g.drawImage(a.img,p.x-side*.5,p.y-hh*.5,side,hh)
 if(a.w>2){g.globalAlpha=.44;g.drawImage(patch,p.x-side*.5,p.y-hh*.6,side,hh)}
 }
 g.globalAlpha=1
 for(let m of this.mesh){let p=this.proj(m.root);if(!p||p.z<.35)continue
 let rw=Math.min(w*.6,(1.8+m.r*5)*p.k);g.drawImage(patch,p.x-rw*.48,p.y-rw*.16,rw,rw*.32)}
 for(let i=-10;i<=10;i+=5)for(let z=-10;z<10;z+=.5){this.line([i,this.ground(i,z)+.12,z],[i,this.ground(i,z+.5)+.12,z+.5],'#ecdaa692',1.3);this.line([z,this.ground(z,i)+.12,i],[z+.5,this.ground(z+.5,i)+.12,i],'#ecdaa692',1.3)}
 for(let i=1;i<this.route.length;i++)this.line(this.route[i-1],this.route[i],'#ffcf72',3)
 }
 draw(){
 const {ctx:g,w,h}=this;compass(this.canvas,Math.PI-this.yaw)
 const bg=g.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#b6cfca');bg.addColorStop(.63,'#eff1d7');bg.addColorStop(1,'#bccaa4');g.fillStyle=bg;g.fillRect(0,0,w,h);this.earth()
 let prim=[],visible=(p,r)=>p&&p.z>.22&&p.x>-r&&p.x<w+r&&p.y>-r&&p.y<h+r
 for(const m of this.mesh){
 let t=m.t;if(this.solo&&this.selected!==t.id)continue;if(!this.proj(m.root)&&!this.proj(m.top))continue
 const base=this.proj(m.root)
 if(base&&base.z<13&&base.z>.32&&visible(base,base.k*1.8)){
  for(const path of m.roots){
   const pts=path.map(({x,y,z,w})=>{const q=this.proj([x,y,z]);return q&&q.z>.15?{x:q.x,y:q.y,r:q.k*w,z:q.z}:null})
   if(!pts[0]||pts[0].r<.55)continue
   const mid=pts[Math.floor(pts.length*.45)]
   prim.push({type:'root',pts,m,d:(mid||pts[0]).z})
  }
 }
 let levels=[0,.09,.22,.48,.82,1.3,...[.28,.54,.78,1].map(f=>1.3+(t.height-1.3)*f)]
 for(let j=1;j<levels.length;j++){
 const project=h=>this.proj([t.px+lean(t)*h/t.height,m.root[1]+h,t.pz])
 let x=levels[j-1],y=levels[j],a=project(x),b=project(y)
 if(!a&&!b)continue
 // Clip the near end of a segment to the camera plane rather than dropping the whole trunk.
 if(!a||!b){
  let u=x,v=y
  for(let k=0;k<9;k++){
   const h=(u+v)*.5
   if(Boolean(project(h))===Boolean(a))u=h;else v=h
  }
  if(!a){x=v;a=project(x)}else{y=u;b=project(y)}
 }
 if(!a||!b||y<=x)continue
 const rad=Math.max(.8,m.r*taper(t.height,x)*a.k),rad2=Math.max(.45,m.r*taper(t.height,y)*b.k)
 if(Math.max(a.x,b.x)+Math.max(rad,rad2)<0||Math.min(a.x,b.x)-Math.max(rad,rad2)>w||Math.min(a.y,b.y)>h||Math.max(a.y,b.y)<0)continue
 prim.push({type:'trunk',a,b,rad,rad2,lo:x,hi:y,m,d:(a.z+b.z)/2})
 }
 for(let br of m.branch){let a=this.proj(br.a),b=this.proj(br.b);if(a&&b&&(visible(a,15)||visible(b,15)))prim.push({type:'branch',a,b,r:br.r,d:(a.z+b.z)/2})}
 for(let l of m.leaf){let q=this.proj(l.p);if(q&&q.z>.8&&visible(q,q.k*l.rad))prim.push({type:'leaf',q,...l,d:q.z})}
 }
 for(let v of this.herbs){let p=this.proj(v.p);if(p&&p.z>1.1&&p.z>v.sz*.94&&p.z<40&&visible(p,p.k*v.sz*1.25))prim.push({...v,q:p,d:p.z})}
 for(let x=-10;x<=10;x+=5)for(let z=-10;z<=10;z+=5){const q=this.proj([x,this.ground(x,z),z]);if(q&&visible(q,q.k))prim.push({type:'stake',q,d:q.z})}
 prim.sort((a,b)=>b.d-a.d);this.hits=[]
 for(let v of prim){
  let {a,b,q,d}=v;g.globalAlpha=this.mode==='overview'?1:clamp(1.10-d*.022,.26,1)
  if(v.type==='leaf'){
   const s=Math.min(780,q.k*v.rad*2.38)
   if(s>82){g.save();g.translate(q.x,q.y);g.rotate(.38*Math.sin(v.p[0]*4+v.p[1]*3));g.drawImage(v.img,-s*.5,-s*v.sy*.53,s,s*v.sy);g.restore()}
   else g.drawImage(v.img,q.x-s*.5,q.y-s*v.sy*.53,s,s*v.sy)
  }
  if(v.type==='herb'){let s=q.k*v.sz;g.drawImage(v.img,q.x-s*.6,q.y-s*.94,s*1.2,s)}
  if(v.type==='trunk'){
   const {rad,rad2}=v,len=Math.hypot(b.y-a.y,b.x-a.x)
   g.save();g.translate(a.x,a.y);g.rotate(Math.atan2(b.x-a.x,a.y-b.y));g.beginPath();g.moveTo(-rad,1);g.lineTo(-rad2,-len-.6);g.lineTo(rad2,-len-.6);g.lineTo(rad,1);g.closePath();g.clip();const img=v.m.bark
   const uv=h=>img.height*(1-Math.log1p(h*2.4)/Math.log1p(v.m.t.height*2.4))
   const top=Math.max(0,uv(v.hi)),bottom=uv(v.lo)
   const width=Math.max(rad,rad2);g.drawImage(img,0,top,img.width,bottom-top,-width-1,-len-1,width*2+2,len+3);g.restore()
   if(!v.m.t.outside)this.hits.push({x:a.x,y:a.y,xx:b.x,yy:b.y,w:Math.max(13,rad+4),id:v.m.t.id,d})}
  if(v.type==='root'){
   const img=v.m.bark
   const pts=v.pts
   g.save()
   for(let k=1;k<pts.length;k++){
    const u=pts[k-1],p=pts[k]
    if(k<3)continue
    if(!u||!p||p.r<.15)continue
    g.strokeStyle='#15160466';g.lineCap='round';g.lineWidth=Math.max(1,u.r*2.48)
    g.beginPath();g.moveTo(u.x,u.y+u.r*.42);g.lineTo(p.x,p.y+p.r*.42);g.stroke()
   }
   for(let k=pts.length-1;k>0;k--){
    const u=pts[k-1],p=pts[k];if(!p||!u||u.r<.34)continue
    const len=Math.hypot(u.x-p.x,u.y-p.y),rx=u.r*(k<4?1.22:1)
    g.save();if(k<3||k>pts.length-4)g.globalAlpha*=Math.min(1,k*.39,(pts.length-k)*.27);g.translate(u.x,u.y);g.rotate(Math.atan2(p.x-u.x,u.y-p.y));g.beginPath()
    g.moveTo(-rx,0);g.lineTo(-p.r,-len);g.quadraticCurveTo(0,-len-p.r*1.4,p.r,-len)
    g.lineTo(rx,0);g.quadraticCurveTo(0,rx*1.5,-rx,0);g.clip()
    g.drawImage(img,0,img.height-100*k,272,125,-rx-1,-len-u.r,rx*2+2,len+2*u.r+2)
    g.fillStyle='rgba(42,57,12,'+(.09+.02*k)+')';g.fillRect(-rx-1,-len-u.r,rx*2+2,len+2*u.r+2)
    g.restore()
   }
   g.restore()
  }
  if(v.type==='branch'){g.strokeStyle='#594c35';g.lineWidth=Math.max(.8,v.r*a.k*2);g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke()}
  if(v.type==='stake'){let r=Math.max(1,q.k*.033);g.fillStyle='#b18c55';g.fillRect(q.x-r,q.y-q.k*.8,r*2,q.k*.8);g.fillStyle='#ce4b29';g.fillRect(q.x-r,q.y-q.k*.8,r*2,q.k*.14)}
 }
 g.globalAlpha=1
 const fog=g.createLinearGradient(0,0,0,h);fog.addColorStop(0,'#dce6ae16');fog.addColorStop(.59,'#ffdc7f04');fog.addColorStop(1,'#16221930');g.fillStyle=fog;g.fillRect(0,0,w,h)
 const l=g.createRadialGradient(w*.23,0,0,w*.23,0,w*.64);l.addColorStop(0,'#ffe9a93d');l.addColorStop(1,'#ffeab500');g.fillStyle=l;g.fillRect(0,0,w,h)
 if(this.mode==='overview'){
 const corners=[[-10,-10],[10,-10],[10,10],[-10,10]]
 const pts=corners.map(([x,z])=>this.proj([x,this.ground(x,z)+.8,z]))
 g.save();g.textAlign='center';g.textBaseline='middle';g.font='bold 13px sans-serif';g.strokeStyle='#f9d58e';g.lineWidth=2
 if(pts.every(Boolean)){g.beginPath();pts.forEach(({x,y},i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.stroke()}
 pts.forEach((p,i)=>{if(!p)return;g.beginPath();g.arc(p.x,p.y,12,0,2*PI);g.fillStyle='#893d24';g.fill();g.stroke();g.fillStyle='#fff4db';g.fillText('ABCD'[i],p.x,p.y+1)});g.restore()
 }
 let t=this.mesh.find(m=>m.t.id===this.selected)
 if(t&&!this.visual&&this.mode!=='overview' &&this.pitch<1.2){
 let q=this.proj([t.t.px,t.root[1]+1.65,t.t.pz])
 if(q&&q.z>.4){let label=t.t.id+' · '+t.t.species
 g.font='bold 14px Kai,serif';let width=g.measureText(label).width+25
 g.fillStyle='#fff9e4';g.beginPath();g.roundRect(q.x-width/2,q.y-43,width,29,4);g.fill();g.beginPath();g.moveTo(q.x-6,q.y-15);g.lineTo(q.x+6,q.y-15);g.lineTo(q.x,q.y-8);g.fill();g.fillStyle='#193f2c';g.textAlign='center';g.fillText(label,q.x,q.y-23);g.textAlign='left'}}

 if(this.visual&&t){const v=this.visual;let elapsed=(performance.now()-v.start)/1000,f=clamp(elapsed/(v.type==='crown'?1.25:.65),0,1);if(f<1)this.dirty=true;
 if(v.type==='height'){let p=this.proj(v.target);if(p){g.strokeStyle='#ff5544';g.lineWidth=2;g.beginPath();g.moveTo(w*.72,h*.84);g.lineTo(p.x,p.y);g.stroke();g.fillStyle='#ffe399';g.beginPath();g.arc(p.x,p.y,6,0,2*PI);g.fill();}}
 if(v.type==='tape'){let r=t.r+.004,yy=t.root[1]+v.height;for(let j=1;j<=Math.ceil(f*55);j++){let a=(j-1)/55*PI*2,b=j/55*PI*2;this.line([t.t.px+lean(t.t)*v.height/t.t.height+Math.cos(a)*r,yy,t.t.pz+Math.sin(a)*r],[t.t.px+lean(t.t)*v.height/t.t.height+Math.cos(b)*r,yy,t.t.pz+Math.sin(b)*r],'#ffe199',Math.min(19,Math.max(4,this.f*.038)));}}
 if(v.type==='crown'){const dx=v.axis==='x'?t.t.crownX/2:0,dz=v.axis==='z'?t.t.crownZ/2:0,p1=[t.t.px-dx*f,this.ground(t.t.px-dx*f,t.t.pz-dz*f),t.t.pz-dz*f],p2=[t.t.px+dx*f,this.ground(t.t.px+dx*f,t.t.pz+dz*f),t.t.pz+dz*f];let yy=Math.max(p1[1],p2[1])+.89;g.setLineDash([6,6]);for(let p of [p1,p2])this.line(p,[p[0],t.root[1]+t.t.height*.72,p[2]],'#fff3bfcc',1.6);g.setLineDash([]);for(const p of [p1,p2]){const h=Math.max(yy+.16,p[1]+1.4);this.line(p,[p[0],h,p[2]],'#465647',4);this.line(p,[p[0],h,p[2]],'#ffedbd',2);this.line([p[0],yy-.055,p[2]],[p[0],yy+.055,p[2]],'#b64b20',5)}this.line([p1[0],yy,p1[2]],[p2[0],yy,p2[2]],'#ffe27b',3);this.avatar(p1,'#bd5e2c',p2,yy,f);this.avatar(p2,'#3f7581',p1,yy,f);}
 }
 if(this.visual?.type==='layer'){let {x,z,size}=this.visual;for(let j=0;j<4;j++){let a=[[0,0],[size,0],[size,size],[0,size]][j],b=[[0,0],[size,0],[size,size],[0,size]][(j+1)%4];this.line([x+a[0],this.ground(x+a[0],z+a[1])+.05,z+a[1]],[x+b[0],this.ground(x+b[0],z+b[1])+.05,z+b[1]],'#ffe07d',3);}}
 }
 avatar(p,col,other,level,f){
 const a=this.proj(p),b=this.proj([p[0],p[1]+1.48,p[2]]),c=this.proj(other),d=this.proj([p[0],level,p[2]])
 if(!a||!b||!c||!d)return
 const g=this.ctx,k=b.k,walk=Math.sin(f*12.566)*.12
 g.save();g.translate(a.x+(c.x<a.x?1:-1)*.24*k,a.y);g.scale((c.x<a.x?-1:1)*k,k)
 const line=(x,y,u,v,w,col)=>{g.lineCap='round';g.lineWidth=w;g.strokeStyle=col;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()}
 const oval=(x,y,rx,ry,color)=>{g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill()}
 oval(0,0,.37,.07,'#1e2c1777')
 for(let side of [1,-1]){const x=side*(.11+walk);line(0,-.73,x,-.09,.135,side===1?'#38403b':'#263030');line(x,-.05,x+.09,-.05,.10,'#34291d')}
 line(-.015,-.8,0,-1.24,.37,col);line(-.20,-1.16,-.22,-.92,.21,'#645336')
 oval(.02,-1.52,.129,.173,'#d4a073');oval(0,-1.62,.16,.091,'#ddc494');oval(.055,-1.59,.226,.026,'#d1b372')
 const hh=Math.max(-1.39,(d.y-a.y)/k),grip=.24+(d.x-a.x)*(hh*k/(d.y-a.y||1))/k*(c.x<a.x?-1:1)
 line(-.01,-1.23,.04,hh-.06,.13,'#56372360');line(.04,hh-.06,grip,hh,.098,col);oval(grip,hh,.058,.045,'#cc9063')
 g.restore()
 }
  listen(el,e,f,o){el.addEventListener(e,f,o);this.events.push([el,e,f,o])}
 bind(){let drag=false,dist=0,lx=0,ly=0;this.listen(this.canvas,'pointerdown',e=>{drag=true;dist=0;lx=e.clientX;ly=e.clientY;this.tween=null;this.canvas.setPointerCapture(e.pointerId)});this.listen(this.canvas,'pointermove',e=>{if(!drag)return;let dx=e.clientX-lx,dy=e.clientY-ly;dist+=Math.abs(dx)+Math.abs(dy);lx=e.clientX;ly=e.clientY;if(this.mode==='overview'){this.az+=dx*.006;this.elev=clamp(this.elev+dy*.004,.2,1.5);this.orbit();}else{this.yaw+=dx*.004;this.pitch=clamp(this.pitch+dy*.004,-1.5,1.54);this.dirty=true}});this.listen(this.canvas,'pointerup',e=>{drag=false;if(dist<8){let r=this.canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,best=null;for(const a of this.hits||[]){let dx=a.xx-a.x,dy=a.yy-a.y,f=clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1),0,1),dd=Math.hypot(x-a.x-f*dx,y-a.y-f*dy);if(dd<a.w&&(!best||a.d<best.d))best=a;}if(best)this.cb.select?.(best.id);}});this.listen(this.canvas,'wheel',e=>{e.preventDefault();if(this.mode==='overview'){this.dist=clamp(this.dist+e.deltaY*.025,14,58);this.orbit();}else this.move(e.deltaY>0?-.8:.8,0)},{passive:false});this.listen(window,'keydown',e=>{if(document.querySelector('.worklayer,dialog[open]')||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))return;let k=e.key.toLowerCase();if(['w','s','a','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){e.preventDefault();this.keys.add(k)}});this.listen(window,'keyup',e=>this.keys.delete(e.key.toLowerCase()));this.listen(window,'blur',()=>this.keys.clear());}
 move(f,s){let x=clamp(this.pos[0]+Math.sin(this.yaw)*f+Math.cos(this.yaw)*s,-12,12),z=clamp(this.pos[2]+Math.cos(this.yaw)*f-Math.sin(this.yaw)*s,-12,12);this.tween=null;let near,best=1.6;for(let t of this.data.trees){const dx=x-t.px,dz=z-t.pz,dist=Math.hypot(dx,dz),r=t.dbh/200+.33;if(dist<r){x=t.px+r*(dx/(dist||1));z=t.pz+r*dz/(dist||1)}if(dist<best){best=dist;near=t}}
 this.pos=[x,this.ground(x,z)+1.68,z];this.dirty=true;if(!near)this.lastNear=null;if(near&&near.id!==this.lastNear){this.lastNear=near.id;this.cb.near?.(near.id)}}
 fly(x,z,target){this.mode='walk';x=clamp(x,-12,12);z=clamp(z,-12,12);this.tween={a:[...this.pos],b:[x,this.ground(x,z)+1.68,z],target,start:performance.now()};this.dirty=true;}
 goCell(x,y){let px=-12.5+y*5,pz=-12.5+x*5;this.route.push([px,this.ground(px,pz)+.10,pz]);this.fly(px,pz+1.5,[px,this.ground(px,pz)+2,pz]);}
 selectTree(id,move=true){this.selected=id;const t=this.mesh.find(a=>a.t.id===id);if(t&&move){const p=stand(t.t,this.data.trees,[this.pos[0],this.pos[2]],4.3);this.fly(...p,[t.t.px,t.root[1]+1.77,t.t.pz]);}this.dirty=true;}
 overview(){this.clearVisual();this.mode='overview';this.az=.72;this.elev=.9;this.dist=40;this.orbit();}
 orbit(){this.tween=null;this.pos=[Math.sin(this.az)*Math.cos(this.elev)*this.dist,Math.sin(this.elev)*this.dist+7,Math.cos(this.az)*Math.cos(this.elev)*this.dist];this.look([0,8,0]);this.dirty=true;}
 inspect(leaf){
  const tree=this.mesh.find(o=>o.t.id===this.selected);if(!tree)return
  const {t,root}=tree;this.clearVisual()
  const [x,z]=leaf?stand(t,this.data.trees,[this.pos[0],this.pos[2]],Math.max(2,t.crownX*.54)):rootStand(t,this.data.trees,(x,z)=>this.ground(x,z))
  this.fly(x,z,[t.px,root[1]+(leaf?t.height*.74:.25),t.pz])
  if(!leaf)this.tween.b[1]=this.ground(x,z)+1.02
 }
 walk(){this.mode='walk';if(this.selected)this.selectTree(this.selected);else this.goCell(1,1);}
 canopy(x,z){this.clearVisual();this.mode='walk';this.tween=null;this.pos=[x,this.ground(x,z)+1.68,z];this.pitch=1.53;this.yaw=0;this.dirty=true;}
 focusHeight(which){const t=this.mesh.find(a=>a.t.id===this.selected);if(!t)return;const target=which==='base'?t.root:t.top;if(which==='base'||!this.station)this.station=stand(t.t,this.data.trees,[this.pos[0],this.pos[2]],clamp(t.t.height*.5,6,10));this.fly(...this.station,target);this.visual={type:'height',target,start:performance.now()};}
 tape(height){const t=this.mesh.find(a=>a.t.id===this.selected);if(!t)return;this.fly(...stand(t.t,this.data.trees,[this.pos[0],this.pos[2]],1.1),[t.t.px+lean(t.t)*height/t.t.height,t.root[1]+height,t.t.pz]);this.visual={type:'tape',height,start:performance.now()};}
 crown(axis){const t=this.mesh.find(a=>a.t.id===this.selected);if(!t)return;this.fly(...stand(t.t,this.data.trees,[this.pos[0],this.pos[2]],viewDistance(t.t,this.w/this.h),axis),[t.t.px,t.root[1]+1.05,t.t.pz]);this.visual={type:'crown',axis,start:performance.now()};}
 clearVisual(){this.visual=null;this.dirty=true;}
 showLayer(layer,x,y){const px=(y-1)*5-9,pz=(x-1)*5-9,size=layer==='shrub'?2:1;this.fly(px+2.3,pz+2.5,[px+size/2,this.ground(px,pz)+.4,pz+size/2]);this.visual={type:'layer',x:px,z:pz,size,start:performance.now()};}
 loop(){if(this.destroyed)return;this.raf=requestAnimationFrame(()=>this.loop());let now=performance.now(),dt=Math.min(.05,(now-this.last)/1000);this.last=now;if(this.tween){const t=this.tween,f=clamp((now-t.start)/700,0,1),e=f*f*(3-2*f);this.pos=t.a.map((a,i)=>a+(t.b[i]-a)*e);this.look(t.target);this.dirty=true;if(f===1)this.tween=null;}else if(this.mode==='walk'&&this.keys.size){let f=(this.keys.has('w')||this.keys.has('arrowup')?1:0)-(this.keys.has('s')||this.keys.has('arrowdown')?1:0),s=(this.keys.has('d')||this.keys.has('arrowright')?1:0)-(this.keys.has('a')||this.keys.has('arrowleft')?1:0);this.move(f*dt*3.2,s*dt*3.2)}if(this.dirty){this.dirty=false;this.draw();}}
 destroy(){this.destroyed=true;cancelAnimationFrame(this.raf);this.ro.disconnect();for(const [e,n,f,o] of this.events)e.removeEventListener(n,f,o);}
}
