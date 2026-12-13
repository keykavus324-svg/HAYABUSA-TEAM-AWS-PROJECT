import { Mesh, between, clamp, tint, TAU, type Skin, type V } from './ink3d'

type Axes = [V,V,V]
type Joint = { rest: V; origin: V; axes: Axes; slot: number }
type Rig = Skin & {
  points: Float32Array; normals: Float32Array; joints: Uint8Array; weights: Uint8Array
  bones: Record<string, Joint>; palette: Float32Array
}
type CostumeFile = {
  nodes: { name:string }[]
  meshes: { name:string; primitives: {attributes:Record<string,number>; indices:number}[] }[]
  skins: { joints:number[]; inverseBindMatrices:number }[]
  accessors: {bufferView:number; count:number}[]
  bufferViews: {byteOffset:number}[]
}

// Our GLB contains one indexed primitive per traveller. In the bind pose all
// joints have translation-only inverse binds, with local -Y down each limb.
export function readCast(file:ArrayBuffer, atlas:HTMLImageElement):Record<string,Rig>{
  const header=new DataView(file)
  if(header.getUint32(0,true)!==0x46546c67)throw Error('Missing character mesh')
  const length=header.getUint32(12,true)
  const doc:CostumeFile=JSON.parse(new TextDecoder().decode(new Uint8Array(file,20,length)))
  const at=(id:number)=>28+length+doc.bufferViews[doc.accessors[id].bufferView].byteOffset
  const floats=(id:number,width:number)=>new Float32Array(file,at(id),doc.accessors[id].count*width)
  const cast:Record<string,Rig>={}
  doc.meshes.forEach(({name,primitives},index)=>{
    const {attributes:a,indices}=primitives[0],skin=doc.skins[index]
    const inv=floats(skin.inverseBindMatrices,16), bones:Record<string,Joint>={}
    skin.joints.forEach((node,i)=>{
      const rest:V=[-inv[i*16+12],-inv[i*16+13],-inv[i*16+14]]
      bones[doc.nodes[node].name]={rest,origin:rest,axes:rotate(0),slot:i*12}
    })
    const count=doc.accessors[a.POSITION].count, vertices=new Float32Array(count*9)
    const uv=floats(a.TEXCOORD_0,2),spec=floats(a._SPECULAR,1)
    // Carry the baked occlusion in normal length, keeping the bridge vertex format.
    const normals=floats(a.NORMAL,3).slice(),ao=floats(a._OCCLUSION,1)
    for(let i=0;i<count;i++){
      vertices[9*i+6]=uv[2*i];vertices[9*i+7]=uv[2*i+1];vertices[9*i+8]=spec[i]
      normals[i*3]*=ao[i];normals[i*3+1]*=ao[i];normals[i*3+2]*=ao[i]
    }
    cast[name]={atlas,bones,vertices,palette:new Float32Array(skin.joints.length*12),
      indices:new Uint16Array(file,at(indices),doc.accessors[indices].count),
      points:floats(a.POSITION,3),normals,
      joints:new Uint8Array(file,at(a.JOINTS_0),count*4),weights:new Uint8Array(file,at(a.WEIGHTS_0),count*4)}
  })
  return cast
}

const plus=(a:V,b:V,t=1):V=>[a[0]+t*b[0],a[1]+t*b[1],a[2]+t*b[2]]
const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=([x,y,z]:V):V=>{const k=1/(Math.sqrt(x*x+y*y+z*z)||1);return [k*x,k*y,k*z]}
const ease=(t:number)=>t*t*(3-2*t)
function rotate(yaw:number,pitch=0,roll=0):Axes{
  const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(pitch),b=Math.sin(pitch),r=Math.cos(roll),l=Math.sin(roll)
  return [[r*c,l,-r*s],[b*s-a*l*c,r*a,c*b+l*s*a],[s*a+c*l*b,-b*r,c*a-b*l*s]]
}
function along(from:V,to:V,side:V):Axes{
  const up=unit(plus(from,to,-1)),front=unit(cross(side,up))
  return [cross(up,front),up,front]
}
function apply([x,y,z]:Axes,p:V):V{
  return [x[0]*p[0]+y[0]*p[1]+z[0]*p[2],x[1]*p[0]+y[1]*p[1]+z[1]*p[2],x[2]*p[0]+y[2]*p[1]+z[2]*p[2]]
}
function child(parent:Joint,bone:Joint){
  return plus(parent.origin,apply(parent.axes,plus(bone.rest,parent.rest,-1)))
}
// Solve a knee or elbow in the plane defined by its pole. Clamp reach instead
// of lengthening limbs as the foot plants or the supporting hand drops.
function hinge(start:V,target:V,a:number,b:number,pole:V):[V,V]{
  const delta=plus(target,start,-1),dir=unit(delta)
  const d=clamp(Math.hypot(...delta),Math.abs(a-b)+.001,a+b-.0001)
  const t=(d*d+a*a-b*b)/(2*d),h=Math.sqrt(Math.max(0,a*a-t*t))
  const bend=unit(cross(cross(dir,pole),dir))
  return [plus(plus(start,dir,t),bend,h),plus(start,dir,d)]
}

function skinVertices({vertices,points,normals,joints,weights,palette:p}:Rig){
  for(let i=0,k=0,j=0;i<points.length;i+=3,k+=4,j+=9){
    const x=points[i],y=points[i+1],z=points[i+2],nx=normals[i],ny=normals[i+1],nz=normals[i+2]
    let u=0,v=0,w=0,a=0,b=0,c=0
    for(let q=k;q<k+4;q++){
      if(!weights[q])continue
      const n=joints[q]*12,g=weights[q]/255
      u+=g*(p[n]*x+p[n+3]*y+p[n+6]*z+p[n+9]);a+=g*(p[n]*nx+p[n+3]*ny+p[n+6]*nz)
      v+=g*(p[n+1]*x+p[n+4]*y+p[n+7]*z+p[n+10]);b+=g*(p[n+1]*nx+p[n+4]*ny+p[n+7]*nz)
      w+=g*(p[n+2]*x+p[n+5]*y+p[n+8]*z+p[n+11]);c+=g*(p[n+2]*nx+p[n+5]*ny+p[n+8]*nz)
    }
    // The low hem folds back when it meets the planks rather than passing through them.
    if(v<.009){ w-=(.009-v)*.68; v=.009 }
    vertices[j]=u;vertices[j+1]=v;vertices[j+2]=w
    vertices[j+3]=a;vertices[j+4]=b;vertices[j+5]=c
  }
}

// Ankle path through contact, toe-off, recovery and extension. Tangents are
// continuous at the loop boundary, including at variable running speeds.
const gait:V[]=[[.24,.136,-.08],[-.14,.136,.014],[-.54,.32,.78],[-.72,.62,1.24],[-.48,.82,1.51],[-.14,.81,1.29],[.13,.714,.92],[.39,.608,.32],[.536,.411,-.03],[.467,.241,-.19]]
function footfall(phase:number):V{
  const n=gait.length,q=(phase%TAU)*n/TAU,j=Math.floor(q),t=q-j
  const a=gait[(j+n-1)%n],b=gait[j],c=gait[(j+1)%n],d=gait[(j+2)%n]
  const interpolate=(k:number)=>b[k]+.5*t*((c[k]-a[k])+t*(2*a[k]-5*b[k]+4*c[k]-d[k]+t*(3*(b[k]-c[k])+d[k]-a[k])))
  return [interpolate(0),interpolate(1),interpolate(2)]
}

type Stance={turn:number; swing:number; guard:number; channel:number; recoil:number}
// Share the travelling costumes and cloth constraints, but face the guardian
// while strafing and drive the upper body from the current casting gesture.
export function drawDuelist(rig:Rig,hero:string,time:number,step:number,speed:number,turn:number,lean:number,dip:number,swing:number,guard:number,channel:number,recoil:number){
  animate(rig,null,0,0,lean,dip,step,time,speed,hero,.5,0,{turn,swing,guard,channel,recoil})
}

function animate(rig:Rig,shadow:Mesh|null,x:number,lift:number,lean:number,crouch:number,step:number,time:number,run:number,hero:string,glide:number,jump:number,stance?:Stance){
  const b=rig.bones, general=hero==='masaru',shrine=hero==='kaede'
  const set=(bone:Joint,origin:V,axes:Axes)=>{
    bone.origin=origin;bone.axes=axes
    const i=bone.slot,p=rig.palette
    p.set(axes[0],i);p.set(axes[1],i+3);p.set(axes[2],i+6)
    p.set(plus(origin,apply(axes,bone.rest),-1),i+9)
  }
  const attach=(bone:Joint,parent:Joint,rotation:Axes)=>set(bone,child(parent,bone),rotation)
  const slide=ease(crouch),air=ease(clamp(lift))*(1-slide),walk=run*(1-slide)*(1-air),idle=1-run
  const descent=(jump-.5)*air
  const breath=Math.sin(time*2.14)*idle, sway=Math.sin(step-.5)*walk
  // Settle onto the trailing knee, sweep the free arm back, then gather the
  // weight over the leading foot. The head is levelled independently of the spine.
  const settle=Math.sin(Math.PI*glide), shift=slide*(glide-.5)
  const heading=stance?.turn ?? (Math.PI-.292+.175*Math.sin(time*.87))*idle+.23*lean
  const base=rotate(heading),root:V=[x,lift,0]
  const local=(p:V)=>plus(root,apply(base,p))
  const hips=b.hips, hipHeight=hips.rest[1]-.026+.009*breath-(.044+.058*Math.cos(2*step-1.09))*walk-air*.156-(stance?.115*idle+.085*stance.guard+.064*Math.abs(stance.swing):0)
  const drop=(general?.323:.35)-.029*settle, leanAngle=-lean*(.33-.19*slide)+.055*sway
  const anchor=local([.027*sway+.022*breath-.064*slide+.05*shift,hipHeight+(drop-hipHeight)*slide,-.158*slide+.058*shift])
  const spineTilt=.235*walk+.19*air+.14*descent+(1.23+.084*settle)*slide+(stance?.12*idle+.175*Math.abs(stance.swing)-.31*stance.channel-.9*stance.recoil:0)
  const twist=stance?.swing??0
  set(hips,anchor,rotate(heading+.128*sway+.27*slide,spineTilt*.58,leanAngle*.39+.08*slide))
  attach(b.waist,hips,rotate(heading+.33*slide-.36*twist,spineTilt*.89,leanAngle*.76+.16*slide))
  attach(b.chest,b.waist,rotate(heading-.192*sway+.675*slide-.23*shift-.16*air-.77*twist,spineTilt,leanAngle+.348*slide+.11*twist))
  attach(b.neck,b.chest,rotate(heading+.34*slide,spineTilt*.67-(hero==='ren'?.296*slide:0),leanAngle*.78+.1*slide))
  const nod=general?.606:shrine?.214:.067
  attach(b.head,b.neck,rotate(heading+.18*idle+.27*slide-.185*shift-.052*sway,.023*breath+.064*walk-.034*air+nod*slide-(stance?.138+.15*stance.channel:0),leanAngle*.56+(hero==='ren'?.155:-.14)*slide))

  for(const s of [-1,1]){
    const suffix=s===1?'L':'R', phase=step+(s===1?0:Math.PI)
    const thigh=b['thigh'+suffix], shin=b['calf'+suffix], boot=b['boot'+suffix]
    const [reach,altitude,roll]=footfall(phase), hip=child(hips,thigh)
    const idleFoot:V=[s*(stance?.332:shrine?.203:.253),boot.rest[1],s*(stance?.265:.083)]
    const stride:V=[s*(.124+.061*altitude),Math.max(boot.rest[1],altitude),reach]
    const leap:V=s>0?[.204,.514-.297*descent,.284+.55*descent]:[-.255,.615+.202*descent,-.735+.4*descent]
    const skid:V=s>0?[.486-.115*shift,boot.rest[1]+.005,.485-.153*shift]:[-.343+.089*shift,.197,-.984-.037*shift]
    const foot=local(between(between(between(idleFoot,stride,run),leap,air),skid,slide))
    const pole:V=s>0?[.14+slide*.36,.84*slide,1]:[-.14-.6*slide,-.303*slide,1-.81*slide]
    const [knee,ankle]=hinge(hip,foot,thigh.rest[1]-shin.rest[1],shin.rest[1]-boot.rest[1],apply(base,pole))
    set(thigh,hip,along(hip,knee,base[0]));set(shin,knee,along(knee,ankle,base[0]))
    const pitch=walk*roll+air*(s>0?.43:1.19)+(s<0?(general?2.11:2.03)*slide:0)
    set(boot,ankle,rotate(heading+s*(.23*idle+.065*run+.345*slide),pitch,-s*.058*slide))
    const ground=clamp(1-(ankle[1]-boot.rest[1])*2.62)
    if(shadow&&ground>.04){
      const toe=plus(ankle,boot.axes[2],.17)
      shadow.shadow(ankle[0],ankle[2],.173,.236,.83*ground)
      shadow.shadow(toe[0],toe[2],.145,.172,.69*ground)
    }
    if(slide>.15 && s<0)shadow?.shadow(knee[0],knee[2],.265,.44,slide*.77)

    const upper=b['arm'+suffix], fore=b['forearm'+suffix], hand=b['hand'+suffix]
    const shoulder=child(b.chest,upper),thrust=Math.cos(phase+.44)
    const elbowPitch=.31+1.071*thrust
    const start=apply(rotate(0,elbowPitch,s*.394),[0,fore.rest[1]-upper.rest[1],0])
    const end=apply(rotate(0,elbowPitch-1.432,-s*.196),[0,hand.rest[1]-fore.rest[1],0])
    const ready:V=[s*(shrine?.405:.407)+breath*.009,hand.rest[1]+.033+breath*.013,s*.067]
    const flying:V=s>0?[.765,1.597+.67*descent,-.278+.54*descent]:[-.64,1.708-.39*descent,.776-.59*descent]
    const braced:V=s>0?[.77+.12*settle,.341-.131*settle,-.253-.392*shift]:[shrine?-.286:-.392,shrine?.111:.097,.351-.137*shift]
    // Allow room for the lined cuffs on the return swing, especially beside the obi.
    const clearance=(shrine?.168:.072)*ease(clamp((thrust+.2)/1.2))
    const moving=plus(plus(shoulder,apply(base,plus(start,end))),base[0],s*clearance)
    let target=between(between(between(local(ready),moving,run),local(flying),air),local(braced),slide)
    if(stance){
      const reach=clamp(s*twist),pull=clamp(-s*twist)
      const resting:V=[s*(.473+.085*pull),1.26+.04*s+.022*breath,.24-pull*.638]
      let arm=between(resting,[s*.463,1.828,.84],reach)
      arm=between(arm,[s*.079,1.78,.55],stance.guard)
      arm=between(arm,[s*.676,2.32,.235],stance.channel)
      const weight=Math.max(.76*idle,Math.abs(twist),stance.channel,stance.guard)*(1-slide)
      target=between(target,local(arm),weight)
    }
    const [elbow,wrist]=hinge(shoulder,target,upper.rest[1]-fore.rest[1],fore.rest[1]-hand.rest[1],apply(base,[s*.495,-.44,-1]))
    set(upper,shoulder,along(shoulder,elbow,base[0]));set(fore,elbow,along(elbow,wrist,base[0]))
    const brace=s<0 ? ease(clamp((slide-.34)/.66)) : 0
    const palm=rotate(heading-.415,1.225,-.46)
    set(hand,wrist,brace ? along(wrist,plus(wrist,between(fore.axes[1],palm[1],brace),-1),between(fore.axes[0],palm[0],brace)) : fore.axes)
    if(slide>.1 && s<0)shadow?.shadow(wrist[0],wrist[2]-.05,.184,.251,slide*.83)
    // The front lappets hinge at the belt, never across the gap between thighs.
    // Only the advancing knee lifts its panel; the rear lining stays in the slipstream.
    const advance=(knee[0]-hip[0])*base[2][0]+(knee[2]-hip[2])*base[2][2]
    const rise=run*clamp(Math.atan2(advance,Math.max(-.205,hip[1]-knee[1])),0,1.94)
    const front=b['fold'+suffix], trail=clamp(-advance*2.4)*run
    const swing=ease(clamp(rise*.59))
    if(front){
      const hingePoint=child(hips,front)
      const pin=plus(hingePoint,base[2],-(shrine?.074:.105)*swing)
      pin[1]+=(shrine?.044:.105)*swing-.063*slide*swing
      const angle=-(.04+.87*rise)+.66*trail+.39*slide*(1-swing)
      set(front,pin,rotate(heading+s*(.168*swing+.162*slide),angle,s*(.02+.037*walk)))
    }
    const trailing=b['flap'+suffix]
    const tug=.045*run*Math.sin(phase-.8)+.029*Math.sin(time*4.4+s)
    const flare=.02+run*.276+.49*trail+.78*slide+air*.16+tug
    attach(trailing,hips,rotate(heading+.117*slide-s*.124*trail,flare,s*(.01+.019*walk+.201*trail)))
  }

  // Secondary chains remain attached to their moving pivots while trailing in the wind.
  if(general){
    for(let i=0;i<4;i++){
      const wave=time*6.5-i*1.42, flex=.325+.57*run+slide*.69+air*.1
      const give=i/3
      attach(b['cloak'+i],i?b['cloak'+(i-1)]:b.chest,rotate(heading+(.54-.29*give)*slide+.115*give*Math.sin(wave*.73),flex+.19*Math.sin(wave)*give-.052*i,.067*Math.sin(wave)+.14*run-lean*.25*give))
    }
  }else{
    if(shrine)for(let i=0;i<4;i++){
      const wave=time*7.37-i*1.81
      attach(b['tail'+i],i?b['tail'+(i-1)]:b.head,rotate(heading-.23,.261+.78*run+.32*slide+.214*Math.cos(wave),.182+.35*Math.sin(wave*.64)-lean*.61))
    }
    for(let j=0;j<2;j++)for(let i=0;i<8;i++){
      const k=`sash${j}_`,bone=b[k+i], parent=i?b[k+(i-1)]:shrine?b.waist:b.chest
      const at=child(parent,bone), gust=i*1.18-time*4.37-step*.348+j*1.98
      // Lead the first links clear of the collar or obi before catching the wind.
      const free=ease(clamp(i/3))
      const rootBias=shrine?.28:.44
      const dir=plus([-(rootBias+free*(.99-rootBias))-.11*Math.cos(gust)-lean*.23*free,
        -.093+.134*run+(.059+.32*free)*Math.sin(gust)-.248*slide*(1-free)-j*.134,
        .09*Math.cos(gust)],base[2],-(.78-.48*free+.28*run))
      set(bone,at,along(at,plus(at,dir),[.1,1,.34*Math.cos(.83*gust)]))
    }
  }
  if(!shadow){skinVertices(rig);return}
  // Project the moving skeleton onto the bridge. Upper parts cast a wider,
  // lighter shadow than the knee and palm in contact with the ground.
  const darken=(joint:Joint,radius:number,strength:number)=>{
    const [u,h,w]=joint.origin
    const width=radius+.073*h
    shadow.shadow(u-.18*h,w-.75*h,width,width*1.45,strength*clamp(1-lift*.48))
  }
  darken(b.head,hero==='ren'?.417:.29,.47)
  darken(b.chest,.431,.41)
  darken(b.hips,.368,.44)
  for(const side of ['L','R']){
    darken(b['forearm'+side],.164,.31)
    darken(b['calf'+side],.211,.33)
  }
  skinVertices(rig)
}

export function drawRunner(m:Mesh, x:number, lift:number, lean:number, crouch:number, step:number, time:number, running:boolean, hero:string, shadow:Mesh, run:number, rig?:Rig, glide=.5, jump=0) {
  m.skin=rig
  if(rig)return animate(rig,shadow,x,lift,lean,crouch,step,time,run,hero,glide,jump)
  // Retain the procedural costume if the separate wardrobe atlas cannot load.
  const shrine=hero==='kaede', general=hero==='masaru'
  const stride=running ? (1-clamp(lift*1.3))*(1-crouch) : 0
  const wave=Math.sin(step)*stride, air=clamp(lift*1.3)
  const hip=.974-.045*Math.cos(step*2)*stride+.012*Math.sin(time*3)-.095*air
  const sway=.036*wave+lean*.145, twist=.136*wave+.1*lean
  const coat=shrine?0xf1e7d5:general?0x273442:0x24232a
  const skirt=shrine?0xc52721:general?0x36313a:0x2b292b
  m.transform=([u,v,w])=>{
    const upper=clamp((v-.93)*1.72)
    return [x+u*(shrine?.89:general?1.12:1)+sway*v+.12*crouch*v+w*twist*upper,lift+v*(1-crouch*.58),w+v*.26*crouch+(.22*stride-u*twist)*upper]
  }
  for (const s of [-1,1]) {
    const swing=wave*s, swingBack=Math.max(0,-swing)
    const base:V=[s*.13,hip,.015]
    const knee:V=[s*.178,.544+.244*Math.max(0,swing)+air*(s>0?.29:.05),.112+.334*swing+air*s*.294]
    const ankle:V=[s*.175,.137+.43*swingBack+.085*Math.abs(swing)+air*(s>0?.115:.36),.526*swing-.158*stride+air*(s>0?.09:-.59)+crouch*s*.44]
    m.pole(base,knee,.174,.151,0x1b1c21,10,true)
    m.pole(knee,ankle,.133,.077,0x141319,10,true)
    for(let i=0;i<4;i++) {
      const u=.215+i*.182
      m.pole(between(knee,ankle,u),between(knee,ankle,u+.062),.142-u*.047,.138-u*.047,i%2 ? 0x685246 : 0x3d3430)
    }
    const foot:V=[ankle[0],ankle[1]-.081,ankle[2]+.16]
    m.pole([ankle[0],ankle[1]-.039,ankle[2]-.058],foot,.094,.077,0x211b19,10,true)
    m.box(ankle[0],ankle[1]-.101,ankle[2]+.043,.192,.042,.349,0x5b4737)
    const shoulder:V=[s*.28,hip+.547,.083-.093*swing]
    const elbow:V=[s*(.418+air*.13),hip+.22+.127*Math.abs(swing),.056-.309*swing-.165*stride]
    const wrist:V=[s*(.433+air*.223),hip-.066+.25*stride-swing*.216+.19*air,.125-.46*swing-.093*stride]
    m.pole(shoulder,elbow,.196,.131,coat,10,true)
    m.pole(elbow,wrist,.117,.077,0x19171b,9,true)
    m.pole(wrist,[wrist[0],wrist[1]-.075,wrist[2]+.086],.082,.063,0x231a17,9,true)
    if(shrine){
      m.pole(shoulder,elbow,.17,.216,coat,12,true)
      m.pole(elbow,between(elbow,wrist,.73),.216,.252,0xe6d5bb,12,true)
      m.pole(between(elbow,wrist,.65),between(elbow,wrist,.74),.253,.255,0x9a1c1c,12)
      continue
    }
    for(let j=0;j<3;j++) {
      const q=j*.223
      const radius=(general?.26:.215)-j*.01
      m.pole(between(shoulder,elbow,q),between(shoulder,elbow,q+.23),radius-.03,radius,general?0x263142:0x302b2a,10,true)
      m.pole(between(shoulder,elbow,q+.204),between(shoulder,elbow,q+.252),radius,radius,general?0xc28c43:j===0?0x987048:0x181317,10)
      m.pole(between(elbow,wrist,.2+q),between(elbow,wrist,.245+q),.12-q*.041,.12-q*.041,0x785337)
    }
  }
  const n=26
  const ring=(i:number,h:number,rx:number,rz:number,trail:number,ruffle:number):V=>{
    const a=TAU*i/n, pleat=1+(i%2?.063:-.055)
    return [Math.cos(a)*rx*pleat+ruffle*(.068*Math.sin(time*7+i*.36)-lean*.16),hip+h+ruffle*(.082*Math.cos(i*12)+.044*Math.sin(time*8+i)),Math.sin(a)*rz*pleat+trail-ruffle*.17*stride]
  }
  const panels=Array.from({length:n},(_,i)=>{
    const waist=ring(i,.116,.258,.176,-.018,0), hem=ring(i,shrine?-.5:-.39,shrine?.55:.449,.363,-.162,1)
    return { top:ring(i,.636,.319,.204,.111,0),waist,hem,trim:between(waist,hem,.89),edge:between(waist,hem,.92) }
  })
  for (let i=0;i<n;i++) {
    const seam=1-.29*(i%2)+.18*Math.cos((i+.5)*TAU/n)
    const a=panels[i], b=panels[(i+1)%n]
    m.quad(a.top,b.top,b.waist,a.waist,tint(coat,seam))
    m.quad(a.waist,b.waist,b.trim,a.trim,tint(skirt,seam))
    m.quad(a.trim,b.trim,b.edge,a.edge,tint(shrine?0xf8ce8a:general?0xd89e4d:0x85603e,seam))
    m.quad(a.edge,b.edge,b.hem,a.hem,tint(shrine?0x981c15:0x241f1e,seam))
    if(!general && !shrine && i%3!==0) m.tri(a.hem,b.hem,ring(i+.5,-.55,.428,.396,-.202,1),tint(0x1c1c22,seam))
  }
  const band=(y:number,width:number,r:number,c:number,z=0)=>m.pole([0,hip+y,z],[0,hip+y+width,z],r,r,c,18,true)
  band(.046,.15,.287,0x3d2319);band(.17,.037,.3,0x8a2315);band(.104,.044,.297,0x1b1417)
  m.box(0,hip+.126,-.293,.12,.086,.024,0xb18c57)
  // The family crest embroidered on the back of the robe.
  const mark:V=[0,hip+.405,-.15]
  m.pole(mark,[0,mark[1],-.162],.106,.106,0xbea073,20,true)
  m.pole([0,mark[1],-.164],[0,mark[1],-.169],.084,.084,0x181519,20,true)
  m.tri([-.067,mark[1]-.026,-.176],[0,mark[1]+.055,-.176],[.067,mark[1]-.026,-.176],0xcdb187)
  band(.61,.346,.186,0x1c1819,.115)
  for(let i=0;i<15;i++) {
    const dx=.158*Math.sin(i*2.3)
    m.pole([dx,hip+.93,.018],[dx+.077*Math.sin(time*6+i),hip+.469+.138*Math.cos(i),-.166],.025,.002,0x151419,4)
  }
  band(.596,.116,.274,0x7e130e,.089);band(.646,.061,.281,0xb71d11,.094);band(.705,.087,.255,0xdf2916,.105)
  if(shrine){
    // Kaede's ivory fox mask, obi and windblown ponytail.
    band(.04,.146,.291,0xb61918);band(.105,.029,.297,0xffba5d)
    for(const side of [-1,1])m.pole([0,hip+.135,-.31],[side*.212,hip+.175,-.334],.048,.104,0xc8191a,6,true)
    band(.822,.217,.213,0x19181e,.116);band(1.001,.078,.165,0x211c27,.11)
    m.pole([0,hip+1.018,.035],[.062,hip+1.149,-.111],.066,.087,0xb31713,10,true)
    let hair:V=[.062,hip+1.149,-.111]
    for(let i=1;i<=12;i++){
      const p=i/12
      const tail:V=[.062+.44*p+.148*p*Math.sin(6*p-time*5),hip+1.149-.88*p**1.35+.07*p*Math.sin(time*7+p*4),-.11-.42*p-.23*p*stride]
      m.pole(hair,tail,.104*(1.1-p)+.03,.113*(1-p),i===1?0xd7a34e:0x191922,9)
      hair=tail
    }
    const face:V=[-.193,hip+.969,-.153]
    for(const s of [-1,1]){
      const cheek:V=[face[0]+s*.128,hip+.963,-.1]
      m.tri(face,cheek,[face[0]+s*.126,hip+1.142,-.065],0xffefcb,3)
      m.tri(face,cheek,[face[0],hip+.807,-.089],0xf9e9ce,3)
      m.tri([face[0]+s*.018,hip+.935,-.168],[face[0]+s*.104,hip+.974,-.151],[face[0]+s*.052,hip+.905,-.154],0xa31a0c,3)
    }
  }else if(general){
    // Masaru's stepped lacquer helmet, brass crest and layered crimson mantle.
    for(let j=0;j<4;j++){
      const r=.342-j*.039
      band(.648+j*.092,.089,r,0x252b38,.117)
      band(.648+j*.092,.017,r+.008,0xe8af60,.117)
    }
    m.pole([0,hip+.985,.12],[0,hip+1.136,.12],.237,.11,0x232834,16,true)
    band(1.13,.045,.113,0xb68639,.12)
    for(const s of [-1,1]){
      const root:V=[s*.138,hip+.995,.124], bend:V=[s*.349,hip+1.142,.119]
      m.pole(root,bend,.092,.059,0xb67d33,8,true)
      m.pole(bend,[s*.425,hip+1.418,.176],.06,.002,0xe7b45c,8,true)
    }
    const cape=(u:number,v:number):V=>[
      u*(.253+.185*v)+v*(.115+.084*Math.sin(time*5-v*3)-lean*.14),
      hip+.596-v*(.86-.082*Math.abs(u)+.055*Math.sin(time*7+u*4)),
      -.16-v*(.498+.27*stride)+.037*Math.cos(16*u+v*2),
    ]
    for(let i=-8;i<8;i++){
      const u=i/8,w=(i+1)/8, fold=.83+.19*Math.cos(16*u)
      m.quad(cape(u,0),cape(w,0),cape(w,.9),cape(u,.9),tint(0xb22112,fold))
      m.quad(cape(u,.9),cape(w,.9),cape(w,.93),cape(u,.93),tint(0xf4bd5c,fold))
      m.quad(cape(u,.93),cape(w,.93),cape(w,1),cape(u,1),tint(0x8c1c0f,fold))
    }
  }else{
  // Kasa, with a dark underside, woven ridges and a frayed brim.
  const hat=(i:number,r:number,y:number):V=>[Math.cos(i)*r,hip+y-.116*Math.sin(i)*r+.008*Math.sin(19*i),.144+Math.sin(i)*r]
  const crown=hat(0,0,1.198)
  for (let i=0;i<54;i++) {
    const a=i*TAU/54,b=(i+1)*TAU/54, k=.99+.19*Math.cos(a)+.11*Math.sin(i*7)+.31*Math.sin(a)
    const left=hat(a,.581,.884),right=hat(b,.581,.884)
    m.tri(left,right,crown,tint(0x604932,k))
    for(const r of [.43,.74,.95]){
      const ridge=(pt:V,f:number)=>{const p=between(crown,pt,f);p[1]+=.005;return p}
      m.quad(ridge(left,r),ridge(right,r),ridge(right,r+.024),ridge(left,r+.024),tint(r===.95?0xbe8e51:0x251d18,k))
    }
    m.quad(hat(a,.58,.89),hat(b,.58,.89),hat(b,.584,.857),hat(a,.584,.857),tint(0x99744b,k))
    m.tri(hat(a,.58,.854),hat(b,.58,.854),hat(0,0,.846),0x151215)
    m.tri(hat(a,.575,.884),hat(a+.016,.576,.883),hat(a+.072,.604,.82+.071*Math.sin(5*i)),0x5c452b)
  }
  band(1.155,.033,.087,0x35251c,.144)
  }
  for(let layer=0;layer<3;layer++) {
    const silk=(i:number,edge:number):V=>{
      const p=i/21, t=p*9-time*(running ? 10 : 5)+layer*1.41
      const length=(general?.68:1.21)+.15*layer
      return [-.135-length*p+.105*Math.sin(t)*p-lean*p*.24,hip+.68-(running?.1:.39)*p+.204*p*Math.sin(t)+edge*((shrine?.055:.086)-.016*layer)*(1.07-.48*p+.23*Math.sin(t*1.7))-layer*(.03+.079*p),-.088-p*(running?1.24:.572)+.188*p*Math.cos(t)]
    }
    const end=21-layer*3
    for(let i=0;i<end;i++) {
      const c=tint(layer===0?0xdc2011:layer===1?0x8e120a:0xba170b,.82+.24*Math.cos(time*8-i*.55))
      m.quad(silk(i,1),silk(i+1,1),silk(i+1,-1),silk(i,-1),c,3)
      m.quad(silk(i,1.13),silk(i+1,1.13),silk(i+1,.99),silk(i,.99),tint(c,1.55),3)
      if(i>end-7) m.tri(silk(i,-1),silk(i+1,-1),silk(i+2,-1.63),0xc7180e,3)
    }
    m.tri(silk(end,1),silk(end,-1),silk(end+3,1.1),0xdb2211,3)
  }
  m.transform=undefined
}
