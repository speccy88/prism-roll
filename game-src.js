import * as THREE from 'three/webgpu';
const $=id=>document.getElementById(id),stage=$('stage');
const album=['menu','ingame'].map(n=>{let a=new Audio('./'+n+'.mp3');a.loop=true;a.volume=.22;return a});
function soundtrack(){album.forEach((a,i)=>{if(!muted&&((mode==='playing'&&i===1)||(mode==='menu'&&i===0)))a.play().catch(()=>{});else a.pause()})}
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
const ball=new THREE.Mesh(new THREE.SphereGeometry(11,36,24),new THREE.MeshStandardMaterial({color:0xe2f7ff,roughness:.21,metalness:.36}))
const hoop=new THREE.Mesh(new THREE.TorusGeometry(10.97,.49,8,56),new THREE.MeshBasicMaterial({color:0x93faff}));ball.add(hoop);hoop.rotation.y=1.1
const shadow=new THREE.Mesh(new THREE.CircleGeometry(12,32),new THREE.MeshBasicMaterial({color:0x04091a,transparent:true,opacity:.66}));shadow.scale.y=.48
const light=new THREE.DirectionalLight(0xffffff,3.7);light.position.set(-4,7,5)
scene.add(ball,shadow,new THREE.HemisphereLight(0xcfffff,0x373186,1.9),light)
function paint(l,color){
 const c=document.createElement('canvas'),d=Math.min(2.5,3000/l.w),ctx=c.getContext('2d')
 c.width=Math.ceil(l.w*d);c.height=Math.ceil(l.h*d);ctx.scale(d,d);ctx.translate(l.w/2-l.cx,l.h/2-l.cy)
 ctx.lineJoin='round';ctx.save();ctx.clip(l.track,'evenodd')
 const grad=ctx.createLinearGradient(0,l.cy-l.h/2,0,l.cy+l.h/2)
 grad.addColorStop(0,themeCSS(new THREE.Color(color).multiplyScalar(.32)));grad.addColorStop(1,themeCSS(new THREE.Color(color).multiplyScalar(.09)))
 ctx.fillStyle=grad;ctx.fillRect(l.cx-l.w/2,l.cy-l.h/2,l.w,l.h)
 for(const t of l.tiles){
 const pts=t.poly,x=pts.reduce((n,p)=>n+p[0],0)/pts.length,y=pts.reduce((n,p)=>n+p[1],0)/pts.length
 ctx.strokeStyle='#07132980';ctx.lineWidth=1;ctx.stroke(t.region)
 if(!(t.s||t.b||t.p))continue
 ctx.save();ctx.clip(t.region);ctx.fillStyle=t.s?'#09152a50':t.b?'#ed6ac333':'#ffba4744';ctx.fill(t.region)
 ctx.translate(x,y);ctx.scale(1,.58);ctx.strokeStyle=t.b?'#ffd3f2':t.p?'#ffe495':'#d0ffffbb';ctx.lineWidth=2.2
 if(t.b){for(let r of [9,19,29]){ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke()}ctx.fillStyle='#fff';ctx.font='bold 16px sans-serif';ctx.textAlign='center';ctx.fillText(t.b>0?'+':'−',0,5)}
 else{ctx.rotate(t.s?(t.s==='R'?1.05:2.09):Math.atan2(t.p[1]*1.8,t.p[0]));for(let a of [-10,0,10]){ctx.beginPath();ctx.moveTo(a-4,-12);ctx.lineTo(a+3,0);ctx.lineTo(a-4,12);ctx.stroke()}}
 ctx.restore()
 }
 ctx.restore();ctx.strokeStyle=color;ctx.lineWidth=2.2;ctx.shadowColor=color;ctx.shadowBlur=7*d;ctx.stroke(l.track);ctx.shadowBlur=0
 ctx.strokeStyle='#ffffffaa';ctx.lineWidth=1.6;ctx.beginPath();ctx.ellipse(...l.start,17,9,0,0,7);ctx.stroke()
 for(let [x,y] of l.goals){const beam=ctx.createLinearGradient(x,y-64,x,y);beam.addColorStop(0,color+'00');beam.addColorStop(1,color+'aa');ctx.fillStyle=beam;ctx.fillRect(x-19,y-64,38,64);ctx.strokeStyle='white';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(x,y,22,11,0,0,7);ctx.stroke()}
 return c
}
function buildLevel(idx){
 levelIdx=idx;current=records[idx];const l=current,th=themes[idx]
 stage.style.setProperty('--space','url(./space'+(idx+1)+'.webp)');stage.style.setProperty('--align',[1,3,4,6,8,10,12,14,16,18,20].includes(idx+1)&&idx!==0&&idx!==2?'right':'left')
 document.documentElement.style.setProperty('--accent',th.color)
 if(board){scene.remove(board);board.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});texture?.dispose()}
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
 checkpoint.set(...l.start);remaining=60;resize();respawn();updateHUD()
}
function resize(){
 const w=innerWidth,h=innerHeight,pad=matchMedia('(pointer:coarse)').matches?(h>w?150:32):38
 scale=Math.min(w/current.w,Math.max(100,h-72-pad)/current.h);if(w<650&&h>w)scale=Math.max(scale,Math.min(.85,w/490));centerY=(h+72-pad)/2
 camera.left=-w/(2*scale);camera.right=-camera.left;camera.top=centerY/scale;camera.bottom=camera.top-h/scale;camera.updateProjectionMatrix()
 if(fx){let d=Math.min(devicePixelRatio,2);fallbackCanvas.width=w*d;fallbackCanvas.height=h*d;fallbackCanvas.style.width=w+'px';fallbackCanvas.style.height=h+'px';fx.setTransform(d,0,0,d,0,0)}else renderer.setSize(w,h)
}
function respawn(){pos.copy(checkpoint);panX=Math.sign(pos.x-current.cx)*Math.max(0,(current.w-innerWidth/scale)/2);panY=0;vel.set(0,0);fall=0;clock31=0;ball.quaternion.identity()}
let panX=0,panY=0;function draw(){
 const l=current,x=pos.x,y=pos.y+fall*fall*220,sz=Math.max(.02,1-fall),pulse=1+.13*Math.sin(anim*4)
 const rangeX=Math.max(0,(l.w-innerWidth/scale)/2),rangeY=Math.max(0,(l.h-(innerHeight-100)/scale)/2)
 panX+=(Math.max(-rangeX,Math.min(rangeX,x-l.cx))-panX)*.16
 panY+=(Math.max(-rangeY,Math.min(rangeY,pos.y-l.cy))-panY)*.16
 if(!fx){
 camera.position.x=panX;camera.position.y=-panY;
 ball.position.set(x-l.cx,l.cy-y+10,17);ball.scale.setScalar(sz);shadow.visible=!fall;shadow.position.set(x-l.cx,l.cy-y,1)
 markers.forEach(m=>m.scale.set(pulse,.52*pulse,1));renderer.render(scene,camera);return
 }
 fx.clearRect(0,0,innerWidth,innerHeight);fx.save();fx.translate(innerWidth/2,centerY);fx.scale(scale,scale);fx.translate(-l.cx-panX,-l.cy-panY)
 fx.save();fx.fillStyle='#1b274a';fx.strokeStyle='#8c84ff';fx.translate(0,13);fx.stroke(l.track);for(let j=0;j<13;j++){fx.fill(l.track,'evenodd');fx.translate(0,-1)}fx.restore()
 fx.drawImage(board.userData.surface,l.cx-l.w/2,l.cy-l.h/2,l.w,l.h)
 for(const g of l.goals){fx.beginPath();fx.ellipse(...g,17*pulse,8*pulse,0,0,7);fx.strokeStyle=themes[levelIdx].color;fx.lineWidth=2;fx.stroke()}
 if(!fall){fx.fillStyle='#08062188';fx.beginPath();fx.ellipse(x,y,12,6,0,0,7);fx.fill()}
 const g=fx.createRadialGradient(x-4,y-14,0,x,y-10,12);g.addColorStop(0,'white');g.addColorStop(.42,'#c9eeff');g.addColorStop(.84,'#455879');g.addColorStop(1,'#14132f');fx.fillStyle=g;fx.beginPath();fx.arc(x,y-10,11*sz,0,7);fx.fill();fx.strokeStyle='#ffffffaa';fx.stroke();fx.restore()
}
function step(dt){
 if(mode!=='playing')return
 remaining-=dt;if(remaining<=0){remaining=0;updateHUD();gameOver('Temps écoulé');return}
 if(fall){fall+=dt;if(fall>.82){if(lives<=0){gameOver('Plus de vies');return}respawn();tone(260,.15,.03)}return}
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
 pos.add(vel);ball.rotateOnWorldAxis(new THREE.Vector3(vel.y,vel.x,0).normalize(),vel.length()/11)
 vel.x=Math.trunc(vel.x/1.01*100)/100;vel.y=Math.trunc(vel.y/1.01*100)/100
}

window.addEventListener('resize',resize);
function updateHUD(){$('level').textContent=String(levelIdx+1).padStart(2,'0')+' / '+String(themes.length).padStart(2,'0');$('time').textContent=Math.max(0,Math.ceil(remaining));$('time').classList.toggle('timerlow',remaining<12);$('lives').textContent='●'.repeat(Math.max(0,lives))+'○'.repeat(Math.max(0,5-lives));$('score').textContent=score;$('progress').style.width=Math.max(0,remaining/themes[levelIdx].time*100)+'%'}
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');toastTime=1.5}
function ensureAudio(){if(muted)return;try{if(!audioCtx)audioCtx=new (window.AudioContext||window.webkitAudioContext)();audioCtx.resume()}catch{}}
function tone(freq,dur=.09,vol=.035,type='sine',delay=0){if(!audioCtx||muted||audioCtx.state!=='running')return;const now=audioCtx.currentTime+delay,o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.setValueAtTime(freq,now);g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(vol,now+.012);g.gain.exponentialRampToValueAtTime(.0001,now+dur);o.connect(g).connect(audioCtx.destination);o.start(now);o.stop(now+dur+.02)}
function showPanel(title,body,primary,action,secondary=null,secondAction=null){$('overlay').classList.remove('hide');$('panel').innerHTML='<span class="eyebrow">'+themes[levelIdx].title.toUpperCase()+'</span><h2>'+title+'</h2><p>'+body+'</p><button class="primary" id="primaryAction">'+primary+'</button>'+(secondary?'<button class="secondary" id="secondaryAction">'+secondary+'</button>':'');$('primaryAction').onclick=action;if(secondary)$('secondaryAction').onclick=secondAction;setControls(false)}
function setControls(active){$('joy').classList.toggle('hide',!active);$('brake').classList.toggle('hide',!active);soundtrack();if(!active){keys.clear();resetJoy();braking=false}}
function menu(){mode='menu';score=0;lives=5;buildLevel(selected);$('overlay').classList.remove('hide');$('panel').innerHTML='<span class="eyebrow">PARCOURS DE BILLE EN 3D</span><h1>PRISM<br>ROLL</h1><p>Guide la bille jusqu’au portail. Les chevrons indiquent le sens de la descente.</p><div class="levels">'+themes.map((t,i)=>'<button class="level '+(i===selected?'active':'')+'" data-l="'+i+'" '+' '+' aria-label="'+t.title+'">'+String(i+1).padStart(2,'0')+'</button>').join('')+'</div><p style="margin:5px 0 15px;font-size:12px;color:#a0b7cd">'+themes[selected].title+'</p><button class="primary" id="play">Jouer</button>';$('play').onclick=()=>{score=0;start(selected)};document.querySelectorAll('.level').forEach(b=>b.onclick=()=>{selected=Number(b.dataset.l);menu()});setControls(false);resize()}
function start(i){selected=i;ensureAudio();mode='playing';lives=5;buildLevel(i);$('overlay').classList.add('hide');setControls(true);toast(themes[i].title);resize()}
function pause(){if(mode==='playing'){mode='paused';showPanel('Pause','Le chronomètre est arrêté.','Reprendre',resume,'Menu principal',menu)}else if(mode==='paused')resume()}
function resume(){mode='playing';$('overlay').classList.add('hide');setControls(true);ensureAudio()}
function lose(){if(mode!=='playing'||fall!==0)return;fall=.001;shadow.visible=false;lives--;vel.multiplyScalar(.35);tone(65,.45,.07,'triangle');updateHUD();toast(lives>0?'Bille perdue':'Dernière vie')}
function gameOver(reason){mode='over';showPanel('Parcours interrompu',reason+' · '+score+' points.','Réessayer',()=>start(levelIdx),'Menu principal',menu)}
function win(){if(mode!=='playing')return;mode='win';score+=Math.floor(remaining)+lives*10;updateHUD();tone(440,.3,.07,'triangle');tone(660,.35,.06,'triangle',.12);tone(880,.5,.055,'triangle',.24);maxUnlocked=Math.max(maxUnlocked,Math.min(themes.length-1,levelIdx+1));try{localStorage.setItem('prism-unlocked',maxUnlocked)}catch{};if(levelIdx===themes.length-1)showPanel('Tous les parcours terminés',score+' points · '+lives+' vie'+(lives===1?'':'s')+' restante'+(lives===1?'':'s')+'.','Rejouer',()=>{score=0;start(0)},'Menu principal',menu);else showPanel('Parcours réussi',score+' points · '+Math.ceil(remaining)+' s restantes.','Parcours suivant',()=>start(levelIdx+1),'Menu principal',menu)}
const controlKeys=new Set(['arrowright','arrowleft','arrowup','arrowdown','w','a','s','d','z','q',' ','escape']);window.addEventListener('keydown',e=>{let k=e.key.toLowerCase();if(controlKeys.has(k))e.preventDefault();if(k==='escape'){if(!e.repeat)pause();return}keys.add(k);ensureAudio()},{passive:false});window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>{keys.clear();resetJoy();braking=false;if(mode==='playing')pause()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='playing')pause()});
let pointer=null;function resetJoy(){pointer=null;joy.set(0,0);$('knob').style.transform='translate(0,0)'}function joyMove(e){const rect=$('joy').getBoundingClientRect(),x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2;const r=rect.width*.31;joy.set(x/r,y/r);if(joy.length()>1)joy.normalize();$('knob').style.transform='translate('+joy.x*r+'px,'+joy.y*r+'px)'}$('joy').addEventListener('pointerdown',e=>{e.preventDefault();if(pointer!==null)return;pointer=e.pointerId;$('joy').setPointerCapture(pointer);joyMove(e);ensureAudio()});$('joy').addEventListener('pointermove',e=>{if(e.pointerId===pointer)joyMove(e)});for(const ev of ['pointerup','pointercancel','lostpointercapture'])$('joy').addEventListener(ev,e=>{if(e.pointerId===pointer)resetJoy()});$('brake').addEventListener('pointerdown',e=>{e.preventDefault();$('brake').setPointerCapture(e.pointerId);braking=true});for(const ev of ['pointerup','pointercancel','lostpointercapture'])$('brake').addEventListener(ev,()=>braking=false);
document.addEventListener('contextmenu',e=>e.preventDefault());$('mute').onclick=()=>{muted=!muted;$('mute').textContent=muted?'×':'♫';$('mute').setAttribute('aria-label',muted?'Activer le son':'Couper le son');if(!muted)ensureAudio();soundtrack()};$('pause').onclick=pause;

function frame(ms){
 const dt=Math.min(.25,(ms-last)/1000||.016);last=ms;anim+=dt;acc+=dt
 while(acc>=1/120){step(1/120);acc-=1/120}
hudC+=dt;if(hudC>.1){updateHUD();hudC=0}if(toastTime>0){toastTime-=dt;if(toastTime<=0)$('toast').classList.remove('show')}
draw()}
function startCanvasFallback(){fallbackCanvas=document.createElement('canvas');fallbackCanvas.setAttribute('aria-label','Parcours en perspective');renderer.domElement.remove();stage.prepend(fallbackCanvas);fx=fallbackCanvas.getContext('2d');$('backend').textContent='Canvas 2D · repli';function loop(ms){frame(ms);requestAnimationFrame(loop)}requestAnimationFrame(loop)}
(async()=>{try{await renderer.init();$('backend').textContent=renderer.backend?.isWebGPUBackend?'WebGPU':'WebGL 2';menu();renderer.setAnimationLoop(frame);renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();if(mode==='playing')pause()})}catch(e){console.warn('GPU indisponible, repli sur Canvas',e);startCanvasFallback();menu()}})();
