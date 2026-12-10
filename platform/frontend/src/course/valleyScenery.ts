import * as T from 'three'

export type Pt = readonly [number, number, number]
export const pt = (v:Pt) => new T.Vector3(...v)
export function random(seed:number){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}}
const tau=Math.PI*2
const up=new T.Vector3(0,1,0)

/** Bake bark, ridge tiles, leaf folds and branches into indexed surfaces.
 * Tint is stored per vertex, allowing a whole grove to use two draw calls. */
export class Sculpture{
  private positions:number[]=[]
  private colors:number[]=[]
  private texcoords:number[]=[]
  private indices:number[]=[]
  vertex(point:T.Vector3,tint:T.Color,u=0,v=0){
    const id=this.positions.length/3
    this.positions.push(point.x,point.y,point.z);this.colors.push(tint.r,tint.g,tint.b)
    this.texcoords.push(u,v);return id
  }
  face(a:number,b:number,c:number){this.indices.push(a,b,c)}
  quad(a:number,b:number,c:number,d:number){this.indices.push(a,b,c,a,c,d)}
  surface(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3,tint:T.Color,span=1) {
    const i=this.vertex(a,tint,0,0),j=this.vertex(b,tint,span,0)
    const k=this.vertex(c,tint,span,1),l=this.vertex(d,tint,0,1);this.quad(i,j,k,l)
  }
  tube(path:readonly T.Vector3[],radii:readonly number[],color:string|T.Color,sides=8,bark=0){
    const tint=new T.Color(color),shade=new T.Color()
    let start=0,arc=0
    for(let i=0;i<path.length;i++){
      const centre=path[i]!,r=radii[i]!
      const d=path[Math.min(i+1,path.length-1)]!.clone().sub(path[Math.max(0,i-1)]!).normalize()
      const side=new T.Vector3().crossVectors(d,Math.abs(d.y)>.88?new T.Vector3(0,0,1):up).normalize()
      const facing=new T.Vector3().crossVectors(d,side)
      if(i)arc+=path[i]!.distanceTo(path[i-1]!)
      for(let j=0;j<=sides;j++){
        const a=j/sides*tau
        const grain=.5+.5*Math.sin(7*a+.14*i+1.4*Math.sin(3*a+i*.08))
        const radius=r*(1+bark*(grain-.3)*.36+bark*Math.cos(a*5)*.15/(i+1))
        const v=centre.clone().addScaledVector(side,Math.cos(a)*radius).addScaledVector(facing,Math.sin(a)*radius)
        shade.copy(tint).multiplyScalar(1-bark*.28+grain*bark*.40)
        const n=this.vertex(v,shade,j/sides*Math.max(1,Math.round(radii[0]!*3)),arc*.70)
        if(!i&&!j)start=n
        if(i&&j)this.quad(n-sides-2,n-sides-1,n,n-1)
      }
    }
    const end=start+(path.length-1)*(sides+1)
    const cap=this.vertex(path[path.length-1]!,tint.clone().multiplyScalar(1.12),.5,.5)
    for(let j=0;j<sides;j++)this.face(cap,end+j,end+j+1)
  }
  blade(root:T.Vector3,tip:T.Vector3,width:number,tint:T.Color,turn=0){
    const dir=tip.clone().sub(root),side=new T.Vector3(-dir.z,0,dir.x)
    if(side.lengthSq()<.000001)side.set(1,0,0)
    side.normalize().applyAxisAngle(dir.clone().normalize(),turn).multiplyScalar(width)
    const mid=root.clone().lerp(tip,.56),spine=mid.clone();spine.y+=width*.29
    const i=this.vertex(root,tint.clone().multiplyScalar(.80),.5,0)
    const l=this.vertex(mid.clone().sub(side),tint,.02,.53),m=this.vertex(spine,tint.clone().multiplyScalar(1.09),.5,.55)
    const r=this.vertex(mid.clone().add(side),tint.clone().multiplyScalar(.91),.98,.53)
    const e=this.vertex(tip,tint.clone().multiplyScalar(1.12),.5,1)
    this.face(i,l,m);this.face(i,m,r);this.face(m,l,e);this.face(m,e,r)
  }
  bake(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(this.texcoords,2))
    geo.setIndex(this.indices);geo.computeVertexNormals();geo.computeBoundingSphere();return geo
  }
}

export function woodlandTree(broad:boolean,seed:number){
  const rnd=random(seed),wood=new Sculpture(),crown=new Sculpture(),h=broad?5.7:7.9
  const spine=Array.from({length:9},(_,i)=>new T.Vector3(.16*Math.sin(i*.48),h*i/8,.07*Math.sin(i*.88)))
  wood.tube(spine,[.26,.19,.165,.13,.105,.079,.055,.029,.009],'#a59a7f',9,.46)
  const shade=new T.Color(),base=new T.Color(broad?'#395e3c':'#355641'),tip=new T.Color(broad?'#91a85b':'#799659')
  if(broad){
    for(let j=0;j<12;j++){
      const p=j/12,a=j*2.39996+rnd()*.29,r=(2.05-p*.70)*(.83+rnd()*.27)
      const fork=new T.Vector3(Math.cos(a)*r*.46,1.5+p*3.2,Math.sin(a)*r*.46)
      const crownBase=new T.Vector3(Math.cos(a)*r,3.08+p*2.38,Math.sin(a)*r)
      wood.tube([new T.Vector3(.07,1+p*3.2,0),fork,crownBase],[.105*(1-p*.6),.068,.022],'#aa9f86',6,.23)
      for(let n=0;n<21;n++){
        const angle=n*2.39996+j,t=Math.sqrt((n+.5)/21)
        const start=crownBase.clone().add(new T.Vector3(Math.cos(angle)*t*.90,.59*(1-t)-.18*rnd(),Math.sin(angle)*t*.91))
        const end=start.clone().add(new T.Vector3(Math.cos(angle)*(.28+rnd()*.37),-.09+rnd()*.32,Math.sin(angle)*(.29+rnd()*.32)))
        shade.copy(base).lerp(tip,.15+.35*(1-t)+.26*rnd()+.09*p)
        crown.blade(start,end,.19+rnd()*.14,shade,(rnd()-.5)*1.1)
      }
    }
  }else{
    for(let j=0;j<7;j++){
      const t=j/7,y=1.9+5.5*t,r=1.80*(1-t)**.62+.16
      for(let n=0;n<5;n++){
        const a=n*tau/5+j*2.21+rnd()*.28,d=new T.Vector3(Math.cos(a),0,Math.sin(a)),perp=new T.Vector3(-d.z,0,d.x)
        const start=new T.Vector3(.1,y,0),mid=start.clone().addScaledVector(d,r*.48);mid.y-=.25*(1-t)
        const end=start.clone().addScaledVector(d,r*(.85+rnd()*.23));end.y+=.12+.19*t
        wood.tube([start,mid,end],[.043*(1-.6*t),.023,.008],'#968f75',5)
        for(let k=0;k<4;k++)for(const s of [-1,1]){
          const v=k/4,b=start.clone().lerp(end,.19+.8*v);b.y+=.055*Math.sin(v*Math.PI)
          const spray=b.clone().addScaledVector(d,.44+.45*(1-t)).addScaledVector(perp,s*(1-v*.77)*(.69-.20*t))
          spray.y+=.13+.21*t+.10*rnd()
          shade.copy(base).lerp(tip,.04+t*.32+v*.22+rnd()*.19)
          crown.blade(b,spray,.24+.14*(1-v),shade,s*(.30+.50*rnd()))
        }
      }
    }
  }
  return {wood:wood.bake(),leaves:crown.bake()}
}

/** The green branch belongs to the neighbouring tree. Its polyline is
 * continuous all the way to the independent trunk, including on the rear side. */
export function kingAndNeighbour(king:T.Vector3,other:T.Vector3,ground:(x:number,z:number)=>number){
  const wood=new Sculpture(),crown=new Sculpture(),old=new T.Color('#a9a699')
  const t=(x:number,y:number,z:number)=>king.clone().add(new T.Vector3(x,y,z))
  const rings=52,layers=37,row=rings+1,dark=new T.Color('#726759'),silver=new T.Color('#c6bea8'),shade=new T.Color()
  for(let j=0;j<=layers;j++)for(let i=0;i<=rings;i++){
    const u=j/layers,a=i/rings*tau
    const flute=.5+.5*Math.sin(a*13+u*2.2+Math.sin(a*4.0-u*.7))
    const butt=Math.max(0,Math.cos(a*6.0+Math.sin(a*3)*.67))**2.3*Math.exp(-u*15)
    const r=(.83-.39*u+.31*Math.exp(-6*u)+.53*butt+.058*flute+.041*Math.sin(a*4+u*1.6))
    const y=-.39+u*9.37+u**12*(.49*Math.sin(a*3)+.24*Math.sin(a*9))
    const p=t(r*Math.cos(a)+.20*Math.sin(u*2.7),y,r*Math.sin(a)-.20*u)
    shade.copy(dark).lerp(silver,.14+.55*flute+.18*u).multiplyScalar(.87+.14*Math.sin(a-.4))
    const n=wood.vertex(p,shade,i/rings*4,(y+.5)*.62)
    if(j&&i)wood.quad(n-row-1,n-row,n,n-1)
  }
  // The broken crown exposes heartwood through its irregular ring of bark.
  const end=wood.vertex(t(.09,8.63,-.21),new T.Color('#7c715b'),.5,.5)
  for(let j=0;j<rings;j++)wood.face(end,layers*row+j,layers*row+j+1)
  for(const [y,a,len] of [[3.30,2.2,1.75],[5.80,-.75,1.38],[6.73,1.1,1.04],[7.66,-2.15,.73]] as const){
    const d=new T.Vector3(Math.cos(a),0,Math.sin(a)),start=t(d.x*.45,y,d.z*.45),mid=start.clone().addScaledVector(d,len*.59)
    mid.y+=.21;const end=mid.clone().addScaledVector(d,len*.41);end.y+=.40
    wood.tube([start,mid,end],[.23,.155,.07],old,12,.6)
  }
  for(let i=0;i<8;i++){
    const a=i*tau/8+.21*Math.sin(i),d=new T.Vector3(Math.cos(a),0,Math.sin(a))
    const tip=king.clone().addScaledVector(d,1.62+(i%3)*.36);tip.y=ground(tip.x,tip.z)-.06
    const mid=king.clone().lerp(tip,.62);mid.y=ground(mid.x,mid.z)+.13
    wood.tube([t(d.x*.58,.61,d.z*.58),mid,tip],[.275,.18,.025],'#a6a38b',10,.67)
  }
  const living='#9c9378',v=(x:number,y:number,z:number)=>other.clone().add(new T.Vector3(x,y,z))
  wood.tube([v(0,-.15,0),v(.10,1.4,.05),v(.02,3.5,-.09),v(-.26,5.6,-.25),v(-.38,7,-.40),v(-.54,8.3,-.53)],[.51,.39,.33,.26,.13,.035],living,16,.56)
  const rnd=random(924)
  function sprays(base:T.Vector3,axis:T.Vector3,size:number){
    const dir=axis.clone().normalize(),side=new T.Vector3(-dir.z,0,dir.x).normalize()
    const olive=new T.Color('#a9af67'),pine=new T.Color('#3a643c'),shade=new T.Color()
    for(let j=0;j<15;j++){
      const s=j%2?1:-1,f=(j+.5)/15
      const root=base.clone().addScaledVector(dir,f*size)
      const end=root.clone().addScaledVector(dir,(.14+.20*rnd())*size).addScaledVector(side,s*(1-f*.60)*size*.31)
      end.y+=.19*size;wood.tube([root,end],[.018*size,.004*size],living,5)
      for(let k=0;k<3;k++){
        const b=root.clone().lerp(end,k/3)
        const e=b.clone().addScaledVector(dir,size*.31).addScaledVector(side,(k%2?1:-1)*size*(.12+.1*rnd()));e.y+=.17*size
        shade.copy(pine).lerp(olive,.22+.49*rnd()+k*.035)
        crown.blade(b,e,.118*size,shade,(rnd()-.5)*.92)
      }
    }
  }
  const reach=[v(.05,3.10,.0),v(.75,3.68,.32),v(1.52,4.52,.73),v(2.42,5.16,1.16),v(3.04,5.28,1.29)]
  wood.tube(reach,[.245,.196,.14,.087,.018],living,13,.55)
  for(let i=1;i<reach.length;i++){
    const a=reach[i]!,branch=a.clone().add(new T.Vector3(i%2?.68:-.64,.65,.28))
    wood.tube([a,branch],[.083-.012*i,.021],living,7,.25)
    sprays(branch,new T.Vector3(i%2?.91:-.86,.23,.095),.94+(i%2)*.32)
  }
  for(let i=0;i<12;i++){
    const a=i*2.39996,y=4.5+i*.26,r=2.02-i*.062
    const base=v(-.1,y,-.19),mid=base.clone().add(new T.Vector3(Math.cos(a)*r*.54,.26,Math.sin(a)*r*.54))
    const end=base.clone().add(new T.Vector3(Math.cos(a)*r,.75,Math.sin(a)*r))
    wood.tube([base,mid,end],[.12,.071,.020],living,7,.30)
    sprays(end,new T.Vector3(Math.cos(a),.24,Math.sin(a)),1.18)
  }
  return {wood:wood.bake(),leaves:crown.bake()}
}
