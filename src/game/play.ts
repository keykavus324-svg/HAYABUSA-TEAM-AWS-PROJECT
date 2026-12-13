import { clamp, Mesh, painter, software, rng, TAU, type Camera } from './ink3d'
import { bridge, laneWidth, lantern, leaf, mountains, obstacle, origami, shield, updraft, type Barrier, type Hazard } from './pass'
import { drawRunner, readCast } from './ren'

export type Command='left'|'right'|'jump'|'slide'
export type Mode='ready'|'play'|'paused'|'end'
export type Stats={ mode:Mode; metres:number; cranes:number; perfect:number; bonus:boolean; charge:number; cue:Command|''; impact:Hazard|null; flash:'ward'|'save'|'' }
export type Run = { start:()=>void; select:(id:string)=>void; pause:()=>void; resume:()=>void; move:(action:Command)=>void; sound:(on:boolean)=>void; destroy:()=>void }

type Spark={x:number;y:number;z:number;dx:number;dy:number;age:number;kind:number}
type Crane={x:number;y:number;at:number;taken:boolean;source?:number}

export function mount(canvas:HTMLCanvasElement, atlas:HTMLImageElement, moon:HTMLElement, report:(stats:Stats)=>void, hero='ren', route:string[]=[], wardrobe?:{file:ArrayBuffer;atlas:HTMLImageElement}):Run {
  const original=painter(canvas,atlas)
  let renderer=original, lowPower:HTMLCanvasElement|undefined, slowFrames=0
  const planks=Array.from({length:8},(_,i)=>bridge(i)), forest=Array.from({length:8},(_,i)=>mountains(i))
  const ridges=Array.from({length:8},(_,i)=>mountains(i,true))
  const distant=Array.from({length:4},(_,i)=>bridge(i,false))
  const blocks={jump:obstacle('jump'),slide:obstacle('slide'),dodge:obstacle('dodge')}
  const particles=new Mesh(), soft=new Mesh(), actor=new Mesh()
  const cast=wardrobe?.file ? readCast(wardrobe.file,wardrobe.atlas) : undefined
  const wind=rng(528371)
  const leaves=Array.from({length:100},()=>({x:wind()*19-9.5,y:wind()*9,at:wind()*48,angle:TAU*wind(),size:.018+wind()*.086}))
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let sparks:Spark[]=[], rows:Barrier[]=[], birds:Crane[]=[]
  let mode:Mode='ready', impact:Hazard|null=null, cue:Command|'', flash:Stats['flash']=''
  let metres=0, collected=0, charge=0, x=0, lane=0, lean=0, y=0, jump=0, slide=0, low=0, pace=0, age=0, elapsed=0, speed=0
  let next=0, pattern=0, path=0, flashTime=0, shake=0, lastPublished=-1, lastCue='', frameId=0, lastTime=0, stopped=false
  let takeoff=0, bufferedJump=0, bufferedSlide=0, tracking=0
  let perfect=0,shiftedAt=-1,fromLane=0,flourish=0
  let dive=0
  let secondJump:number|null=null,leapX=0
  let enabled=false, audio:AudioContext|undefined
  let rush:AudioBuffer|undefined
  function initAudio(){
    if(!enabled || !window.AudioContext) return
    try { audio??=new AudioContext(); if(audio.state==='suspended') void audio.resume().catch(()=>{}) }catch{ enabled=false }
  }
  function note(hz:number,duration:number,gain:number,to=hz,delay=0) {
    if(!enabled || !audio || audio.state!=='running') return
    const osc=audio.createOscillator(), volume=audio.createGain(), start=audio.currentTime+delay
    osc.type='sine';osc.frequency.setValueAtTime(hz,start);osc.frequency.exponentialRampToValueAtTime(to,start+duration)
    volume.gain.setValueAtTime(.0001,start);volume.gain.exponentialRampToValueAtTime(gain,start+.009);volume.gain.exponentialRampToValueAtTime(.0001,start+duration)
    osc.connect(volume);volume.connect(audio.destination);osc.start(start);osc.stop(start+duration+.01)
  }
  // Short filtered layers add the wood of a footfall and the rush of the fabric.
  function rustle(duration:number,cutoff:number,level:number){
    if(!enabled || audio?.state!=='running')return
    if(!rush){
      rush=audio.createBuffer(1,audio.sampleRate,audio.sampleRate)
      const data=rush.getChannelData(0)
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    }
    const now=audio.currentTime,src=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain()
    src.buffer=rush
    filter.type='bandpass';filter.Q.value=.8
    filter.frequency.setValueAtTime(cutoff,now);filter.frequency.exponentialRampToValueAtTime(cutoff*.28,now+duration)
    gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(level,now+duration*.105)
    gain.gain.exponentialRampToValueAtTime(.0001,now+duration)
    src.connect(filter).connect(gain).connect(audio.destination);src.start(now,Math.random()*.16,duration)
  }
  function publish(force=false) {
    if(!force && lastPublished===Math.floor(metres) && cue===lastCue) return
    lastPublished=Math.floor(metres);lastCue=cue
    report({mode,metres:lastPublished,cranes:collected,perfect,bonus:flourish>0,charge,cue,impact,flash})
  }
  function burst(px:number,py:number,pz:number,kind:number,count:number){
    for(let j=0;j<count;j++) sparks.push({x:px,y:py,z:pz,dx:(Math.random()-.5)*5,dy:Math.random()*3.9,age:0,kind})
  }
  function collect(px:number,py:number,bonus=false){
    collected++
    const pitch=440*2**([0,3,5,7,10,12,15][collected%7]/12)
    note(pitch,.54,.064);note(pitch*2,.24,.019);burst(px,py,.16,1,bonus?24:13)
    if(bonus){
      perfect++;flourish=1.12
      note(1174.66,.71,.048,1174.66,.105);note(1760,.65,.027,1760,.195)
      rustle(.52,1560,.085)
    }
    if(charge<7 && ++charge===7){flash='ward';flashTime=1.52;note(880,.65,.063,880,.1);note(1320,.83,.057,1320,.21)}
    publish(true)
  }
  function extend(){
    // Each wave has a reachable route. The trail of cranes leads to the open lane.
    while(next<metres+78){
      const last=next, oldPath=path
      let kind:Hazard='jump', occupied:number[]=[]
      next=pattern===0 ? 43 : last+(pattern<4 ? 25 : 20+Math.random()*6)
      if(pattern===0) occupied=[0]
      else if(pattern===1 || (pattern>3 && Math.random()<.44)){
        kind='dodge'
        path=pattern===1 ? -1 : path===0 ? (Math.random()>.5?1:-1) : 0
        occupied=[-1,0,1].filter(l=>l!==path)
        if(pattern<6 && Math.abs(oldPath)===0) occupied=[oldPath]
      }else{
        kind=pattern===2 || (pattern>3 && Math.random()<.48) ? 'slide' : 'jump'
        occupied=[-1,0,1]
        if(kind==='jump' && pattern>3 && Math.random()<.35) occupied=[path]
      }
      rows.push({at:next,kind,lanes:occupied,cleared:false})
      const count=pattern===0?5:3
      for(let i=0;i<count;i++) {
        const pos=last+(pattern===0?3.8:6)+i*(pattern===0?5.4:3.75)
        birds.push({at:pos,x:path*laneWidth,y:.995,taken:false})
      }
      if(kind==='jump') birds.push({at:next,x:path*laneWidth,y:2.06,taken:false})
      pattern++
    }
  }
  function reset(){
    rows=[];birds=[];sparks=[];metres=collected=charge=x=lane=lean=y=jump=slide=low=pace=elapsed=0
    secondJump=null;tracking=perfect=flourish=dive=0;shiftedAt=-1
    if(hero==='masaru')charge=7
    next=pattern=path=flashTime=shake=takeoff=bufferedJump=bufferedSlide=0;speed=8.6;impact=null;cue='';flash='';extend()
  }
  function heightAt(phase:number){
    if(phase<=0 || phase>=1)return 0
    if(secondJump===null)return 7.4*phase*(1-phase)
    // Continue smoothly from Ren's actual height, whether rising or falling.
    return phase<.4 ? 3.18-(3.18-secondJump)*(1-phase/.4)**2 : 3.18*(1-((phase-.4)/.6)**2)
  }
  function tick(dt:number){
    age+=dt
    if(mode!=='play' || dt<=0) return
    // Ease back into the course after pausing, even immediately before a gate.
    if(takeoff>0){takeoff=Math.max(0,takeoff-dt);dt*=1-.9*(takeoff/.85)**2}
    elapsed+=dt
    speed=8.6+11.4*(1-Math.exp(-metres/640))
    const zone=Math.floor(metres/225)
    metres+=speed*dt
    if(Math.floor(metres/225)!==zone){note(293.66,1.18,.083);note(440,.96,.056,440,.12);note(587.33,.8,.039,587.33,.24)}
    const oldPace=pace
    pace+=dt*(10.5+speed*.37)
    if(!jump && !slide && Math.floor((pace+1.2)/Math.PI)!==Math.floor((oldPace+1.2)/Math.PI)){
      note(hero==='masaru'?132:106,.105,.046,42);rustle(.13,1100,hero==='kaede'?.04:.081)
      if(!reduced)burst(x+(Math.sin(pace)>0?.15:-.15),.026,-.04,2,3)
    }
    const oldX=x
    x+=clamp(lane*laneWidth-x,-dt*13.3,dt*13.3)
    lean+=((x-oldX)/dt/13.3-lean)*Math.min(1,dt*10)
    tracking+=(x-tracking)*(1-Math.exp(-dt*13))
    if(jump>0) {jump+=dt/.89;if(jump>=1){jump=0;secondJump=null;burst(x,.05,0,0,7);note(97,.15,.091,39)}}
    slide=Math.max(0,slide-dt)
    if(bufferedJump>0 && !jump)move('jump')
    if(bufferedSlide>0 && !slide)move('slide')
    bufferedJump=Math.max(0,bufferedJump-dt);bufferedSlide=Math.max(0,bufferedSlide-dt)
    y=heightAt(jump)
    low=clamp(low+(slide>0?dt*6.8:-dt*(jump?8.5:5.1)))
    flashTime=Math.max(0,flashTime-dt); if(!flashTime) flash=''
    flourish=Math.max(0,flourish-dt)
    shake=Math.max(0,shake-dt)
    for(const p of sparks) { p.age+=dt;p.x+=p.dx*dt;p.y+=p.dy*dt;p.dy-=dt*6;p.z-=speed*dt*.37 }
    sparks=sparks.filter(p=>p.age<.56)
    for(const b of birds){
      const gap=b.at-metres
      if(hero==='kaede' && !b.taken && gap>0 && gap<6 && Math.abs(b.x-x)<laneWidth+.25){
        b.source??=b.x
        const pull=clamp(dt*speed/Math.max(.1,gap-.4))
        b.x+=(x-b.x)*pull
        b.y+=(y+1-low*.55-b.y)*pull
      }
      if(b.taken || Math.abs(b.at-metres)>.61 || Math.abs(b.x-x)>.82 || Math.abs(b.y-(y+1-low*.55))>1.01) continue
      b.taken=true;collect(b.x,b.y)
    }
    cue=''
    for(const row of rows){
      if(row.cleared)continue
      const dz=row.at-metres, inLane=row.lanes.some(l=>Math.abs(l*laneWidth-x)<1.06)
      const warning=row.kind==='jump' ? .77 : row.kind==='slide' ? .91 : 1.32
      if(dz>.23 && dz<speed*warning+.23 && row.lanes.includes(lane)){
        if(row.kind==='dodge' && !(secondJump!==null && heightAt(jump+(dz-.23)/speed/.89)>2.48)){
          const free=[-1,0,1].filter(l=>!row.lanes.includes(l)).sort((a,b)=>Math.abs(a-lane)-Math.abs(b-lane))[0]
          cue=free<lane?'left':'right'
        }else if(row.kind!=='dodge'){
          const until=(dz-.23)/speed
          if(row.kind==='jump' ? !jump || (1-jump)*.89<until : slide<until)cue=row.kind
        }
      }
      // Only the nearest uncleared obstacle may prompt a move.
      if(dz>.23) break
      row.cleared=true
      if(!inLane || (row.kind==='jump' && jump>0 && jump<.965) || (row.kind==='slide' && slide>0) || (row.kind==='dodge' && y>2.48)) {
        // Only an actual manoeuvre over / under the obstacle, or a late lane
        // change out of danger, earns the extra crane. Never award for a shield.
        const precise=!inLane ? elapsed-shiftedAt<.44 && row.lanes.includes(fromLane)
          : row.kind==='slide' ? slide>.51 && slide<.88
          : row.kind==='jump' ? Math.abs(jump-.5)<.166 : y>2.95
        if(precise)collect(x,y+.73,true)
        continue
      }
      if(charge===7){
        charge=0;shake=.19;row.lanes=[];flash='save';flashTime=1.24
        burst(x,1,0,1,36);note(624,.6,.11,178);publish(true)
      }else{
        mode='end';impact=row.kind;cue='';flash='';note(128,.86,.17,31);note(69,.71,.111,29,.08);publish(true);return
      }
    }
    if(rows[0].at<metres-7)rows.shift()
    while(birds.length && birds[0].at<metres-3)birds.shift()
    extend();publish()
  }
  const camera:Camera={x:0,y:3.2,back:6,pitch:.17,focal:1.88,turn:0,night:0}
  // Rotate the scenery, not the distance or the difficulty, when starting from the atlas.
  const areaAt=(d:number)=>route[Math.floor(Math.max(0,d)/225)%route.length] ?? 'embers'
  const lightAt=(id:string)=>id==='embers' || id==='dawn' ? 0 : id==='fortress' ? .75 : 1
  let ratio=1, limit=1, lastMoon=-1, lastFrame=0, frames=0
  function draw(){
    const aspect=canvas.width/canvas.height, portrait=clamp((1.12-aspect)/.67)
    const start=mode==='ready'?0:clamp(elapsed*1.23)
    const action=start*start*(3-2*start)
    const rocking=reduced?0:Math.sin(pace*2)*.024*action+shake*.28*Math.sin(age*90)
    const rig=cast?.[hero], showcase=rig ? 1-action : 0
    const duck=low*low*(3-2*low),dip=reduced?0:duck
    // Cancelling a leap still responds immediately; only the visible pose eases down.
    const lift=y+(slide>0?dive*(1-duck):0)
    camera.back=5.73+action*.61+portrait*2.36+(canvas.clientHeight<490?.68*(1-action):0)-showcase*(1.68+.54*portrait)-.36*dip
    camera.y=2.81+1.28*action+portrait*.83+rocking+lift*.168-low*.123+Math.max(0,lift-1.8)*.4-showcase*(.88+.32*portrait)-dip*.42
    camera.focal=1.913-portrait*.362-(speed-8.6)*.009-(reduced?0:Math.max(0,flourish-.57)*.14)
    // Reserve space below the preview for the stacked portrait picker on phones.
    const stacked=aspect<=10/11 || (aspect<=1 && canvas.clientWidth<=900)
    const liftPreview=stacked ? .035+.047*(1-portrait)+.08*clamp((750-canvas.clientHeight)/200) : .018+.025*clamp((775-canvas.clientHeight)/180)
    camera.pitch=.216-.012*portrait+action*(.036-.016*portrait)+liftPreview*(1-action)
    camera.x=(reduced?x:tracking)*(.37+.18*portrait)-dip*(.245-.14*portrait)
    camera.turn=reduced?0:.0027*Math.sin(metres*.018)
    const area=areaAt(metres), twilight=clamp((metres%225-158)/67)
    camera.night=lightAt(area)+(lightAt(areaAt(metres+225))-lightAt(area))*twilight*twilight*(3-2*twilight)
    if(Math.abs(lastMoon-camera.night)>.004){moon.style.opacity=String(camera.night);lastMoon=camera.night}
    renderer.begin(camera,metres)
    soft.clear();particles.clear();actor.clear()
    const walk=Math.floor(metres/8), remain=metres%8
    for(let i=8;i>=-1;i--) {
      const z=i*8-remain, k=(walk+i+8)%8
      const stretch=areaAt((walk+i)*8)
      const rocky=stretch==='fortress' || stretch==='mirror' || (stretch!=='sanctuary' && Math.floor((walk+i+3)/11)%2===1)
      if(z> -10 && z<54)renderer.render(rocky?ridges[k]:forest[k],z)
      // Keep the first gateway from cutting across the sun on a narrow screen.
      const index=walk+i===0 && portrait>.54 ? 1 : stretch==='sanctuary' && k%2===0 ? 0 : k
      renderer.render(z<19?planks[index]:distant[index%4],z)
      if(z>-9 && z<40)for(const sign of [-1,1])soft.light(3.17*sign,1.48,z+3.45,1.87+.09*Math.sin(age*7+walk+i))
      if(index%4===0 && z>-6 && z<35)for(const sign of [-1,1])soft.light(2.58*sign,3.68,z+1.32,2.18,0xff6920)
    }
    if(mode!=='ready') for(const row of rows){
      const z=row.at-metres
      if(z>63 || z<(row.kind==='slide'?-.36:-1.25) || !row.lanes.length)continue
      for(const l of row.lanes){
        const xx=l*laneWidth
        if(l===0)renderer.render(blocks[row.kind],z)
        else {
          const shape=blocks[row.kind].data
          for(let i=0;i<shape.length;i+=9)particles.data.push(shape[i]+xx,shape[i+1],shape[i+2]+z,shape[i+3],shape[i+4],shape[i+5],shape[i+6],shape[i+7],shape[i+8])
        }
        soft.shadow(xx,z,1.56,1.12,row.kind==='slide'?.37:.84)
      }
      if(row.kind==='slide') for(const s of [-1,1]) particles.pole([3.015*s,.02,z],[3.015*s,2.99,z],.066,.079,0x421c13,7)
    }
    if(mode!=='ready') for(const bird of birds){
      const z=bird.at-metres
      if(bird.taken || z< -1 || z>52)continue
      const by=bird.y+.113*Math.sin(age*3.5+bird.at)
      origami(particles,bird.x,by,z,age+bird.at*.21)
      soft.light(bird.x,by,z+.23,1.74,0xffad30);soft.shadow(bird.x,z,.49,.23,.52)
      if(!reduced && bird.source!==undefined && Math.abs(bird.source-bird.x)>.14){
        // Light traces the route of a crane drawn in by Kaede's silk cords.
        for(let i=1;i<=9;i++){
          const f=i/10, dx=bird.x+(bird.source-bird.x)*f, dy=by+.148*Math.sin(Math.PI*f), r=.033*(1-f)
          particles.quad([dx-r,dy,z+f],[dx,dy+2*r,z+f],[dx+r,dy,z+f],[dx,dy-2*r,z+f],0xffd889,3)
          soft.light(dx,dy,z+f,r*12,0xff7248)
        }
      }
    }
    for(const a of leaves){
      const z=((a.at-(metres*.85+age*1.32)%48+48)%48)-4, tick=a.angle+age*1.65
      const xx=a.x+Math.cos(tick)*(reduced?.16:1.43), yy=a.y+.61*Math.sin(age*1.64+a.angle)
      if(area==='lanterns' && Math.abs(a.x)>4 && a.size>.063){
        const size=a.size*5.7
        particles.sprite(xx,yy,z,size,size*2.1,lantern,0xffffff,7)
        soft.light(xx,yy+size*.2,z-size*.2,size*4.6,0xff6714)
        continue
      }
      if(area==='dawn' && a.y>4.6 && a.size>.081){
        origami(particles,xx,yy,z,age+a.angle)
        continue
      }
      const light=a.angle<camera.night*4.5
      const r=a.size*(light?.45:1), tilt=Math.sin(tick)*r, cool=area==='mirror'
      const spark=area==='fortress'?0xff641f:cool?0xc9edff:0xffde85
      if(!light && r>.034 && (z>2 || Math.abs(xx-camera.x)>.82)){
        particles.sprite(xx,yy,z,r*2.7,r*(1.59+Math.sin(tick*1.32)),leaf,0xffffff,7)
      }else{
        const radius=Math.min(.027,r)
        particles.tri([xx-radius,yy-tilt*.3,z],[xx+radius,yy+tilt*.35,z-.05],[xx-tilt*.3,yy+radius,z+r],light?spark:0xf58139,3)
      }
      if(light && z>0 && z<28)soft.light(xx,yy,z+.04,.54+.16*Math.sin(tick),cool?0x90d5ff:0xffad32)
    }
    for(const p of sparks){
      const sz=(.57-p.age)*(p.kind===1?.07:.107)
      if(p.kind===1){
        particles.quad([p.x-sz,p.y,p.z],[p.x,p.y+sz*2,p.z],[p.x+sz,p.y,p.z],[p.x,p.y-sz*1.8,p.z],0xffe08f,3)
        soft.light(p.x,p.y,p.z,sz*9)
      }else if(p.kind===2){
        particles.sprite(p.x,p.y*.19,p.z,sz*1.55,sz*.93,leaf,0xffffff,7)
      }else{
        particles.tri([p.x-sz*.67,p.y*.55,p.z],[p.x+sz*.72,p.y*.55+sz,p.z],[p.x,p.y*.55-sz,p.z],0xd3794f,3)
      }
    }
    soft.shadow(x,-.65,.64+lift*.14+low*.23,1.84,(.76-lift*.15)*(rig?.59:1))
    soft.shadow(x,-.09,.67+low*.19,.5+low*.64,(1-clamp(lift))*(rig?.48:1))
    if(mode==='ready'){
      if(!rig)for(const s of [-1,1])soft.shadow(s*.24,-.015,.17,.32,.85)
      soft.light(0,1.35,1.1,4.25,camera.night>.5?0x90c6ff:0xffab4a)
    }else if(!rig && !reduced && !jump && !slide){
      for(const sign of [-1,1]){
        const foot=sign*Math.sin(pace-Math.PI/2)
        soft.shadow(x+.14*sign,-.13-.31*foot,.203,.42,.79*clamp(.5-foot))
      }
    }
    const turn=mode==='ready'?0:reduced?1:clamp(elapsed/.535)
    drawRunner(actor,x,lift,lean,low,pace,age,mode!=='ready',hero,soft,turn*turn*(3-2*turn),rig,1-slide/.94,jump)
    if(!reduced && secondJump!==null && jump<.59)updraft(particles,leapX,secondJump,jump/.59)
    if(charge===7){
      shield(particles,x,lift,age)
      for(const s of [-1,1])soft.light(x+s*.58*Math.cos(2.15*age),lift+.36,.62*s*Math.sin(2.15*age),.77,0xffbb56)
    }
    renderer.render(particles,0,true);renderer.render(actor,0,true);renderer.render(soft,0,true,true);renderer.finish()
  }
  const resize=()=>{
    const area=canvas.clientWidth*canvas.clientHeight
    limit=Math.min(devicePixelRatio || 1,2,Math.sqrt(1650000/Math.max(1,area)))
    ratio=limit;renderer.resize(ratio);frames=0;draw()
  }
  const resizeObserver=new ResizeObserver(resize)
  // Some devices provide a software GL driver that takes hundreds of milliseconds
  // per frame. Project the same 3D meshes directly rather than slow the simulation.
  function switchPipeline(){
    lowPower=document.createElement('canvas')
    lowPower.setAttribute('aria-hidden','true');lowPower.style.pointerEvents='none'
    canvas.after(lowPower)
    renderer=software(lowPower,atlas)
    slowFrames=0
    canvas.style.opacity='0'
    resize()
  }
  function frame(now:number){
    if(stopped)return
    if(mode==='play' || (mode==='ready' && !reduced && slowFrames<2 && now-lastTime>34)){
      if(renderer.gpu && lastTime)slowFrames=now-lastTime>119?slowFrames+1:0
      if(mode==='play' && renderer.gpu && slowFrames>=2)switchPipeline()
      const delta=lastTime?Math.min((now-lastTime)*.001,.10):0
      lastTime=now
      if(mode==='play'){
        if(!frames)lastFrame=now
        if(++frames===19){
          const fps=18000/Math.max(1,now-lastFrame)
          const minimum=clamp(490/Math.min(canvas.clientWidth,canvas.clientHeight),.63,1)
          const scale=clamp(fps<29?ratio*.8:fps>53?ratio*1.06:ratio,Math.min(minimum,limit),limit)
          if(Math.abs(scale-ratio)>.018){ratio=scale;renderer.resize(ratio)}
          frames=0
        }
      }
      const times=Math.max(1,Math.ceil(delta*95))
      for(let i=0;i<times;i++)tick(delta/times)
      draw()
    }
    frameId=requestAnimationFrame(frame)
  }
  const start=()=>{initAudio();reset();lastTime=0;mode='play';frames=0;note(293.66,.76,.083);rustle(.68,925,.131);publish(true)}
  function select(id:string){
    if(mode!=='ready' && mode!=='end')return
    hero=id;mode='ready';reset();lastTime=0
    if(ratio!==limit){ratio=limit;renderer.resize(ratio)}
    draw();publish(true);note(523,.26,.04)
  }
  const pause=()=>{if(mode==='play'){mode='paused';publish(true)}}
  const resume=()=>{if(mode==='paused'){initAudio();mode='play';takeoff=.85;lastTime=0;frames=0;publish(true)}}
  function move(action:Command){
    if(mode==='ready')start()
    if(mode!=='play')return
    if(action==='left'||action==='right') {
      const was=lane;lane=clamp(lane+(action==='left'?-1:1),-1,1)
      if(lane!==was) {shiftedAt=elapsed;fromLane=was;note(135,.12,.026,56);rustle(.29,1620,.085);burst(x,y,0,0,3)}
    } else if(action==='jump'){
      bufferedSlide=0
      if(hero==='ren' && jump && secondJump===null){
        secondJump=y;leapX=x;jump=.009;bufferedJump=0
        burst(x,y,0,1,17);note(293,.38,.061,786);return
      }
      if(jump){bufferedJump=.14;return}
      bufferedJump=0;jump=.009;slide=0;note(146,.32,.042,393);rustle(.37,1400,.085)
    } else if(action==='slide'){
      bufferedJump=0
      if(slide){bufferedSlide=.14;return}
      dive=y;bufferedSlide=0;jump=0;secondJump=null;y=0;slide=.94;burst(x,.1,0,0,9);note(172,.27,.047,40);rustle(.69,2780,.108)
    }
  }
  reset();resize();resizeObserver.observe(canvas);publish(true);frameId=requestAnimationFrame(frame)
  return { start,select,pause,resume,move,sound(on){enabled=on;if(on)initAudio()},destroy(){
    stopped=true;cancelAnimationFrame(frameId);resizeObserver.disconnect();original.destroy();void audio?.close().catch(()=>{})
    if(lowPower){renderer.destroy();lowPower.remove();canvas.style.opacity=''}
  } }
}
