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
mesh(knife,new T.ExtrudeGeometry(outline,{depth:thickness,bevelEnabled:false}),0xe7f2fa,0,0,-thickness/2)
$('#profile').setAttribute('points',points.map(([x,r])=>[150+(x-center),54-r]).join(' '))
$('#hole').setAttribute('cx',164-center)
$('#balance').textContent=Math.round(center)+' mm'
const trail=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffbb52}))
scene.add(trail)
let frames,index=0,playing=false,view=5,yaw=0,d
const dt=.001,stats=document.querySelectorAll('b')
const rad=Math.PI/180
const joints=['shoulder','elbow','wrist'].map(id=>$('#'+id))
const links=[.31,.26,.14].map((length,i)=>{
 const group=new T.Group()
 scene.add(group)
 const radius=[.054,.042,.031][i]
 mesh(group,new T.CylinderGeometry(radius*.8,radius,i===2?.032:length,20),i?0xd99b70:0x237789,i===2?.016:length/2,0,0).rotation.z=-Math.PI/2
 mesh(group,new T.SphereGeometry(radius*1.08,20,14),0xff922e,0,0,0)
 return {group,length}
})
const palm=links[2].group
function oval(x,y,z,w,h,r,color=0xe8ae82){
 const m=mesh(palm,new T.SphereGeometry(1,24,16),color,x,y,z)
 m.scale.set(w,h,r)
 return m
}
oval(.047,-.004,-.016,.052,.034,.018)
oval(.037,-.013,.007,.038,.023,.016)
function digit(radius, color){
 const segments=Array.from({length:3},(_,i)=>{
  const r=radius*(1-.1*i)
  return mesh(palm,new T.CapsuleGeometry(r,.018,8,14),color,0,0,0)
 })
 return points=>segments.forEach((segment,i)=>{
  const start=new T.Vector3(...points[i])
  const end=new T.Vector3(...points[i+1])
  segment.position.copy(start).lerp(end,.5)
  const axis=end.sub(start)
  segment.scale.y=axis.length()/.018
  segment.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize())
 })
}
const fingers=[0,1,2].map(i=>digit(.008-i*.0006,0xe2a479))
const thumb=digit(.011,0xf0b389)
const pointer=digit(.0085,0xf0b389)
function placeFinger(open=0){
 const extended=$('#grip').selectedIndex===0
 const offset=extended?+$('#finger').value/1000:-.062
 const x=.14+offset
 const y=(extended?.015:.003)+open*.024
 const base=.046
 pointer([[base,.014,-.013],[base+.035,.025,-.005],[x-.024,.022,0],[x,y,0]])
 thumb([[.023,-.014,.012],[.046,-.019,.021],[.061,-.008,.020],[.087,.002-open*.02,.012+open*.016]])
 fingers.forEach((set,i)=>{
  const h=-.012-i*.012
  const reach=.154-.012*i
  set(extended?[[.055,h,-.016],[.094,h-.007,-.014],[reach-.023,h-.017,-.011],[reach,h-.028,-.008]]:
   [[.046+i*.016,-.013,-.014],[.048+i*.016,-.022,0],[.049+i*.016,-.011,.009],[.05+i*.016,.003,.009]])
 })
 $('#finger').disabled=!extended
 $('#pad').style.visibility=extended?'visible':'hidden'
}
// Reduced lower body: horizontal ground impulse and two yaw inertias.
// Equal and opposite spring/damper torques transfer momentum to the chest.
function bodyMotion(rate,drive){
 const samples=[]
 let x=-.94,v=0,hip=-.45,chest=-.45,wp=0,wc=0
 const pulse=(t,start,width)=>t>start&&t<start+width?Math.sin(Math.PI*(t-start)/width)**2:0
 for(let i=0;i<=600;i++){
  const t=i*.001-.27
  samples.push({x,hip,chest,v,wc})
  const push=drive*pulse(t,-.25,.185)
  const brake=pulse(t,-.065,.16)
  const transfer=160*(hip-chest)+14*(wp-wc)/rate
  const ground=740*push-1100*brake*v/rate
  const h=.001/rate
  v+=ground*rate*rate*h/74
  wp+=(84*push-37*brake*wp/rate-transfer)*rate*rate*h/.95
  wc+=(transfer-28*brake*wc/rate)*rate*rate*h/1.3
  x+=h*v
  hip+=h*wp
  chest+=h*wc
 }
 return t=>{
  const u=Math.max(0,Math.min(599.999,270+t*1000))
  const k=Math.floor(u),p=samples[k],q=samples[k+1]
  const lerp=key=>p[key]+(q[key]-p[key])*(u-k)
  return {x:lerp('x'),hip:lerp('hip'),chest:lerp('chest'),wc:lerp('wc')}
 }
}
const body=new T.Group()
scene.add(body)
const torso=mesh(body,new T.CylinderGeometry(.185,.135,.54,16),0x226372,0,0,0)
const head=mesh(body,new T.SphereGeometry(.119,20,16),0xd99b70,0,0,0)
const belt=box(body,0,0,0,.24,.14,.34,0x263344)
const chestBar=box(body,0,0,0,.13,.09,.38,0x328c92)
const legs=[-1,1].map(side=>[0,1].map(()=>mesh(body,new T.CylinderGeometry(.063,.083,1,12),0x324657,0,0,0)))
function showBody(p,t){
 const V=T.Vector3
 torso.position.set(p.x,1.235,-.18)
 torso.scale.set(.73,1,1)
 torso.rotation.y=p.chest
 head.position.set(p.x+.035,1.72,-.18)
 belt.position.set(p.x,.95,-.18)
 belt.rotation.y=p.hip
 chestBar.position.set(p.x,1.47,-.18)
 chestBar.rotation.y=p.chest
 legs.forEach((parts,i)=>{
  const side=i*2-1
  const hip=new V(p.x+.1*side*Math.sin(p.hip),.94,-.18+.1*side*Math.cos(p.hip))
  const step=Math.max(0,Math.min(1,(t+.25)/.17))
  const foot=new V(i?-.79+.34*step:-1.15,.055+(i?.09*Math.sin(step*Math.PI):0),-.18+.14*side)
  const knee=hip.clone().lerp(foot,.5)
  knee.x+=Math.sqrt(Math.max(.003,.49**2-hip.distanceToSquared(foot)/4))
  const points=[hip,knee,foot]
  parts.forEach((part,j)=>{
   const axis=points[j+1].clone().sub(points[j])
   part.position.copy(points[j]).lerp(points[j+1],.5)
   part.scale.y=axis.length()
   part.quaternion.setFromUnitVectors(new V(0,1,0),axis.normalize())
  })
 })
}
let release, duration, motion, contact
function buildMotion(effort, grip){
 const [upper,bend,flex]=joints.map(el=>+el.value*rad)
 const fore=upper+bend
 const end=[upper,fore,fore+flex]
 const rate=effort/100
 const bodyAt=bodyMotion(rate,+$('#drive').value/100)
 const start=[-38*rad,106*rad,85*rad]
 const rest=[-32*rad,75*rad,52*rad]
 // The grip changes how much of the forearm turn reaches the hand.
 const transmission=[.035,.24,.13][grip]
 const spin=-24*transmission
 const transfer=bodyAt(-.055).wc
 const slope=[8+.6*transfer,-18-1.6*transfer,spin]
 duration=Math.round(270/rate)
 return function(seconds,render=false){
  const time=seconds*rate
  let x,y=1.53,a
  const q=end.map((value,i)=>{
   if(time>=0){
    // Smooth braking with continued motion after separation.
    const stop=[.07,.072,.08][i]
    const t=Math.min(time,stop)
    return value+slope[i]*t*(1-t/(2*stop))
   }
   if(time<-.08){
    const u=Math.max(0,(time+.27)/.19)
    return rest[i]+(start[i]-rest[i])*u*u*(3-2*u)
   }
   const u=1+time/.08
   // Smooth the wrist acceleration before the fingers let go.
   const curve=start[i]+(value-start[i])*u*u*(3-2*u)+slope[i]*.08*u*u*(u-1)
   const curvature=6*(start[i]-value)+4*.08*slope[i]
   return i===2?curve-.5*curvature*u**3*(1-u)**2:curve
  })
  const base=bodyAt(time)
  x=base.x+.19*Math.sin(base.chest)
  if(render){
   showBody(base,time)
   placeFinger(Math.min(1,Math.max(0,time/.034)))
  }
  links.forEach(({group,length},i)=>{
   a=q[i]
   if(render){
    group.position.set(x,y,0)
    group.rotation.z=a
   }
   x+=length*Math.cos(a)
   y+=length*Math.sin(a)
  })
  return {x,y,a,base}
 }
}
// Compliant grasp. Translational and torsional spring-dampers represent
// the combined contact of the palm and fingers. Integrate at 10 kHz.
function heldStates(){
 const states=[]
 const extended=$('#grip').selectedIndex===0
 const offset=+$('#finger').value/1000
 const pressure=+$('#pressure').value/100
 const radius=.009
 let normal=0, fingerMoment=0

 const steps=10,h=dt/steps,g=9.81
 const stiffness=55000, damping=1.6*Math.sqrt(stiffness*mass)
 const twist=120, rotationalDamping=1.6*Math.sqrt(twist*inertia)
 let hand=motion(-duration*dt)
 let {x,y,a}=hand
 y-=mass*g/stiffness
 let vx=0,vy=0,omega=0,work=0
 for(let i=-duration;i<=0;i++){
  let fx=0,fy=mass*g
  if(i>-duration) for(let j=1;j<=steps;j++){
   const next=motion((i-1)*dt+j*h)
   const time=(i-1)*dt+j*h
   const remaining=Math.max(0,-time)
   const hold=Math.min(1,remaining/.002)
   fx=hold*(stiffness*(hand.x-x)+damping*((next.x-hand.x)/h-vx))
   fy=hold*(stiffness*(hand.y-y)+damping*((next.y-hand.y)/h-vy))
   let torque=hold*(twist*(hand.a-a)+rotationalDamping*((next.a-hand.a)/h-omega))
   // Unilateral fingertip contact on the spine. Resolve the pad in the
   // knife frame and use relative velocity at the actual contact point.
   if(extended && pressure>0){
    const c=Math.cos(a),s=Math.sin(a)
    const px=hand.x+offset*Math.cos(hand.a)-radius*Math.sin(hand.a)
    const py=hand.y+offset*Math.sin(hand.a)+radius*Math.cos(hand.a)
    const lever=(px-x)*c+(py-y)*s
    const gap=(py-y)*c-(px-x)*s-radius
    const wx=(next.a-hand.a)/h
    const ux=(next.x-hand.x)/h-wx*(py-hand.y)-vx
    const uy=(next.y-hand.y)/h+wx*(px-hand.x)-vy
    const vn=uy*c-ux*s-omega*lever
    const slip=ux*c+uy*s+omega*radius
    const depth=.00065*pressure*Math.min(1,remaining/.0015)-gap
    normal=depth>0 && lever>=-butt && lever<=tip ?
     Math.min(1,remaining/.001)*Math.max(0,8000*depth-4*vn):0
    const friction=.38*normal*Math.tanh(slip/.06)
    fx+=normal*s+friction*c
    fy+=-normal*c+friction*s
    fingerMoment=-lever*normal-radius*friction
    torque+=fingerMoment
   }
   const dx=h*(vx+.5*h*fx/mass)
   const dy=h*(vy+.5*h*(fy/mass-g))
   const da=h*(omega+.5*h*torque/inertia)
   work+=fx*dx+fy*dy+torque*da
   x+=dx
   y+=dy
   a+=da
   vx+=h*fx/mass
   vy+=h*(fy/mass-g)
   omega+=h*torque/inertia
   hand=next
  }
  states.push({normal,fingerMoment,x,y,a,vx,vy,omega,work,force:Math.hypot(fx,fy),s:Math.hypot(vx,vy),t:i*dt,result:i<-.72*duration?'Odraz':i<-.42*duration?'Rotace trupu':i<-.25*duration?'Nápřah':'Záběr'})
 }
 return states
}
$('#reset').onclick=()=>{
 joints.forEach(el=>el.value=el.defaultValue)
 prepare()
}
function prepare(){
 playing=false
 index=0
 placeFinger()

 d=+$('#distance').value
 target.position.x=d
 const f=+$('#finger').value,v=+$('#speed').value
 $('#pad').setAttribute('transform','translate('+(150+f)+' 1)')
 document.querySelectorAll('output').forEach((o,i)=>o.value=[d.toFixed(1)+' m',(f>0?'+':'')+f+' mm',v+' %',...joints.map(el=>el.value+'°')][i])
 motion=buildMotion(v,$('#grip').selectedIndex)
 $('#pressure').disabled=$('#finger').disabled
 contact=heldStates()
 release=contact.at(-1)
 let {vx,vy,x,y,omega}=release
 frames=[]
 for(let i=0;i<4000;i++){
  const t=i*dt,a=release.a+omega*t,s=Math.hypot(vx,vy),c=Math.cos(a)
  const end=c>=0?tip:-butt
  const edge=y+end*Math.sin(a)
  let result=''
  if(x+end*c>=d && Math.abs(edge-1.5)<=.6){
   result=Math.abs(a-release.a)>170*Math.PI/180?'Překročena rotace 170°':c>.866?'Zásah špičkou':'Odraz od terče'
  }else if(y<=.02+Math.max(butt*Math.sin(a),-tip*Math.sin(a))||x>d+.2)result='Mimo terč'
  frames.push({x,y,a,s,t,result,vx,vy,omega})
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
 $('#timeline').min=-duration
 $('#timeline').max=frames.length-1
 $('#go').textContent='Hodit'
 draw()
}
function draw(){
 const winding=index<0
 const sample=Math.floor(index)
 const hand=motion(sample*dt,true)
 const state=winding?contact[sample+duration]:frames[sample]
 const {x,y,a,s,t,result}=state
 $('#timeline').value=sample
 $('#moment').textContent=(sample>0?'+':'')+sample+' ms'
 $('#contact').textContent='Ukazovák '+(state.normal||0).toFixed(1)+' N · Moment '+(state.fingerMoment||0).toFixed(3)+' N·m'
 $('#driveLabel').textContent=$('#drive').value+' %'
 $('#padLabel').textContent=$('#pressure').disabled?'—':$('#pressure').value+' %'
 document.querySelector('#physics').hidden=view===6
 const energy=.5*(mass*s*s+inertia*state.omega**2)
 $('#physics').textContent='Energie '+energy.toFixed(1)+' J  ·  Síla ruky '+Math.round(state.force||0)+' N'
 knife.position.set(x,y,0)
 knife.rotation.z=a
 trail.geometry.setDrawRange(0,Math.max(0,Math.floor(index)+1))
 $('#result').textContent=result
 stats[0].textContent=Math.max(0,t).toFixed(3)+' s'
 stats[1].textContent=s.toFixed(1)+' m/s'
 stats[2].textContent=(winding?0:(a-release.a)/rad).toFixed(1)+'°'
 // Scale the tracking distance with the shorter edge on portrait screens.
 if(view===6){
  const r=Math.max(3.9,2.4/camera.aspect)
  camera.position.set(-.65+r*Math.sin(yaw),1.2,r*Math.cos(yaw))
  camera.lookAt(-.65,1,0)
  renderer.render(scene,camera)
  return
 }
 if(view===5){
  const radius=1.05/Math.min(1,camera.aspect)
  const theta=yaw-.48
  camera.position.set(x+radius*Math.sin(theta),y+.12*radius,radius*Math.cos(theta))
  camera.lookAt(x,y,0)
  renderer.render(scene,camera)
  return
 }
 const r=view===0?Math.max(3,(d+1)*(.36+1.22/Math.min(camera.aspect,1.65))):view===1?.72:view===3?Math.max(1.85,1.55/camera.aspect):2.3
 const u=view===0?(d-1.1)*.5:view===1?x:view===3?-.29:d,h=view===1?y:view===3?1.66:1.45
 if(view===4){
  const radius=.40/Math.min(1,camera.aspect)
  camera.position.set(hand.x+radius*Math.sin(yaw),hand.y+.08, radius*Math.cos(yaw))
  camera.lookAt(hand.x,hand.y,0)
  camera.rotateZ(-.52)
  renderer.render(scene,camera)
  return
 }
 const theta=yaw+[-.35,-1.16,-1.34,0][view]
 camera.position.set(u+r*Math.sin(theta),h+r*(view===0?.28:.15),r*Math.cos(theta))
 camera.lookAt(u,h,0)
 renderer.render(scene,camera)
}
document.querySelectorAll('nav button').forEach((button,i)=>button.onclick=()=>{
 $('nav .active').classList.remove('active')
 button.classList.add('active')
 view=[5,0,1,2,3,4,6][i]
 yaw=0
 draw()
})
canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){yaw-=e.movementX*.008;draw()}}
const svg=$('svg')
svg.onpointerdown=e=>{svg.setPointerCapture(e.pointerId);svg.onpointermove(e)}
svg.onpointermove=e=>{
 if(!$('#finger').disabled&&svg.hasPointerCapture(e.pointerId)){
  $('#finger').value=((e.clientX-svg.getBoundingClientRect().left)/svg.clientWidth-.5)*300
  prepare()
 }
}
document.querySelectorAll('input[type=range],select').forEach(el=>el.oninput=prepare)
let last,request
$('#timeline').oninput=()=>{
 playing=false
 cancelAnimationFrame(request)
 index=+$('#timeline').value
 $('#go').textContent=index===frames.length-1?'Hodit znovu':'Pokračovat'
 draw()
}
function tick(now){
 if(!playing)return
 index=Math.min(frames.length-1,index+Math.max(0,now-last)*($('#slow').checked?.2:1))
 last=now
 draw()
 if(index===frames.length-1){playing=false;$('#go').textContent='Hodit znovu'}
 else request=requestAnimationFrame(tick)
}
$('#go').onclick=()=>{
 if(!playing && matchMedia('(max-width:800px)').matches)$('article').scrollIntoView({block:'start'})
 if(index===frames.length-1||(index===0&&$('#go').textContent==='Hodit'))index=-duration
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
