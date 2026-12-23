const $=s=>document.querySelector(s), T=THREE, scene=new T.Scene(), camera=new T.PerspectiveCamera(44,1,.01,100)
const canvas=$('canvas'),renderer=new T.WebGLRenderer({canvas,antialias:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
scene.background=new T.Color(0x829fa5)
scene.fog=new T.FogExp2(0x829fa5,.045)
scene.add(new T.HemisphereLight(0xfff7e7,0x687478,2))
const sun=new T.DirectionalLight(0xffebca,2)
sun.position.set(-4,7,3)
scene.add(sun)
function mesh(parent,geometry,color,x,y,z){
 const m=new T.Mesh(geometry,new T.MeshStandardMaterial({color}))
 parent.add(m)
 m.position.set(x,y,z)
 return m
}
const box=(p,x,y,z,w,h,d,c)=>mesh(p,new T.BoxGeometry(w,h,d),c,x,y,z)
box(scene,0,-.06,0,100,.1,100,0x384f43)
for(let i=0;i<190;i++){
 const x=i%38-11,z=-5-Math.floor(i/38)*2+Math.sin(i),h=4+2*Math.sin(i*37)
 mesh(scene,new T.ConeGeometry(1.45,h,8),i%2?0x193c35:0x27463c,x,h/2,z)
}
for(let i=0;i<160;i++)box(scene,i*.12,0,0,.116,.03,2,i%3?0x785942:0x85634b)
for(let i=0;i<=15;i++)for(const s of [-1,1])box(scene,i,.018,s*.82,.035,.01,.33,0xffb352)
const target=new T.Group(),knife=new T.Group()
scene.add(target,knife)
for(const s of [-1,1])box(target,.16,.8,s*.36,.14,1.6,.11,0x573b2a)
for(let i=0;i<7;i++){
 const r=.6-i*.085
 mesh(target,new T.CylinderGeometry(r,r,i?.005:.18,80),[0x875532,0xf4ddb3,0x263239,0xf4ddb3,0x263239,0xff692c,0xffc467][i],i?-.004*i:.09,1.5,0).rotation.z=Math.PI/2
}
// Symmetric profile in mm, approximated from the Arrow Original photo.
// Integrate cross sections, assuming uniform density and a 7 mm lanyard hole.
const mass=.235, lengthM=.25, thickness=.006
const profile=[[0,0],[2,7],[7,12],[14,14],[40,13],[92,9],[130,8],[181,10],[200,9],[230,4.5],[250,0]]
let area=0,first=0,second=0
for(let i=1;i<profile.length;i++){
 const [x0,r0]=profile[i-1], [x1,r1]=profile[i]
 for(let x=x0+.5;x<x1;x++){
  const r=r0+(r1-r0)*(x-x0)/(x1-x0)
  const hole=Math.sqrt(Math.max(0,3.5**2-(x-14)**2))
  const width=2*(r-hole)
  area+=width
  first+=x*width
  second+=x*x*width+2*(r**3-hole**3)/3
 }
}
const center=first/area, inertia=mass*(second/area-center**2)/1e6
const tip=lengthM-center/1000, butt=center/1000
const outline=new T.Shape()
const points=profile.concat(profile.slice(1,-1).reverse().map(([x,r])=>[x,-r]))
outline.setFromPoints(points.map(([x,r])=>new T.Vector2((x-center)/1000,r/1000)))
const hole=new T.Path()
hole.absarc(.014-butt,0,.0035,0,Math.PI*2)
outline.holes.push(hole)
mesh(knife,new T.ExtrudeGeometry(outline,{depth:thickness,bevelEnabled:false}),0xc6ced1,0,0,-thickness/2)
$('#profile').setAttribute('points',points.map(([x,r])=>[150+(x-center),54-r]).join(' '))
$('#hole').setAttribute('cx',164-center)
$('#balance').textContent=Math.round(center)+' mm'
const trail=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffbb52}))
scene.add(trail)
let frames,index=0,playing=false,view=0,yaw=0,d
const dt=.001,stats=document.querySelectorAll('b')
function prepare(){
 playing=false
 index=0
 d=+$('#distance').value
 target.position.x=d
 const f=+$('#finger').value,v=+$('#speed').value
 $('#pad').setAttribute('transform','translate('+(150+f)+' 1)')
 document.querySelectorAll('output').forEach((o,i)=>o.value=[d.toFixed(1)+' m',(f>0?'+':'')+f+' mm',v+' m/s'][i])
 // Profile inertia, transverse finger impulse and residual wrist rotation.
 const [wrist,impulse]=[[-.48,.085],[-3.4,.03],[-1.65,.12]][$('#grip').selectedIndex]
 const omega=wrist+f*.001*impulse/inertia
 const angle=.5*Math.asin(Math.min(1,9.81*d/v**2))
 let vx=v*Math.cos(angle),vy=v*Math.sin(angle),x=0,y=1.5
 frames=[]
 for(let i=0;i<4000;i++){
  const t=i*dt,a=omega*t,s=Math.hypot(vx,vy),c=Math.cos(a)
  const end=c>=0?tip:-butt
  const edge=y+end*Math.sin(a)
  let result=''
  if(x+end*c>=d && Math.abs(edge-1.5)<=.6){
   result=Math.abs(a)>170*Math.PI/180?'Překročena rotace 170°':c>.866?'Zásah špičkou':'Odraz od terče'
  }else if(y<=.02+Math.max(butt*Math.sin(a),-tip*Math.sin(a))||x>d+.2)result='Mimo terč'
  frames.push({x,y,a,s,t,result})
  if(result)break
  // Quadratic drag with orientation-dependent projected area.
  const k=.5*1.225*(.00015+area/1e6*Math.abs(Math.sin(a-Math.atan2(vy,vx))))*s/mass
  vx-=k*vx*dt
  vy-=(9.81+k*vy)*dt
  x+=vx*dt
  y+=vy*dt
 }
 trail.geometry.dispose()
 trail.geometry=new T.BufferGeometry().setFromPoints(frames.map(p=>new T.Vector3(p.x,p.y,0)))
 $('#go').textContent='Hodit ↗'
 draw()
}
function draw(){
 const {x,y,a,s,t,result}=frames[Math.floor(index)]
 knife.position.set(x,y,0)
 knife.rotation.z=a
 trail.geometry.setDrawRange(0,Math.floor(index)+1)
 $('#result').textContent=result
 stats[0].textContent=t.toFixed(3)+' s'
 stats[1].textContent=s.toFixed(1)+' m/s'
 stats[2].textContent=(a*180/Math.PI).toFixed(1)+'°'
 const r=view===0?Math.max(3,d*(.36+1.22/Math.min(camera.aspect,1.65))):view===1?.72:2.3
 const u=view===0?d*.5:view===1?x:d,h=view===1?y:1.35
 const theta=yaw+[-.53,-1.16,-1.34][view]
 camera.position.set(u+r*Math.sin(theta),h+r*(view===0?.28:.15),r*Math.cos(theta))
 camera.lookAt(u,h,0)
 renderer.render(scene,camera)
}
document.querySelectorAll('nav button').forEach((button,i)=>button.onclick=()=>{
 $('nav .active').classList.remove('active')
 button.classList.add('active')
 view=i
 yaw=0
 draw()
})
canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){yaw-=e.movementX*.008;draw()}}
const svg=$('svg')
svg.onpointerdown=e=>{svg.setPointerCapture(e.pointerId);svg.onpointermove(e)}
svg.onpointermove=e=>{
 if(svg.hasPointerCapture(e.pointerId)){
  $('#finger').value=((e.clientX-svg.getBoundingClientRect().left)/svg.clientWidth-.5)*300
  prepare()
 }
}
document.querySelectorAll('input[type=range],select').forEach(el=>el.oninput=prepare)
let last,request
function tick(now){
 if(!playing)return
 index=Math.min(frames.length-1,index+Math.max(0,now-last)*($('#slow').checked?.2:1))
 last=now
 draw()
 if(index===frames.length-1){playing=false;$('#go').textContent='Hodit znovu ↗'}
 else request=requestAnimationFrame(tick)
}
$('#go').onclick=()=>{
 if(index===frames.length-1)index=0
 cancelAnimationFrame(request)
 playing=!playing
 $('#go').textContent=playing?'Pozastavit':'Pokračovat'
 if(playing){last=performance.now();request=requestAnimationFrame(tick)}
}
prepare()
new ResizeObserver(()=>{
 const {clientWidth:w,clientHeight:h}=$('#stage')
 renderer.setSize(w,h,false)
 camera.aspect=w/h
 camera.updateProjectionMatrix()
 draw()
}).observe($('#stage'))
