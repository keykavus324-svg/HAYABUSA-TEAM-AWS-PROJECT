import type { Copy, Text } from '../lib/chronicle'

export type Technique = 'claw' | 'rift' | 'nova' | 'embers' | 'frost' | 'cross' | 'tide' | 'mirror' | 'rake' | 'thunder'
export type Warden = {
  id:'guren'|'yukari'|'raiko'; name:string; ord:number; epithet:Copy; realm:Copy; bio:Copy
  life:number; power:number; color:string; flare:string; moves:{calm:Technique[];fury:Technique[]}
}
export type Trophy={warden:string;hero:string;elapsed_ms:number;combo:number;reflections:number;hits:number}
export type Action='strike'|'dash'|'ward'|'awaken'
export type Mode='ready'|'play'|'paused'|'victory'|'defeat'
export type Point={x:number;z:number}
export type Zone=Point & {kind:'disc'|'line'|'tide'|'all'; r:number; slope:number}
export type Threat={move:Technique; zones:Zone[]; duration:number; left:number; hand:number; piercing:boolean}
export type Pulse=Point & {kind:'strike'|'hit'|'ward'|'reflected'|'dash'|'awaken'|'wound'|'fury'|'won'|'lost'|'evade'|'shatter'|'impact'; age:number; ttl:number; value:number; side:number; seed:number; spell?:Threat}
export type Chime=Pulse['kind']|'charge'|'cue'|'begin'|'full'|'select'
export type View={mode:Mode;hp:number;maxHP:number;boss:number;fury:boolean;energy:number;ward:number;dash:number;combo:number;peak:number;reflections:number;hits:number;seconds:number;cue:Technique|null;danger:boolean;urgent:boolean;stunned:boolean;banner:string;notice:string;charged:boolean;armed:boolean;attacking:boolean;finished:boolean;piercing:boolean;guarded:boolean}
export const clamp=(v:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v))
export const ease=(x:number)=>clamp(x)**2*(3-2*clamp(x))
export const cd={dash:1.05,ward:1.94}
export const clock=(ms:number)=>`${String(Math.floor(ms/60000)).padStart(2,'0')}:${String(Math.floor(ms/1000)%60).padStart(2,'0')}.${Math.floor(ms/100)%10}`
export const technique=(move:Technique,b:Warden,t:Text)=>{
  switch(move){
    case 'claw':return t('Köz pençesi','Ember claw')
    case 'rift':return b.id==='guren'?t('Lav yarığı','Molten rift'):t('Gök yarığı','Sky rift')
    case 'nova':return b.id==='guren'?t('Alev dalgası','Fire wave'):b.id==='yukari'?t('Ay tutulması','Eclipse'):t('Gök gürültüsü','Thunderclap')
    case 'embers':return t('Kor yağmuru','Cinder rain')
    case 'frost':return t('Don halkaları','Frost rings')
    case 'rake':return t('Pençe izleri','Claw marks')
    case 'cross':return t('Çapraz yarık','Crossing rifts')
    case 'tide':return t('Gelgit','High tide')
    case 'mirror':return t('Ayna büyüsü','Mirror spell')
    case 'thunder':return t('Yıldırım sağanağı','Lightning storm')
  }
}
export function inside(area:Zone,x:number,z:number){
  if(area.kind==='all')return true
  if(area.kind==='line')return Math.abs(x-area.x-area.slope*(z-area.z))<=area.r
  if(area.kind==='tide')return Math.abs(z-area.z)<=area.r
  return (x-area.x)**2+((z-area.z)*.94)**2<=area.r**2
}

// Ground coordinates live in [-1,1] across, [0,1] in depth. Every strike is
// resolved from the very same frozen footprint that is painted on the stone.
export class Encounter {
  mode:Mode='ready'
  hp=100; maxHP=100; boss:number; fury=false
  age=0; elapsed=0; ending=0; endTime=0; power=0; stun=0; phaseTime=0
  x=0; z=.63; dx=0; dz=0; speed=0; step=0; lean=0
  attack=0; side=1; chain=0; combo=0; peak=0; reflections=0; hits=0; swings=0; sinceHit=0
  ward=0; dash=0; wardCooldown=0; dashCooldown=0; ultimate=0
  hurt=0; recoil=0; shield=0; lunge=0; lastArm=1; freeze=0
  wait=1.82; count=0; threat:Threat|null=null; effects:Pulse[]=[]
  notice=''; banner=''; private noteTime=0;private bannerTime=0;private alert=false
  private sequence=0;private queue=0;private cast=0;private direction={x:0,z:0}
  private followUp=false;private unpause=0
  private warden:Warden
  private t:Text
  private sound:(cue:Chime,level?:number)=>void
  hero:string
  constructor(warden:Warden,hero:string,t:Text,sound:(cue:Chime,level?:number)=>void){
    this.warden=warden;this.hero=hero;this.boss=warden.life;this.t=t;this.sound=sound;this.select(hero)
  }
  select(hero:string){
    if(this.mode!=='ready')return
    this.hero=hero;this.hp=this.maxHP=hero==='masaru'?128:100
  }
  start(){
    if(this.mode==='play')return
    const fresh=new Encounter(this.warden,this.hero,this.t,this.sound)
    fresh.age=this.age
    Object.assign(this,fresh);this.mode='play';this.sound('begin')
  }
  pause(){if(this.mode==='play'&&!this.ending)this.mode='paused'}
  resume(){if(this.mode==='paused'){this.unpause=.52;this.mode='play'}}
  private pulse(kind:Pulse['kind'],ttl:number,value=0,side=this.side,spell?:Threat){
    this.effects.push({kind,ttl,side,spell,age:0,x:this.x,z:this.z,value,seed:++this.sequence})
    this.sound(kind,value)
  }
  private say(text:string,seconds=.78){this.notice=text;this.noteTime=seconds}
  private announce(text:string,seconds:number){this.banner=text;this.bannerTime=seconds}
  private charge(n:number){
    if(this.power===100 || this.ultimate>0)return
    this.power=Math.min(100,this.power+n*(this.hero==='kaede'?1.34:1))
    if(this.power===100)this.sound('full')
  }
  private warn(){
    const deck=this.fury?this.warden.moves.fury:this.warden.moves.calm
    const move=this.followUp?'rift':deck[this.count%deck.length]
    if(!this.followUp)this.count++
    const sign=this.count%2===1?-1:1
    const zones:Zone[]=[]
    const {x,z}=this,hard=this.fury
    const disc=(u:number,v:number,r:number)=>zones.push({kind:'disc',x:u,z:v,r,slope:0})
    const line=(u:number,slope:number,r:number)=>zones.push({kind:'line',x:u,z,r,slope})
    switch(move){
      case 'claw':disc(x,z,hard?.42:.346);break
      case 'rift':line(x,.21*sign,hard?.344:.309);break
      case 'nova':zones.push({kind:'all',x:0,z:.5,r:1,slope:0});break
      case 'tide':zones.push({kind:'tide',x:0,z:clamp(z,.24,.76),r:hard?.265:.238,slope:0});break
      case 'embers':case 'frost':case 'thunder':{
        const radius=move==='embers'?.313:move==='frost'?.278:.259
        disc(x,z,radius)
        const target=x>0?-1:1
        disc(clamp(x+.73*target,-.82,.82),clamp(.95-z,.18,.82),radius*.9)
        if(hard||move==='thunder')disc(clamp(x-.69*target,-.92,.92),clamp(z+sign*.27,.15,.85),radius*.88)
        if(move==='thunder')disc(.095*sign,z>.55?.09:.909,.201)
        break
      }
      case 'cross':line(x,.792,.155);line(x,-.792,.155);break
      case 'rake':for(let i=-2;i<=2;i++)line(x+i*.69,.38*sign,.162);break
      case 'mirror':{
        const open=x>0?-.54:.54
        line(open+1.015,.06*sign,.745);line(open-1.015,.06*sign,.745);break
      }
    }
    // Sweeps split the ground itself, so they require movement rather than a ward.
    const piercing=move==='rift'||move==='tide'||move==='mirror'||(hard&&move==='cross')
    const duration=this.followUp?.985:1.53-.116*(this.warden.ord-1)-(hard?.16:0)+(move==='nova'?.23:move==='mirror'?.32:0)
    this.threat={move,zones,duration,left:duration,hand:x===0?sign:Math.sign(x),piercing}
    this.followUp=false
    this.alert=false;this.sound('charge',duration)
  }
  get threatened(){return !!this.threat?.zones.some(a=>inside(a,this.x,this.z))}
  private end(win:boolean){
    this.hp=win?this.hp:0;this.boss=win?0:this.boss
    this.ending=.001;this.endTime=this.elapsed;this.threat=null;this.cast=0;this.banner='';this.notice='';this.ward=0;this.shield=2
    this.pulse(win?'won':'lost',2.15);this.freeze=.09
  }
  private damage(amount:number,kind:'strike'|'reflected'|'awaken'){
    if(this.ending)return
    const normal=kind==='strike'
    this.combo++;this.peak=Math.max(this.peak,this.combo);this.sinceHit=0
    const power=normal?1+Math.min(.37,.017*this.combo)+(this.stun>0?.55:0):1
    const damage=Math.round(amount*power)
    this.boss=Math.max(0,this.boss-damage);this.recoil=normal?(this.chain===3?.17:.097):.33
    this.pulse('hit',.695,damage)
    if(normal)this.charge(2.8)
    if(this.boss===0){this.end(true);return}
    if(!this.fury && this.boss<=this.warden.life*.5){
      this.fury=true;this.phaseTime=1.33;this.wait=1.6;this.stun=0;this.threat=null;this.followUp=false;this.count=0
      this.announce(this.t('II. Evre · Öfke','Phase II · Fury'),1.35);this.pulse('fury',1.5)
    }
  }
  private resolve(spell:Threat){
    const exposed=this.threatened
    this.threat=null;this.wait=1.48-.125*this.warden.ord-(this.fury?.19:0)
    this.lastArm=spell.hand;this.lunge=.455
    this.pulse('impact',.77,0,spell.hand,spell)
    if(this.ward>0 && exposed && !spell.piercing){
      this.reflections++;this.ward=0;this.freeze=.083;this.stun=1.44;this.wait=1.96
      this.charge(23);this.say(this.t('Yansıtıldı!','Reflected!'),1.02);this.pulse('reflected',.78,0,spell.hand)
      this.damage(66,'reflected');return
    }
    // The dragon follows an unreflected storm with a second, faster cast.
    if(spell.move==='thunder'&&this.fury){this.wait=.407;this.followUp=true}
    if(!exposed || this.dash>0 || this.shield>0){
      const perfect=this.dash>0 || this.dashCooldown>cd.dash-.46
      if(perfect){this.say(this.t('Kusursuz sıyrılış','Perfect dodge'));this.charge(11);this.pulse('evade',.43)}
      else this.charge(4)
      return
    }
    const damage=this.warden.power+(this.fury?3:0)+(spell.move==='nova'?3:0)
    this.hp=Math.max(0,this.hp-damage);this.hits++;this.shield=.618;this.hurt=.385;this.freeze=.061;this.combo=0
    this.pulse('wound',.71,damage);this.charge(6)
    if(!this.hp)this.end(false)
  }
  act(a:Action,mx=0,mz=0){
    if(this.mode!=='play'||this.ending)return
    const t=this.t
    if(a==='strike'){this.queue=.22;return}
    if(this.ultimate>.39)return
    if(a==='awaken'){
      if(this.power<100){this.say(t('Ruh gücü dolmadı','Spirit not full'));return}
      this.power=0;this.ward=0;this.dash=0;this.attack=0;this.cast=0;this.ultimate=1.12;this.shield=1.8;this.threat=null;this.followUp=false
      this.wait=2.46;this.hp=Math.min(this.maxHP,this.hp+16)
      this.announce(t('Turna Uyanışı','Crane Ascendant'),1.04);this.pulse('awaken',1.43);return
    }
    if(a==='ward' && this.threat?.piercing){this.say(t('Sıyrıl!','Dodge!'),.52);return}
    if(a==='ward' && this.wardCooldown<=0 && this.dash<=0){
      this.wardCooldown=cd.ward;this.ward=.55;this.pulse('ward',.59);return
    }
    if(a==='dash' && this.dashCooldown<=0){
      if(Math.hypot(mx,mz)<.18){
        mx=this.x<0?1:-1;mz=0
        if(this.threat?.move==='tide'){mz=this.z>.5?-1:1;mx=0}
      }
      const n=Math.hypot(mx,mz);this.direction={x:mx/n,z:mz/n};this.dash=.362;this.ward=0;this.dashCooldown=cd.dash
      this.pulse('dash',.45,0,mx>0?1:-1)
    }
  }
  tick(dt:number,mx=0,mz=0,held=false){
    // First frame after a tab switch or a pause has no elapsed time. Do not
    // feed that frame to the velocity / animation integrator.
    if(!(dt>0)||this.mode==='paused'||this.mode==='victory'||this.mode==='defeat')return
    if(this.unpause>0){this.unpause=Math.max(0,this.unpause-dt);dt*=1-.91*(this.unpause/.52)**2}
    if(this.freeze>0){this.freeze-=dt;return}
    this.age+=dt
    if(this.mode==='ready')return
    for(const e of this.effects)e.age+=dt
    this.effects=this.effects.filter(e=>e.age<e.ttl)
    this.recoil=Math.max(0,this.recoil-dt);this.hurt=Math.max(0,this.hurt-dt)
    if(this.ending){
      this.ending+=dt
      if(this.ending>1.24)this.mode=this.hp?'victory':'defeat'
      return
    }
    this.elapsed+=dt
    this.dashCooldown=Math.max(0,this.dashCooldown-dt);this.wardCooldown=Math.max(0,this.wardCooldown-dt)
    this.dash=Math.max(0,this.dash-dt);this.ward=Math.max(0,this.ward-dt);this.shield=Math.max(0,this.shield-dt)
    this.lunge=Math.max(0,this.lunge-dt);this.phaseTime=Math.max(0,this.phaseTime-dt);this.stun=Math.max(0,this.stun-dt)
    this.attack=Math.max(0,this.attack-dt);this.sinceHit+=dt
    if(this.sinceHit>1.76){this.combo=0;this.chain=0}
    this.noteTime-=dt;this.bannerTime-=dt
    if(this.noteTime<=0)this.notice=''
    if(this.bannerTime<=0)this.banner=''
    const before=this.x,depth=this.z
    const scale=Math.max(1,Math.hypot(mx,mz))
    const rushing=this.dash>.142
    const pace=this.ultimate>.31?.29:this.ward>0?.68:1
    this.x=clamp(this.x+dt*(rushing?this.direction.x*3.44:mx/scale*1.162*pace),-1,1)
    this.z=clamp(this.z+dt*(rushing?this.direction.z*3.0:mz/scale*1.09*pace))
    const follow=clamp(dt*14)
    this.dx+=((this.x-before)/dt-this.dx)*follow;this.dz+=((this.z-depth)/dt-this.dz)*follow
    this.speed=clamp(Math.hypot(this.dx,this.dz));this.step+=dt*this.speed*11.8;this.lean=clamp(this.dx*.63,-1,1)
    if(this.ultimate>0){
      if(this.ultimate>.48 && this.ultimate-dt<=.48){this.stun=1.52;this.freeze=.07;this.pulse('shatter',.81);this.damage(222,'awaken')}
      this.ultimate=Math.max(0,this.ultimate-dt)
    }
    if(this.ending)return
    if(this.cast>0){
      this.cast-=dt
      if(this.cast<=0)this.damage(this.chain===3?(this.hero==='ren'?22:17):this.chain===2?11:10,'strike')
    }
    if(this.ending)return
    if((held||this.queue>0)&&!this.attack&&this.ward<=.14&&this.dash<=.15&&this.ultimate<=.25&&this.hurt<=.215){
      this.queue=0;this.swings++;this.chain=this.chain%3+1;this.side=-this.side
      this.attack=this.chain===3?.539:.37;this.cast=.248
      this.pulse('strike',.34,this.chain)
    }
    this.queue=Math.max(0,this.queue-dt)
    if(this.threat){
      this.threat.left-=dt
      if(!this.alert&&this.threat.left<.45){this.alert=true;this.sound('cue')}
      if(this.threat.left<=0)this.resolve(this.threat)
    }else if((this.wait-=dt)<=0)this.warn()
  }
  get score():Trophy{return {warden:this.warden.id,hero:this.hero,elapsed_ms:Math.round(this.endTime*1000),combo:this.peak,reflections:this.reflections,hits:this.hits}}
  view():View{
    return {mode:this.mode,hp:this.hp,maxHP:this.maxHP,boss:this.boss,fury:this.fury,energy:Math.floor(this.power),ward:this.wardCooldown,dash:this.dashCooldown,combo:this.combo,peak:this.peak,reflections:this.reflections,hits:this.hits,seconds:this.elapsed,cue:this.threat?.move??null,danger:this.threatened,urgent:!!this.threat&&this.threat.left<=(this.threat.piercing?.355:.49),stunned:this.stun>0,notice:this.notice,banner:this.banner,charged:this.power>=100,armed:this.swings>0,attacking:this.attack>0,finished:!!this.ending,piercing:!!this.threat?.piercing,guarded:this.ward>0 || this.dash>0}
  }
}
