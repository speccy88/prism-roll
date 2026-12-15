import * as THREE from 'three/webgpu'
const face=document.createElement('canvas')
face.width=face.height=192
const c=face.getContext('2d'),tau=Math.PI*2
c.setTransform(1.5,0,0,1.5,96,96)
const tex=new THREE.CanvasTexture(face)
tex.colorSpace=THREE.SRGBColorSpace
export const gyro=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false,toneMapped:false}))
gyro.renderOrder=100
export const roll=new THREE.Object3D()
const patterns={
 heart:[10,31,31,14,4],diamond:[4,10,17,10,4],smile:[0,17,0,17,14],
 cross:[17,10,4,10,17],stop:[27,27,27,27,27],check:[0,1,2,20,8],
 arrow:[4,6,31,6,4],diag:[15,3,5,9,16],bolt:[6,12,31,6,12]
}
function oval(x,y,a,b,color,w=0,start=0,end=tau,angle=0){
 c.beginPath();c.ellipse(x,y,a,b,angle,start,end)
 if(w){c.strokeStyle=color;c.lineWidth=w;c.stroke()}else{c.fillStyle=color;c.fill()}
}
function metal(...colors){
 const g=c.createLinearGradient(-32,-45,28,43)
 colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g
}
const chrome=metal('#fff','#8bacc8','#263756','#d9faff','#556384','#151635','#b8ddff')
const glass=c.createRadialGradient(-4,-5,24,0,0,56)
;['#24456833','#66bded44','#161e4299','#92e9ffee'].forEach((v,i)=>glass.addColorStop([0,.55,.85,1][i],v))
let last=-1,prev=''
const normal=new THREE.Vector3()
export function paint(t,mode,v,fall,brake,quiet,theme){
 const speed=v.length(),dir=(Math.round(Math.atan2(v.y,v.x)*4/Math.PI)+8)%8
 const [shape,color]=mode==='win'?['check','#57ff99']:fall||mode==='over'?['cross','#ff386e']:
 brake?['stop','#ff7336']:speed>5?['bolt','#fff346']:speed>.25?[dir%2?'diag':'arrow','#35fcff']:
 [['heart','#ff53af'],['smile','#4cffff'],['diamond',theme],['bolt','#ffd351']][quiet?0:Math.floor(t/1.45)%4]
 const key=shape+color+dir+mode
 if(key===prev&&t-last<(speed||fall?1/45:1/16))return
 last=t;prev=key
 c.clearRect(-64,-64,128,128)
 c.save()
 const halo=c.createRadialGradient(0,0,41,0,0,64)
 halo.addColorStop(0,color+'ae');halo.addColorStop(1,color+'00')
 oval(0,0,64,64,halo);oval(0,0,55,55,glass)
 oval(0,0,53,53,'#091835',4)
 oval(0,0,49,49,chrome,5)
 const lean=quiet?0:Math.sin(t*2)*.12+Math.min(.22,Math.max(-.22,v.x*.04))
 c.rotate(lean)
 oval(0,3,44,39,'#111831')
 oval(0,6,42,33,chrome,5)
 for(const s of [-1,1]){
  oval(40*s,0,9,21,'#071227')
  oval(41*s,-2,6,17,chrome)
  oval(41*s,-2,3,11,color)
  oval(s*22,30,5,5,'#0e1931');oval(s*22,30,3,3,'#deffff')
 }
 oval(0,30,15,9,'#090e21')
 for(let j=-2;j<=2;j++){c.fillStyle=j%2?'#88a4c0':color;c.fillRect(j*5-1.5,27,3,6)}
 c.rotate(-lean)
 normal.set(1,0,0).applyQuaternion(roll.quaternion)
 const a=mode==='menu'&&!quiet?t*.8:Math.atan2(-normal.y,normal.x)
 oval(0,0,54,Math.max(.1,54*Math.abs(normal.z)),'#d9fbffab',2,0,tau,a+Math.PI/2)
 c.translate(0,-5);c.rotate(lean*.35)
 for(const [r,col] of [[34,chrome],[31,'#040920']]){
  c.beginPath();c.roundRect(-r,-r,r*2,r*2,8);c.fillStyle=col;c.fill()
 }
 if(shape==='arrow'||shape==='diag')c.rotate(Math.ceil(dir/2)*Math.PI/2)
 c.shadowColor=color
 for(let y=0;y<5;y++)for(let x=0;x<5;x++){
  const on=patterns[shape][y]&(16>>x)
  c.shadowBlur=on?9:0
  oval((x-2)*11.6,(y-2)*11.6,on?5:3.7,on?5:3.7,on?color:'#202e47')
 }
 c.restore()
 oval(0,0,55,55,'#e5feff',2.5)
 oval(0,0,52,52,'#ffffffed',4,3.55,4.8)
 oval(0,0,51,51,'#a2f5ff',2,.3,1.42)
 oval(-34,-34,8,3,'white',0,0,tau,-.79)
 for(let i=0;i<2;i++)oval(0,0,52,52,color,4,a+i*Math.PI,a+i*Math.PI+.43)
 tex.needsUpdate=true
 if(mode==='menu'||mode==='win'||mode==='over'){
  const el=document.getElementById('gyroPreview')
  if(el){const p=el.getContext('2d');p.clearRect(0,0,192,192);p.drawImage(face,0,0)}
 }
}
export {face}
