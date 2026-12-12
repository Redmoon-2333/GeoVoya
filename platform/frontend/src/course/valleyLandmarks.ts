import * as T from 'three'
import { crossings, deckY, fenceStart, fenceEnd, places, terrainY, riverX, waterY } from './valleyLayout'
import { riverRock } from './valleyCreek'
import type { PointXZ } from './valleyLayout'
import type { Props } from './valleyLandscape'
import { random, Sculpture } from './valleyScenery'

const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
const base = (x: number, z: number) => v(x, terrainY(x, z), z)
const at = (p: PointXZ) => base(...p)
type LoadTexture = (file: string, material: T.MeshStandardMaterial, normal?: boolean) => void

function roof(group:T.Group,origin:T.Vector3,width:number,depth:number,eaves:number,rise:number,props:Props,wood:T.Material,slate:T.Material,color:T.Material){
  const shell=new Sculpture(),pattern=new Sculpture(),tint=new T.Color(),sideColor=new T.Color('#6f7f7d')
  const local=(x:number,y:number,z:number)=>origin.clone().add(v(x,y,z))
  const surface=(u:number,t:number,s:number)=>local(u*(width-.24+.24*t),eaves+rise*(1-t)**1.5+.22*Math.abs(u)**4*t*t,s*depth*t)
  for(const s of [-1,1]){
    const previous:number[][]=[]
    for(let i=0;i<=42;i++){
      const u=i/21-1,row:number[]=[]
      for(let j=0;j<=12;j++){
        const t=j/12,p=surface(u,t,s)
        tint.copy(sideColor).multiplyScalar(.8+.21*t+.17*(i%2)+.06*Math.sin(13*u))
        row.push(shell.vertex(p,tint,i*.33,j*.27))
        if(j&&i)shell.quad(previous[i-1]![j-1]!,previous[i-1]![j]!,row[j]!,row[j-1]!)
      }
      previous.push(row)
      if(i%2===0){
        const line=Array.from({length:7},(_,k)=>{const p=surface(u,k/6,s);p.y+=.012;return p})
        pattern.tube(line,[.022,.022,.022,.023,.023,.024,.031],'#637070',5)
      }
    }
    const edge=Array.from({length:13},(_,i)=>surface(i/6-1,1,s))
    pattern.tube(edge,edge.map(()=>.063),'#646e60',8)
    // Tile lips, staggered timber rafters and a pale edge pick up the low sun.
    for (let i = 0; i < 21; i++) {
      const u = (i + .5) / 10.5 - 1
      const end = surface(u, 1, s)
      const start = surface(u, .32, s)
      props.beam(start.add(v(0, -.14, 0)), end.add(v(0, -.075, 0)), .06, .066, wood, '#bd8a5b')
      props.add(props.tube, wood, end, [.094, .045, .094], '#bf996d', new T.Euler(Math.PI / 2, 0, 0))
    }
    for (let i = 1; i < edge.length; i++) {
      const a = edge[i - 1]!.clone().add(v(0, -.135, 0))
      const b = edge[i]!.clone().add(v(0, -.135, 0))
      props.beam(a, b, .088, .105, wood, '#79492e')
    }
    for (const side of [-1, 1]) {
      const end = surface(side * .87, 1, s).add(v(0, -.135, 0))
      props.beam(local(side * (width - .79), eaves - .275, s * (depth - .48)),
        end, .077, .074, wood, '#a66b43')
    }
  }
  for(const s of [-1,1])for(let j=0;j<6;j++){
    const z=(j/5-.5)*depth*1.7
    props.beam(local(s*(width-.66),eaves-.34,z),local(s*(width-.20),eaves-.02,z),.11,.105,wood,'#7c674d')
  }
  const ridgeY=eaves+rise
  pattern.tube([local(-width+.08,ridgeY+.16,0),local(-width+.46,ridgeY+.06,0),local(width-.46,ridgeY+.06,0),local(width-.08,ridgeY+.16,0)],
    [.05,.092,.092,.05],'#9b9d87',9)
  const tiled=new T.Mesh(shell.bake(),slate),seams=new T.Mesh(pattern.bake(),color)
  tiled.castShadow=true;seams.receiveShadow=tiled.receiveShadow=true;group.add(tiled,seams)
}


// One shared painted atlas for the carved boards, mailbox and sealed letter.
// The marks sit on the model, so the lettering has the same perspective as the timber.
function inscriptions(group: T.Group) {
  const atlas = document.createElement('canvas')
  atlas.width = atlas.height = 1024
  const ctx = atlas.getContext('2d')!
  const faces = new Sculpture()
  const shades = new T.Color('#ffffff')
  const rand = random(1049)
  const recipes = [
    ['西 天 目 山', '#273932', '#f9de9c'],
    ['山 间 茶 歇', '#423627', '#ffdf9f'],
    ['山 口 信 匣', '#293e38', '#ffe5a2'],
    ['老树  ·  溪桥', '#583f28', '#ffeece'],
    ['茶棚  ·  石渡', '#583f28', '#ffeece'],
  ] as const
  for (const [i, [text, bg, ink]] of recipes.entries()) {
    ctx.save()
    ctx.translate(0, i * 144)
    const grad = ctx.createLinearGradient(0, 0, 0, 142)
    grad.addColorStop(0, '#1e231e')
    grad.addColorStop(.5, bg)
    grad.addColorStop(1, '#272720')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 616, 142)
    for (let j = 0; j < 800; j++) {
      ctx.fillStyle = rand() > .5 ? '#ffeed309' : '#18120612'
      ctx.fillRect(rand() * 606, rand() * 140, 8 + rand() * 90, .45 + .6 * rand())
    }
    ctx.strokeStyle = '#c59b5e'
    ctx.lineWidth = 4
    ctx.strokeRect(8, 8, 600, 126)
    ctx.lineWidth = 1.5
    ctx.strokeRect(16, 16, 584, 110)
    for (const x of [17, 599]) for (const y of [17, 125]) {
      ctx.strokeRect(x - 7, y - 7, 14, 14)
    }
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = 'bold 82px KaiTi, STKaiti, "Noto Serif CJK SC", SimSun, serif'
    ctx.fillStyle = '#180d09'
    ctx.fillText(text, 309, 80)
    ctx.fillStyle = ink
    ctx.fillText(text, 307, 77)
    ctx.fillStyle = '#a1442e'
    ctx.fillRect(543, 77, 34, 34)
    ctx.font = 'bold 26px KaiTi, serif'
    ctx.fillStyle = '#ffe7b2'
    ctx.fillText('山', 560, 96)
    ctx.restore()
  }
  ctx.translate(0, 728)
  ctx.fillStyle = '#f8e3b5'
  ctx.fillRect(0, 0, 450, 274)
  ctx.fillStyle = '#e5c895'
  ctx.beginPath()
  ctx.moveTo(0, 0); ctx.lineTo(230, 178); ctx.lineTo(450, 0)
  ctx.closePath(); ctx.fill()
  ctx.strokeStyle = '#ae8c63'; ctx.lineWidth = 4
  ctx.stroke()
  ctx.fillStyle = '#993a26'
  ctx.beginPath(); ctx.arc(228, 165, 38, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#ffdfa2'; ctx.font = '37px KaiTi, serif'
  ctx.fillText('山', 211, 177)

  function place(i: number, p: T.Vector3, w: number, h: number, rotation = new T.Euler()) {
    const [x, y, width, height] = i === 5 ? [2, 728, 446, 272] : [3, i * 144 + 2, 610, 138]
    const vertex = (s: number, t: number) => faces.vertex(
      v((s - .5) * w, (.5 - t) * h, 0).applyEuler(rotation).add(p), shades,
      (x + width * s) / 1024, 1 - (y + height * t) / 1024,
    )
    faces.quad(vertex(0, 1), vertex(1, 1), vertex(1, 0), vertex(0, 0))
  }
  function finish() {
    const map = new T.CanvasTexture(atlas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    const mesh = new T.Mesh(faces.bake(), new T.MeshBasicMaterial({ map, toneMapped: false }))
    mesh.name = '匾额、指路牌、山口封信'
    group.add(mesh)
  }
  return { place, finish }
}

function lanternPaper() {
  // The silk brightens toward the lamp, with reed hoops under the translucent paper.
  const profile: T.Vector2[] = []
  for (let i = 0; i <= 28; i++) {
    const u = i / 28
    const r = .098 + .065 * Math.pow(Math.sin(u * Math.PI), .56) - (i % 2) * .003
    profile.push(new T.Vector2(r, (u - .5) * .397))
  }
  const globe = new T.LatheGeometry(profile, 20)
  const uv = globe.getAttribute('uv')
  const rgb: number[] = []
  const glow = new T.Color('#ffe498')
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i), t = uv.getY(i)
    const tint = new T.Color('#cd4925').lerp(glow, Math.sin(t * Math.PI) ** 1.6)
    if (Math.round(t * 28) % 2 === 0) tint.multiplyScalar(.72)
    if (Math.round(u * 20) % 5 === 0) tint.multiplyScalar(.78)
    rgb.push(tint.r, tint.g, tint.b)
  }
  globe.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  globe.userData.noShadow = true
  return globe
}

export function buildValleyLandmarks(group: T.Group, props: Props, solid: T.MeshStandardMaterial, map: LoadTexture) {
  const slate=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.75})
  slate.color.setRGB(2.06,2.11,2.08);map('story/atlas-slate.webp',slate)
  const color=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const wood=new T.MeshStandardMaterial({color:'#ffffff',roughness:.72});wood.color.setRGB(1.67,1.65,1.58)
  map('story/atlas-wood.webp',wood)
  map('cedar-study/wood-n.jpg',wood,true)
  // These source textures depict dark red wood and warm stone. Use their
  // measured grain/luminance with weathered local timber and cool roof clay.
  function remapAlbedo(mat:T.MeshStandardMaterial,low:string,high:string){
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #ifdef USE_MAP
          vec3 grain=texture2D(map,vMapUv).rgb;
          float g=smoothstep(.105,.39,sqrt(dot(grain,vec3(.72,.22,.06))));
          diffuseColor.rgb*=mix(${low},${high},g);
        #endif`)
    }
    mat.customProgramCacheKey=()=>low+high
  }
  remapAlbedo(wood,'vec3(.29,.26,.22)','vec3(1.05,.96,.81)')
  remapAlbedo(slate,'vec3(.25,.32,.35)','vec3(.69,.73,.71)')
  const metal=new T.MeshStandardMaterial({color:'#ffffff',roughness:.48,metalness:.33})
  const erect=(p:T.Vector3,w:number,h:number,d:number,mat:T.Material,col:string)=>{
    props.add(props.box,mat,p.clone().add(v(0,h/2,0)),[w,h,d],col)
  }
  const ink = inscriptions(group)
  const centers: T.Vector3[] = []
  const paper = lanternPaper()
  const halo = new T.PlaneGeometry(1.42, 1.42)
  halo.userData.noShadow = true
  const haze = new T.ShaderMaterial({
    depthWrite: false, transparent: true, blending: T.AdditiveBlending,
    vertexShader: `varying vec2 beam;
      void main() {
        vec4 center = modelViewMatrix * instanceMatrix * vec4(0.,0.,0.,1.);
        center.xy += position.xy * instanceMatrix[0].x;
        beam = uv - .5;
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: `varying vec2 beam;
      void main() {
        vec2 offset = beam * vec2(1., .85);
        float haze = exp(-dot(offset, offset) * 27.) * .254;
        gl_FragColor = vec4(1., .52, .19, haze);
      }`,
  })
  const light = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  const granite = new T.MeshStandardMaterial({ roughness: .9 })
  granite.color.setRGB(.93, .97, 1)
  map('story/atlas-slate.webp', granite)
  map('cedar-study/slate-n.jpg', granite, true)
  remapAlbedo(granite, 'vec3(.27,.31,.30)', 'vec3(.85,.87,.81)')
  const brass = '#cf9d58', bronze = '#77604a', umber = '#855739', pine = '#477061'
  const cord = '#96331b'
  const add = props.add.bind(props)
  function hang(top: T.Vector3, length: number, size = 1) {
    const center = top.clone().add(v(0, -length - .23 * size, 0))
    const to = (h: number) => center.clone().add(v(0, h * size, 0))
    props.beam(top, to(.22), .013, .013, metal, bronze, true)
    add(paper, light, center, [size, size, size], '#ffffff')
    add(halo, haze, center, [size, size, size], '#ffffff')
    centers.push(center)
    for (const side of [-1, 1]) {
      add(props.tube, metal, to(side * .206), [.214 * size, .048 * size, .214 * size], bronze)
      add(props.tube, metal, to(side * .192), [.232 * size, .012 * size, .232 * size], brass)
    }
    add(props.ball, metal, to(-.258), [.061 * size, .074 * size, .061 * size], brass)
    add(props.cone, solid, to(-.336), [.049 * size, .166 * size, .049 * size], cord)
  }
  function board(index: number, p: T.Vector3, width: number, height: number, yaw = 0) {
    const rot = new T.Euler(0, yaw, 0)
    const woodBack = v(0, 0, -.04).applyEuler(rot).add(p)
    add(props.box, wood, woodBack, [width + .055, height + .055, .071], '#744a30', rot)
    ink.place(index, p, width, height, rot)
  }
  const gateZ = places.gate[1] - .53, gateY = terrainY(0, gateZ)
  const gateBase = v(0, gateY, gateZ)
  const arch = (x: number, y: number, z = 0) => gateBase.clone().add(v(x, y, z))
  for (const side of [-1, 1]) {
    const x = 2.12 * side
    const wet = Math.abs(x - riverX(gateZ)) < 2.2
    const foot = terrainY(x, gateZ) - .32
    const footTop = wet ? Math.max(gateY + .04, waterY(gateZ) + .62) : foot + .42
    const courses = Math.ceil((footTop - foot) / .24)
    const height = (footTop - foot) / courses
    for (let j = 0; j < courses; j++) {
      const width = (wet ? .83 : .59) - .12 * j / courses
      add(props.box, granite, v(x, foot + height * (j + .50), gateZ), [width, height, width * .92],
        j % 2 ? '#788072' : '#939582', new T.Euler(0, Math.sin(j * 1.7) * .045, 0))
    }
    const stand = (h: number) => v(x, footTop + h, gateZ)
    add(props.box, granite, stand(.025), [wet ? .83 : .65, .11, wet ? .74 : .63], '#a3a28e')
    add(props.tube, granite, stand(.136), [.49, .15, .49], '#b0ac95')
    add(props.tube, granite, stand(.215), [.42, .08, .42], '#b8b09a')
    props.beam(stand(.23), arch(x, 3.15), .298, .298, wood, '#af7047', true)
    for (const h of [.27, .42]) {
      add(props.tube, metal, stand(h), [.316, .064, .316], bronze)
      add(props.tube, metal, stand(h + .025), [.319, .01, .319], brass)
    }
    for (const h of [2.22, 2.36, 2.72]) {
      add(props.tube, metal, arch(x, h), [.309, .055, .309], h === 2.36 ? brass : bronze)
    }
    // Crossed layers of eave brackets stay open on the valley side.
    props.beam(arch(x, 2.36), arch(x * .73, 2.95), .144, .142, wood, '#a87a4d')
    for (const z of [-.12, .12]) {
      props.beam(arch(x, 2.47, z), arch(side * 1.53, 2.95, z), .066, .067, wood, '#b7824e')
      add(props.tube, metal, arch(x, 2.49, z * 1.33), [.049, .05, .049], brass, new T.Euler(Math.PI / 2, 0, 0))
    }
    for (let i = 0; i < 3; i++) {
      const y = 2.67 + .135 * i
      add(props.box, wood, arch(x, y), [.51 + .20 * i, .13, .34], i === 1 ? '#6b4832' : '#a86e45')
      for (const s of [-1, 1]) {
        add(props.box, wood, arch(x + s * (.16 + .10 * i), y + .035), [.115, .136, .55 + .29 * i], '#b77745')
      }
    }
    hang(arch(1.46 * side, 2.92, .51), .265, 1.07)
  }
  for (const z of [-.365, .365]) {
    props.beam(arch(-2.61, 2.99, z), arch(2.61, 2.99, z), .19, .14, wood, '#9e6843')
    props.beam(arch(-2.59, 2.87, z), arch(2.59, 2.87, z), .052, .16, wood, '#6c3928')
  }
  roof(group, gateBase, 2.91, .92, 3.15, .66, props, wood, slate, color)
  for (const side of [-1, 1]) {
    add(props.box, metal, arch(side * .48, 2.927, .445), [.042, .168, .04], bronze)
  }
  board(0, arch(0, 2.71, .49), 1.43, .34)
  ink.place(0, arch(0, 2.71, .413), 1.43, .34, new T.Euler(0, Math.PI, 0))

  const mailbox = base(1.2, 24.7)
  const post = (x: number, y: number, z: number) => mailbox.clone().add(v(x, y, z))
  erect(post(0, -.26, 0), .48, .33, .46, granite, '#898c79')
  add(props.box, granite, post(0, .098, 0), [.52, .081, .49], '#afa88e')
  erect(post(0, .11, 0), .185, .65, .20, wood, '#ae7546')
  for (const side of [-1, 1]) {
    props.beam(post(0, .44, 0), post(.25 * side, .68, 0), .079, .08, wood, umber)
  }
  for (const y of [.205, .583]) add(props.box, metal, post(0, y, 0), [.199, .049, .215], bronze)
  erect(post(0, .676, 0), .56, .502, .405, solid, pine)
  for (const y of [.694, 1.184]) {
    add(props.box, wood, post(0, y, 0), [.613, .046, .462], umber)
    add(props.box, metal, post(0, y + .021, 0), [.588, .016, .447], brass)
  }
  for (const side of [-1, 1]) {
    add(props.box, wood, post(.265 * side, .93, .204), [.034, .456, .037], '#9e603d')
    for (const h of [.77, 1.11]) {
      add(props.ball, metal, post(.264 * side, h, .224), [.021, .021, .017], brass)
    }
  }
  add(props.box, wood, post(0, 1.228, 0), [.657, .071, .508], '#b17143', new T.Euler(.09, 0, 0))
  add(props.box, metal, post(0, 1.267, 0), [.67, .018, .53], '#677966', new T.Euler(.09, 0, 0))
  add(props.box, metal, post(0, 1.071, .213), [.396, .069, .021], brass)
  add(props.box, solid, post(0, 1.072, .227), [.364, .042, .014], '#1c2724')
  add(props.box, metal, post(.208, .906, .218), [.029, .095, .029], brass)
  add(props.ball, metal, post(.208, .92, .251), [.039, .038, .055], brass)
  board(2, post(-.013, .805, .235), .346, .092)
  const tilt = new T.Euler(-.21, 0, -.144)
  const flap = post(-.026, 1.052, .254)
  add(props.box, solid, flap, [.246, .149, .009], '#f3dfac', tilt)
  ink.place(5, v(0, 0, .006).applyEuler(tilt).add(flap), .245, .149, tilt)

  // The timber bridge actually spans the channel; each plank follows deckY.
  const rocks = [riverRock(772, false), riverRock(57, true), riverRock(981, false)]
  const stone = new T.MeshStandardMaterial({ roughness: .91 })
  stone.vertexColors = true
  map('story/atlas-slate.webp', stone)
  remapAlbedo(stone, 'vec3(.49,.57,.56)', 'vec3(1.,1.,.98)')
  for(const cross of crossings){
    const cx=riverX(cross.z),wooden=cross.z>0,count=wooden?26:11
    for(let i=0;i<count;i++){
      const x=cx-3.55+(i+.5)*7.10/count,y=deckY(x,cross.z)
      const pitch=Math.atan2(deckY(x+.08,cross.z)-deckY(x-.08,cross.z),.16)
      if (wooden) {
        const plank = ['#ac8056', '#95683f', '#a97749', '#a87449', '#936f4a'][i % 5]
        add(props.box, wood, v(x, y - .095, cross.z), [7.10/count*.967, .17, 2*cross.halfWidth], plank,
          new T.Euler(0, 0, pitch))
      } else {
        // Two staggered rows of basalt piers run down into the stream bed.
        for (const side of [-1, 1]) {
          const z = cross.z + side * (.44 + Math.sin(i * 3.11) * .05)
          const bed = terrainY(x, z)
          const yaw = (i % 3 - 1) * .21
          const tilt = new T.Euler(0, yaw, pitch)
          const depth = Math.max(.2, y - bed)
          const rock = rocks[(i + side + 3) % rocks.length]
          add(rock, stone, v(x, y - .25, z), [.822, .52, 1.27], '#c3cbd2', tilt)
          add(rock, stone, v(x + .036, y - .5 * depth - .19, z), [.887, depth + .19, 1.17], '#969f9d', tilt)
        }
      }
    }
    if (!wooden) continue
    for (let i = 0; i < count; i++) {
      const x = cx - 3.55 + (i + .5) * 7.10 / count
      for (const side of [-1, 1]) {
        add(props.tube, metal, v(x, deckY(x, cross.z) - .007, cross.z + side * 1.17), [.036, .01, .036], bronze)
      }
    }
    for(const side of [-1,1]){
      let prev:T.Vector3|undefined
      for(let i=0;i<=4;i++){
        const x=cx-3.45+i*1.725,z=cross.z+side*1.39,y=deckY(x,cross.z)
        const foot=v(x,y-.33,z),cap=v(x,y+.82,z)
        props.beam(foot,cap,.15,.14,wood,'#8c7758')
        add(props.box, wood, cap, [.205, .088, .205], umber)
        add(props.cone, metal, cap.clone().add(v(0, .098, 0)), [.26, .119, .26], '#6b7764', new T.Euler(0, Math.PI / 4, 0))
        for (const h of [.1, .61, .74]) {
          add(props.box, metal, v(x, y + h, z), [.172, .031, .157], h === .74 ? brass : bronze)
        }
        if (i % 2 === 1) {
          const bed = terrainY(x, z)
          add(props.box, granite, v(x, (bed + y - .095) / 2, z), [.37, y - bed + .125, .4], '#757d72')
        }
        if(prev){
          const from = (dy: number) => prev!.clone().add(v(0, dy, 0))
          const to = (dy: number) => cap.clone().add(v(0, dy, 0))
          props.beam(from(-1.04), to(-1.04), .23, .206, wood, '#805637')
          props.beam(from(-.74), to(-.74), .116, .105, wood, '#8e5c38')
          props.beam(from(-.109), to(-.109), .093, .095, wood, '#c38f59')
          for (let k = 1; k <= 5; k++) {
            const center = from(0).lerp(to(0), k / 6)
            const h = k % 3 === 0 ? .056 : .035
            add(props.box, wood, center.add(v(0, -.415, 0)), [h, .625, .044], '#b78251')
          }
          props.beam(prev.clone().add(v(0,-.39,0)),cap.clone().add(v(0,-.39,0)),.068,.060,wood,'#9b8964')
        }
        prev=cap
      }
    }
  }
  const tea=base(12.65,6.48)
  for(const [x,z] of [[-1.3,-.89],[1.3,-.89],[-1.3,.89],[1.3,.89]] as const){
    const p=base(tea.x+x,tea.z+z);props.beam(p,v(p.x,tea.y+2.31,p.z),.115,.115,wood,'#8a7452',true)
  }
  roof(group,tea,1.75,1.34,2.27,.67,props,wood,slate,color)
  const stall = (x: number, y: number, z: number) => tea.clone().add(v(x, y, z))
  for (const side of [-1, 1]) {
    props.beam(stall(-1.51, 2.06, side * .89), stall(1.51, 2.06, side * .89), .15, .14, wood, umber)
    props.beam(stall(1.3 * side, 2.11, -1.11), stall(1.3 * side, 2.11, 1.11), .13, .14, wood, umber)
    for (const front of [-1, 1]) {
      const start = stall(1.3 * side, 1.77, front * .89)
      props.beam(start, stall(.98 * side, 2.04, front * .89), .073, .073, wood, '#b18454')
      add(props.tube, granite, stall(1.3 * side, .02, front * .89), [.258, .45, .258], '#a6a58e')
    }
    hang(stall(side, 2.06, .89), .095, .80)
  }
  board(1, stall(0, 1.935, .99), 1.058, .252)
  // Bamboo screen hangs open at the counter. Its lower edge echoes the sloped roof.
  for (let i = 0; i < 17; i++) {
    const x = -1.19 + i * .148
    const height = .57 + .042 * Math.sin(i * .41)
    add(props.tube, wood, stall(x, 2 - height / 2, -.89), [.139, height, .046], i % 2 ? '#be995c' : '#d0ac6b')
  }
  for (const x of [-1, -.4, .4, 1]) {
    add(props.tube, solid, stall(x, 1.73, -.86), [.013, .536, .013], '#503f29')
  }
  const table=base(12.9,6.4)
  for(const sx of [-.73,.73])for(const sz of [-.27,.27])erect(table.clone().add(v(sx,0,sz)),.09,.82,.11,wood,'#7b6b52')
  props.add(props.box,wood,table.clone().add(v(0,.85,0)),[1.69,.105,.77],'#b6996d')
  for(let i=0;i<3;i++){
    props.add(props.tube,solid,table.clone().add(v(-.54+i*.29,.948,.19)),[.12,.10,.12],'#cdd2ba')
    props.add(props.tube,solid,table.clone().add(v(-.54+i*.29,1.001,.19)),[.095,.007,.095],'#726448')
  }
  props.add(props.ball,solid,table.clone().add(v(.38,1.03,-.15)),[.35,.27,.28],'#9b7159')
  props.add(props.ball,solid,table.clone().add(v(.38,1.18,-.15)),[.15,.04,.14],'#8d6851')
  for (let i = 0; i < 3; i++) {
    const jar = table.clone().add(v(-.58 + i * .204, 1.046, -.19))
    add(props.tube, solid, jar, [.161, .291, .161], i % 2 === 0 ? pine : '#822f21')
    for (const y of [-.113, .119, .153]) {
      add(props.tube, metal, jar.clone().add(v(0, y, 0)), [.169, .02, .169], brass)
    }
  }
  props.beam(table.clone().add(v(.47, 1.045, -.14)), table.clone().add(v(.658, 1.121, -.15)), .069, .068, solid, '#965239', true)
  const teaHandle = new T.TorusGeometry(.067, .013, 5, 14)
  add(teaHandle, solid, table.clone().add(v(.211, 1.066, -.15)), [1, 1, 1], '#8a5538')
  // The tea maker has a woven hat, apron and an arm reaching for the tray.
  const npc=at(places.tea),n=(x:number,y:number,z:number)=>npc.clone().add(v(x,y,z))
  for(const s of [-1,1]){
    props.beam(n(s*.12,.08,.02),n(s*.12,.75,0),.15,.17,solid,'#53605b',true)
    props.add(props.ball,solid,n(s*.12,.075,.066),[.18,.15,.32],'#443f37')
  }
  const apron = new T.LatheGeometry([
    new T.Vector2(.246, .555), new T.Vector2(.21, .89), new T.Vector2(.18, 1.13),
    new T.Vector2(.225, 1.234), new T.Vector2(.21, 1.305), new T.Vector2(.077, 1.36),
  ], 16)
  add(apron, solid, n(0, 0, 0), [1, 1, .74], '#587a70')
  add(props.tube, solid, n(0, .941, 0), [.435, .082, .318], '#8e5234')
  add(props.tube, solid, n(0, .566, 0), [.50, .038, .379], '#b49a68')
  for (const side of [-1, 1]) {
    add(props.ball, solid, n(side * .182, 1.235, .015), [.174, .208, .214], '#587a70')
    props.beam(n(side * .095, 1.296, .089), n(0, 1.191, .138), .031, .025, solid, '#c1ae80')
  }
  for (let i = 0; i < 3; i++) add(props.ball, metal, n(0, 1.034 + i * .067, .143), [.023, .024, .016], brass)
  add(props.ball, solid, n(0, 1.402, -.06), [.365, .36, .296], '#352e2a')
  add(props.ball, solid, n(0, 1.417, -.213), [.191, .171, .134], '#47382d')
  add(props.ball, solid, n(0, 1.457, .15), [.043, .043, .038], '#b57955')
  add(props.ball, solid, n(0, 1.404, .143), [.065, .012, .012], '#874139')
  for (const s of [-1, 1]) {
    add(props.ball, solid, n(s * .075, 1.53, .144), [.059, .012, .022], '#49362b')
    add(props.ball, solid, n(s * .10, 1.461, .132), [.055, .034, .018], '#c78261')
    props.beam(n(s * .17, 1.612, .066), n(s * .045, 1.316, .096), .012, .012, solid, '#73462c', true)
  }
  props.add(props.ball,solid,n(0,1.49,.008),[.322,.388,.307],'#bf9470')
  props.add(props.cone,solid,n(0,1.713,0),[.79,.25,.71],'#b6a271')
  props.add(props.tube,wood,n(0,1.611,0),[.80,.031,.72],'#927d55')
  for (let i = 0; i < 21; i++) {
    const a = i / 21 * Math.PI * 2
    props.beam(n(.397 * Math.cos(a), 1.612, .353 * Math.sin(a)), n(0, 1.85, 0), .012, .012, wood, '#bf9c64')
  }
  props.beam(n(-.24,1.28,-.015),n(-.31,.97,.13),.143,.13,solid,'#70867a',true)
  props.beam(n(-.31,.97,.13),n(-.20,.99,.26),.11,.10,solid,'#bc9576',true)
  props.beam(n(.23,1.26,0),n(.34,1.11,.07),.14,.13,solid,'#70867a',true)
  props.beam(n(.34,1.11,.07),n(.45,1.17,.17),.108,.096,solid,'#bc9576',true)
  for(const s of [-1,1])props.add(props.ball,solid,n(s*.067,1.507,.152),[.025,.016,.014],'#4d4940')
  // Stone boundary in the original observation frame; open ends allow the rear detour.
  let last:T.Vector3|undefined
  for(let i=0;i<=4;i++){
    const x=T.MathUtils.lerp(fenceStart[0],fenceEnd[0],i/4),p=base(x,fenceStart[1])
    erect(p.clone().add(v(0, -.12, 0)), .212, .998, .212, granite, '#b3b3a4')
    for (const [h, w] of [[.052, .356], [.151, .278], [.796, .252], [.88, .296]]) {
      add(props.box, granite, p.clone().add(v(0, h!, 0)), [w!, .075, w!], '#a8a694')
    }
    props.add(props.tube,granite,p.clone().add(v(0,.89,0)),[.30,.10,.30],'#bdbeaa')
    props.add(props.stone,granite,p.clone().add(v(0,.96,0)),[.28,.15,.27],'#bcbba9')
    if(last)for(const h of [.34,.73])props.beam(last.clone().add(v(0,h,0)),p.clone().add(v(0,h,0)),.104,.10,granite,'#b4b4a0')
    if (last) {
      for (let j = 1; j < 5; j++) {
        const q = last.clone().lerp(p, j / 5)
        add(props.box, granite, q.add(v(0, .538, 0)), [.061, .39, .063], '#9d9e90')
      }
    }
    last=p
  }

  // A trail marker is fixed to the bridge post, not the walkable path.
  const bridgePost = riverX(4) + 3.45
  const marker = (y: number) => v(bridgePost, deckY(bridgePost, 4) + y, 5.39)
  props.beam(marker(.82), marker(1.65), .087, .092, wood, '#805334')
  const yaw = 1.14
  const toward = new T.Euler(0, yaw, 0)
  for (const [index, h] of [[3, 1.51], [4, 1.29]] as const) {
    const p = marker(h).add(v(0, 0, .093).applyEuler(toward))
    board(index, p, .786, .164, yaw)
    const end = v(index === 3 ? -.45 : .45, 0, -.04).applyEuler(toward).add(p)
    add(props.box, wood, end, [.155, .155, .066], umber, new T.Euler(0, yaw, Math.PI / 4, 'YXZ'))
  }
  // Approximate lantern bounce on nearby beams in the vertex shader. No extra
  // lights or shadow passes are needed for the four stationary paper lamps.
  const grain = wood.onBeforeCompile
  wood.onBeforeCompile = (shader, renderer) => {
    grain.call(wood, shader, renderer)
    shader.uniforms.lanterns = { value: centers }
    shader.vertexShader = 'uniform vec3 lanterns[4]; varying float warmth;\n' + shader.vertexShader
      .replace('#include <project_vertex>', `
        vec3 beamPoint = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
        warmth = 0.;
        for (int i = 0; i < 4; i++) {
          vec3 reach = beamPoint - lanterns[i];
          warmth += 1. / (1. + 8. * dot(reach, reach));
        }
        #include <project_vertex>
      `)
    shader.fragmentShader = 'varying float warmth;\n' + shader.fragmentShader
      .replace('#include <opaque_fragment>', `
        outgoingLight += vec3(1.,.50,.19) * diffuseColor.rgb * warmth * 1.90;
        #include <opaque_fragment>
      `)
  }
  ink.finish()
}
