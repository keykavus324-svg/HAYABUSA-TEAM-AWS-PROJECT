import type { Chime, Warden } from './combat'

// Pre-rendered taiko score with a small, gesture-unlocked synth for responsive hits.
export class Soundtrack {
  private ctx?: AudioContext
  private bus?: GainNode
  private samples?: AudioBuffer
  private enabled=false
  private track = new Audio()
  private voice:Warden['id']
  constructor(voice:Warden['id']){this.voice=voice;this.track.loop=true;this.track.preload='none';this.track.volume=.49}
  unlock(){
    if(!this.enabled || !window.AudioContext)return
    if(!this.ctx){
      const c=this.ctx=new AudioContext(),bus=this.bus=c.createGain()
      bus.gain.value=.56;bus.connect(c.destination)
      const n=this.samples=c.createBuffer(1,c.sampleRate*1.5,c.sampleRate),buf=n.getChannelData(0)
      for(let i=0;i<buf.length;i++)buf[i]=Math.random()*2-1
    }
    if(this.ctx.state==='suspended')void this.ctx.resume().catch(()=>{})
    if(!this.track.src)this.track.src='/boss/ritual.mp3'
    if(this.track.paused)void this.track.play().catch(()=>{})
  }
  set(on:boolean){
    this.enabled=on
    if(on)this.unlock()
    else{this.track.pause();if(this.ctx?.state==='running')void this.ctx.suspend().catch(()=>{})}
  }
  private tone(f:number,target:number,d:number,v:number,pos=0,wave:OscillatorType='sine'){
    const c=this.ctx;if(!c||!this.bus)return
    const node=c.createOscillator(),amp=c.createGain(),at=c.currentTime+pos
    node.type=wave;node.frequency.setValueAtTime(f,at);node.frequency.exponentialRampToValueAtTime(target,at+d*.73)
    amp.gain.setValueAtTime(.0001,at);amp.gain.exponentialRampToValueAtTime(v,at+.009);amp.gain.exponentialRampToValueAtTime(.0001,at+d)
    node.connect(amp);amp.connect(this.bus);node.start(at);node.stop(at+d)
  }
  private sweep(f:number,target:number,d:number,v:number,t=.008,start=0){
    const c=this.ctx;if(!c||!this.samples||!this.bus)return
    const node=c.createBufferSource(),filter=c.createBiquadFilter(),amp=c.createGain(),at=c.currentTime+start
    node.buffer=this.samples;filter.type='bandpass';filter.Q.value=.74;filter.frequency.setValueAtTime(f,at);filter.frequency.exponentialRampToValueAtTime(target,at+d)
    amp.gain.setValueAtTime(.0001,at);amp.gain.exponentialRampToValueAtTime(v,at+t);amp.gain.exponentialRampToValueAtTime(.0001,at+d)
    node.connect(filter);filter.connect(amp);amp.connect(this.bus);node.start(at);node.stop(at+d)
  }
  play(cue:Chime,level=0){
    if(!this.enabled || !this.ctx)return
    switch(cue){
      case 'begin':case 'fury':
        this.tone(122,32,1.46,.49);this.tone(67,50,1.34,.25,.055,'triangle');this.sweep(561,100,1.33,.56,.16);break
      case 'select':this.tone(588,585,.45,.115);this.tone(1174,1180,.55,.051);break
      case 'strike':this.sweep(619+143*level,3679,.29,.145,.084);this.tone(158+51*level,109,.22,.125);break
      case 'hit':this.sweep(2010,196,.29,.135);this.tone(level>20?180:134,52,.26,level>20?.23:.14);break
      case 'impact':
        this.sweep(871,123,.87,.54);this.tone(195,36,.7,.28)
        if(this.voice==='yukari'){
          for(let i=0;i<6;i++)this.tone(1175+i*367,991+i*348,.35+i*.03,.058,i*.037)
        }else if(this.voice==='guren'){
          this.sweep(1700,300,1.26,.34,.145);this.sweep(3118,675,.67,.19,.033,.17)
        }else{
          this.sweep(3300,95,.47,.64);this.sweep(490,51,1.39,.46,.08,.096);this.tone(69,31,1.45,.154,.16,'triangle')
        }
        break
      case 'dash':case 'evade':this.sweep(1800,198,.49,.317,.089);break
      case 'charge':{
        const pitch=this.voice==='yukari'?2:this.voice==='raiko'?1.5:1
        this.tone(59*pitch,161*pitch,level*.85,.159,0,'triangle');this.sweep(79*pitch,884*pitch,level,.22,level*.53);break
      }
      case 'cue':this.tone(452,428,.29,.101);this.tone(675,648,.19,.089,.07);break
      case 'ward':this.tone(282,788,.49,.141);this.sweep(890,3018,.32,.14,.079);break
      case 'wound':case 'lost':this.tone(176,31,1.049,.311,0,'triangle');this.sweep(290,67,.98,.57);break
      case 'reflected':case 'full':case 'won':case 'awaken':{
        const count=cue==='won'?6:cue==='full'?2:4
        for(let i=0;i<count;i++){
          const bell=293.66*2**([0,5,7,12,14,19][i]/12)
          this.tone(bell,bell*.998,1.34,.143,i*(cue==='won'?.17:.068));this.tone(bell*2.004,bell*2.005,1.22,.063,i*.1)
        }
        if(cue!=='full')this.sweep(124,3200,1.08,.41,.32)
        break
      }
      case 'shatter':this.sweep(3790,55,1.29,.58);this.tone(126,31,1.68,.55);break
    }
  }
  destroy(){this.enabled=false;this.track.pause();this.track.removeAttribute('src');this.track.load();void this.ctx?.close().catch(()=>{});this.ctx=undefined}
}
