// Educational silhouettes. See EVIDENCE.md. One indexed shell per object; no photo textures.
import * as T from 'three'
type V=T.Vector3
const v=(x:number,y:number,z=0)=>new T.Vector3(x,y,z)
const add=(o:V,...ds:V[])=>ds.reduce((p,d)=>p.add(d),o.clone())
const mul=(d:V,k:number)=>d.clone().multiplyScalar(k)
const mix=(a:V,b:V,f:number)=>a.clone().lerp(b,f)
const radial=(a:number,r:number,y=0)=>v(Math.cos(a)*r,y,Math.sin(a)*r)
const gold=2.39996323
const colors=new Map<string,T.Color>()
class Skin{
  pos:number[]=[]
  rgb:number[]=[]
  idx:number[]=[]
  vertex(p:V,c:string,s=1){
    let t=colors.get(c)
    if(!t){t=new T.Color(c);colors.set(c,t)}
    this.pos.push(p.x,p.y,p.z);this.rgb.push(t.r*s,t.g*s,t.b*s)
    return this.pos.length/3-1
  }
  stem(a:V,b:V,r:number,q:number,tint:string,n=7,grain=false){
    const axis=b.clone().sub(a).normalize(),u=axis.clone().cross(Math.abs(axis.z)<.82?v(0,0,1):v(1,0,0)).normalize(),w=axis.clone().cross(u)
    const k=this.pos.length/3
    for(let j=0;j<n;j++){
      const t=j*2*Math.PI/n,d=add(mul(u,Math.cos(t)),mul(w,Math.sin(t)))
      const s=grain?(j%3===0?.62:j%3===1?1.18:.93):1
      this.vertex(add(a,mul(d,r)),tint,s*.83);this.vertex(add(b,mul(d,q)),tint,s)
      const i=k+2*j,h=k+2*((j+1)%n)
      this.idx.push(i,h,h+1,i,h+1,i+1)
      if(j>0&&j<n-1)this.idx.push(k+1,i+1,h+1)
    }
  }
  // Each leaf is a folded curved ribbon with a tip turned back towards its shoot.
  blade(a:V,b:V,sag:V,width:number,tint:string){
    const d=b.clone().sub(a),u=mul(v(-d.y,d.x,.012*Math.sin(d.x*25)).normalize(),width)
    const k=this.vertex(a,tint,.59)
    const mid=add(mix(a,b,.47),sag)
    this.vertex(add(mid,u),tint,.92);this.vertex(add(mid,mul(u,-1)),tint,.68)
    this.vertex(add(mid,v(0,0,width*.56)),tint,1.26);this.vertex(b,tint,1.1)
    this.idx.push(k,k+1,k+3,k,k+3,k+2,k+1,k+4,k+3,k+3,k+4,k+2)
  }
  finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
    g.setIndex(this.idx);g.computeVertexNormals();g.computeBoundingSphere()
    const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:'#142011',emissiveIntensity:.16})
    const mesh=new T.Mesh(g,mat)
    mesh.userData.privateGeometry=mesh.userData.privateMaterial=true
    mesh.castShadow=mesh.receiveShadow=true
    return mesh
  }
}
function needleSpray(g:Skin,a:V,b:V,count:number,r:number,phase:number,brown=false){
  g.stem(a,b,r*.15,r*.045,brown?'#85583b':'#7a8049',5)
  const tangent=b.clone().sub(a).normalize()
  const u=tangent.clone().cross(Math.abs(tangent.z)<.8?v(0,0,1):v(1,0,0)).normalize()
  const h=u.clone().cross(tangent)
  const shades=brown?['#936031','#815331','#ba7d35','#c09554']:['#79944b','#4e743c','#689653','#8fb15f']
  for(let i=0;i<count;i++){
    const f=(i+.12)/count,az=phase+i*gold,R=r*(1-.32*f)*(.90+.12*Math.sin(az*3.1))
    const axis=add(mul(u,Math.cos(az)),mul(h,Math.sin(az)))
    const p=mix(a,b,f),end=add(p,mul(axis,R*.61),mul(tangent,R))
    g.blade(p,end,mul(axis,.23*R),R*.14,shades[(i+Math.floor(phase))%4]!)
  }
}
function spray(g:Skin,litter:boolean){
  if(!litter){
    // Slender foliage needs a neutral reference surface, not the dark tree line.
    const k=g.vertex(v(-.74,-.08,-.19),'#dacba6')
    g.vertex(v(.74,-.08,-.19),'#e8dbb3');g.vertex(v(.74,1.20,-.19),'#fff4d0');g.vertex(v(-.74,1.20,-.19),'#eee1bd')
    g.idx.push(k,k+1,k+2,k,k+2,k+3)
    for(const x of [-.74,.74]){
      g.stem(v(x,-.13,-.19),v(x,1.22,-.19),.03,.03,'#97703a')
      g.stem(v(x,-.13,-.54),v(x,.98,-.19),.03,.03,'#885938')
    }
    for(const y of [-.08,1.20])g.stem(v(-.75,y,-.19),v(.75,y,-.19),.034,.034,'#8d6237')
  }
  const a=v(-.51,.02),b=v(.53,.99,.03)
  g.stem(a,b,.024,.006,'#846041')
  for(let j=0;j<12;j++){
    const f=.1+.068*j,side=j%2===0?1:-1
    const p=mix(a,b,f),tip=add(p,v((side*.32+.09)*(1-.22*f),(.24-side*.18)*(1-.28*f),.032*(j%3-1)))
    needleSpray(g,p,tip,34,.098,j,litter&&j%3===0)
  }
  needleSpray(g,mix(a,b,.68),b,38,.099,9,litter)
}
function cedar(g:Skin){
  const h=2.41
  g.stem(v(0,-.13),v(.015,h),.124,.009,'#89573b',17,true)
  for(let j=0;j<7;j++)g.stem(v(0,.23),radial(j*gold,.31,-.09),.066,.034,'#684027',6,true)
  for(let j=0;j<40;j++){
    const f=j/40,az=gold*j,h0=.43+1.85*f,r=(.73-.58*f)*(.93+.18*Math.sin(j*11))
    const p=v(.01,h0),elbow=radial(az,.55*r,h0+.13)
    const tip=radial(az,r,h0+.22*f-.081+.07*Math.sin(az*2.1))
    g.stem(p,elbow,.023,.015,'#865c3d',5);g.stem(elbow,tip,.015,.005,'#767340',5)
    for(let i=0;i<8;i++){
      const t=(i+.5)/8,base=t<.5?mix(p,elbow,t*2):mix(elbow,tip,t*2-1)
      const end=add(base,radial(az+(i%2?1.16:-1.16),(.29-.15*f)*(.68+.48*t),.19*f-.183*t))
      needleSpray(g,base,end,14,.106-.032*f,(i+j)*1.7)
    }
  }
  needleSpray(g,v(.012,2.06),v(.015,2.46),32,.128,3)
}
function fan(g:Skin,twig:V,angle:number,length:number,turn:number,k:number){
  const u=v(Math.cos(angle),Math.sin(angle),.06*Math.cos(k)).normalize()
  const w=v(-u.y,u.x,Math.sin(turn)*.65).normalize()
  const pivot=add(twig,mul(u,length*.54))
  g.stem(twig,pivot,.0055,.004,'#a18c44',4)
  const tint=['#deb739','#bca739','#e7c249','#ddad24','#aab94a'][k%5]!
  const start=g.vertex(pivot,tint,.63)
  let prev=0
  for(let j=-9;j<=9;j++){
    const rad=j*.104,r=length*(1+.034*Math.sin(5*j+k)-(j===0?.09+.19*(k%3)/2:0))
    const p=add(pivot,mul(u,r*Math.cos(rad)),mul(w,r*Math.sin(rad)),v(0,0,r*.055*Math.sin(j*2.3)))
    const x=g.vertex(p,tint,j%2===0?1.23:.88)
    if(prev)g.idx.push(start,prev,x)
    prev=x
  }
}
// Mid-slope transect: this is a teaching symbol for *two broadleaf groups*.
// It must not inherit the single-conifer mesh of the previous observation.
function transect(g:Skin){
  for(const side of [-1,1]){
    const base=v(.36*side,-.13),top=v(.39*side,side<0?1.78:1.43)
    const shades=side<0?['#3f703f','#518643','#38643b','#7fa551']:['#a27731','#d39637','#e7b74f','#e4902d']
    g.stem(base,top,.084,.024,'#75563c',11,true)
    for(let j=0;j<19;j++){
      const d=j*gold,f=.35+.033*j
      const a=mix(base,top,f)
      const b=add(a,radial(d,.44-.24*(f-.5),.22))
      g.stem(a,b,.018,.006,'#77603c',6)
      for(let k=0;k<12;k++){
        const o=mix(a,b,.32+.06*k),s=d+k*gold
        g.blade(o,add(o,radial(s,.18,.16+.12*Math.sin(j+k))),v(0,.026),.079,shades[k%4]!)
      }
    }
  }
}
function ginkgo(g:Skin,base:boolean){
  if(base){
    const foot=v(-.31,-.12),top=v(-.37,1.38),origin=mix(foot,top,.28),elbow=v(.19,.43),shoot=v(.29,1.15)
    g.stem(foot,top,.225,.15,'#736151',23,true)
    g.stem(origin,elbow,.117,.08,'#816444',11,true)
    g.stem(elbow,shoot,.083,.026,'#8b753b',9,true)
    for(let j=0;j<8;j++)g.stem(origin,add(foot,radial(j*gold,.38,.04)),.086,.036,'#6f5139')
    for(let j=0;j<7;j++)fan(g,j<4?shoot:mix(elbow,shoot,.63),-.37+j*gold,.226,.75*j,j)
    return
  }
  g.stem(v(0,-.13),v(.03,2.07),.121,.026,'#806855',17,true)
  for(let i=0;i<14;i++){
    const f=i/14,az=i*gold,y=.49+1.28*f
    const a=v(.02,y),b=radial(az,.38-.2*f,y+.22)
    const tip=radial(az,.78-.60*f,y+.73-.26*f)
    g.stem(a,b,.044,.028,'#786744');g.stem(b,tip,.029,.013,'#927744')
    for(let j=0;j<4;j++){
      const spur=mix(b,tip,(j+1)/4)
      for(let k=0;k<4;k++)fan(g,spur,Math.PI*.5+(k-1.5)*1.02+.42*Math.sin(i+j),.136+.037*Math.sin(k*4+j+i),i*1.41,j+k+i)
    }
  }
}
function bamboo(g:Skin,shoot:boolean){
  if(shoot){
    for(let i=0;i<7;i++){
      const a=v(.009*i,.164*i-.06),b=v(.013*i,.164*i+.38)
      const r=.31-i*.038
      g.stem(a,b,r,r*.53,i%2?'#976039':'#b88a50',17,true)
      for(let n=0;n<9;n++){
        const angle=n*gold+i
        const o=add(a,radial(angle,r*1.02,.022))
        const e=add(b,radial(angle,r*.63,.05))
        g.blade(o,e,radial(angle,.04),r*.35,n%2?'#b08148':'#88603a')
        g.stem(add(o,radial(angle,.012)),add(o,radial(angle,.009,.036)),.011,.007,'#51351f',4)
      }
    }
    return
  }
  for(let j=0;j<4;j++){
    const height=1.72+.42*Math.sin(j*3+1)
    const p=(f:number)=>v((j-1.5)*.231+(j-2)*.083*f,height*f-.055,j%2*.164)
    const nodes=[0,.05,.12,.23,.38,.57,.79,1]
    for(let i=1;i<nodes.length;i++){
      const l=p(nodes[i-1]!),h=p(nodes[i]!),r=.057-.014*i/7
      g.stem(l,h,r,r-.002,j===1?'#81a770':j===2?'#9a993e':'#668043',11,true)
      g.stem(h,add(h,v(0,.026)),r*1.16,r*1.13,'#bdc37e',10)
      if(i<4)continue
      for(const side of [-1,1]){
        const tip=add(h,v(side*(.25+.11*Math.sin(j+i)),.15,.086*Math.cos(i)))
        g.stem(h,tip,.012,.004,'#778438',5)
        for(let b=0;b<3;b++){
          const o=mix(h,tip,.7+.15*b)
          g.blade(o,add(o,v(side*(.19+.07*Math.sin(j+i+b)),.11-.161*b,.04*Math.cos(j+i+b))),v(0,.047),.027,['#6d9449','#426731','#9fb660'][b]!)
        }
      }
    }
  }
}
export function replaceTeachingTree(kind:string,variant:number,model:T.Group,id?:string){
  const g=new Skin()
  if(kind==='tree'&&id==='mixed')transect(g)
  else if(kind==='tree'&&variant===0)cedar(g)
  else if(kind==='branch'&&(id==='wood'||id==='litter'||id==='twig'||id==='joint'||id==='limb'))spray(g,id==='litter')
  else if(kind==='ginkgo')ginkgo(g,false)
  else if(kind==='root'&&variant===5){ginkgo(g,true);model.userData.inspectAnchor=v(-.155,.352,.04)}
  else if(kind==='bamboo')bamboo(g,variant===4)
  else return false
  const holder=model.children[0]!
  holder.traverse(x=>{
    if(x instanceof T.InstancedMesh)x.dispose()
    if(x instanceof T.Mesh&&x.userData.privateGeometry)x.geometry.dispose()
    if(x instanceof T.Mesh&&x.userData.privateMaterial)x.material.dispose()
  })
  holder.clear()
  holder.add(g.finish())
  return true
}