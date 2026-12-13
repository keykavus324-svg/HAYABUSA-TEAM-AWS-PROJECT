import { clamp, ease, type Encounter, type Warden, type Zone, type Pulse } from './combat'
import { Mesh, software, rng, TAU } from '../game/ink3d'
import { drawDuelist, readCast } from '../game/ren'
import { guardian3d, loadGuardian } from './guardian3d'
import { magnify, projection } from './sculpt'

const {sin,cos,PI}=Math
const lerp=(a:number,b:number,v:number)=>a+(b-a)*v
const vivid='#fff1ad', gold='#ffac39', pearl='#fffcec', aqua='#5ef7ea'
type XY={x:number;y:number}
const mix=(a:XY,b:XY,v:number):XY=>({x:lerp(a.x,b.x,v),y:lerp(a.y,b.y,v)})
const sprite=async(path:string)=>{const img=new Image();img.src=path;await img.decode();return img}
const art=(id:string)=>sprite(`/boss/${id}.webp`)
export async function loadScene(id:Warden['id']){
  const [floor,model,halo,mist,crane,flash,flame,orb,burst,fault,wardrobe,mesh]=await Promise.all([
    art(id+'-court'),loadGuardian(id),art('circle'),sprite('/ink/kasumi.webp'),art('spirit'),art('spark'),art('blast'),
    art(id+'-orb'),art(id+'-burst'),art('splits'),
    sprite('/run/wardrobe.webp?v=lined-2'),fetch('/run/travellers.glb?v=lined-2').then(res=>{if(!res.ok)throw Error('costumes');return res.arrayBuffer()})
  ])
  return {floor,model,halo,mist,crane,flash,flame,orb,burst,fault,wardrobe,rigs:readCast(mesh,wardrobe)}
}
type Art=Awaited<ReturnType<typeof loadScene>>

// Both the skinned duelist and the active guardian are projected into the court.
export function stage(canvas:HTMLCanvasElement,figure:HTMLCanvasElement,pics:Art,b:Warden){
  const ctx=canvas.getContext('2d',{alpha:false})!
  const layer=document.createElement('canvas'),plate=layer.getContext('2d',{alpha:false})!
  const puppet=software(figure,pics.wardrobe),actor=new Mesh()
  const giant=guardian3d(pics.model,b,canvas)
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const oni=b.id==='guren',fox=b.id==='yukari'
  const warm=b.color,tip=b.flare
  const random=rng(b.ord*35042)
  const ash=Array.from({length:112},()=>({x:random(),y:random(),r:random()**2,d:random(),phase:random()*TAU}))
  const stars=Array.from({length:108},()=>({angle:random()*TAU,dist:random(),size:random(),spin:random()*9}))
  const colors=new Map<string,HTMLCanvasElement>()
  let W=0,H=0,S=0,ground=0,span=0,reach=0,portrait=false,unit=1,limit=1,small=0
  let clock=0,still=false,hand:XY={x:0,y:0},mouth:XY=hand,target:XY=hand,claw:XY=hand
  const glow=(x:number,y:number,r:number,tint:string,opacity:number,h=r,screen=true)=>{
    if(opacity<.003 || r<.1 || h<.1)return
    let stamp=colors.get(tint)
    if(!stamp){
      stamp=document.createElement('canvas');stamp.width=stamp.height=156
      const p=stamp.getContext('2d')!,g=p.createRadialGradient(78,78,0,78,78,78)
      g.addColorStop(0,tint);g.addColorStop(.17,tint+'ba');g.addColorStop(.47,tint+'45');g.addColorStop(.77,tint+'0f');g.addColorStop(1,tint+'00');p.fillStyle=g;p.fillRect(0,0,156,156);colors.set(tint,stamp)
    }
    ctx.globalAlpha=clamp(opacity);ctx.globalCompositeOperation=screen?'lighter':'source-over'
    ctx.drawImage(stamp,x-r,y-h,r*2,h*2);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'
  }
  const image=(texture:CanvasImageSource,x:number,y:number,w:number,h:number,angle=0,a=1,lit=false)=>{
    if(a<.002||w<.1||h<.1)return
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha=clamp(a);if(lit)ctx.globalCompositeOperation='lighter'
    ctx.drawImage(texture,-w/2,-h/2,w,h);ctx.restore()
  }
  const ellipse=(p:XY,rx:number,ry:number,color:string,line:number,alpha:number)=>{
    ctx.save();ctx.beginPath();ctx.ellipse(p.x,p.y,Math.max(.01,rx),Math.max(.01,ry),0,0,TAU);ctx.globalAlpha=clamp(alpha);ctx.lineWidth=line;ctx.strokeStyle=color;ctx.stroke();ctx.restore()
  }
  const project=(x:number,z:number):XY=>({x:W*.5+x*reach*(.742+.258*z),y:ground+span*(.824*z+.176*z*z)})
  const site=(z:number)=>H*(portrait?.153+.083*z:.209+.139*z)
  function resize(resolution=1){
    const w=canvas.clientWidth||1,h=canvas.clientHeight||1
    limit=Math.min(2,devicePixelRatio||1,Math.sqrt(1850000/(w*h)))
    unit=limit*resolution;W=layer.width=canvas.width=Math.round(w*unit);H=layer.height=canvas.height=Math.round(h*unit)
    S=Math.min(H,W*1.25);portrait=w/h<1.08
    small=clamp((portrait?762-h:579-h)/(portrait?200:260))
    ground=H*(portrait?.526-.02*small:.595-.053*small)
    span=H*(portrait?.189-.025*small:.238-.025*small)
    reach=Math.min(W*(portrait?.414:.423),H*.966)
    const cut=Math.round(pics.floor.height*(fox?.514:.462)),edge=H*(portrait?.424:.475)
    const width=Math.max(W,H*(portrait?1.11:1.44))
    plate.drawImage(pics.floor,0,0,pics.floor.width,cut,(W-width)/2,0,width,edge+2)
    plate.drawImage(pics.floor,0,cut,pics.floor.width,pics.floor.height-cut,(W-width)/2,edge,width,H-edge)
    const shade=plate.createLinearGradient(0,0,0,H);shade.addColorStop(0,'#090509c7');shade.addColorStop(.165,'#0e080d16');shade.addColorStop(.47,'#08040720');shade.addColorStop(.77,'#07060704');shade.addColorStop(1,'#050304b6');plate.fillStyle=shade;plate.fillRect(0,0,W,H)
    const vignette=plate.createRadialGradient(W*.5,H*.46,S*.22,W*.5,H*.46,Math.max(W*.65,H*.79));vignette.addColorStop(0,'#05030400');vignette.addColorStop(.58,'#06050920');vignette.addColorStop(1,'#090709ba');plate.fillStyle=vignette;plate.fillRect(0,0,W,H)
    puppet.resize(1)
  }
  function wisps(front:boolean){
    ctx.save();ctx.globalCompositeOperation='lighter'
    for(const a of ash){
      if((a.d>.84)!==front)continue
      const t=a.phase+clock*(.51+a.d),u=(a.x+clock*.017*a.d+.032*cos(t))%1,v=(a.y+clock*(.018+.037*a.d)*(fox?1:-1)+10000)%1
      const x=u*W,y=(front?v:.06+v*.52)*H,fade=Math.max(0,sin(v*PI))
      ctx.fillStyle=fox?pearl:a.r>.68?tip:warm;ctx.globalAlpha=clamp((.36+.33*sin(t*2.6)+.25*a.d)*fade)
      const r=(.0007+.0021*a.r)*(front?1.48:1)*S
      ctx.beginPath()
      if(oni||fox){
        ctx.ellipse(x,y,r,fox?r*.91:r*.43,t,0,TAU);ctx.fill()
      }else{
        const rain=(a.y+clock*(.64+.43*a.d))%1*H
        ctx.globalAlpha*=.36;ctx.strokeStyle=tip;ctx.lineWidth=Math.max(.65,unit*a.r)
        ctx.moveTo(x,rain);ctx.lineTo(x-r*1.9,rain+r*7.1);ctx.stroke()
      }
    }
    ctx.restore()
  }
  // Subdivide in the normal direction. Small secondary branches follow the main
  // strike so lightning forks rather than oscillating between two straight lines.
  function lightning(a:XY,p:XY,width:number,color:string,flicker:number,bend:number){
    if(width<.28)return
    const rand=rng(137+Math.floor(flicker)*697)
    const path=(from:XY,to:XY,amp:number,depth:number)=>{
      const points=[from]
      const trace=(l:XY,r:XY,rough:number,n:number)=>{
        if(n===0){points.push(r);return}
        const mid=mix(l,r,.412+rand()*.165)
        const len=Math.hypot(l.x-r.x,l.y-r.y)||1,off=(rand()*2-1)*rough
        mid.x+=off*(r.y-l.y)/len;mid.y-=off*(r.x-l.x)/len
        trace(l,mid,rough*.58,n-1);trace(mid,r,rough*.58,n-1)
      }
      trace(from,to,amp,depth);ctx.beginPath();ctx.moveTo(from.x,from.y)
      for(const q of points)ctx.lineTo(q.x,q.y)
      return points
    }
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineJoin='round';ctx.lineCap='round'
    const points=path(a,p,bend,5)
    ctx.strokeStyle=color;ctx.lineWidth=width*9;ctx.globalAlpha=.075;ctx.stroke();ctx.lineWidth=width*4;ctx.globalAlpha=.275;ctx.stroke();ctx.lineWidth=width*1.89;ctx.globalAlpha=.58;ctx.stroke()
    ctx.lineWidth=width;ctx.strokeStyle=pearl;ctx.globalAlpha=.86;ctx.stroke()
    for(let i=0;i<3;i++){
      const at=points[5+Math.floor(rand()*19)]
      const dest=plusOffset(at,(rand()-.5)*bend*4,(p.y-a.y)*(.069+rand()*.25))
      path(at,dest,bend*.44,4);ctx.strokeStyle=color;ctx.lineWidth=width*.68;ctx.globalAlpha=.59;ctx.stroke()
    }
    ctx.restore()
  }
  function plusOffset(p:XY,x:number,y:number){return {x:p.x+x,y:p.y+y}}
  function guardian(f:Encounter,glare:number){
    const pose=giant.pose(f,still),{light,loss,windup,pressure:cast}=pose
    const h=Math.min(H*(portrait?.365-.024*small:.529-.03*small),W*.727)*(1+(f.fury?.044:0))
    const x=W/2-h*pose.orbit*.093,y=H*(portrait?.333:.355)-h*.008
    const at=([u,v,z]:number[])=>({x:x+h*u*magnify(z),y:y-h*v*magnify(z)})
    const low=y+.392*h,gem=at(pose.gem),chest=at(pose.heart)
    target=mix(at(pose.temple),chest,.182);mouth=at(pose.mouth);claw=at(pose.active===1?pose.right:pose.left)
    const pulse=1-loss,bright=1+.74*cast+light.flare
    glow(x,y,h*1.23,warm,pulse*(.21+.098*windup+.12*light.flare),h*.803)
    if(f.fury)image(pics.halo,x,y,h*1.23,h*1.23,clock*.14,pulse*(.21+.046*sin(clock*3)),true)
    glow(x,low,h*.976,'#070304',.95*pulse,h*.162,false)
    glow(x,low,h*.82,warm,(.19+.12*windup)*pulse,h*.047)
    for(const point of [pose.left,pose.right]){
      const foot=at(point)
      glow(foot.x,low+.094*h,h*.259,'#040405',clamp(1-(low-foot.y)/h)*pulse,h*.061,false)
    }
    const model=giant.draw(light,h),w=projection.width*h,height=projection.height*h
    // A foreshortened reflection follows the actual articulated silhouette.
    ctx.save();ctx.beginPath();ctx.rect(0,low,W,H-low);ctx.clip();ctx.translate(x,low);ctx.scale(1,-.272)
    ctx.globalAlpha=pulse*(fox?.175:.12);ctx.drawImage(model,-w/2,y-low-height/2,w,height);ctx.restore()
    image(model,x,y,w,height,0,1)
    for(const s of [-1,1]){
      const eye=at(s<0?pose.eyeL:pose.eyeR),hand=at(s<0?pose.left:pose.right)
      const facing=clamp(1-s*pose.orbit*1.45)
      glow(eye.x,eye.y,h*.059*bright,warm,pulse*facing*(.43+.16*cast),h*.037*bright)
      glow(eye.x,eye.y,h*.049*bright,tip,pulse*facing*.708,h*.007*bright)
      const raise=(pose.active===s || f.threat?.move==='nova' || !oni?1:.22)*windup
      if(raise>.005){
        const size=h*.177*raise*(1-ease((cast-.715)/.262))
        glow(hand.x,hand.y,h*.172,warm,.43*raise)
        image(pics.orb,hand.x,hand.y,size,size,clock*s*2.12,.83,true)
        image(pics.halo,hand.x,hand.y,size*1.42,size*1.42,-clock*s*1.8,.4*raise,true)
      }
      if(!oni&&!fox && (f.fury||cast>.6)){
        const horn=at(s<0?pose.hornL:pose.hornR)
        if(sin(clock*6.9+s*3)>.08)lightning(horn,plusOffset(horn,h*.155*s,h*.294),S*.00161,warm,Math.floor(clock*10),S*.041)
      }
    }
    glow(gem.x,gem.y,h*.103,warm,(.32+.147*sin(clock*2.76)+.279*cast)*pulse)
    if(cast>0){
      glow(mouth.x,mouth.y,h*(.054+.121*cast),warm,cast*.7)
      const size=h*(f.threat?.move==='nova'?.312:.116)*cast
      image(pics.orb,mouth.x,mouth.y,size,size,-clock*2.5,cast*.94,true)
    }
    if(glare>.01)glow(target.x,target.y,h*.245,vivid,.28*glare)
    image(pics.mist,x+h*.128*sin(clock*.42),low,h*2.23,h*.318,0,.171+.08*loss)
  }
  function outline(area:Zone,portion=1){
    let n=0
    const dot=(x:number,z:number)=>{const p=project(x,z);if(n++===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y)}
    ctx.beginPath()
    if(area.kind==='disc')for(let i=0;i<58;i++){
      const a=TAU*i/58;dot(area.x+area.r*portion*cos(a),area.z+area.r*portion*sin(a)/.94)
    }
    else if(area.kind==='tide'){
      const z1=area.z-area.r*portion,z2=area.z+area.r*portion
      dot(-1.12,z1);dot(1.12,z1);dot(1.12,z2);dot(-1.12,z2)
    }else{
      const width=area.kind==='all'?1.12:area.r
      for(const s of [-1,1])for(let i=0;i<=8;i++){
        const z=s<0?i/6-.16:1.17-i/6
        dot(area.x+(z-area.z)*area.slope+s*width*portion,z)
      }
    }
    ctx.closePath()
  }
  function warnings(f:Encounter){
    if(!f.threat)return
    const {zones,left,duration}=f.threat,progress=clamp(1-left/duration),risk=f.threatened
    ctx.save();ctx.beginPath();ctx.rect(0,ground-.045*H,W,span+H*.124);ctx.clip()
    const color=f.threat.piercing?'#fa291c':warm
    for(const a of zones){
      ctx.globalCompositeOperation='source-over'
      const p=project(a.x,a.z),fill=ease(progress)
      outline(a);ctx.fillStyle='#340003';ctx.globalAlpha=.26;ctx.fill()
      ctx.globalCompositeOperation='lighter';ctx.fillStyle=color;ctx.globalAlpha=.104+fill*.151;ctx.fill()
      if(f.threat.piercing){
        ctx.save();ctx.clip();ctx.beginPath()
        for(let x=-S;x<W+S;x+=.033*S){ctx.moveTo(x,H);ctx.lineTo(x+.23*S,ground-.051*H)}
        ctx.strokeStyle='#ff7b44';ctx.lineWidth=S*.004;ctx.globalAlpha=.17;ctx.stroke();ctx.restore()
        // Canvas restore does not restore the current path. Rebuild the edge
        // so the diagonal hatching remains limited to the actual danger area.
        outline(a)
      }
      ctx.strokeStyle=color;ctx.lineWidth=4*S/800;ctx.globalAlpha=.88;ctx.stroke()
      ctx.strokeStyle=vivid;ctx.lineWidth=1.24*S/800;ctx.stroke()
      outline(a,1-.94*progress);ctx.strokeStyle=tip;ctx.globalAlpha=.95;ctx.lineWidth=2.5*S/800;ctx.stroke()
      if(a.kind==='disc'||a.kind==='all'){
        const radius=a.kind==='all'?.57*S:a.r*reach*(.742+.258*a.z)
        ctx.save();ctx.translate(p.x,p.y);ctx.scale(1,a.kind==='all'?.37:span*a.r/radius/.94);ctx.rotate(clock*.84);ctx.globalAlpha=.13+.335*fill;ctx.drawImage(pics.halo,-radius,-radius,2*radius,2*radius);ctx.restore()
        glow(p.x,p.y,radius*(.45+fill),color,progress*.53,span*.17)
      }
      ctx.globalCompositeOperation='source-over'
    }
    ctx.restore()
    if(risk && !f.ward && !f.dash){
      const p=project(f.x,f.z),size=site(f.z)
      const radius=size*(.41-.2*progress)
      ellipse(p,radius,radius*.42,'#ffbd8e',2*unit,progress)
    }
    // The cast leaves the boss before the hit frame and meets the telegraph on
    // the exact simulation tick used for contact. Areas never track a late dodge.
    if(left<.434)for(const area of zones){
      if(area.kind!=='disc' && area.kind!=='all')continue
      const source=f.threat.move==='claw'?claw:mouth,dest=project(area.x,area.z)
      const t=1-left/.434
      const flight=(u:number)=>{
        const p=mix(source,dest,u*u)
        p.x+=S*.111*sin(u*PI)*clamp(area.x*2,-1,1)
        p.y-=sin(u*PI)*S*(oni?.18:.103)
        return p
      }
      const at=flight(t),size=S*(area.kind==='all'?.198:.091)*(.61+t*.71)
      for(let j=1;j<6;j++){
        const q=flight(clamp(t-j*.046));glow(q.x,q.y,size*(.69-j*.072),warm,.253-j*.031)
      }
      image(pics.orb,at.x,at.y,size,size,-clock*4.38,ease(t*6),true)
    }
  }
  function scatter(point:XY,count:number,radius:number,shade:string,p:number,seed:number,fall=false){
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.strokeStyle=shade;ctx.lineCap='round'
    for(let i=0;i<count;i++){
      const a=stars[(i*7+seed*13)%stars.length],r=radius*(.14+.87*a.dist)*(1-(1-p)**2)
      const x=Math.cos(a.angle)*r,y=Math.sin(a.angle)*r*(fall?.84:.75)
      ctx.globalAlpha=clamp((1-p)**1.42*(.23+a.size*1.13));ctx.lineWidth=unit*(.65+a.size*1.89)
      ctx.beginPath();ctx.moveTo(point.x+x,point.y+y+(fall?p*p*radius*.51:0));ctx.lineTo(point.x+x*(1-.24*(1-p)),point.y+y*(1-.24*(1-p))+(fall?p*p*radius*.51:0));ctx.stroke()
    }
    ctx.restore()
  }
  function impact(e:Pulse,p:number){
    if(!e.spell)return
    const flash=ease(p*9),fade=1-ease(p)
    for(const area of e.spell.zones){
      const at=project(area.x,area.z)
      if(Math.abs(area.x)>1.4)continue
      const w=area.kind==='disc'?Math.min(area.r*reach*1.71,S*.394):area.kind==='all'?S*.73:S*.281
      if(area.kind==='line'||area.kind==='tide'){
        const a=area.kind==='line'?project(area.x-area.z*area.slope,0):project(-1,area.z)
        const b=area.kind==='line'?project(area.x+(1-area.z)*area.slope,1):project(1,area.z)
        lightning(a,b,S*.0075*fade,warm,e.seed,S*.025)
        for(let i=0;i<5;i++){
          const q=mix(a,b,i/4),size=w*(.63+.12*sin(i*7.4))
          image(pics.burst,q.x,q.y-size*.19,size,size*.58*flash,0,.77*fade,true)
        }
      }
      if(!oni&&!fox && p<.422)lightning({x:at.x+S*.086,y:0},at,S*.0052*(1-p*2.28),warm,e.seed+Math.floor(p*11),S*.053)
      if(oni)image(pics.fault,at.x,at.y,w*1.91,w*.826,0,fade*.97,true)
      glow(at.x,at.y,w*.935,warm,fade*.89,w*.404)
      ellipse(at,w*(.47+p),w*(.094+p*.36),tip,S*.004*fade,fade)
      if(area.kind==='disc'||area.kind==='all'){
        const height=w*(fox?.942:.814)*flash
        image(pics.burst,at.x,at.y-height*.406,w*(1.27+p*.392),height,0,fade*(oni?1:.88),true)
        if(oni)image(pics.flame,at.x,at.y-w*.144,w,w*.725,0,fade*.33,true)
      }
      scatter(at,26,S*.22,warm,p,e.seed,true)
    }
  }
  function drawActor(f:Encounter,p:XY,size:number){
    const body=pics.rigs[f.hero],camera={x:0,y:2.37,back:5.1,pitch:.225,focal:3.32,turn:0,night:fox?.82:oni?.12:.51}
    const attack=clamp(1-f.attack/(f.chain===3?.539:.37)),attackSwing=sin(attack*PI)
    const shift=f.mode==='ready'?0:f.speed
    const burst=sin(PI*clamp(f.ultimate/1.12))
    const crouch=f.hp>0?clamp(f.dash/.345)**.7*.68:clamp(f.ending*1.83)*.83
    const steer=-f.x*.94+clamp(f.dx*.432,-.869,.869)
    drawDuelist(body,f.hero,clock,f.step,shift,steer,f.lean,crouch,attackSwing*f.side,f.ward>0?1:0,burst,f.hurt)
    actor.skin=body;puppet.begin(camera,3.7+f.x);puppet.render(actor,0,true);puppet.finish()
    const altitude=burst*.186*size,y=p.y-altitude
    const left=p.x-size*.5,top=y-size*.854
    const bone=body.bones['hand'+(f.side===1?'L':'R')].origin,depth=bone[2]+camera.back
    const c=cos(camera.pitch),s=sin(camera.pitch),dy=bone[1]-camera.y,d=depth*c-dy*s
    hand={x:p.x+size*bone[0]*camera.focal*.5/d,y:top+size*(.5-(dy*c+s*depth)*camera.focal*.5/d)}
    glow(p.x,p.y+size*.01,size*.491,'#020001',.89,size*.142,false)
    glow(p.x,p.y+size*.01,size*.253,'#000000',.96,size*.051,false)
    ctx.save();ctx.translate(p.x,p.y);ctx.scale(1,-.37);ctx.globalAlpha=.176;ctx.drawImage(figure,-size*.5,-.855*size,size,size);ctx.restore()
    const aura=f.ward>0?aqua:f.dash?aqua:f.power>=100?gold:vivid
    glow(p.x,p.y,size*.259,aura,f.ward>0?.93:.25,size*.056)
    ellipse(p,size*.144,size*.043,aura,1.3*unit,.83)
    if(f.dash>0){
      ctx.save();ctx.globalCompositeOperation='lighter'
      for(let k=4;k>0;k--){ctx.globalAlpha=(5-k)*.056;ctx.drawImage(figure,left-f.dx*.043*k*size,top-f.dz*.016*k*size,size,size)}
      ctx.restore()
    }
    if(burst>0||f.power>=100){glow(p.x,p.y-size*.34,size*.68,gold,burst*.7+.22);image(pics.halo,p.x,p.y,size*.62,size*.221,0,.52,true)}
    ctx.drawImage(figure,left,top,size,size)
    if(f.hurt>0)glow(p.x,y-size*.389,size*.42,'#ff3612',f.hurt*1.61)
    glow(hand.x,hand.y,size*.129,attackSwing>.33?pearl:aura,.24+.66*attackSwing)
    if(f.ward>0){
      const a=Math.min(1,f.ward*7),r=size*.433
      ellipse({x:p.x,y:y-size*.32},r,r,aqua,1.45*unit,a*.866)
      glow(p.x,y-size*.32,r*1.33,aqua,a*.36)
      image(pics.halo,p.x,y-size*.32,r*2.18,r*2.18,clock*2.1,.65*a,true)
    }
  }
  function echoes(f:Encounter,p:XY,size:number){
    for(const e of f.effects){
      const t=clamp(e.age/e.ttl),decay=(1-t)**2,foe=target,at=project(e.x,e.z)
      switch(e.kind){
        case 'strike':{
          const u=clamp(e.age/.248),heavy=e.value===3,a={x:at.x+size*e.side*.155,y:at.y-size*.434}
          const pos=(v:number)=>{
            const q=mix(a,foe,v);q.x+=sin(v*PI)*S*(heavy?.143:.092)*e.side;q.y-=sin(v*PI)*S*.061;return q
          }
          const h=pos(u),color=heavy?gold:vivid
          if(u<1){
            ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round'
            for(let k=0;k<10;k++){
              const p0=pos(clamp(u-k*.05)),p1=pos(clamp(u-(k+1)*.05))
              ctx.beginPath();ctx.moveTo(p0.x,p0.y);ctx.lineTo(p1.x,p1.y);ctx.strokeStyle=color;ctx.globalAlpha=(1-k/10)*.3;ctx.lineWidth=size*.064*(1-k/10);ctx.stroke();ctx.strokeStyle=pearl;ctx.lineWidth=size*.022*(1-k/10);ctx.stroke()
            }
            ctx.restore();glow(h.x,h.y,size*(heavy?.21:.156),color,.89);image(pics.flash,h.x,h.y,size*.33,size*.33,t*4,.97,true)
          }
          const y=at.y-size*.37
          ctx.save();ctx.globalCompositeOperation='lighter';ctx.translate(at.x,y);ctx.rotate(e.side*(heavy?.67:.29));ctx.scale(1,.454)
          const arc=ctx.createLinearGradient(-size*.38,0,size*.38,0)
          arc.addColorStop(0,color+'00');arc.addColorStop(.29,color+'66');arc.addColorStop(.75,color);arc.addColorStop(1,pearl)
          ctx.beginPath();ctx.arc(0,0,size*(.356+.17*t),-PI*.48+u*e.side,PI*1.21+u*e.side);ctx.lineWidth=unit*(heavy?8:4)*decay;ctx.strokeStyle=arc;ctx.globalAlpha=decay;ctx.stroke();ctx.restore();break
        }
        case 'hit':{
          const shade=e.value>23?gold:vivid
          const x=foe.x+sin(e.seed*13)*S*.05,y=foe.y+cos(e.seed*25)*S*.035
          scatter({x,y},18,(e.value>25?.179:.105)*S,shade,t,e.seed)
          image(pics.flash,x,y,S*.206,S*.15,e.seed*.53,.8*decay,true)
          floatText(String(e.value),x+S*(.106+(.05*t))*e.side,y-S*(.015+t*.066),e.value>23?vivid:pearl,Math.min(1,(1-t)*3),e.value>25?35:24)
          break
        }
        case 'wound':
          scatter({x:p.x,y:p.y-size*.34},38,size*.395,'#ff732d',t,e.seed)
          floatText(`−${e.value}`,p.x+size*.193,p.y-size*(.51+t*.22),'#ff7151',1-t,33);break
        case 'ward':case 'reflected':case 'evade':{
          const mid={x:at.x,y:at.y-size*.32},r=(.45+t*.7)*size
          ellipse(mid,r,r,aqua,3*unit,decay);scatter(mid,e.kind==='reflected'?52:23,size*.742,aqua,t,e.seed)
          if(e.kind==='reflected'){
            lightning(mid,foe,decay*S*.0072,aqua,Math.floor(t*14),S*.042)
            image(pics.halo,foe.x,foe.y,S*(.3+t*.47),S*(.3+t*.47),-t*2.42,decay*.728,true)
          }
          break
        }
        case 'dash':scatter(at,33,S*.126,aqua,t,e.seed);break
        case 'fury':case 'shatter':case 'won':{
          const radius=(.19+1.31*(1-decay))*S,origin=e.kind==='won'?{x:W*.5,y:ground*.61}:foe
          const tint=e.kind==='fury'?warm:gold
          ellipse(origin,radius,radius*.67,tint,6*unit*decay,decay)
          scatter(origin,99,S*.66,tint,t,e.seed,true)
          glow(origin.x,origin.y,S*.82,tint,decay*.68)
          image(pics.flash,origin.x,origin.y,S*.755,S*.633,clock,.76*decay,true);break
        }
        case 'awaken':{
          const u=ease(e.age/.72),q=mix({x:at.x,y:at.y-size*.176},foe,u),r=S*(.34+u*.42)
          image(pics.halo,at.x,at.y,S*(.35+t*.51),S*(.35+t*.51)*.476,0,clamp(1-t*1.46),true)
          glow(q.x,q.y,r*.763,gold,decay*.51)
          image(pics.crane,q.x,q.y,r,r,-.21+u*.32,1-ease((t-.463)*3.1))
          scatter(q,47,S*.35,vivid,t,e.seed);break
        }
      }
    }
  }
  function floatText(message:string,x:number,y:number,c:string,a:number,scale:number){
    ctx.save();ctx.globalAlpha=clamp(a);ctx.fillStyle=c;ctx.font=`700 ${Math.max(14*unit,scale*S/825)}px 'Manrope Variable',sans-serif`;ctx.textAlign='center';ctx.shadowColor='#190706';ctx.shadowBlur=5*unit;ctx.shadowOffsetY=2;ctx.fillText(message,x,y);ctx.restore()
  }
  function render(f:Encounter){
    still=reduce.matches;clock=still?0:f.age
    const p=project(f.x,f.z),size=site(f.z),glare=clamp(f.recoil*6)
    const strength=still?0:clamp(f.hurt*1.68+f.lunge*.43+f.recoil*.56)
    const focus=f.mode==='ready'?1-ease(f.age/1.45):0
    const factor=1+strength*.032+(still?0:clamp(f.ultimate)*.042+.188*focus+.018*Math.abs(f.x))
    ctx.save();ctx.translate(W*.5+sin(clock*107)*S*.011*strength-f.x*(still?0:.009)*W,H*.5+cos(clock*155)*S*.009*strength);ctx.scale(factor,factor);ctx.translate(-W*.5,-H*.5)
    ctx.drawImage(layer,0,0)
    if(f.ultimate>.1||f.phaseTime>.4){ctx.fillStyle=`rgba(4,2,9,${clamp(f.ultimate*.446+f.phaseTime*.185)})`;ctx.fillRect(0,0,W,H)}
    wisps(false);guardian(f,glare)
    if(f.threat)warnings(f)
    for(const e of f.effects)if(e.kind==='impact')impact(e,clamp(e.age/e.ttl))
    drawActor(f,p,size);echoes(f,p,size);wisps(true)
    if(f.hurt>0 || (f.hp<f.maxHP*.29 && !f.ending)){
      const v=ctx.createRadialGradient(W*.5,H*.48,S*.38,W*.5,H*.48,Math.max(H*.7,W*.61))
      v.addColorStop(0,'#a7000000');v.addColorStop(1,`rgba(170,12,0,${clamp(f.hurt*2.3+.14+sin(clock*3)*.088)})`);ctx.fillStyle=v;ctx.fillRect(0,0,W,H)
    }
    ctx.restore()
  }
  return {resize,render,destroy:()=>{giant.destroy();puppet.destroy();layer.width=0;colors.clear()}}
}
