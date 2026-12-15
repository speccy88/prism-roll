import * as THREE from 'three/webgpu';
const $=id=>document.getElementById(id),stage=$('stage');
const music=new Audio('./floating-cities.mp3')
music.loop=true;music.preload='metadata'
let gain,source
function soundtrack(){
 if(muted||document.hidden||mode==='paused'||mode==='loading'){music.pause();return}
 if(!audioCtx)return
 try{
 if(!source){source=audioCtx.createMediaElementSource(music);gain=audioCtx.createGain();gain.gain.value=0;source.connect(gain).connect(audioCtx.destination)}
 gain.gain.setTargetAtTime(mode==='playing'?.34:.21,audioCtx.currentTime,.4)
 }catch{music.volume=.32}
 if(music.paused)music.play().catch(()=>{})
}
document.addEventListener('visibilitychange',soundtrack)
let levelIdx=0,lives=5,score=0,remaining=60,mode='loading',fall=0,vel=new THREE.Vector2(),pos=new THREE.Vector2(),checkpoint=new THREE.Vector2(),keys=new Set(),joy=new THREE.Vector2(),braking=false,toastTime=0,selected=0,maxUnlocked=0,audioCtx,muted=false;
function themeCSS(c){return '#'+new THREE.Color(c).getHexString()}
const records=await (await fetch('./courses.json')).json()
const names=['Anneaux d’or','Lune de nacre','Éclipse volcanique','Tempête violette','Lune de glace','Océan turquoise','Galaxie barrée','Lunes de jade','Marbre rose','Aurore bleue','Planètes doubles','Dunes orangées','Anneaux de glace','Orages rouges','Cyclone vert','Galaxie spirale','Trois lunes','Soleil naissant','Piliers de gaz','Trou noir']
const themes=names.map((title,i)=>({title,time:60,color:['#44f6ee','#be95ff','#ffad62','#61d9ff','#ff83ca','#92ffbe'][i%6]}))
const pathOf=pts=>{const p=new Path2D();pts.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y));p.closePath();return p}
const hitCtx=document.createElement('canvas').getContext('2d')
for(const l of records){
 l.track=new Path2D();for(const r of l.rings)l.track.addPath(pathOf(r))
 for(const t of l.tiles)t.region=pathOf(t.poly)
 const xs=l.rings[0].map(p=>p[0]),ys=l.rings[0].map(p=>p[1])
 l.cx=(Math.min(...xs)+Math.max(...xs))/2;l.cy=(Math.min(...ys)+Math.max(...ys))/2
 l.w=Math.max(...xs)-Math.min(...xs)+64;l.h=Math.max(...ys)-Math.min(...ys)+82
}
let current,clock31=0,fx=null,fallbackCanvas,scale=1,centerY,board,texture,markers=[],last=0,acc=0,anim=0,hudC=0
const renderer=new THREE.WebGPURenderer({antialias:true,alpha:true}),scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-400,400,300,-300,.1,3000)
renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(2,devicePixelRatio));stage.prepend(renderer.domElement)
camera.position.z=1200
import {gyro as ball,roll,paint as paintGyro,face} from './gyro.js'
const shadow=new THREE.Mesh(new THREE.CircleGeometry(12,32),new THREE.MeshBasicMaterial({color:0x04091a,transparent:true,opacity:.66}));shadow.scale.y=.48
const light=new THREE.DirectionalLight(0xffffff,3.7);light.position.set(-4,7,5)
scene.add(ball,shadow,new THREE.HemisphereLight(0xcfffff,0x373186,1.9),light)
// Bake the deck finish in track coordinates once, shared by Canvas and GPU.
function panels(ctx,t,color,index){
 const [a,b,,c]=t.poly
 if(t.poly.length!==4)return
 const u=[b[0]-a[0],b[1]-a[1]],v=[c[0]-a[0],c[1]-a[1]]
 const nx=Math.max(1,Math.round(Math.abs(u[0])/32)),ny=Math.max(1,Math.round(Math.abs(v[0])/32))
 ctx.save();ctx.clip(t.region);ctx.transform(u[0]/nx,u[1]/nx,v[0]/ny,v[1]/ny,...a)
 const bevel=new Path2D('M.085 .023 H.915 L.977 .085 V.915 L.915 .977 H.085 L.023 .915 V.085 Z')
 const lip=new Path2D('M.024 .9 V.085 L.085 .024 H.915')
 const shine=ctx.createLinearGradient(0,0,1,1)
 shine.addColorStop(0,'#d4faff32');shine.addColorStop(.38,'#99d8ff0a');shine.addColorStop(.4,'#060a2414');shine.addColorStop(1,'#02051b59')
 for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
 ctx.save();ctx.translate(i,j)
 const seed=(index*17+i*7+j*13)%11
 ctx.fillStyle=seed%2?'#07162c29':'#cbffff0a';ctx.fill(bevel)
 ctx.fillStyle=shine;ctx.fill(bevel)
 ctx.lineWidth=.032;ctx.strokeStyle='#030a1eaa';ctx.stroke(bevel)
 ctx.lineWidth=.018;ctx.strokeStyle='#c2f8ff57';ctx.stroke(lip)
 ctx.fillStyle='#04192caa';ctx.fillRect(.12,.12,.055,.055);ctx.fillRect(.825,.825,.055,.055)
 if(seed<3&&!t.b&&!t.s&&!t.p){
 ctx.fillStyle='#010e24ac';ctx.fillRect(.27,.83,.46,.075)
 ctx.fillStyle=color+'a0';ctx.fillRect(.29,.845,.26,.037);ctx.fillRect(.59,.845,.07,.037)
 }
 ctx.restore()
 }
 ctx.restore()
}
function rails(ctx,l,color,d){
 ctx.save()
 function strip(w,c,blur=0){
 ctx.strokeStyle=c;ctx.lineWidth=w;ctx.shadowColor=color;ctx.shadowBlur=blur*d;ctx.stroke(l.track)
 }
 strip(6.6,'#03091fd9',15)
 strip(4.6,color,10)
 strip(3.2,color,4)
 strip(1.52,'#f3ffff',1.5)
 ctx.clip(l.track,'evenodd')
 ctx.shadowBlur=0;ctx.globalCompositeOperation='screen'
 for(const [w,a] of [[37,'0a'],[25,'10'],[16,'1c'],[10,'2f']])strip(w,color+a)
 ctx.globalCompositeOperation='source-over';ctx.setLineDash([12,3,2,3,36,37]);strip(10.6,color+'44')
 ctx.restore()
}

function paint(l,color){
 const c=document.createElement('canvas'),d=Math.min(2.5,3000/l.w),ctx=c.getContext('2d')
 c.width=Math.ceil(l.w*d);c.height=Math.ceil(l.h*d);ctx.scale(d,d);ctx.translate(l.w/2-l.cx,l.h/2-l.cy)
 ctx.lineJoin='round';ctx.save();ctx.clip(l.track,'evenodd')
 const grad=ctx.createLinearGradient(0,l.cy-l.h/2,0,l.cy+l.h/2)
 grad.addColorStop(0,themeCSS(new THREE.Color(color).multiplyScalar(.17)));grad.addColorStop(1,themeCSS(new THREE.Color(color).multiplyScalar(.055)))
 ctx.fillStyle=grad;ctx.fillRect(l.cx-l.w/2,l.cy-l.h/2,l.w,l.h)
 let panelIndex=0;for(const t of l.tiles){
 panels(ctx,t,color,panelIndex++)
 const pts=t.poly,x=pts.reduce((n,p)=>n+p[0],0)/pts.length,y=pts.reduce((n,p)=>n+p[1],0)/pts.length
 ctx.strokeStyle='#07132980';ctx.lineWidth=1;ctx.stroke(t.region)
 if(!(t.s||t.b||t.p))continue
 ctx.save();ctx.clip(t.region);ctx.fillStyle=t.s?'#07132985':t.b?'#ed6ac333':'#ffba4744';ctx.fill(t.region)
 if(t.b){ctx.translate(x,y);ctx.scale(1,.58);ctx.fillStyle='#fff';ctx.font='bold 16px sans-serif';ctx.textAlign='center';ctx.fillText(t.b>0?'+':'−',0,5)}
 ctx.restore()
 }
 const gloss=ctx.createLinearGradient(l.cx-l.w*.38,l.cy-l.h*.18,l.cx+l.w*.38,l.cy+l.h*.18)
 for(const [k,a] of [[0,'00'],[.15,'09'],[.23,'27'],[.27,'0a'],[.29,'19'],[.39,'00'],[.64,'00'],[.78,'1c'],[.94,'00']])gloss.addColorStop(k,'#bce9ff'+a)
 ctx.fillStyle=gloss;ctx.fillRect(l.cx-l.w/2,l.cy-l.h/2,l.w,l.h)
 ctx.restore();rails(ctx,l,color,d)
 ctx.strokeStyle='#ffffffaa';ctx.lineWidth=1.6;ctx.beginPath();ctx.ellipse(...l.start,17,9,0,0,7);ctx.stroke()
 for(let [x,y] of l.goals){const beam=ctx.createLinearGradient(x,y-64,x,y);beam.addColorStop(0,color+'00');beam.addColorStop(1,color+'aa');ctx.fillStyle=beam;ctx.fillRect(x-19,y-64,38,64);ctx.strokeStyle='white';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(x,y,22,11,0,0,7);ctx.stroke()}
 return c
}
// Local light maps are shared by matching markings. No per-frame blur or texture upload.
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
let lights=[]
function lightMaps(l){
 lights=[]
 const cache=new Map()
 for(const t of l.tiles){
  if(!(t.s||t.b||t.p))continue
  const x=t.poly.reduce((r,p)=>r+p[0],0)/t.poly.length,y=t.poly.reduce((r,p)=>r+p[1],0)/t.poly.length
  const angle=t.s?Math.atan2(t.s==='R'?.14:.11,(t.s==='R'?.1:-.1)*.58):t.p?Math.atan2(t.p[1],t.p[0]*.58):0
  const color=t.b?(t.b>0?'#ff68ba':'#a992ff'):t.p?'#ffb323':'#42fff5'
  for(let i=0;i<3;i++){
   const id=[color,angle,i].join('/')
   let item=cache.get(id)
   if(!item){
    const canvas=document.createElement('canvas');canvas.width=264;canvas.height=192
    const g=canvas.getContext('2d');g.scale(3,3);g.translate(44,32);g.scale(1,.58)
    g.lineJoin='round';g.lineCap='round';g.beginPath()
    if(t.b)g.arc(0,0,[9,19,29][i],0,Math.PI*2)
    else{g.rotate(angle);const a=11*(i-1);g.moveTo(a-4,-12);g.lineTo(a+4,0);g.lineTo(a-4,12)}
    g.shadowColor=color
    for(const [width,blur,tint] of [[6,21,color+'83'],[3.8,10,color],[1.95,3,'#ffffff']]){
     g.lineWidth=width;g.strokeStyle=tint;g.shadowBlur=blur;g.stroke()
    }
    item={canvas,phase:t.b<0?2-i:i,rate:t.p?1.32:t.b?.9:1.06,positions:[]}
    cache.set(id,item);lights.push(item)
   }
   item.positions.push([x,y])
  }
 }
 if(fx)return
 for(const light of lights){
  const map=new THREE.CanvasTexture(light.canvas);map.colorSpace=THREE.SRGBColorSpace
  const mat=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false})
  const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(88,64),mat,light.positions.length)
  light.positions.forEach(([x,y],i)=>mesh.setMatrixAt(i,new THREE.Matrix4().makeTranslation(x-l.cx,l.cy-y,.85)))
  mesh.instanceMatrix.needsUpdate=true;mesh.renderOrder=-3;board.add(mesh);light.mat=mat
 }
}
function flowLights(){
 for(const light of lights){
  const cycle=(anim*light.rate+.98-light.phase*.235)%1
  const wave=Math.pow(.5+.5*Math.cos(2*Math.PI*cycle),4)
  const intensity=reduceMotion.matches?.72:.24+.76*wave
  if(!fx){light.mat.opacity=intensity;continue}
  fx.globalAlpha=intensity
  for(const [x,y] of light.positions)fx.drawImage(light.canvas,x-44,y-32,88,64)
 }
 if(fx)fx.globalAlpha=1
}

function buildLevel(idx){
 levelIdx=idx;current=records[idx];const l=current,th=themes[idx]
 stage.style.setProperty('--space','url(./space'+(idx+1)+'.webp)');stage.style.setProperty('--align',[1,3,4,6,8,10,12,14,16,18,20].includes(idx+1)&&idx!==0&&idx!==2?'right':'left')
 document.documentElement.style.setProperty('--accent',th.color)
 if(board){for(const light of lights)light.mat?.map.dispose();scene.remove(board);board.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()});texture?.dispose()}
 markers=[];board=new THREE.Group();scene.add(board)
 const surface=paint(l,th.color);board.userData.surface=surface
 if(!fx){
 const rings=l.rings.map(r=>r.map(([x,y])=>new THREE.Vector2(x-l.cx,l.cy-y)))
 const shape=new THREE.Shape(rings[0]);shape.holes=rings.slice(1).map(r=>new THREE.Path(r))
 const slab=new THREE.ExtrudeGeometry(shape,{depth:13,bevelEnabled:false})
 slab.translate(0,0,-13);slab.applyMatrix4(new THREE.Matrix4().set(1,0,0,0,0,1,1,0,0,0,1,0,0,0,0,1))
 board.add(new THREE.Mesh(slab,new THREE.MeshStandardMaterial({color:0x24305c,roughness:.45,metalness:.34})))
 texture=new THREE.CanvasTexture(surface);texture.colorSpace=THREE.SRGBColorSpace
 const top=new THREE.Mesh(new THREE.PlaneGeometry(l.w,l.h),new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));top.position.z=.5;top.renderOrder=-4;board.add(top)
 for(const r of rings){const line=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(r.map(v=>new THREE.Vector3(v.x,v.y-11,-10.9))),new THREE.LineBasicMaterial({color:th.color}));board.add(line)}
 for(const [x,y] of l.goals){const ring=new THREE.Mesh(new THREE.TorusGeometry(17,1.6,8,40),new THREE.MeshBasicMaterial({color:th.color}));ring.position.set(x-l.cx,l.cy-y,2);board.add(ring);markers.push(ring)}
 }
 lightMaps(l);checkpoint.set(...l.start);remaining=60;resize();respawn();updateHUD()
}
function resize(){
 const w=innerWidth,h=innerHeight,pad=matchMedia('(pointer:coarse)').matches?(h>w?150:32):38
 scale=Math.min(w/current.w,Math.max(100,h-72-pad)/current.h);if(w<650&&h>w)scale=Math.max(scale,Math.min(.85,w/490));centerY=(h+72-pad)/2
 camera.left=-w/(2*scale);camera.right=-camera.left;camera.top=centerY/scale;camera.bottom=camera.top-h/scale;camera.updateProjectionMatrix()
 if(fx){let d=Math.min(devicePixelRatio,2);fallbackCanvas.width=w*d;fallbackCanvas.height=h*d;fallbackCanvas.style.width=w+'px';fallbackCanvas.style.height=h+'px';fx.setTransform(d,0,0,d,0,0)}else renderer.setSize(w,h)
}
function respawn(){returnTime=0;pos.copy(checkpoint);panX=Math.sign(pos.x-current.cx)*Math.max(0,(current.w-innerWidth/scale)/2);panY=0;vel.set(0,0);fall=0;clock31=0;roll.quaternion.identity()}
// Screen-space orbital departure, shared by all renderers.
const dust=document.createElement('canvas'),pen=dust.getContext('2d')
dust.style.cssText='pointer-events:none;z-index:1;display:none';stage.append(dust)
let flight,returnTime=0
function departure(){
 const gentle=matchMedia('(prefers-reduced-motion: reduce)').matches
 const speed=vel.length(),theta=Math.atan2(vel.y,vel.x)
 const x=innerWidth/2+(pos.x-current.cx-panX)*scale,y=centerY+(pos.y-10-current.cy-panY)*scale
 const dx=innerWidth/2-x,dy=innerHeight/2-y
 const hand=(-Math.sin(theta)*dx+Math.cos(theta)*dy>=0)?1:-1
 const radius=Math.min(innerWidth*.22,innerHeight*.19,Math.max(75,scale*(98+speed*5)))
 flight={theta,hand,radius,duration:gentle?.65:1.26,gentle,dx:dx*.44,dy:dy*.44}
}
function orbitPoint(u){
 const {theta,hand,radius:r,dx,dy,gentle}=flight
 const t=Math.min(1,Math.max(0,u)),a=t*(3.9+3.8*t),k=1-t*t
 const f=r*Math.sin(a)*k,b=r*.61*(1-Math.cos(a))*hand*k
 const drift=t*t*(3-2*t),fade=1-Math.pow(t,1.6)
 return {x:gentle?0:f*Math.cos(theta)-b*Math.sin(theta)+dx*drift,
 y:gentle?0:f*Math.sin(theta)+b*Math.cos(theta)+dy*drift,
 size:Math.max(.001,fade*(1+(gentle?0:.28*Math.sin(a))))}
}
function drawOrbit(){
 if(!fall&&!returnTime){dust.style.display='none';return null}
 const d=Math.min(devicePixelRatio,1.6),w=innerWidth,h=innerHeight
 if(dust.width!==Math.round(w*d)||dust.height!==Math.round(h*d)){
 dust.width=Math.round(w*d);dust.height=Math.round(h*d);dust.style.width=w+'px';dust.style.height=h+'px'}
 dust.style.display='block';pen.setTransform(d,0,0,d,0,0);pen.clearRect(0,0,w,h)
 pen.translate(w/2+(pos.x-current.cx-panX)*scale,centerY+(pos.y-10-current.cy-panY)*scale)
 const color=themes[levelIdx].color
 pen.globalCompositeOperation='lighter';pen.lineCap='round'
 if(!fall){const k=returnTime/.32;pen.strokeStyle=color;pen.globalAlpha=k*.85;pen.lineWidth=2;pen.beginPath();pen.ellipse(0,10*scale,scale*(16+40*k),scale*(8+20*k),0,0,7);pen.stroke();pen.globalAlpha=1;return null}
 const t=Math.min(1,fall/flight.duration),p=orbitPoint(t),end=Math.max(0,1-t),s=Math.min(1.6,Math.max(.7,scale))
 if(!flight.gentle){
 for(let j=1;j<=42;j++){
 const u=t-(42-j)*.009;if(u<=0)continue
 const a=orbitPoint(u-.009),b=orbitPoint(u),k=j/42
 pen.beginPath();pen.moveTo(a.x,a.y);pen.lineTo(b.x,b.y)
 pen.strokeStyle=color;pen.lineWidth=(1+10*k)*s;pen.globalAlpha=k*k*.29*Math.min(1,end*6);pen.stroke()
 pen.strokeStyle='#e0fbff';pen.lineWidth=(.4+2*k)*s;pen.globalAlpha=k*.8*Math.min(1,end*6);pen.stroke()
 }
 for(let i=0;i<34;i++){
 const age=(t+i*.137)% .43;if(age>t)continue
 const a=orbitPoint(t-age),ang=i*2.4,r=age*(40+i%6*13)
 pen.globalAlpha=(1-age/.43)*Math.min(1,end*5);pen.fillStyle=i%3?color:'#fff'
 pen.beginPath();pen.arc(a.x+r*Math.cos(ang),a.y+r*Math.sin(ang),s*(.6+i%4*.36),0,7);pen.fill()
 }}
 const flash=flight.gentle?0:Math.exp(-Math.pow((t-.89)/.046,2))
 const r=(25*p.size+flash*38+4)*s,g=pen.createRadialGradient(p.x,p.y,0,p.x,p.y,r)
 g.addColorStop(0,'#ffffffaa');g.addColorStop(.35,color+'88');g.addColorStop(1,color+'00')
 pen.globalAlpha=Math.min(1,end*9);pen.fillStyle=g;pen.fillRect(p.x-r,p.y-r,2*r,2*r)
 if(flash>.02){pen.globalAlpha=flash;pen.fillStyle='#dffaff';pen.fillRect(p.x-r,p.y-1,2*r,2);pen.fillRect(p.x-.7,p.y-r*.4,1.4,.8*r)}
 pen.globalAlpha=1;return p
}

let panX=0,panY=0;function draw(){
 const l=current,pulse=1+.13*Math.sin(anim*4)
 const rangeX=Math.max(0,(l.w-innerWidth/scale)/2),rangeY=Math.max(0,(l.h-(innerHeight-100)/scale)/2)
 panX+=(Math.max(-rangeX,Math.min(rangeX,pos.x-l.cx))-panX)*.16
 panY+=(Math.max(-rangeY,Math.min(rangeY,pos.y-l.cy))-panY)*.16
 const path=drawOrbit(),x=pos.x+(path?.x??0)/scale,y=pos.y+(path?.y??0)/scale,sz=path?.size??1
 paintGyro(anim,mode,vel,fall,braking||keys.has(' '),reduceMotion.matches,themes[levelIdx].color)
 const diameter=sz*28
 if(!fx){
 camera.position.x=panX;camera.position.y=-panY;
 ball.position.set(x-l.cx,l.cy-y+10,17);ball.scale.set(diameter,diameter,1);shadow.visible=!fall;shadow.position.set(x-l.cx,l.cy-y,1)
 flowLights();markers.forEach(m=>m.scale.set(pulse,.52*pulse,1));renderer.render(scene,camera);return
 }
 fx.clearRect(0,0,innerWidth,innerHeight);fx.save();fx.translate(innerWidth/2,centerY);fx.scale(scale,scale);fx.translate(-l.cx-panX,-l.cy-panY)
 fx.save();fx.fillStyle='#1b274a';fx.strokeStyle=themes[levelIdx].color+'ad';fx.translate(0,13);fx.stroke(l.track);for(let j=0;j<13;j++){fx.fill(l.track,'evenodd');fx.translate(0,-1)}fx.restore()
 fx.drawImage(board.userData.surface,l.cx-l.w/2,l.cy-l.h/2,l.w,l.h)
 flowLights();for(const g of l.goals){fx.beginPath();fx.ellipse(...g,17*pulse,8*pulse,0,0,7);fx.strokeStyle=themes[levelIdx].color;fx.lineWidth=2;fx.stroke()}
 if(!fall){fx.fillStyle='#08062188';fx.beginPath();fx.ellipse(x,y,12,6,0,0,7);fx.fill()}
 fx.drawImage(face,x-diameter/2,y-10-diameter/2,diameter,diameter);fx.restore()
}
function step(dt){
 if(mode!=='playing')return
 returnTime=Math.max(0,returnTime-dt)
 if(fall){fall+=dt;roll.rotateY(dt*10);if(fall>=flight.duration){if(lives<=0){gameOver('Plus de vies');return}respawn();returnTime=.32;tone(330,.24,.019)}return}
 remaining-=dt;if(remaining<=0){remaining=0;updateHUD();gameOver('Temps écoulé');return}
 clock31+=dt;if(clock31<1/31)return;clock31-=1/31
 const down=(...ks)=>ks.some(k=>keys.has(k))?1:0
 if(current.goals.some(([x,y])=>Math.abs(x-pos.x)/24.4+Math.abs(y-pos.y)/12.1<=1)){win();return}
 if(!hitCtx.isPointInPath(current.track,pos.x,pos.y,'evenodd')){lose();return}
 for(const t of current.tiles){
 if(!(t.b||t.s||t.p)||!hitCtx.isPointInPath(t.region,pos.x,pos.y,'evenodd'))continue
 if(t.s==='L'){vel.x-=.10;vel.y+=.11}if(t.s==='R'){vel.x+=.10;vel.y+=.14}
 if(t.p){vel.x+=t.p[0];vel.y+=t.p[1]}
 if(t.b){vel.x+=.2*t.b*Math.sign(pos.x-t.xy[0]);vel.y+=.2*t.b*Math.sign(pos.y-t.xy[1])}
 }
 vel.x+=.27*(down('arrowright','d')-down('arrowleft','a','q')+joy.x)
 vel.y+=.15*(down('arrowdown','s')-down('arrowup','w','z')+joy.y)
 if(braking||keys.has(' '))vel.multiplyScalar(.78)
 pos.add(vel);roll.rotateOnWorldAxis(new THREE.Vector3(vel.y,vel.x,0).normalize(),vel.length()/11)
 vel.x=Math.trunc(vel.x/1.01*100)/100;vel.y=Math.trunc(vel.y/1.01*100)/100
}

window.addEventListener('resize',resize);
function updateHUD(){$('level').textContent=String(levelIdx+1).padStart(2,'0')+' / '+String(themes.length).padStart(2,'0');$('time').textContent=Math.max(0,Math.ceil(remaining));$('time').classList.toggle('timerlow',remaining<12);$('lives').textContent='●'.repeat(Math.max(0,lives))+'○'.repeat(Math.max(0,5-lives));$('score').textContent=score;$('progress').style.width=Math.max(0,remaining/themes[levelIdx].time*100)+'%'}
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');toastTime=1.5}
function ensureAudio(){if(muted)return;try{if(!audioCtx)audioCtx=new (window.AudioContext||window.webkitAudioContext)();audioCtx.resume()}catch{}}
function tone(freq,dur=.09,vol=.035,type='sine',delay=0){if(!audioCtx||muted||audioCtx.state!=='running')return;const now=audioCtx.currentTime+delay,o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.setValueAtTime(freq,now);g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(vol,now+.012);g.gain.exponentialRampToValueAtTime(.0001,now+dur);o.connect(g).connect(audioCtx.destination);o.start(now);o.stop(now+dur+.02)}
const preview='<canvas aria-hidden="true" id="gyroPreview" width="192" height="192" style="position:static;width:clamp(70px,12vh,110px);height:auto;display:block;flex:none"></canvas>'
function showPanel(title,body,primary,action,secondary=null,secondAction=null){$('overlay').classList.remove('hide');$('panel').innerHTML='<span class="eyebrow">'+themes[levelIdx].title.toUpperCase()+'</span>'+(mode==='paused'?'':'<div style="display:flex;justify-content:center">'+preview+'</div>')+'<h2>'+title+'</h2><p>'+body+'</p><button class="primary" id="primaryAction">'+primary+'</button>'+(secondary?'<button class="secondary" id="secondaryAction">'+secondary+'</button>':'');$('primaryAction').onclick=action;if(secondary)$('secondaryAction').onclick=secondAction;setControls(false)}
function setControls(active){$('joy').classList.toggle('hide',!active);$('brake').classList.toggle('hide',!active);soundtrack();if(!active){keys.clear();resetJoy();braking=false}}
function menu(){mode='menu';score=0;lives=5;buildLevel(selected);$('overlay').classList.remove('hide');$('panel').innerHTML='<span class="eyebrow">PARCOURS DE BILLE EN 3D</span><div style="display:flex;align-items:center;justify-content:center;gap:12px">'+preview+'<h1>PRISM<br>ROLL</h1></div><p>Rejoins le portail. Les chevrons indiquent la direction et les anneaux montrent l’attraction ou la répulsion.</p><div class="levels">'+themes.map((t,i)=>'<button class="level '+(i===selected?'active':'')+'" data-l="'+i+'" '+' '+' aria-label="'+t.title+'">'+String(i+1).padStart(2,'0')+'</button>').join('')+'</div><p style="margin:5px 0 15px;font-size:12px;color:#a0b7cd">'+themes[selected].title+'</p><button class="primary" id="play">Jouer</button><div class="credit"><a target="_blank" rel="noopener" href="https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1600018&Search=Search">Floating Cities · Kevin MacLeod</a> · <a target="_blank" rel="noopener" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></div>';$('play').onclick=()=>{score=0;start(selected)};document.querySelectorAll('.level').forEach(b=>b.onclick=()=>{selected=Number(b.dataset.l);menu()});setControls(false);resize()}
function start(i){selected=i;ensureAudio();mode='playing';lives=5;buildLevel(i);$('overlay').classList.add('hide');setControls(true);toast(themes[i].title);resize()}
function pause(){if(mode==='playing'){mode='paused';showPanel('Pause','Le chronomètre est arrêté.','Reprendre',resume,'Menu principal',menu)}else if(mode==='paused')resume()}
function resume(){mode='playing';$('overlay').classList.add('hide');setControls(true);ensureAudio()}
function lose(){if(mode!=='playing'||fall!==0)return;departure();fall=.001;shadow.visible=false;lives--;tone(165,.45,.028);tone(247,.55,.018,'sine',.12);updateHUD()}
function gameOver(reason){mode='over';showPanel('Parcours interrompu',reason+' · '+score+' points.','Réessayer',()=>start(levelIdx),'Menu principal',menu)}
function win(){if(mode!=='playing')return;mode='win';score+=Math.floor(remaining)+lives*10;updateHUD();tone(440,.3,.07,'triangle');tone(660,.35,.06,'triangle',.12);tone(880,.5,.055,'triangle',.24);maxUnlocked=Math.max(maxUnlocked,Math.min(themes.length-1,levelIdx+1));try{localStorage.setItem('prism-unlocked',maxUnlocked)}catch{};if(levelIdx===themes.length-1)showPanel('Tous les parcours terminés',score+' points · '+lives+' vie'+(lives===1?'':'s')+' restante'+(lives===1?'':'s')+'.','Rejouer',()=>{score=0;start(0)},'Menu principal',menu);else showPanel('Parcours réussi',score+' points · '+Math.ceil(remaining)+' s restantes.','Parcours suivant',()=>start(levelIdx+1),'Menu principal',menu)}
const controlKeys=new Set(['arrowright','arrowleft','arrowup','arrowdown','w','a','s','d','z','q',' ','escape']);window.addEventListener('keydown',e=>{let k=e.key.toLowerCase();if(controlKeys.has(k))e.preventDefault();if(k==='escape'){if(!e.repeat)pause();return}keys.add(k);ensureAudio()},{passive:false});window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>{keys.clear();resetJoy();braking=false;if(mode==='playing')pause()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='playing')pause()});
let pointer=null;function resetJoy(){pointer=null;joy.set(0,0);$('knob').style.transform='translate(0,0)'}function joyMove(e){const rect=$('joy').getBoundingClientRect(),x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2;const r=rect.width*.31;joy.set(x/r,y/r);if(joy.length()>1)joy.normalize();$('knob').style.transform='translate('+joy.x*r+'px,'+joy.y*r+'px)'}$('joy').addEventListener('pointerdown',e=>{e.preventDefault();if(pointer!==null)return;pointer=e.pointerId;$('joy').setPointerCapture(pointer);joyMove(e);ensureAudio()});$('joy').addEventListener('pointermove',e=>{if(e.pointerId===pointer)joyMove(e)});for(const ev of ['pointerup','pointercancel','lostpointercapture'])$('joy').addEventListener(ev,e=>{if(e.pointerId===pointer)resetJoy()});$('brake').addEventListener('pointerdown',e=>{e.preventDefault();$('brake').setPointerCapture(e.pointerId);braking=true});for(const ev of ['pointerup','pointercancel','lostpointercapture'])$('brake').addEventListener(ev,()=>braking=false);
// Preserve pointer events for steering and simultaneous braking.
for(const type of ['selectstart','dragstart','contextmenu','dblclick']){
 document.addEventListener(type,e=>e.preventDefault(),{capture:true,passive:false})
}
document.addEventListener('selectionchange',()=>{
 const s=window.getSelection()
 if(s&&!s.isCollapsed)s.removeAllRanges()
})
document.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='a')e.preventDefault()
},true)
// A native double click fires two clicks before dblclick. Ignore its second activation.
let lastButton=null,lastPress=-Infinity
document.addEventListener('click',e=>{
 const button=e.target.closest('button,a')
 if(!button||e.detail===0)return
 const repeat=button===lastButton&&(e.detail>1||e.timeStamp-lastPress<300)
 lastButton=button;lastPress=e.timeStamp
 if(repeat){e.preventDefault();e.stopImmediatePropagation()}
},true)
$('mute').onclick=()=>{muted=!muted;$('mute').textContent=muted?'×':'♫';$('mute').setAttribute('aria-label',muted?'Activer le son':'Couper le son');if(!muted)ensureAudio();soundtrack()};$('pause').onclick=pause;

function frame(ms){
 const dt=Math.min(.25,(ms-last)/1000||.016);last=ms;if(mode!=='paused')anim+=dt;acc+=dt
 while(acc>=1/120){step(1/120);acc-=1/120}
hudC+=dt;if(hudC>.1){updateHUD();hudC=0}if(toastTime>0){toastTime-=dt;if(toastTime<=0)$('toast').classList.remove('show')}
draw()}
function startCanvasFallback(){fallbackCanvas=document.createElement('canvas');fallbackCanvas.setAttribute('aria-label','Parcours en perspective');renderer.domElement.remove();stage.prepend(fallbackCanvas);fx=fallbackCanvas.getContext('2d');$('backend').textContent='Canvas 2D · repli';function loop(ms){frame(ms);requestAnimationFrame(loop)}requestAnimationFrame(loop)}
(async()=>{try{await renderer.init();$('backend').textContent=renderer.backend?.isWebGPUBackend?'WebGPU':'WebGL 2';menu();renderer.setAnimationLoop(frame);renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();if(mode==='playing')pause()})}catch(e){console.warn('GPU indisponible, repli sur Canvas',e);startCanvasFallback();menu()}})();
