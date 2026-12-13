import { clamp, ease, type Encounter, type Warden } from './combat'
import { openRenderer, prepareRaster, type Geometry, type Light } from './sculpt'

// All three bestiary meshes use the same quantized glTF layout. The root bind pose
// is in arena space; each joint is a local pivot, with no rotation at rest.
type V = [number,number,number]
type Marker = [number,number,number,number]
type Gltf = {
  nodes:{ name:string; children?:number[]; translation?:V }[]
  meshes:{ primitives:{ attributes:Record<string,number>; indices:number }[] }[]
  skins:{ joints:number[]; inverseBindMatrices:number }[]
  images:{ bufferView:number; mimeType:string }[]
  bufferViews:{ byteOffset:number;byteLength:number;byteStride?:number }[]
  accessors:{ bufferView:number;count:number }[]
  extras:{ markers:Record<string,Marker> }
}
type Joint={name:string;parent:number;bind:V;offset:V}
interface Guardian extends Geometry { joints:Joint[]; markers:Record<string,Marker>; kernel:WebAssembly.Module }
const {sin,cos}=Math
export async function loadGuardian(id:Warden['id']):Promise<Guardian>{
  const [response,kernel]=await Promise.all([fetch(`/boss/${id}.glb`),prepareRaster()])
  if(!response.ok)throw Error('Guardian mesh unavailable')
  const file=await response.arrayBuffer(), head=new DataView(file)
  if(head.getUint32(0,true)!==0x46546c67 || head.getUint32(4,true)!==2)throw Error('Invalid guardian mesh')
  const jsonLength=head.getUint32(12,true), bin=jsonLength+28
  const doc:Gltf=JSON.parse(new TextDecoder().decode(new Uint8Array(file,20,jsonLength)))
  const bytes=(i:number)=>{const v=doc.bufferViews[i];return new Uint8Array(file,bin+v.byteOffset,v.byteLength)}
  const data=(i:number)=>bytes(doc.accessors[i].bufferView)
  const prim=doc.meshes[0].primitives[0],verts=data(prim.attributes.POSITION),faces=data(prim.indices)
  const skin=doc.skins[0],inv=new Float32Array(file,data(skin.inverseBindMatrices).byteOffset,skin.joints.length*16)
  const joints=skin.joints.map((index,i):Joint=>{
    const node=doc.nodes[index]
    const parent=skin.joints.findIndex(k=>doc.nodes[k].children?.includes(index))
    return {name:node.name,parent:parent*12,bind:[-inv[i*16+12],-inv[i*16+13],-inv[i*16+14]],offset:node.translation ?? [0,0,0]}
  })
  const texture=doc.images[0],url=URL.createObjectURL(new Blob([bytes(texture.bufferView)],{type:texture.mimeType}))
  const atlas=new Image()
  try{atlas.src=url;await atlas.decode()}finally{URL.revokeObjectURL(url)}
  return {joints,vertices:verts,indices:new Uint16Array(file,faces.byteOffset,doc.accessors[prim.indices].count),markers:doc.extras.markers,atlas,kernel}
}

// Poses are direct functions of simulation time. Replaying or resuming a frame
// never changes a joint or a contact point, even on a slow device.
function rigging(model:Guardian){
  const joints=model.joints, indices=new Map(joints.map((j,i)=>[j.name,6*i]))
  const local=new Float32Array(joints.length*6),world=new Float32Array(joints.length*12),palette=new Float32Array(world.length)
  function set(name:string,rx=0,ry=0,rz=0,x=0,y=0,z=0){
    const i=indices.get(name)
    if(i===undefined)return
    local[i]=rx;local[i+1]=ry;local[i+2]=rz;local[i+3]=x;local[i+4]=y;local[i+5]=z
  }
  function solve(){
    for(let j=0;j<joints.length;j++){
      const index=j*6,n=j*12,{parent:p,bind:q,offset:v}=joints[j]
      const a=local[index],b=local[index+1],c=local[index+2],sx=sin(a),sy=sin(b),sz=sin(c),cx=cos(a),cy=cos(b),cz=cos(c)
      const x=v[0]+local[index+3],y=v[1]+local[index+4],z=v[2]+local[index+5]
      const xx=cy*cz,xy=cy*sz,xz=-sy,yx=sx*sy*cz-cx*sz,yy=sx*sy*sz+cx*cz,yz=sx*cy,zx=cx*sy*cz+sx*sz,zy=cx*sy*sz-sx*cz,zz=cx*cy
      for(let k=0;k<3;k++){
        const u=p+4*k,d=n+4*k
        const m=p<0?Number(k===0):world[u],h=p<0?Number(k===1):world[u+1],l=p<0?Number(k===2):world[u+2]
        world[d]=palette[d]=m*xx+h*xy+l*xz
        world[d+1]=palette[d+1]=m*yx+h*yy+l*yz
        world[d+2]=palette[d+2]=m*zx+h*zy+l*zz
        world[d+3]=m*x+h*y+l*z+(p<0?0:world[u+3])
        palette[d+3]=world[d+3]-world[d]*q[0]-world[d+1]*q[1]-world[d+2]*q[2]
      }
    }
  }
  const point=(name:string):V=>{
    const [joint,x,y,z]=model.markers[name],p=joint*12
    const row=(u:number)=>palette[u]*x+palette[u+1]*y+palette[u+2]*z+palette[u+3]
    return [row(p),row(p+4),row(p+8)]
  }
  return {set,solve,point,palette}
}

export function guardian3d(model:Guardian,boss:Warden,screen:HTMLCanvasElement){
  const {point,set,solve,palette}=rigging(model)
  const renderer=openRenderer(model,model.kernel)
  const oni=boss.id==='guren',fox=boss.id==='yukari',dragon=boss.id==='raiko'
  const rgb=parseInt(boss.color.slice(1),16),color:V=[(rgb>>16)/255,((rgb>>8)&255)/255,(rgb&255)/255]
  let yaw=0,pitch=0,spin=0,rise=0,pointer=-1,oldX=0,oldY=0,dragged=false,ready=true,then=0,orbit=0
  const down=(ev:PointerEvent)=>{
    if(!ready||!ev.isPrimary||ev.button!==0)return
    if(!dragged){spin=yaw=orbit;dragged=true}
    pointer=ev.pointerId;oldX=ev.clientX;oldY=ev.clientY
    screen.setPointerCapture(pointer)
  }
  const move=(ev:PointerEvent)=>{
    if(!ready||ev.pointerId!==pointer)return
    const r=Math.max(295,Math.min(screen.clientWidth,screen.clientHeight))
    spin=clamp(spin+(ev.clientX-oldX)*2.65/r,-1.04,1.04)
    rise=clamp(rise+(ev.clientY-oldY)*.83/r,-.21,.2)
    oldX=ev.clientX;oldY=ev.clientY
  }
  const up=()=>{pointer=-1}
  screen.addEventListener('pointerdown',down);screen.addEventListener('pointermove',move)
  screen.addEventListener('lostpointercapture',up);screen.addEventListener('pointercancel',up)

  function pose(f:Encounter,still:boolean){
    const time=f.age,dt=clamp(time-then,0,.1);then=time
    const t=still?0:time
    ready=f.mode==='ready'
    if(!ready){spin=rise=0;dragged=false;pointer=-1}
    const follow=still?1:1-Math.exp(-dt*(ready?14:8))
    yaw+=(spin-yaw)*follow;pitch+=(rise-pitch)*follow
    const sway=still?.18:1, press=f.threat?1-f.threat.left/f.threat.duration:0
    const windup=ease(press*1.61),closing=ease((press-.61)*2.67),brace=windup-.49*closing
    const crush=clamp(f.lunge/.455),snap=sin(Math.PI*crush**1.7),strike=sin(Math.PI*crush)
    const stun=ease(f.stun/.67),phase=sin(Math.PI*f.phaseTime/1.33),death=f.hp?ease(f.ending/1.14):0
    const flinch=ease(f.recoil/.28),angry=f.fury?1:0, roar=clamp(.71*closing+.82*crush+phase)
    const breath=sin(t*(fox?2.51:2.08)+.25), lean=f.x
    const active=f.threat?.hand??f.lastArm, sweep=Number(!!f.threat?.piercing)
    const float=dragon?.5+.5*sin(t*2.37):0
    const track=ready?0:lean, swing=ready&&!dragged ? -.56*(1-ease(time/2.22))+.19*sin(t*.92-.4) : 0
    const motion=sway*(.048*sin(t*1.32)+.11*track-.077*active*brace+strike*.082*active)
    orbit=yaw+swing*(still?0:1)
    const rootAngle=orbit+motion
    const down=stun*.082+death*.202, retreat=-.117*windup+.167*snap+.043*closing-.125*flinch
    const side=(dragon?.078:fox?.095:.027)*sin(t*1.19)+.066*track
    set('root',pitch+sway*(.048*strike-.036*windup-.018*breath),rootAngle,sway*.029*sin(t*1.71),side*sway,.02*float-down,retreat+.053*angry)
    set('spine',.03*breath+.18*stun+.107*strike-.085*windup,.064*track-.11*sweep*active,.039*breath+.102*flinch*f.side,0,.012*breath,.05*float)
    set('chest',-.055*breath-.094*phase+.037*flinch,.065*active*brace,-.036*active*brace,0,.012*breath,.015*breath)
    set('neck',-.084*windup+.18*stun+.041*cos(t*1.54),.091*track+.085*sin(t*1.031),.065*sin(t*1.37),dragon?.024*sin(t*1.68):0,.017*breath,.048*cos(t*1.85))
    const pitchHead=(fox?.033:-.012)+.06*sin(t*2.12)-.23*phase-.186*flinch+.12*closing+.144*strike-.048*crush+.204*death
    set('skull',pitchHead,.18*track-.06*sin(t*1.42)+.11*flinch*f.side,.063*cos(t*2.24)+.108*flinch*f.side-.072*press*active,0,-.04*stun+.01*breath,.051*breath+.082*snap)
    set('jaw',-.072+.075*breath+roar*(fox?.282:oni?.30:.329)+.053*flinch+.068*angry,0,.012*cos(t*6.21))
    set('crest',.054*breath-.16*flinch,0,.04*sin(2.24*t))
    set('beard',.11*sin(t*3.1)+.29*strike-.085*press,.16*sin(t*1.58),.15*cos(t*2.54))
    set('pendant',.04+.053*sin(t*2.76)-.179*strike,.16*sin(2.2*t),.057*sin(t*2.11)+.113*active*strike)
    for(const sign of [-1,1]){
      const s=sign>0?'R':'L',strong=sign===active||f.threat?.move==='nova',q=strong?1:dragon?.31:fox?.6:.152
      const reach=crush*q,swing=sin(t*2.26+sign*1.17),pull=q*brace
      const flick=sin(t*1.64+sign*.46)
      set('ear'+s,-.092*breath+.284*flinch+.21*press,sign*(.209*flick-.245*press),sign*(.079*sin(t*3+sign)+.16*windup+.14*stun))
      set('brow'+s,-.072*roar,0,sign*(.07*windup+.04*breath))
      set('mane'+s,.084*cos(t*2.7),sign*(.12*sin(t*2.22)+.152*phase),sign*(.091*flick+.135*strike))
      set('tassel'+s,.11*breath-.144*windup+.163*crush,sign*.095*cos(t*3+sign),sign*.104*sin(t*3.8+sign)+.18*flinch*f.side)
      const overhead=oni?.62:dragon?.38:.309
      set('shoulder'+s,-overhead*pull+.083*reach+.16*stun+.051*swing,sign*(.069*flick+.139*pull-.116*strike),sign*(.095*pull-.08*stun+.021*swing),0,.049*pull-.031*stun,.025*breath)
      set('elbow'+s,-.35*pull+.16*reach+.032*flick,sign*(-.233*pull+.106*flick-.112*strike),sign*(.11*press-.03*swing),0,.039*pull,.069*reach)
      set('wrist'+s,.193*windup+.064*swing+.14*reach,sign*(.159*windup-.069*flick),sign*(-.183*pull+.23*reach+.096*swing),0,0,.054*snap*q)
      for(let d=0;d<5;d++){
        const curl=sin(t*3.72+d*1.36)*.094+.293*pull-.199*reach
        set('digit'+d+s,curl,sign*(d-2)*(.069*pull+.036*flick),sign*.031*sin(t*3.29+d))
        set('tip'+d+s,curl*.83+.056*breath,-sign*.135*curl,0)
      }
      if(dragon)for(let i=0;i<4;i++){
        const u=t*3.23-i*1.14+sign*.59
        set('whisker'+i+s,.14*cos(u),sign*.11*sin(u),sign*(.104*cos(u)+.133*roar/(i+1)))
      }
    }
    if(fox)for(let j=0;j<9;j++){
      const right=j>4?1:-1
      for(let i=0;i<3;i++){
        const a=t*1.94-.84*i+j*.891
        set(`tail${j}_${i}`,.15*sin(a*1.12)+.028*roar,.086*cos(a*1.38),.103*sin(a)+right*((.082+.035*i)*brace-.067*flinch))
      }
    }
    if(dragon)for(let j=0;j<14;j++){
      const u=t*1.75-j*.858
      set('coil'+j,.054*sin(u*1.24),.073*cos(u-.8),.063*sin(u)+.017*windup,0,.009*cos(u),.012*sin(u))
    }
    solve()
    const left=point('left'),right=point('right'),eyeL=point('eyeL'),eyeR=point('eyeR'),mouth=point('mouth')
    const light:Light={color,left,right,mouth,press,loss:death,anger:angry,hit:clamp(f.recoil*7),flare:phase,clock:t,focus:ready&&!still?1-ease(time/1.98):0}
    return {light,left,right,eyeL,eyeR,mouth,temple:point('temple'),heart:point('heart'),gem:point('gem'),hornL:point('hornL'),hornR:point('hornR'),active,pressure:press,windup,punch:strike,loss:death,stun,orbit}
  }
  return {pose,draw:(light:Light,size:number)=>renderer.draw(palette,light,size),destroy(){
    screen.removeEventListener('pointerdown',down);screen.removeEventListener('pointermove',move);screen.removeEventListener('pointercancel',up);screen.removeEventListener('lostpointercapture',up);renderer.destroy()
  }}
}
