(function(){let gl=false;try{const c=document.createElement('canvas');gl=!!(c.getContext('webgl2')||c.getContext('webgl'));}catch(e){}if(gl){'use strict';
const $=id=>document.getElementById(id),T=THREE,DEG=Math.PI/180,R=5.0;
const scene=new T.Scene();scene.background=new T.Color('#060e1b');
const camera=new T.PerspectiveCamera(39,1,.1,120);const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.22;
$('stage').appendChild(renderer.domElement);
const world=new T.Group();scene.add(world);let earth,cloud,atmo,selected='all',mode='nature',auto=false,gridVisible=false,labelsOn=true;let yaw=1.96,pitch=.22,distance=22.5,tyaw=yaw,tpitch=pitch,tdist=distance,dragging=false,mx=0,my=0,dragTravel=0;
const topics=[
{id:'rain',name:'热带雨林',latin:'Tropical rainforest',tone:'#72edb3',icon:'01',atlas:2,tile:2,loc:[[0,22],[-3,-61],[2,111],[1,17],[-5,120],[4,-54]],desc:'赤道附近湿热低地常见多层次常绿阔叶林；雨量和湿度较高，植被较茂密。',cue:'比较亚马孙、刚果与东南亚赤道附近地区'},
{id:'savanna',name:'热带草原',latin:'Tropical savanna',tone:'#e9c881',icon:'02',atlas:2,tile:1,loc:[[12,22],[-17,23],[9,32],[-12,-48],[11,-69],[-16,143]],desc:'以禾草等草本为主，局部散生乔木；热带干湿季变化显著。',cue:'比较雨林外围的热带草原带'},
{id:'desert',name:'热带荒漠',latin:'Hot subtropical desert',tone:'#f0ac70',icon:'03',atlas:3,tile:0,loc:[[25,15],[24,49],[-24,131],[30,10],[22,55]],desc:'典型热带、副热带干旱区植被稀疏，以耐旱植物为主。不是所有荒漠都位于热带。',cue:'观察撒哈拉、阿拉伯半岛和澳大利亚内陆'},
{id:'decid',name:'温带落叶阔叶林',latin:'Temperate deciduous forest',tone:'#a7e1a8',icon:'04',atlas:0,tile:3,loc:[[50,-2],[51,8],[49,19],[40,-79],[43,-72],[42,127],[41,125]],desc:'温带较湿润地区的代表性植被，多数优势阔叶树在寒季落叶。这里不包括地中海沿岸的亚热带常绿硬叶林。',cue:'观察欧洲西部非地中海气候区、北美东部和东亚温带地区'},
{id:'med',name:'亚热带常绿硬叶林',latin:'Mediterranean sclerophyll vegetation',tone:'#95c9a3',icon:'05',atlas:0,tile:3,loc:[[41,9],[39,16],[38,23],[38,-2],[37,-7]],desc:'典型地中海气候区的地带性植被，在高中地理中称为亚热带常绿硬叶林；实地常有硬叶灌丛、疏林及次生植被，具有夏季抗旱特征。图中植物插画仅示意，不代表准确树种。',cue:'观察地中海沿岸，比较夏干冬雨与温带海洋性气候'},
{id:'steppe',name:'温带草原',latin:'Temperate grassland',tone:'#d9cc85',icon:'06',atlas:3,tile:0,loc:[[47,68],[48,72],[47,90],[47,-104],[-35,-63],[49,50]],desc:'温带半干旱地区，草本植被常占优势；局部具有森林—草原过渡带。',cue:'比较亚欧中纬度从湿润森林向半干旱草原的变化'},
{id:'coldDesert',name:'温带荒漠',latin:'Temperate desert',tone:'#d6b08b',icon:'07',atlas:3,tile:0,loc:[[42,102],[40,83],[44,105],[39,94]],desc:'亚洲内陆干旱地区的荒漠，具有显著大陆性及季节温差，不属于“热带荒漠”。',cue:'观察戈壁、塔克拉玛干等亚洲内陆干旱地区'},
{id:'taiga',name:'亚寒带针叶林',latin:'Boreal forest · taiga',tone:'#8ed7bb',icon:'08',atlas:1,tile:1,loc:[[62,90],[59,-115],[63,30],[62,112],[60,-142],[63,65],[66,125],[61,22]],desc:'寒冷地区以针叶树为主的森林，典型分布于北半球高纬度的亚寒带。',cue:'沿俄罗斯、加拿大和北欧寻找针叶林带'},
{id:'tundra',name:'苔原',latin:'Tundra',tone:'#c0e4ed',icon:'09',atlas:3,tile:2,loc:[[70,71],[72,-101],[70,24],[70,-155],[68,-163],[72,113]],desc:'高纬寒冷地区的低矮植被，苔藓、地衣和灌木较常见；避开大陆冰盖的无植被区。',cue:'观察北极圈附近陆地的苔原地带'}
]
// Validate visual records before initializing WebGL; a knowledge-only record must never crash the globe.
const invalidTopics=topics.filter(t=>!Array.isArray(t.loc)||!Number.isInteger(t.atlas)||!Number.isInteger(t.tile)||!t.tone||!t.name);
if(invalidTopics.length)console.error('跳过不完整的三维植物资料:',invalidTopics.map(t=>t.id));
const visualTopics=topics.filter(t=>!invalidTopics.includes(t));
const sample=visualTopics.flatMap(t=>t.loc.filter(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)).map(([lat,lon])=>({lat,lon,id:t.id})));
function pos(lat,lon,r=R){return new T.Vector3(r*Math.cos(lat*DEG)*Math.cos(lon*DEG),r*Math.sin(lat*DEG),-r*Math.cos(lat*DEG)*Math.sin(lon*DEG))}
function initTextures(){const tex=u=>{const t=new T.TextureLoader().load(u);t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t};return {base:tex(ASSETS.earth),normal:tex(ASSETS.normal),spec:tex(ASSETS.spec),atlas:ASSETS.atlases.map(tex)}}
const assets=initTextures();
const sphere=new T.SphereGeometry(R,192,128);
earth=new T.Mesh(sphere,new T.MeshPhongMaterial({map:assets.base,normalMap:assets.normal,normalScale:new T.Vector2(.43,.43),specularMap:assets.spec,specular:new T.Color('#9ab5bf'),shininess:23,emissive:new T.Color('#122333'),emissiveIntensity:.1}));world.add(earth);
const aura=new T.Mesh(new T.SphereGeometry(R*1.028,128,96),new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.BackSide,blending:T.AdditiveBlending,uniforms:{glow:{value:new T.Color('#7fcad8')}},vertexShader:'varying vec3 norm;varying vec3 eye;void main(){vec4 v=modelViewMatrix*vec4(position,1.);norm=normalize(normalMatrix*normal);eye=normalize(-v.xyz);gl_Position=projectionMatrix*v;}',fragmentShader:'uniform vec3 glow;varying vec3 norm;varying vec3 eye;void main(){float f=pow(1.0-abs(dot(normalize(norm),normalize(eye))),3.2);gl_FragColor=vec4(glow,f*.65);}' }));world.add(aura);
scene.add(new T.HemisphereLight(0xffffff,0x28496c,1.3));const light=new T.DirectionalLight('#fff3df',2.1);light.position.set(5,4,7);scene.add(light);const fill=new T.DirectionalLight('#70aedc',.5);fill.position.set(-4,-2,-5);scene.add(fill);
// Internal sky stars: deterministic point cloud, no networking.
let seed=42;function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
const starVertices=[];for(let i=0;i<2100;i++){const u=rand()*2-1,a=rand()*Math.PI*2,rad=34+rand()*50;starVertices.push(Math.sqrt(1-u*u)*Math.cos(a)*rad,u*rad,Math.sqrt(1-u*u)*Math.sin(a)*rad)}const starGeo=new T.BufferGeometry();starGeo.setAttribute('position',new T.Float32BufferAttribute(starVertices,3));const stars=new T.Points(starGeo,new T.PointsMaterial({color:'#b7d4ef',size:.035,transparent:true,opacity:.66,sizeAttenuation:true}));scene.add(stars);
const grid=new T.Group();world.add(grid);function arcCurve(coords,color,alpha=.36,width=1){const v=coords.map(a=>pos(a[0],a[1],R+.025));const geo=new T.BufferGeometry().setFromPoints(v);const material=new T.LineBasicMaterial({color,transparent:true,opacity:alpha,depthWrite:false});return new T.Line(geo,material)}for(let lat=-75;lat<=75;lat+=15){const a=[];for(let lon=-180;lon<=180;lon+=2)a.push([lat,lon]);grid.add(arcCurve(a,lat===0?'#f6df9b':'#b5d9e7',lat===0?.54:.26))}for(let lon=-180;lon<180;lon+=30){const a=[];for(let lat=-89;lat<=89;lat+=2)a.push([lat,lon]);grid.add(arcCurve(a,'#b5d9e7',.26))}grid.visible=false;
// Geolocated botanical image cards. These are locality markers, NOT measured biome extents.
const grove=new T.Group();world.add(grove);const sprites=[];
function spriteCanvas(t){const c=document.createElement('canvas');c.width=264;c.height=280;const g=c.getContext('2d');g.clearRect(0,0,264,280);const im=new Image();im.src=ASSETS.atlases[t.atlas];g.fillStyle='#0a1b2b';g.strokeStyle=t.tone;g.globalAlpha=.83;g.lineWidth=2;g.beginPath();g.roundRect(8,5,248,262,18);g.fill();g.stroke();g.globalAlpha=1;return c}
// Tile UVs map each of the sample's 3×3 transparent image atlases.
function cardTexture(t){const c=document.createElement('canvas');c.width=224;c.height=280;const g=c.getContext('2d');const im=new Image();im.src=ASSETS.atlases[t.atlas];const draw=()=>{g.clearRect(0,0,224,280);const grd=g.createLinearGradient(0,10,0,280);grd.addColorStop(0,'#081b2cdd');grd.addColorStop(1,'#132534ed');g.fillStyle=grd;g.beginPath();g.roundRect(6,4,212,268,16);g.fill();g.strokeStyle=t.tone;g.globalAlpha=.78;g.lineWidth=2;g.stroke();g.globalAlpha=1;const tw=im.width/3,th=im.height/3,j=t.tile%3,k=Math.floor(t.tile/3);if(im.complete&&im.width)g.drawImage(im,j*tw,k*th,tw,th,20,15,185,190);g.fillStyle='#f8faf8';g.textAlign='center';g.font='19px "Microsoft Yahei",sans-serif';g.fillText(t.name,112,230);g.fillStyle=t.tone;g.font='12px sans-serif';g.fillText('代表性植被 · 非真实边界',112,251);map.needsUpdate=true};const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;im.onload=draw;draw();return map}
const labels=[];for(const t of visualTopics){const texture=cardTexture(t);for(const [la,lo]of t.loc){const mat=new T.SpriteMaterial({map:texture,transparent:true,depthTest:true,depthWrite:false,opacity:0.97});const sp=new T.Sprite(mat);sp.position.copy(pos(la,lo,R+.35));sp.scale.set(.56,.7,1);sp.userData={id:t.id,lat:la,lon:lo};grove.add(sp);sprites.push(sp)}}
const markerGroup=new T.Group();world.add(markerGroup);const lines=[];const routePoints={africa:[[0,22],[12,22],[25,15]],eurasia:[[50,-2],[47,68],[42,102]]};
function clearRoute(){for(const o of lines)world.remove(o);lines.length=0}
function routeArrowTexture(){const c=document.createElement('canvas');c.width=100;c.height=100;const x=c.getContext('2d');x.shadowColor='#ffe0a0';x.shadowBlur=20;x.fillStyle='#fff4c5';x.beginPath();x.moveTo(84,50);x.lineTo(32,18);x.lineTo(40,43);x.lineTo(12,43);x.lineTo(12,57);x.lineTo(40,57);x.lineTo(32,82);x.closePath();x.fill();return new T.CanvasTexture(c)}
const routeArrowTex=routeArrowTexture();const routeArrows=[];let routeActive=-1;
function routeLine(key){clearRoute();routeArrows.length=0;const points=routePoints[key];for(let i=0;i<points.length-1;i++){const a=pos(points[i][0],points[i][1],R+.19),b=pos(points[i+1][0],points[i+1][1],R+.19),pts=[];for(let j=0;j<=72;j++){pts.push(a.clone().lerp(b,j/72).normalize().multiplyScalar(R+.19))}const halo=new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color:'#f7bf61',transparent:true,opacity:.46,depthTest:false,depthWrite:false}));halo.scale.setScalar(1.002);world.add(halo);lines.push(halo);const ln=new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color:'#fff7c5',transparent:true,opacity:1,depthTest:false,depthWrite:false}));world.add(ln);lines.push(ln);
for(let j=1;j<=3;j++){const sp=new T.Sprite(new T.SpriteMaterial({map:routeArrowTex,transparent:true,depthTest:false,depthWrite:false,color:'#ffe5a5'}));const t=(j-.2)/4,at=a.clone().lerp(b,t).normalize().multiplyScalar(R+.28);sp.position.copy(at);sp.scale.set(.25,.25,1);sp.userData={start:a.clone(),end:b.clone(),t,segment:i};world.add(sp);lines.push(sp);routeArrows.push(sp)}}
for(let i=0;i<points.length;i++){const [la,lo]=points[i],m=new T.Mesh(new T.SphereGeometry(.11,16,12),new T.MeshBasicMaterial({color:i===routeActive?'#fff2a4':'#f5c86b',depthTest:false}));m.position.copy(pos(la,lo,R+.26));world.add(m);lines.push(m);const c=document.createElement('canvas');c.width=100;c.height=100;const g=c.getContext('2d');g.fillStyle='#13262f';g.strokeStyle='#fff1ba';g.lineWidth=6;g.beginPath();g.arc(50,50,40,0,Math.PI*2);g.fill();g.stroke();g.fillStyle='#fff5cc';g.font='bold 47px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(String.fromCharCode(65+i),50,53);const sn=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),transparent:true,depthTest:false,depthWrite:false}));sn.position.copy(pos(la,lo,R+.39));sn.scale.set(.46,.46,1);world.add(sn);lines.push(sn)}}

function setFocus(lat,lon,dist=20){tyaw=(90+lon)*DEG;tpitch=lat*DEG;tdist=dist}
function modeSet(m){mode=m;selected='all';document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===m));document.querySelectorAll('[data-biome]').forEach(b=>b.classList.remove('active'));clearRoute();$('probe').hidden=!['temp','rain'].includes(m);$('legend').hidden=!['temp','rain'].includes(m);$('routeControls').hidden=!['lat','continental'].includes(m);if(m==='nature'){$('micro').textContent='全球自然带 · 生物地理观察';$('statement').textContent='选择自然带，观察真实地球影像上代表性地区的植被景观。图上的植物是地理定位的景观标记，不等于真实自然带面积。'}else if(m==='lat'){$('micro').textContent='纬度地带性 · 非洲南北探究';$('statement').textContent='沿刚果盆地—苏丹草原—撒哈拉方向观察植物景观变化。纬线是定位工具；自然带并不是全球规则的圆环。';setFocus(12,19,20);routeLine('africa')}else if(m==='continental'){$('micro').textContent='干湿度地带性 · 亚欧中纬度';$('statement').textContent='沿欧洲西部—中亚草原—亚洲内陆荒漠观察植被变化，重点比较降水条件。';setFocus(46,50,20);routeLine('eurasia')}else{setFocus(14,22,21);$('micro').textContent=m==='temp'?'气温 · 全球空间分布':'降水 · 全球空间分布';$('statement').textContent='气候色面为教学示意，并非观测格网。可同时显示植被景观，对照水热条件与典型植被；点击“查询实测气候”可请求NASA POWER多年平均值。';}setBiomeVisibility()}
function setBiomeVisibility(){sprites.forEach(sp=>{sp.material.opacity=selected==='all'||sp.userData.id===selected?.94:.10;sp.scale.set(selected!=='all'&&sp.userData.id===selected?.80:.54,selected!=='all'&&sp.userData.id===selected?1.0:.69,1);sp.visible=true});earth.material.opacity=1;earth.material.transparent=false;if(climateMesh){climateMesh.visible=(mode==='temp'||mode==='rain');climateMesh.material.map=(mode==='temp'?climateTex.temp:climateTex.rain);climateMesh.material.needsUpdate=true;}updateBiomeCards()}
function chooseBiome(id){selected=id;const t=topics.find(q=>q.id===id);$('micro').textContent='已聚焦 · '+t.name;$('statement').textContent=t.desc+' '+t.cue+'。目前高亮的是有地理依据的代表点位，暂未载入自然带GIS边界。';$('focusName').textContent=t.name;$('focusLatin').textContent=t.latin;$('focusDesc').textContent=t.desc;const im=new Image();im.src=ASSETS.atlases[t.atlas];im.onload=()=>{const c=$('featureArt'),g=c.getContext('2d');c.width=260;c.height=260;g.clearRect(0,0,260,260);g.drawImage(im,(t.tile%3)*im.width/3,Math.floor(t.tile/3)*im.height/3,im.width/3,im.height/3,0,0,260,260)};setFocus(t.loc[0][0],t.loc[0][1],20);setBiomeVisibility()}
function updateBiomeCards(){document.querySelectorAll('[data-biome]').forEach(b=>b.classList.toggle('active',selected===b.dataset.biome))}
// Offline instructional climate field. Explicitly NOT observational data; never label it measured.
function gaussian(lat,lon,la,lo,sla,slo){let dx=Math.abs(lon-lo);dx=Math.min(dx,360-dx);return Math.exp(-.5*((lat-la)/sla)**2-.5*(dx/slo)**2)}
function synthClimate(lat,lon){const abs=Math.abs(lat);let temp=28-0.48*abs-0.003*abs*abs;temp-=3.5*gaussian(lat,lon,36,85,15,24);temp-=4*gaussian(lat,lon,-20,-71,16,10);temp-=8*gaussian(lat,lon,32,84,10,15);temp+=3*gaussian(lat,lon,20,18,15,25);temp-=6*gaussian(lat,lon,72,0,12,180);let rain=150+1400*Math.exp(-.5*(lat/15)**2);rain+=1900*gaussian(lat,lon,0,-60,12,21)+1900*gaussian(lat,lon,1,22,11,18)+1700*gaussian(lat,lon,2,110,13,23);rain+=900*gaussian(lat,lon,22,100,17,20)+900*gaussian(lat,lon,45,-125,17,12);rain+=650*gaussian(lat,lon,50,-4,22,28);rain-=1850*gaussian(lat,lon,24,18,15,29)-1450*gaussian(lat,lon,25,51,15,20)-1250*gaussian(lat,lon,-24,134,14,25)-1250*gaussian(lat,lon,42,88,17,33)-1200*gaussian(lat,lon,-23,-70,15,14);rain-=450*gaussian(lat,lon,35,-111,17,20);rain+=1100*gaussian(lat,lon,-5,-75,11,10);return {temp:Math.max(-38,Math.min(34,temp)),rain:Math.max(20,Math.min(4500,rain))}}
function ramp(stops,t){const j=Math.min(stops.length-2,Math.floor(Math.max(0,Math.min(.9999,t))*(stops.length-1))),f=Math.max(0,Math.min(1,t))*(stops.length-1)-j;return stops[j].map((x,k)=>Math.round(x+(stops[j+1][k]-x)*f))}
function makeClimateTexture(kind){const w=720,h=360,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),im=g.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const la=90-(y+.5)*180/h,lo=(x+.5)*360/w-180,v=synthClimate(la,lo);const st=kind==='temp'?[[27,56,124],[82,149,213],[162,206,202],[252,204,131],[229,102,75]]:[[241,232,204],[213,227,222],[127,188,215],[50,121,188],[14,52,119]];const t=kind==='temp'?(v.temp+38)/72:Math.sqrt(v.rain/4500);const rgb=ramp(st,t),n=4*(y*w+x);im.data[n]=rgb[0];im.data[n+1]=rgb[1];im.data[n+2]=rgb[2];im.data[n+3]=220}g.putImageData(im,0,0);return new T.CanvasTexture(c)}
const climateTex={temp:makeClimateTexture('temp'),rain:makeClimateTexture('rain')};for(const t of Object.values(climateTex))t.colorSpace=T.SRGBColorSpace;const climateMesh=new T.Mesh(new T.SphereGeometry(R+.018,192,128),new T.MeshBasicMaterial({map:climateTex.temp,transparent:true,opacity:.76,depthWrite:false}));world.add(climateMesh);climateMesh.visible=false;
function routeStep(key,n){routeActive=n;modeSet(key==='africa'?'lat':'continental');const places=key==='africa'?[['刚果盆地 · 赤道雨林',0,22,'雨量充沛，典型常绿阔叶林'],['苏丹草原 · 热带草原',12,22,'具有明显干湿季，草本与疏林景观'],['撒哈拉 · 热带荒漠',25,15,'全年干旱，植被极为稀疏']]:[['欧洲西部（温带海洋性气候区） · 温带落叶阔叶林',50,-2,'受大西洋水汽影响较强；区别于地中海沿岸的亚热带常绿硬叶林'],['中亚 · 温带草原',47,68,'水分条件相对较少，草本植被较有代表性'],['亚洲内陆 · 温带荒漠',42,102,'大陆内部干旱显著，属于温带荒漠，不是热带荒漠']];const p=places[n];$('stepTitle').textContent=(n+1)+' / 3　'+p[0];$('stepDetail').textContent=p[3];setFocus(p[1],p[2],19);routeLine(key)}
// Measurements only on successful NASA POWER response. Query may be blocked on file:// origins.
async function probe(lat,lon){$('probeResult').textContent='正在查询 NASA POWER…';const url=new URL('https://power.larc.nasa.gov/api/temporal/climatology/point');for(const [k,v]of Object.entries({parameters:'T2M,PRECTOTCORR',community:'AG',longitude:lon,latitude:lat,format:'JSON'}))url.searchParams.set(k,v);try{const res=await fetch(url,{signal:AbortSignal.timeout(13000)});if(!res.ok)throw Error('HTTP '+res.status);const vals=(await res.json()).properties.parameter;const t=vals.T2M.ANN,p=vals.PRECTOTCORR.ANN;if(!Number.isFinite(t)||!Number.isFinite(p)||t<-100||p<0)throw Error('数据缺失');$('probeResult').textContent=`NASA POWER 实测气候多年平均 · ${lat}°，${lon}°：气温 ${t.toFixed(1)} °C；年降水约 ${(p*365.25).toFixed(0)} mm（ANN平均日降水×365.25）`;}
catch(e){$('probeResult').textContent='在线实测数据暂不可用（'+e.message+'）；当前地球色面仍为教学示意，未伪装为实测。'}}
function bind(){document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>modeSet(b.dataset.mode));document.querySelectorAll('[data-biome]').forEach(b=>b.onclick=()=>chooseBiome(b.dataset.biome));$('toggleGrid').onclick=()=>{grid.visible=!grid.visible;$('toggleGrid').classList.toggle('active',grid.visible)};$('toggleLabels').onclick=()=>{labelsOn=!labelsOn;grove.visible=labelsOn;$('toggleLabels').classList.toggle('active',labelsOn);$('toggleLabels').textContent=labelsOn?'♧ 隐藏植被图层':'♧ 显示植被图层'};$('toggleRotate').onclick=()=>{auto=!auto;$('toggleRotate').classList.toggle('active',auto)};$('referenceBtn').onclick=()=>{const panel=$('referencePanel');panel.hidden=!panel.hidden;document.body.classList.toggle('refCompare',!panel.hidden);$('referenceBtn').classList.toggle('active',!panel.hidden)};$('closeRef').onclick=()=>{$('referencePanel').hidden=true;document.body.classList.remove('refCompare');$('referenceBtn').classList.remove('active')};$('reset').onclick=()=>{modeSet('nature');setFocus(22,110,22.5);tpitch=.22};$('tripAfrica').onclick=()=>{window.routeA=(window.routeA??-1)+1;routeStep('africa',window.routeA%3)};$('tripEurasia').onclick=()=>{window.routeE=(window.routeE??-1)+1;routeStep('eurasia',window.routeE%3)};$('probeAfrica').onclick=()=>probe(0,22);$('probeEurasia').onclick=()=>probe(47,68);const el=renderer.domElement;el.style.touchAction='none';el.addEventListener('pointerdown',e=>{dragging=true;mx=e.clientX;my=e.clientY;dragTravel=0;el.setPointerCapture(e.pointerId)});el.addEventListener('pointermove',e=>{if(!dragging)return;const dx=e.clientX-mx,dy=e.clientY-my;tyaw-=dx*.006;tpitch=Math.max(-1.4,Math.min(1.4,tpitch+dy*.006));mx=e.clientX;my=e.clientY;dragTravel+=Math.abs(dx)+Math.abs(dy)});el.addEventListener('pointerup',e=>{dragging=false;if(dragTravel<8)clickSprite(e)});el.addEventListener('wheel',e=>{e.preventDefault();tdist=Math.max(9.2,Math.min(27,tdist+e.deltaY*.012))},{passive:false});}
const raycaster=new T.Raycaster(),pointer=new T.Vector2();function clickSprite(e){if(!grove.visible)return;const box=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-box.left)/box.width*2-1,-(e.clientY-box.top)/box.height*2+1);raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObjects(sprites);if(hit.length)chooseBiome(hit[0].object.userData.id)}
function resize(){const w=$('stage').clientWidth,h=$('stage').clientHeight;camera.aspect=w/h;camera.zoom=Math.min(1,w/760);camera.updateProjectionMatrix();renderer.setSize(w,h,true);renderer.domElement.style.width=w+"px";renderer.domElement.style.height=h+"px"}window.addEventListener('resize',resize);resize();
// Route arrows use screen-space tangent of the SAME spherical path, not a fixed horizontal sprite.
const arrowU=new T.Vector3(),arrowV=new T.Vector3(),arrowSight=new T.Vector3();
function animate(){requestAnimationFrame(animate);if(auto&&!dragging)tyaw-=.0009;yaw+=(tyaw-yaw)*.09;pitch+=(tpitch-pitch)*.09;distance+=(tdist-distance)*.1;camera.position.set(distance*Math.cos(pitch)*Math.sin(yaw),distance*Math.sin(pitch),distance*Math.cos(pitch)*Math.cos(yaw));camera.lookAt(0,0,0);camera.updateMatrixWorld();
for(const sp of routeArrows){const t=(performance.now()*.00010+sp.userData.t)%1,a=sp.userData.start,b=sp.userData.end;const pointAt=(f)=>a.clone().lerp(b,Math.max(0,Math.min(1,f))).normalize().multiplyScalar(R+.28);
const at=pointAt(t);sp.position.copy(at);const normal=arrowSight.copy(at).normalize();const view=camera.position.clone().normalize();sp.visible=normal.dot(view)>.10;if(!sp.visible)continue;
arrowU.copy(pointAt(t-.012)).project(camera);arrowV.copy(pointAt(t+.012)).project(camera);const dx=arrowV.x-arrowU.x,dy=arrowV.y-arrowU.y;if(dx*dx+dy*dy>1e-8){sp.material.rotation=Math.atan2(dy,dx)}sp.material.opacity=.78+.22*Math.sin(t*Math.PI);
}
renderer.render(scene,camera)}
function populate(){const cards=topics.map(t=>`<button class="biomeBtn" data-biome="${t.id}"><span class="swatch" style="background:${t.tone}"></span><span><strong>${t.name}</strong><small>${t.latin}</small></span><span class="chev">↗</span></button>`).join('');$('biomeChoices').innerHTML=cards;}
populate();bind();modeSet('nature');setFocus(22,110,22.5);
// Guided lesson may request an exact camera/route reset without advancing station counters.
document.addEventListener('earth:guide-focus',event=>{
 const cfg=event.detail||{};if(cfg.route){const idx=Math.max(0,Math.min(2,Number(cfg.index)||0));routeStep(cfg.route,idx)}
 else{modeSet(cfg.mode||'nature');if((cfg.mode||'nature')==='nature')setFocus(22,110,22.5)}
});animate();$('boot').classList.add('hidden');
window.addEventListener('error',e=>{$('errorBar').textContent='运行错误：'+e.message;$('errorBar').hidden=false});

}else{'use strict';
// WebGL-disabled fallback: orthographic textured globe rendered in Canvas 2D.
const Q=id=>document.getElementById(id);let current='nature',selected='all',lon=110,lat=22,radius=255,centerX=0,centerY=0,cW=0,cH=0,grid=false,markers=true,rot=false,drag=false,prevX=0,prevY=0,dist=0;
const plants=[
['rain','热带雨林','Tropical rainforest','#6ee8b0',2,2,[[0,22],[-3,-61],[2,111],[1,17],[-5,120],[4,-54]]],
['savanna','热带草原','Savanna','#ead38b',2,1,[[12,22],[-17,23],[9,32],[-12,-48],[11,-69],[-16,143]]],
['desert','热带荒漠','Hot subtropical desert','#efab75',3,0,[[25,15],[24,49],[-24,131],[30,10],[22,55]]],
['decid','温带落叶阔叶林','Temperate deciduous forest','#aadca4',0,3,[[50,-2],[51,8],[49,19],[40,-79],[43,-72],[42,127],[41,125]]],
['med','亚热带常绿硬叶林','Mediterranean sclerophyll vegetation','#95c9a3',0,3,[[41,9],[39,16],[38,23],[38,-2],[37,-7]]],
['steppe','温带草原','Steppe','#dcce8a',3,0,[[47,68],[48,72],[47,90],[47,-104],[-35,-63],[49,50]]],
['coldDesert','温带荒漠','Temperate desert','#d6b08b',3,0,[[42,102],[40,83],[44,105],[39,94]]],
['taiga','亚寒带针叶林','Boreal forest','#8fd6b1',1,1,[[62,90],[59,-115],[63,30],[62,112],[60,-142],[63,65],[66,125],[61,22]]],
['tundra','苔原','Tundra','#c5e7e3',3,2,[[70,71],[72,-101],[70,24],[70,-155],[68,-163],[72,113]]]]
let routeN=0,routeE=0;const can=document.createElement('canvas');can.style.cssText='display:block;width:100%;height:100%;touch-action:none;cursor:grab';Q('stage').appendChild(can);const ctx=can.getContext('2d',{willReadFrequently:true});const map=new Image();map.src=ASSETS.earth;let pixels=null,mapW=0,mapH=0;map.onload=()=>{const c=document.createElement('canvas');c.width=map.naturalWidth;c.height=map.naturalHeight;const g=c.getContext('2d');g.drawImage(map,0,0);pixels=g.getImageData(0,0,c.width,c.height).data;mapW=c.width;mapH=c.height;render()};
const atlas=ASSETS.atlases.map(src=>{let a=new Image();a.src=src;a.onload=render;return a});
function field(la,lo){const ab=Math.abs(la);const ga=(a,b,sa,sb)=>{let d=Math.min(Math.abs(lo-b),360-Math.abs(lo-b));return Math.exp(-.5*((la-a)/sa)**2-.5*(d/sb)**2)};const t=27-.48*ab-.003*ab*ab-8*ga(32,84,10,15)+3*ga(23,18,14,26);const p=Math.max(20,180+1450*Math.exp(-.5*(la/15)**2)+1400*ga(0,-61,12,21)+1500*ga(0,22,11,19)+1200*ga(2,109,15,22)-1500*ga(25,16,15,28)-1300*ga(24,50,14,19)-1100*ga(42,87,17,28)-1100*ga(-24,133,15,24));return {t,p}}
function col(v,mode){let stops=mode==='temp'?[[30,65,133],[90,165,216],[166,215,194],[250,207,133],[224,101,75]]:[[237,229,201],[189,219,221],[110,180,210],[44,114,184],[14,60,130]];let s=mode==='temp'?(v.t+35)/69:Math.sqrt(v.p/3400);s=Math.max(0,Math.min(.9999,s))*(stops.length-1);let k=Math.floor(s),f=s-k;return stops[k].map((n,i)=>n+(stops[k+1][i]-n)*f)}
function measure(){let r=can.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,1.6);cW=r.width;cH=r.height;can.width=Math.round(cW*dpr);can.height=Math.round(cH*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);radius=Math.min(cH*.32,cW*.27,280);centerX=cW*.50;centerY=cH*.47;if(cW<900)centerX=cW*.45;render()}
function forward(la,lo){let a=la*Math.PI/180,b=(lo-lon)*Math.PI/180,t=lat*Math.PI/180;let x=Math.cos(a)*Math.sin(b),y=Math.sin(a)*Math.cos(t)-Math.cos(a)*Math.cos(b)*Math.sin(t),z=Math.sin(a)*Math.sin(t)+Math.cos(a)*Math.cos(b)*Math.cos(t);return {x:centerX+x*radius,y:centerY-y*radius,z}}
function render(){ctx.clearRect(0,0,cW,cH);if(!pixels)return;const n=Math.ceil(radius*2),off=document.createElement('canvas');off.width=n;off.height=n;const g=off.getContext('2d'),o=g.createImageData(n,n),dat=o.data,t=lat*Math.PI/180,cs=Math.cos(t),sn=Math.sin(t);for(let iy=0;iy<n;iy++)for(let ix=0;ix<n;ix++){const xx=(ix-n*.5)/radius,yy=-(iy-n*.5)/radius,dd=xx*xx+yy*yy;if(dd>1)continue;const z=Math.sqrt(1-dd),la=Math.asin(yy*cs+z*sn)*180/Math.PI,lo=((lon+Math.atan2(xx,z*cs-yy*sn)*180/Math.PI+540)%360)-180,tx=Math.min(mapW-1,Math.max(0,Math.floor((lo+180)/360*mapW))),ty=Math.min(mapH-1,Math.max(0,Math.floor((90-la)/180*mapH))),i=(iy*n+ix)*4,j=(ty*mapW+tx)*4;const sh=.55+.45*Math.max(0,z*.85+xx*.35);if(current==='temp'||current==='rain'){const v=field(la,lo),c=col(v,current);for(let k=0;k<3;k++)dat[i+k]=c[k]*sh;}else for(let k=0;k<3;k++)dat[i+k]=Math.min(255,pixels[j+k]*sh*.98+12);dat[i+3]=255;}g.putImageData(o,0,0);ctx.save();ctx.shadowColor='#6ec7e8';ctx.shadowBlur=25;ctx.drawImage(off,centerX-radius,centerY-radius);ctx.restore();ctx.strokeStyle='#acd6e49e';ctx.lineWidth=1;ctx.beginPath();ctx.arc(centerX,centerY,radius,0,Math.PI*2);ctx.stroke();if(grid){ctx.save();ctx.beginPath();ctx.arc(centerX,centerY,radius,0,Math.PI*2);ctx.clip();ctx.strokeStyle='#b7eff06c';ctx.lineWidth=.75;for(let a=-75;a<=75;a+=15)line(Array.from({length:181},(_,i)=>[a,-180+i*2]));for(let b=-180;b<180;b+=30)line(Array.from({length:91},(_,i)=>[-90+i*2,b]));ctx.restore()}if(current==='lat')drawRoute([[0,22],[12,22],[25,15]]);if(current==='continental')drawRoute([[50,-2],[47,68],[42,102]]);if(markers){const sorted=plants.flatMap(p=>p[6].map(q=>({p,q,pt:forward(...q)}))).filter(x=>x.pt.z>.1).sort((a,b)=>a.pt.z-b.pt.z);for(const {p,pt}of sorted){if(selected!=='all'&&p[0]!==selected)continue;const im=atlas[p[4]],r=selected==='all'?44:69;if(im.complete&&im.naturalWidth){ctx.globalAlpha=selected==='all'?.88:1;ctx.drawImage(im,(p[5]%3)*im.width/3,Math.floor(p[5]/3)*im.height/3,im.width/3,im.height/3,pt.x-r/2,pt.y-r*.9,r,r);ctx.globalAlpha=1;}ctx.font='11px sans-serif';ctx.textAlign='center';ctx.fillStyle='#ecf5e9';ctx.shadowColor='#021522';ctx.shadowBlur=5;ctx.fillText(p[1],pt.x,pt.y+11);ctx.shadowBlur=0}}}
function line(seq){let prev=false;ctx.beginPath();for(const p of seq){const q=forward(...p);if(q.z>.01){if(!prev)ctx.moveTo(q.x,q.y);else ctx.lineTo(q.x,q.y);prev=true}else prev=false}ctx.stroke()}
function drawRoute(seq){ctx.save();ctx.shadowColor='#ffdc73';ctx.shadowBlur=17;ctx.strokeStyle='#ffed94';ctx.lineWidth=4;line(seq.flatMap((p,i)=>{if(i===seq.length-1)return [p];let q=seq[i+1];return Array.from({length:24},(_,j)=>[p[0]+(q[0]-p[0])*j/24,p[1]+(q[1]-p[1])*j/24])}));ctx.shadowBlur=0;let tm=(Date.now()/1700)%1;for(let i=0;i<seq.length-1;i++){for(const f of [.15,.45,.75]){let t=(f+tm)%1;const along=v=>forward(seq[i][0]*(1-v)+seq[i+1][0]*v,seq[i][1]*(1-v)+seq[i+1][1]*v);const p=along(t);if(p.z<=0)continue;const p1=along(Math.max(0,t-.014)),p2=along(Math.min(1,t+.014));const a=Math.atan2(p2.y-p1.y,p2.x-p1.x);ctx.save();ctx.translate(p.x,p.y);ctx.rotate(a);ctx.fillStyle='#fff5aa';ctx.beginPath();ctx.moveTo(10,0);ctx.lineTo(-5,-6);ctx.lineTo(-2,0);ctx.lineTo(-5,6);ctx.closePath();ctx.fill();ctx.restore()}}seq.forEach((q,i)=>{const p=forward(...q);if(p.z<=0)return;ctx.fillStyle='#0b2b39';ctx.strokeStyle='#ffefa2';ctx.lineWidth=3;ctx.beginPath();ctx.arc(p.x,p.y,13,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#fff9d7';ctx.font='bold 14px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String.fromCharCode(65+i),p.x,p.y+1)});ctx.restore()}
function choose(id){selected=id;let p=plants.find(x=>x[0]===id);lat=p[6][0][0];lon=p[6][0][1];Q('focusName').textContent=p[1];Q('focusLatin').textContent=p[2];Q('focusDesc').textContent='代表地点已突出显示；本演示未将示意点位冒充全球自然带GIS面积。';Q('micro').textContent='已聚焦 · '+p[1];Q('statement').textContent='观察'+p[1]+'在全球的典型地点，与纬度、温度和水分条件联系起来。图上的植物点位不等于自然带面积。';document.querySelectorAll('[data-biome]').forEach(b=>b.classList.toggle('active',b.dataset.biome===id));const im=atlas[p[4]];if(im.complete&&im.width){let g=Q('featureArt').getContext('2d');g.clearRect(0,0,260,260);g.drawImage(im,p[5]%3*im.width/3,Math.floor(p[5]/3)*im.height/3,im.width/3,im.height/3,0,0,260,260)}render()}
function setMode(m){current=m;selected='all';Q('legend').hidden=!['temp','rain'].includes(m);Q('probe').hidden=!['temp','rain'].includes(m);Q('routeControls').hidden=!['lat','continental'].includes(m);document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===m));if(m==='temp'||m==='rain'){Q('micro').textContent=m==='temp'?'年平均气温 · 教学示意':'年降水量 · 教学示意';Q('statement').textContent='气候色面为教学概念模型，并非真实观测格网。植被图层可同时显示或隐藏，便于比较水热条件和植被景观。';Q('legendRamp').className='gradient'+(m==='rain'?' rain':'')}else if(m==='lat'){Q('micro').textContent='纬度地带性 · 非洲';Q('statement').textContent='从刚果盆地向撒哈拉方向观察典型植被变化。';lon=19;lat=12}else if(m==='continental'){Q('micro').textContent='干湿度地带性 · 亚欧';Q('statement').textContent='从欧洲西部经中亚草原到亚洲内陆荒漠，观察植被随水分条件变化。';lon=65;lat=45}else{Q('micro').textContent='全球自然带 · 生物地理观察';Q('statement').textContent='选择自然带，观察真实地球影像上代表性地区的植被景观。植物标记不是GIS边界。'}render()}
function populate(){Q('biomeChoices').innerHTML=plants.map(p=>`<button class="biomeBtn" data-biome="${p[0]}"><span class="swatch" style="background:${p[3]}"></span><span><strong>${p[1]}</strong><small>${p[2]}</small></span><span class="chev">↗</span></button>`).join('');document.querySelectorAll('[data-biome]').forEach(b=>b.onclick=()=>choose(b.dataset.biome));document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));Q('toggleGrid').onclick=()=>{grid=!grid;Q('toggleGrid').classList.toggle('active',grid);render()};Q('toggleLabels').onclick=()=>{markers=!markers;Q('toggleLabels').classList.toggle('active',markers);Q('toggleLabels').textContent=markers?'♧ 隐藏植被图层':'♧ 显示植被图层';render()};Q('toggleRotate').onclick=()=>{rot=!rot;Q('toggleRotate').classList.toggle('active',rot)};Q('referenceBtn').onclick=()=>{const panel=Q('referencePanel');panel.hidden=!panel.hidden;document.body.classList.toggle('refCompare',!panel.hidden);Q('referenceBtn').classList.toggle('active',!panel.hidden)};Q('closeRef').onclick=()=>{Q('referencePanel').hidden=true;document.body.classList.remove('refCompare');Q('referenceBtn').classList.remove('active')};Q('reset').onclick=()=>{lon=110;lat=22;setMode('nature')};Q('tripAfrica').onclick=()=>{setMode('lat');const p=[[0,22],[12,22],[25,15]][routeN%3];routeN++;lat=p[0];lon=p[1];Q('stepTitle').textContent=['刚果盆地 · 雨林','苏丹草原带 · 草原','撒哈拉 · 荒漠'][(routeN-1)%3];render()};Q('tripEurasia').onclick=()=>{setMode('continental');const p=[[50,-2],[47,68],[42,102]][routeE%3];routeE++;lat=p[0];lon=p[1];Q('stepTitle').textContent=['欧洲西部 · 温带落叶阔叶林','中亚草原','亚洲内陆 · 温带荒漠'][(routeE-1)%3];render()};Q('probeAfrica').onclick=()=>probe(0,22);Q('probeEurasia').onclick=()=>probe(47,68);can.addEventListener('pointerdown',e=>{drag=true;prevX=e.clientX;prevY=e.clientY;can.setPointerCapture(e.pointerId)});can.addEventListener('pointermove',e=>{if(!drag)return;lon-=.28*(e.clientX-prevX);lat=Math.max(-83,Math.min(83,lat+.28*(e.clientY-prevY)));prevX=e.clientX;prevY=e.clientY;render()});can.addEventListener('pointerup',()=>drag=false);can.addEventListener('wheel',e=>{e.preventDefault();radius=Math.max(160,Math.min(400,radius-e.deltaY*.1));render()},{passive:false});}
async function probe(la,lo){Q('probeResult').textContent='正在查询 NASA POWER…';let u=new URL('https://power.larc.nasa.gov/api/temporal/climatology/point');for(let [k,v] of Object.entries({parameters:'T2M,PRECTOTCORR',community:'AG',longitude:lo,latitude:la,format:'JSON'}))u.searchParams.set(k,v);try{let r=await fetch(u,{signal:AbortSignal.timeout(12000)});let d=(await r.json()).properties.parameter,t=d.T2M.ANN,p=d.PRECTOTCORR.ANN;if(!Number.isFinite(t)||!Number.isFinite(p))throw Error('缺少有效值');Q('probeResult').textContent=`NASA POWER真实查询：气温 ${t.toFixed(1)} °C，年降水约 ${(p*365.25).toFixed(0)} mm`}catch(e){Q('probeResult').textContent='无法联网加载真实数值；色面仍是教学示意。'}}
populate();
document.addEventListener('earth:guide-focus',event=>{
 const cfg=event.detail||{};setMode(cfg.mode||'nature');
 if(cfg.route){const idx=Math.max(0,Math.min(2,Number(cfg.index)||0));const p=(cfg.route==='africa'?[[0,22],[12,22],[25,15]]:[[50,-2],[47,68],[42,102]])[idx];lat=p[0];lon=p[1];Q('stepTitle').textContent='观察点 '+String.fromCharCode(65+idx)+' / 3'}
 else if((cfg.mode||'nature')==='nature'){lon=110;lat=22}
 render();
});window.addEventListener('resize',measure);measure();Q('boot').classList.add('hidden');Q('errorBar').hidden=false;Q('errorBar').textContent='浏览器未启用 WebGL：已切换为可交互的二维纹理球面（支持旋转、经纬网与植物标记）。';setTimeout(()=>Q('errorBar').hidden=true,7000);setInterval(()=>{if(rot&&!drag)lon=(lon-.07+180)%360-180;if(rot&&!drag||current==='lat'||current==='continental')render()},80);

}})();
;

(function(){
'use strict';
const el=id=>document.getElementById(id), wiki='https://zh.wikipedia.org/wiki/%E6%A4%8D%E8%A2%AB';
const rows=[
{id:'intro',name:'认识植被',english:'What is vegetation?',color:'#abd8c5',tag:'概念入门',desc:'植被指某一地区覆盖地表的植物群体整体，而不是某一种植物。研究植被时，需要同时关注植物群落的外貌、结构及其生长环境。',place:'从热带低地到高山坡地，不同环境形成不同的植被面貌。',climate:'温度、降水和光照等共同影响植被；地形、土壤和人类活动同样可能改变分布。',question:'同一种植物出现在两个地点，是否说明两地一定属于同一自然带？为什么？',section:''},
{id:'rain',name:'热带雨林',english:'Tropical rainforest',color:'#76eeb1',tag:'已有球面景观',desc:'典型的常绿阔叶森林，树木层次丰富，林冠郁闭。常见藤本和附生植物，生物多样性较高。',place:'亚马孙盆地、刚果盆地、东南亚湿热低地。',climate:'全年高温多雨，水热条件有利于植物持续生长。',question:'为什么热带雨林不仅“树很多”，而且会形成复杂的垂直层次？',section:'熱帶雨林'},
{id:'dry',name:'热带旱林',english:'Tropical dry forest',color:'#d7bd78',tag:'拓展认识',desc:'季节性干旱较明显的热带森林，不少树木通过旱季落叶降低水分损失，雨季可迅速恢复绿叶。',place:'部分热带季风影响区，以及热带雨林周边季节性干旱地区。',climate:'热量条件较好，但降水季节分配不均，干湿季显著。',question:'全年总降水相近的两个热带地区，为什么植被景观仍可能不同？',section:'熱帶旱林'},
{id:'savanna',name:'热带草原',english:'Tropical savanna',color:'#e8c481',tag:'已有球面景观',desc:'以草本植物为主，局部散生乔木；植被外貌随雨季、旱季发生明显变化。',place:'非洲热带草原、南美部分热带草原和澳大利亚北部。',climate:'全年温暖，但降水有显著季节性；干旱和火干扰可影响植被结构。',question:'从刚果盆地向撒哈拉方向移动，植被为什么会由森林转向草原？',section:'熱帶草原'},
{id:'desert',name:'荒漠植被',english:'Desert vegetation',color:'#e8a776',tag:'已有球面景观',desc:'植被覆盖稀疏，耐旱灌木、短命植物等可适应强烈缺水；不同荒漠的植物组成并不相同。',place:'撒哈拉、阿拉伯半岛、澳大利亚干旱区及亚洲温带内陆荒漠。',climate:'降水稀少，蒸发需求可能较强；荒漠可以出现在不同温度条件下。',question:'为什么热带荒漠与温带荒漠不能简单看作同一气温带？',section:'荒漠'},
{id:'med',name:'亚热带常绿硬叶林',english:'Mediterranean sclerophyll vegetation',color:'#95c9a3',tag:'已有球面景观（概念示意）',desc:'高中地理中的地中海气候典型地带性植被。耐夏季干旱的常绿硬叶乔木和灌木较常见；实际还包括次生灌丛、疏林及受人类活动影响的植被。',place:'地中海沿岸典型区域；类似气候和硬叶植被还见于加利福尼亚、智利中部、南非西南端和澳大利亚西南部。',climate:'夏季炎热干燥、冬季相对温和多雨。硬叶等性状有助于减轻旱季水分胁迫。',question:'西欧温带落叶阔叶林与地中海沿岸常绿硬叶林，为什么不能用同一类植被表示？',section:'地中海灌木林'},
{id:'steppe',name:'温带草原',english:'Temperate grassland',color:'#d7cf8c',tag:'已有球面景观',desc:'以多年生草本为主，林木较少。不同地区草原类型与高度随干湿状况变化。',place:'欧亚大陆中部、北美大平原和南美部分温带草原。',climate:'与温带湿润森林区相比，水分条件通常偏干。',question:'沿亚欧大陆由西向内陆移动，降水变化如何影响森林与草原的交替？',section:'溫帶草原'},
{id:'decid',name:'温带森林',english:'Temperate forest',color:'#addfac',tag:'已有球面景观',desc:'温带湿润地区典型为落叶阔叶林等，部分树木在冷季落叶以适应季节变化。',place:'欧洲部分地区、北美东部以及东亚中纬度湿润地区。',climate:'四季变化明显，具有支持森林生长的水热条件。',question:'为什么温带落叶阔叶林的叶片会呈现明显的季节性变化？',section:'溫帶森林'},
{id:'taiga',name:'北方针叶林',english:'Boreal forest · taiga',color:'#93d8bd',tag:'已有球面景观',desc:'冷温带至亚寒带广布的针叶林，适应寒冷和较短的生长季。',place:'加拿大、阿拉斯加内陆、北欧以及俄罗斯广阔地区。',climate:'冬季漫长寒冷，生长季较短。',question:'从温带森林向高纬度前进，为什么针叶树通常更具竞争优势？',section:'北方針葉林'},
{id:'tundra',name:'苔原',english:'Tundra',color:'#c0e0e8',tag:'已有球面景观',desc:'高纬严寒地区以矮小灌木、苔藓、地衣和草本植物为主，树木难以形成连续森林。',place:'北极地区的欧亚大陆、北美洲及部分高山。',climate:'气温低，生长季短，部分地区存在多年冻土。',question:'为什么苔原并非简单的“没有植物的寒冷荒地”？',section:'苔原'},
{id:'mountain',name:'山地植被',english:'Mountain vegetation',color:'#bbaedb',tag:'连接西天目山',desc:'随海拔高度增加，温度等环境条件发生变化，山地不同高度可能出现不同的植被组合，这与平地的纬度分异存在类比关系。',place:'西天目山及世界各类山地。',climate:'海拔影响气温，也会与坡向、地形、降水及土壤共同决定植被垂直变化。',question:'为什么不能把山地垂直植被带简单理解为纬度自然带的完全缩小版？',section:'山地'}
];
const types=[...new Set(rows.map(r=>r.tag))];let active='intro';let oldFocus=null;
function pick(id){const item=rows.find(r=>r.id===id)||rows[0];active=item.id;el('kbNav').querySelectorAll('.kbItem').forEach(b=>{b.classList.toggle('active',b.dataset.kbid===active);b.setAttribute('aria-current',b.dataset.kbid===active?'true':'false')});
const source=item.section?wiki+'#'+encodeURIComponent(item.section):wiki;
el('kbBody').innerHTML=`<span class="kbPill">${item.tag}</span><h3 class="kbTitle">${item.name}</h3><div class="kbEnglish">${item.english}</div><p class="kbLead">${item.desc}</p><div class="kbFacts"><div class="kbFact"><b>典型分布 · WHERE</b><span>${item.place}</span></div><div class="kbFact"><b>环境因素 · WHY</b><span>${item.climate}</span></div></div><div class="kbQuestion"><b>观察思考 · EXPLORE</b><div>${item.question}</div></div><div class="kbAction"><button type="button" id="kbPrev">← 上一类</button><button type="button" id="kbNext">下一类 →</button><button type="button" id="kbBackToGlobe">返回地球继续观察</button></div><div class="kbFooter">资料整理依据：维基百科《植被》（CC BY-SA 4.0，https://zh.wikipedia.org/wiki/植被），全部主要学习内容已内置，无须跳出网页。本图鉴基于条目相关章节重新整理、简化为高中地理学习卡片，非逐字转载；教学问题为本项目编写。百科知识卡片不作为自然带GIS边界或气候栅格数据来源。<br>百科内容可能更新，知识卡片建议由地理教学团队复核后用于正式课堂。</div>`;
el('kbBackToGlobe').onclick=close; const at=rows.findIndex(r=>r.id===item.id);el('kbPrev').onclick=()=>pick(rows[(at+rows.length-1)%rows.length].id);el('kbNext').onclick=()=>pick(rows[(at+1)%rows.length].id);
}
function open(id='intro'){if(!el('knowledgeDialog'))return;oldFocus=document.activeElement;el('knowledgeDialog').hidden=false;pick(id);el('kbClose').focus()}
function close(){el('knowledgeDialog').hidden=true;if(oldFocus?.focus)oldFocus.focus()}
function init(){const openBtn=el('knowledgeOpen'),dlg=el('knowledgeDialog');if(!openBtn||!dlg)return;el('kbNav').innerHTML=rows.map((r,i)=>`<button type="button" class="kbItem" data-kbid="${r.id}"><i style="background:${r.color}"></i><span>${r.name}<small>${r.tag==='拓展认识'?'课外拓展':r.tag==='连接西天目山'?'天目山关联':r.tag==='概念入门'?'基本概念':'地球图鉴对应'}</small></span></button>`).join('');el('kbNav').addEventListener('click',e=>{const btn=e.target.closest('[data-kbid]');if(btn)pick(btn.dataset.kbid)});
openBtn.addEventListener('click',()=>open('intro'));el('kbClose').addEventListener('click',close);dlg.addEventListener('click',e=>{if(e.target===dlg)close()});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dlg.hidden)close()});
// 与现有九类自然带保持联动：点击右侧类别后可一键打开对应知识卡
const side=el('biomeChoices');if(side){side.addEventListener('click',e=>{const btn=e.target.closest('[data-biome]');if(!btn)return;const id=btn.getAttribute('data-biome');const match=rows.find(r=>r.id===id);const detail=el('focusDesc');if(match&&detail){const old=el('kbContextButton');if(old)old.remove();const b=document.createElement('button');b.id='kbContextButton';b.textContent='▤ 查看'+match.name+'知识卡';b.style.cssText='display:block;margin-top:11px;padding:6px 9px;border:1px solid #b5dfc56c;border-radius:7px;color:#d9f8e1;font-size:11px;background:#a6deb415';b.onclick=()=>open(id);detail.parentElement.appendChild(b)}})}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

;

(function(){
'use strict';
const G=id=>document.getElementById(id);
const steps=[
{unit:'引入 · 从山地到全球',title:'从西天目山出发',desc:'在西天目山，我们已经认识到：随着海拔升高，自然环境发生变化，植被也可能依次更替。现在，把视野放大到整个地球。',prompt:'探究任务：在没有山地海拔差异的地区，植被还会呈现空间变化吗？',next:'观察全球植被',mode:'nature'},
{unit:'第一步 · 全球观察',title:'同一颗星球，不同的植被',desc:'转动地球，观察赤道附近、北半球中纬度和高纬度的植被景观标记。注意：它们是代表地点，而不是植被面积图。',prompt:'先观察不同地区的景观：热带雨林、草原、荒漠、针叶林似乎并非随机出现。它们的空间位置有什么共同点？',next:'提出空间假设',mode:'nature'},
{unit:'第二步 · 提出假设',title:'除了海拔，沿什么方向？',desc:'把山地垂直地带性作为参照。请大胆预测，全球陆地上的植被还可能沿哪些方向发生有规律的更替？',prompt:'选择你准备调查的两种空间方向。',options:['只沿地球自转方向变化','沿南北纬度方向，以及中纬度地区由沿海向内陆方向','只随国界和行政区划变化'],correct:1,why:'接下来我们要用真实地理位置上的代表景观，分别检验这两种空间方向，而不是直接记忆结论。',next:'检验第一条路线',mode:'nature'},
{unit:'探究一 · 非洲南北方向',title:'观察点 A · 赤道附近',desc:'看向非洲刚果盆地。这里位于赤道附近，典型景观是高大茂密的热带雨林。',prompt:'观察森林的树冠和层次。若继续向北走，植被会始终保持如此茂密吗？先形成猜想。',next:'前往观察点 B',mode:'lat',route:'africa',index:0},
{unit:'探究一 · 非洲南北方向',title:'观察点 B · 热带草原',desc:'从刚果盆地向北，来到苏丹草原带。典型景观由密林转向以草本为主、散生乔木的热带草原。',prompt:'对比观察点 A：树木的连续性与密度发生了什么变化？这可能与水分的年内分配有关吗？',next:'前往观察点 C',mode:'lat',route:'africa',index:1},
{unit:'探究一 · 非洲南北方向',title:'观察点 C · 撒哈拉',desc:'继续向北，抵达撒哈拉地区。这里植被稀疏，呈现干旱荒漠景观。',prompt:'请在脑中串联三站：雨林 → 草原 → 荒漠。思考：这条路线从赤道向北，哪些环境条件发生了变化？',next:'寻找气候证据',mode:'lat',route:'africa',index:2},
{unit:'探究一 · 对照气候证据',title:'热量和水分，谁在起作用？',desc:'切换到全球气温图层，对照非洲不同纬度的温度背景。图中的连续色面是教学概念示意，尚非实测栅格；不要据此读取具体数值。',prompt:'纬度影响太阳辐射和热量条件；但刚果—撒哈拉的雨林、草原、荒漠差异还与降水及其季节变化密切相关。单凭气温能解释全部植被变化吗？',next:'归纳第一条规律',mode:'temp'},
{unit:'探究一 · 规律归纳',title:'为什么会出现南北更替？',desc:'回忆非洲三站的植被变化，以及气温和降水共同作用的地理事实。',prompt:'下面哪种解释更科学？',options:['所有同纬度地区一定拥有相同植被','随纬度变化，热量条件存在系统差异，水分也参与作用，因此自然带在一些地区表现为南北更替','自然带只取决于植物种子的传播方向'],correct:1,why:'第一条规律：从赤道向两极的地域分异，以热量差异为重要基础，同时受到水分、大气环流、洋流和地形等影响。自然带不形成全球完全规则的纬线圆环。',next:'检验第二条路线',mode:'lat'},
{unit:'探究二 · 亚欧沿海—内陆',title:'观察点 A · 欧洲西部（大西洋沿岸）',desc:'来到西欧中纬度的温带海洋性气候区，典型潜在自然植被包括温带落叶阔叶林。注意：欧洲南部地中海沿岸属于不同的气候—植被类型，其典型地带性植被是亚热带常绿硬叶林。',prompt:'同在中纬度，如果从海岸向大陆内部前进，植被会发生什么变化？',next:'前往观察点 B',mode:'continental',route:'eurasia',index:0},
{unit:'探究二 · 亚欧沿海—内陆',title:'观察点 B · 中亚草原',desc:'向亚欧大陆腹地前进，来到中亚草原地区，典型植被以草本为主。',prompt:'与欧洲西部相比，连续森林为何减少？海洋水汽输送距离是否可能发生变化？',next:'前往观察点 C',mode:'continental',route:'eurasia',index:1},
{unit:'探究二 · 亚欧沿海—内陆',title:'观察点 C · 内陆荒漠',desc:'继续进入亚洲内陆干旱区，观察温带荒漠景观。这里与撒哈拉等热带、副热带荒漠有不同的温度和季节特征。',prompt:'串联森林 → 草原 → 荒漠。这个典型序列沿哪一方向展开？与刚才非洲的南北路线有何不同？',next:'查看降水证据',mode:'continental',route:'eurasia',index:2},
{unit:'探究二 · 对照气候证据',title:'降水如何影响植被？',desc:'切换全球降水图层，观察亚欧大陆中纬度的水分空间差异。连续色面仍为教学示意，不代表实测栅格。可将植被景观叠加在气候背景上比较。',prompt:'尝试解释：距海远近、盛行风和地形屏障如何共同影响水汽输送与降水？注意这种变化不是全球所有大陆都遵循的简单直线。',next:'归纳第二条规律',mode:'rain'},
{unit:'探究二 · 规律归纳',title:'为什么会出现沿海—内陆更替？',desc:'回忆西欧温带海洋性气候区—中亚草原—亚洲内陆温带荒漠的典型序列。地中海沿岸的常绿硬叶林不属于这条代表性路线。',prompt:'哪一项最能概括这类地域分异？',options:['自然带由沿海向内陆更替，水分差异通常是重要基础，但也受环流、地形等共同影响','沿海到内陆变化只由海拔决定','每条经线上的自然带完全相同'],correct:0,why:'第二条规律：从沿海向内陆的地域分异，以水分条件的空间差异为重要基础，在亚欧大陆中纬度等典型区域较为突出。',next:'完成综合判断',mode:'continental'},
{unit:'综合迁移 · 回到西天目山',title:'三种地域分异如何联系？',desc:'把两条全球路线与西天目山的垂直植被变化联系起来。三者都体现环境条件变化与植被分异之间的联系，但尺度和主导条件不同。',prompt:'选择最合理的一项：',options:['垂直、纬度和沿海—内陆分异是完全相同的过程','山地垂直分异与海拔相关；纬度分异以热量为重要基础；沿海—内陆分异以水分为重要基础，但自然带实际分布受多因素共同影响','只要知道气温，就能确定全球每一块陆地的植被类型'],correct:1,why:'探究完成。我们从西天目山出发，通过两条区域路线提出假设、寻找植被证据、结合气候条件并归纳规律。现在可以解锁完整的全球自由探索功能。',next:'解锁自由探索 ✦',mode:'nature'},
{unit:'恭喜完成 · 探究成果',title:'你已找到两条新规律',desc:'非洲南北路线揭示了从赤道向两极的地域分异；亚欧中纬度路线展示了从沿海向内陆的地域分异。与山地垂直地带性一起，构成认识植被空间变化的不同视角。',prompt:'点击“解锁自由探索”，进入原有的自由交互界面，继续查看全球植被、气温降水、知识图鉴和探究路线。',next:'解锁自由探索 ✦',mode:'nature',finish:true}
];
let step=0,answered=false,chosen=-1,visualOn=true;
const storage={get(k){try{return sessionStorage.getItem(window.geovoyaRecordKey(k))}catch(e){return null}},set(k,v){try{sessionStorage.setItem(window.geovoyaRecordKey(k),v)}catch(e){}},remove(k){try{sessionStorage.removeItem(window.geovoyaRecordKey(k))}catch(e){}}};
// 工程上独立于 WebGL/后备渲染，使用已有的控件事件切换场景。
function press(selector){const el=document.querySelector(selector);if(el)el.click()}
function activate(s){if(!s)return;document.dispatchEvent(new CustomEvent('earth:guide-focus',{detail:{mode:s.mode,route:s.route||null,index:s.index??0}}))}
function show(){const s=steps[step];answered=false;chosen=-1;G('guideFill').style.width=(step/(steps.length-1)*100).toFixed(1)+'%';G('guideNumber').textContent=String(step+1).padStart(2,'0')+' / '+steps.length+' · '+s.unit;G('guideTitle').textContent=s.title;G('guideDesc').textContent=s.desc;G('guidePrompt').textContent=s.prompt;
G('guideFeedback').textContent='';G('guideFeedback').className='guideFeedback';G('guideNext').textContent=s.next;G('guideNext').disabled=!!s.options;G('guideBack').disabled=step===0;
const opts=G('guideOpts');opts.innerHTML='';if(s.options)s.options.forEach((label,i)=>{const b=document.createElement('button');b.className='guideOption';b.type='button';b.textContent=String.fromCharCode(65+i)+' · '+label;b.onclick=()=>{chosen=i;answered=i===s.correct;Array.from(opts.children).forEach((node,k)=>node.className='guideOption'+(k===i?(answered?' chosen':' wrong'):''));G('guideFeedback').className='guideFeedback'+(answered?'':' bad');G('guideFeedback').textContent=answered?'✓ '+s.why:'这项解释还不够准确。请再比较观察到的植被与水热条件，然后重新选择。';G('guideNext').disabled=!answered};opts.appendChild(b)});
activate(s);
}
function unlock(showTour=true){document.body.classList.remove('guided');G('learningGuide').hidden=true;G('guideStepBadge').style.display='none';G('guideToggle').hidden=true;storage.set('earthStudyUnlocked','yes');press('[data-mode="nature"]');document.dispatchEvent(new Event('earth:unlocked'));setTimeout(()=>{if(showTour&&window.startFreeTour)window.startFreeTour()},350);const dock=document.querySelector('.dock');if(dock){dock.style.outline='1px solid #a8e7c66b';setTimeout(()=>dock.style.outline='',4500)};const btn=document.createElement('button');btn.id='replayLearning';btn.textContent='↺ 重新进行引导探究';btn.title='重新体验两个方向的地域分异问题链';btn.onclick=()=>{storage.remove('earthStudyUnlocked');btn.remove();step=0;start()};document.querySelector('.headerActions').appendChild(btn)}
function start(){G('guideToggle').hidden=false;document.body.classList.add('guided');G('learningGuide').hidden=false;G('guideStepBadge').style.display='';const replay=G('replayLearning');if(replay)replay.remove();step=0;show()}
G('guideNext').onclick=()=>{if(steps[step].options&&!answered)return;if(steps[step].finish){unlock();return}step++;show()};
G('guideBack').onclick=()=>{if(step>0){step--;show()}};
G('guideRestore').onclick=()=>{activate(steps[step]);G('guideRestore').textContent='✓ 已返回本步视角';setTimeout(()=>{const b=G('guideRestore');if(b)b.textContent='↺ 返回本步视角'},1100)};
G('guideToggle').onclick=()=>{press('#toggleLabels');visualOn=!visualOn;G('guideToggle').textContent=visualOn?'♧ 隐藏景观':'♧ 显示景观'};
// 延迟至既有代码注册事件后启动。
function initGuide(){if(G('learningGuide').dataset.started)return;G('learningGuide').dataset.started='yes';if(storage.get('earthStudyUnlocked')==='yes'){unlock(false)}else start()} if(document.readyState==='complete')setTimeout(initGuide,0);else window.addEventListener('load',initGuide,{once:true});
})();

;

(function(){'use strict';
const get=id=>document.getElementById(id),panel=get('referencePanel'),map=get('mapLightbox');
const img=get('referencePanel').querySelector('img');
const big=get('mapBig');big.src=img.src;
let mapScale=1,mapX=0,mapY=0,panning=false,mouseX=0,mouseY=0;
const applyMap=()=>{big.style.transform=`translate(${mapX}px, ${mapY}px) scale(${mapScale})`};
function zoomMap(delta){mapScale=Math.max(.7,Math.min(5,mapScale+delta));applyMap()}
function openMap(){map.hidden=false;mapScale=1;mapX=mapY=0;applyMap();get('mapLightClose').focus()}
function closeMap(){map.hidden=true}
get('mapZoomBtn').onclick=openMap;get('mapZoomLink').onclick=openMap;get('mapLightClose').onclick=closeMap;
get('mapPlus').onclick=()=>zoomMap(.3);get('mapMinus').onclick=()=>zoomMap(-.3);get('mapReset').onclick=()=>{mapScale=1;mapX=mapY=0;applyMap()};
get('mapPan').addEventListener('pointerdown',e=>{panning=true;mouseX=e.clientX;mouseY=e.clientY;get('mapPan').setPointerCapture(e.pointerId)});
get('mapPan').addEventListener('pointermove',e=>{if(!panning)return;mapX+=e.clientX-mouseX;mapY+=e.clientY-mouseY;mouseX=e.clientX;mouseY=e.clientY;applyMap()});
get('mapPan').addEventListener('pointerup',()=>panning=false);get('mapPan').addEventListener('pointercancel',()=>panning=false);
get('mapPan').addEventListener('wheel',e=>{e.preventDefault();zoomMap(e.deltaY<0?.18:-.18)},{passive:false});
// Guided feature walk-through after learning completion. It is optional, replayable, and never blocks basic controls after dismissal.
const entries=[
{sel:'.dock',title:'你已解锁自由探索',text:'刚才你沿两条路线发现了全球植被的地域分异。现在可以自由选择自然带、重新观察路线，也可以切换气温与降水进行对照。'},
{sel:'#ecoEntry',title:'全球生态区与图例',text:'左侧是可交互的生态区地图。点击地图右上方「放大地图」可全屏查看；看完可点地图右上角 × 收起，再用顶部「生态区地图」重新展开。首次读取GIS数据需要联网。'},
{sel:'#biomeChoices',title:'世界自然带图鉴',text:'右侧可选择雨林、草原、荒漠、针叶林等景观，并观察地球上的典型地点。注意：植物标记不是自然带面积边界。'},
{sel:'[data-mode="temp"]',title:'气温与降水对照',text:'底部可以分别切换「全球气温」和「全球降水」；再使用右上角植被图层开关，在气候背景上观察典型景观。当前连续气候色面仅为教学示意。'},
{sel:'#knowledgeOpen',title:'植被知识图鉴',text:'点击「植被知识图鉴」，阅读特征、分布、影响因素与引导问题，进一步解释你在地球上看到的差异。'},
{sel:'#toggleLabels',title:'让观察更清晰',text:'右上角可显示或隐藏植物景观标记；经纬网、自转和初始视角按钮也都可以自由操作。需要时还可以再次点击「功能导览」。'}
];
let idx=0,focus=null,active=false;
const tour=get('freeTour');function clearFocus(){if(focus){focus.classList.remove('tourFocus');focus=null}}
function tourStep(){clearFocus();const t=entries[idx];get('tourCount').textContent=String(idx+1).padStart(2,'0')+' / '+String(entries.length).padStart(2,'0');get('tourTitle').textContent=t.title;get('tourDesc').textContent=t.text;get('tourBack').disabled=idx===0;get('tourNext').textContent=idx===entries.length-1?'开始自由探索 ✓':'下一步 →';focus=document.querySelector(t.sel);if(focus){focus.classList.add('tourFocus');const r=focus.getBoundingClientRect(),card=get('tourCard');let px=r.left+r.width/2,py=r.bottom+18;if(py+255>innerHeight)py=Math.max(95,r.top-265);px=Math.min(Math.max(12,px-180),innerWidth-380);card.style.left=Math.max(12,px)+'px';card.style.top=Math.max(70,py)+'px';card.style.right='auto';card.style.bottom='auto';if(innerWidth<650){card.style.left='10px';card.style.top='auto';card.style.bottom='135px'}}}
function stop(){clearFocus();tour.hidden=true;active=false;try{sessionStorage.setItem(window.geovoyaRecordKey('earthTourSeen'),'yes')}catch(e){}}
function start(){if(document.body.classList.contains('guided'))return;closeMap();if(!panel.hidden&&idx===0){}idx=0;active=true;tour.hidden=false;tourStep()}
window.startFreeTour=start;
get('tourOpen').addEventListener('click',start);
get('tourSkip').onclick=stop;get('tourBack').onclick=()=>{idx=Math.max(0,idx-1);tourStep()};get('tourNext').onclick=()=>{if(idx===entries.length-1){stop();return}idx++;tourStep()};
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!map.hidden)closeMap();else if(active)stop()}});
})();

;

(()=>{
'use strict';
const el=id=>document.getElementById(id);
const names=[
 ['Boreal Forests/Taiga','北方针叶林','#9e70db'],
 ['Deserts & Xeric Shrublands','荒漠与旱生灌丛','#dcac70'],
 ['Flooded Grasslands & Savannas','洪泛草原与稀树草原','#78b9cd'],
 ['Mangroves','红树林','#e87ab0'],
 ['Mediterranean Forests, Woodlands & Scrub','地中海森林与灌丛','#da745e'],
 ['Montane Grasslands & Shrublands','山地草原与灌丛','#b89176'],
 ['Temperate Broadleaf & Mixed Forests','温带阔叶与混交林','#65bb72'],
 ['Temperate Conifer Forests','温带针叶林','#358b6f'],
 ['Temperate Grasslands, Savannas & Shrublands','温带草原与灌丛','#e2cb70'],
 ['Tropical & Subtropical Coniferous Forests','热带及亚热带针叶林','#6ba5a2'],
 ['Tropical & Subtropical Dry Broadleaf Forests','热带及亚热带干旱阔叶林','#98be64'],
 ['Tropical & Subtropical Grasslands, Savannas & Shrublands','热带及亚热带草原与稀树草原','#e6a64c'],
 ['Tropical & Subtropical Moist Broadleaf Forests','热带及亚热带湿润阔叶林','#2b986c'],
 ['Tundra','苔原','#a6cddb'],
 ['N/A','冰雪与岩石','#dfe4e1']
];
const url='https://services.arcgis.com/P3ePLMYs2RVChkJx/arcgis/rest/services/Resolve_Ecoregions/FeatureServer/0/query';
const category=new Map(names.map(x=>[x[0],x]));
let features=[],chosen=new Set(),loading=null,svg=null,scale=1,panX=0,panY=0,down=null;
function state(t){el('ecoState').textContent=t}
const NS='http://www.w3.org/2000/svg';
function makeSVG(tag,attrs={}){const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e}
function normalize(data){if(data.type==='FeatureCollection'&&data.features){return data.features.map(f=>({name:f.properties?.BIOME_NAME||f.properties?.biome_name||f.properties?.Biome_Name||'',eco:f.properties?.ECO_NAME||'',geometry:f.geometry})).filter(f=>f.geometry)}
if(data.features&&data.features[0]?.geometry?.rings){return data.features.map(f=>({name:f.attributes?.BIOME_NAME||'',eco:f.attributes?.ECO_NAME||'',geometry:{type:'Polygon',coordinates:f.geometry.rings}}))}throw Error('GIS服务未返回有效空间数据')}
function project(point){return [((point[0]+180)/360*1200),((90-point[1])/180*600)]}
function pathFor(geo){const polygons=geo.type==='MultiPolygon'?geo.coordinates:geo.type==='Polygon'?[geo.coordinates]:[];let out='';for(const polygon of polygons){for(const ring of polygon){if(!ring||ring.length<3)continue;let last=null,begin=true;for(const xy of ring){const p=project(xy);if(last&&Math.abs(p[0]-last[0])>600){out+='Z ';begin=true}out+=(begin?'M':'L')+p[0].toFixed(1)+' '+p[1].toFixed(1)+' ';begin=false;last=p}out+='Z '}}return out}
function render(){const host=el('ecoCanvasHost');if(!host)return;host.replaceChildren();svg=makeSVG('svg',{viewBox:'0 0 1200 600',role:'img','aria-label':'RESOLVE 2017 全球生态区真实多边形分布图'});
const sea=makeSVG('rect',{width:1200,height:600,fill:'#10374b'});svg.append(sea);
const g=makeSVG('g',{id:'ecoGeo'});svg.append(g);
for(const f of features){const row=category.get(f.name)||['','未分类','#9caaa8'];const path=makeSVG('path',{d:f.path,fill:row[2],stroke:'rgba(4,18,28,0.2)','stroke-width':'0.45','fill-rule':'evenodd',opacity:chosen.size&&!chosen.has(f.name)?'.075':'.96'});path.style.cursor='pointer';path.setAttribute('data-name',f.name);const title=makeSVG('title');title.textContent=(row[1]||f.name)+(f.eco?' · '+f.eco:'');path.append(title);path.addEventListener('click',e=>{e.stopPropagation();select(f.name)});g.append(path)}
for(const lat of [-60,-30,0,30,60]){const y=(90-lat)/180*600;const l=makeSVG('line',{x1:0,x2:1200,y1:y,y2:y,stroke:'#b3dfec','stroke-width':'.65',opacity:'.22','pointer-events':'none'});svg.append(l)}
svg.addEventListener('pointerdown',e=>{e.stopPropagation();if(e.button!==0)return;down={x:e.clientX,y:e.clientY,px:panX,py:panY};svg.setPointerCapture(e.pointerId)});
svg.addEventListener('pointermove',e=>{e.stopPropagation();if(!down)return;const w=svg.getBoundingClientRect().width,h=svg.getBoundingClientRect().height;panX=down.px+(e.clientX-down.x)*1200/w/scale;panY=down.py+(e.clientY-down.y)*600/h/scale;applyView()});
svg.addEventListener('pointerup',()=>down=null);
svg.addEventListener('wheel',e=>{e.preventDefault();scale=Math.max(1,Math.min(9,scale*(e.deltaY<0?1.18:.84)));applyView()},{passive:false});
host.append(svg);applyView();legend()}
function applyView(){if(!svg)return;const w=1200/scale,h=600/scale,centerX=600-panX,centerY=300-panY;const x=Math.max(0,Math.min(1200-w,centerX-w/2));const y=Math.max(0,Math.min(600-h,centerY-h/2));svg.setAttribute('viewBox',[x,y,w,h].join(' '))}
function legend(){const root=el('ecoLegend');root.replaceChildren();for(const [en,zh,color] of names){if(en==='N/A'&&!features.some(f=>f.name==='N/A'))continue;const b=document.createElement('button');b.type='button';b.className=chosen.has(en)?'chosen':'';b.title=en;b.setAttribute('aria-pressed',String(chosen.has(en)));const chip=document.createElement('span');chip.className='ecoChip';chip.style.background=color;const txt=document.createElement('span');txt.textContent=zh;b.append(chip,txt);b.onclick=()=>select(en);root.append(b)}}
function select(name){
if(!name)chosen.clear();
else if(chosen.has(name))chosen.delete(name);
else chosen.add(name);
const selected=[...chosen].map(x=>category.get(x)?.[1]||x);
state(selected.length?`已叠加高亮 ${selected.length} 类：${selected.join('、')}。再次点击任一图例可取消该类。`:`已加载 ${features.length} 个生态区要素；当前显示全部类别。点击图例可多选叠加高亮。`);
// 只更新现有SVG路径的透明度，不重建地图，保持缩放和平移位置。
if(svg){svg.querySelectorAll('#ecoGeo path').forEach(p=>{p.setAttribute('opacity',chosen.size&&!chosen.has(p.getAttribute('data-name'))?'.075':'.96')})}
legend();
}
async function getData(force=false){if(features.length&&!force)return;if(loading)return loading;loading=(async()=>{state('正在读取 RESOLVE 2017 全球真实生态区边界…');try{const q=new URL(url);for(const [k,v] of Object.entries({where:'1=1',outFields:'BIOME_NAME,ECO_NAME',returnGeometry:'true',outSR:'4326',geometryPrecision:'2',maxAllowableOffset:'0.15',f:'geojson'}))q.searchParams.set(k,v);
let r=await fetch(q.href,{signal:AbortSignal.timeout(45000)});if(!r.ok)throw Error('HTTP '+r.status);const data=await r.json();if(data.error)throw Error(data.error.message||'GIS API error');const items=normalize(data);if(items.length<50)throw Error('返回空间要素不足，请检查服务是否分页');features=items.map(f=>({...f,path:pathFor(f.geometry)})).filter(f=>f.path&&category.has(f.name));if(features.length<50)throw Error('字段 BIOME_NAME 未匹配，无法正确分类');scale=1;panX=panY=0;render();state('已加载 '+features.length+' 个真实生态区要素；点击图例可多选叠加高亮。')}catch(e){state('未能读取真实GIS：'+e.message+'。请联网后点击“重新读取”。此处不会显示假地图。');console.warn('RESOLVE load:',e)}})();try{await loading}finally{loading=null}}
function relocate(full){const host=el('ecoCanvasHost');(full?el('ecoFullHost'):el('ecoMiniHost')).append(host);(full?el('ecoFullLegendSlot'):el('ecoLegendDock')).append(el('ecoLegend'));scale=1;panX=panY=0;applyView()}
legend();
const oldOpen=el('referenceBtn').onclick;
el('referenceBtn').onclick=()=>{oldOpen?.();if(!el('referencePanel').hidden)getData()};
el('mapZoomBtn').onclick=()=>{el('mapLightbox').hidden=false;relocate(true);el('mapLightClose').focus();getData()};
el('mapZoomLink').onclick=el('mapZoomBtn').onclick;
el('mapLightClose').onclick=()=>{el('mapLightbox').hidden=true;relocate(false)};
el('ecoClear').onclick=()=>select('');el('ecoRetry').onclick=()=>{features=[];chosen.clear();getData(true)};
el('mapPlus').onclick=()=>{scale=Math.min(9,scale*1.35);applyView()};el('mapMinus').onclick=()=>{scale=Math.max(1,scale/1.35);applyView()};// 还原同时恢复全图范围与全部生物群系；此前仅重置缩放，筛选仍保留，视觉上像没有反应。
el('mapReset').onclick=()=>{
  scale=1;panX=0;panY=0;
  chosen.clear();
  applyView();
  if(svg){svg.querySelectorAll('#ecoGeo path').forEach(p=>p.setAttribute('opacity','.96'));}
  legend();
  state(`已还原全球地图：显示全部 ${features.length} 个生态区，已清除全部高亮筛选。`);
};
el('mapPan').onpointerdown=null;
// Keep color legend separate from the spatial dataset; no screen-capture widgets.
})();

;

(function(){'use strict';
const panel=document.getElementById('referencePanel');
const toggle=document.getElementById('referenceBtn');
const entry=document.getElementById('ecoEntry');
const close=document.getElementById('closeRef');
if(!panel||!toggle||!entry||!close)return;
function unlocked(){try{return sessionStorage.getItem(window.geovoyaRecordKey('earthStudyUnlocked'))==='yes'&&!document.body.classList.contains('guided')}catch(e){return !document.body.classList.contains('guided')}}
function setPanel(open){
  const value=!!open&&unlocked();
  panel.hidden=!value;
  document.body.classList.toggle('refCompare',value);
  toggle.classList.toggle('active',value);
  toggle.setAttribute('aria-expanded',String(value));
  toggle.setAttribute('aria-pressed',String(value));
  entry.setAttribute('aria-expanded',String(value));
}
function sync(){entry.hidden=!unlocked();if(!unlocked())setPanel(false)}
// 覆盖旧版按钮处理器，避免多个脚本同时控制同一面板。
const gisOpenHandler=toggle.onclick;
toggle.onclick=()=>{
 if(!unlocked())return;
 // Preserve GIS loader installed by the data module: load only on explicit open.
 if(typeof gisOpenHandler==='function')gisOpenHandler();
 else setPanel(panel.hidden);
 const opened=!panel.hidden;
 toggle.setAttribute('aria-expanded',String(opened));
 toggle.setAttribute('aria-pressed',String(opened));
 entry.setAttribute('aria-expanded',String(opened));
};
close.onclick=()=>setPanel(false);
entry.onclick=()=>{if(unlocked())toggle.click()};
const expand=document.getElementById('ecoExpand');
if(expand)expand.onclick=e=>{e.stopPropagation();document.getElementById('mapZoomBtn')?.click()};
document.addEventListener('earth:unlocked',()=>{entry.hidden=false;setPanel(false)});
document.getElementById('replayLearning')?.addEventListener('click',()=>{entry.hidden=true;setPanel(false)});
// 仅在真实阶段转换时同步，禁止 MutationObserver 循环触发 classList 修改。
setPanel(false);sync();
window.addEventListener('load',()=>{sync();setPanel(false)},{once:true});
// 引导开始/重新开始时，在按钮事件后同步即可，不做逐帧轮询。
document.addEventListener('click',e=>{if(e.target.closest?.('#replayLearning')){entry.hidden=true;setPanel(false)}},true);
})();

;

(function(){'use strict';
const byId=id=>document.getElementById(id);
const popup=byId('mapLightbox'),host=byId('ecoCanvasHost'),legend=byId('ecoLegend');
const small=byId('ecoMiniHost'),dock=byId('ecoLegendDock');
const full=byId('ecoFullHost'),fullLegend=byId('ecoFullLegendSlot');
if(!popup||!host||!legend||!small||!full)return;
function expand(){
  popup.hidden=false;
  full.appendChild(host);
  fullLegend.appendChild(legend);
  popup.setAttribute('aria-hidden','false');
  document.body.classList.add('ecoZoomOpen');
  byId('mapLightClose')?.focus({preventScroll:true});
}
function collapse(){
  popup.hidden=true;
  small.appendChild(host);
  dock.appendChild(legend);
  popup.setAttribute('aria-hidden','true');
  document.body.classList.remove('ecoZoomOpen');
}
// 捕获阶段统一处理，避免旧版 click 事件把大图立即关闭或重新挂载。
document.addEventListener('click',function(e){
 const trigger=e.target.closest?.('#ecoExpand,#mapZoomBtn,#mapZoomLink');
 if(trigger){e.preventDefault();e.stopImmediatePropagation();expand();return}
 if(e.target.closest?.('#mapLightClose')){e.preventDefault();e.stopImmediatePropagation();collapse()}
},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!popup.hidden)collapse()});
})();
