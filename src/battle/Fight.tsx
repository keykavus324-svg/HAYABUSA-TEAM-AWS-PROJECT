import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { BookOpen, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Maximize, Minimize, Pause, Rotate3D, RotateCcw, Trophy } from 'lucide-react'
import { BrushButton, Circle, Close, Dialog, Sound, Spinner } from '../components/Ink'
import { RunnerPortraits, type Roster } from '../components/Explore'
import { pad, type Text } from '../lib/chronicle'
import { cd, clock, Encounter, technique, type Action, type View, type Warden, type Trophy as Result } from './combat'
import { loadScene, stage } from './paint'
import { Soundtrack } from './sound'

type Props={boss:Warden;roster:Roster;t:Text;audio:boolean;toggle:()=>void;next:()=>void;close:()=>void;guide:boolean;onWin:(r:Result)=>void;record?:Result;local:boolean;completed:boolean}
const keys:Record<string,Action>={Space:'dash',ShiftLeft:'dash',ShiftRight:'dash',KeyJ:'strike',KeyK:'ward',KeyL:'ward',KeyE:'awaken',KeyR:'awaken'}
const moveKeys=/^(Arrow(Right|Left|Up|Down)|Key[WASD])$/
const keycap=(a:Action,t:Text)=>a==='strike'?'J':a==='ward'?'K':a==='dash'?t('Boşluk','Space'):'R'
const ability=(a:Action,t:Text)=>a==='strike'?t('Saldır','Attack'):a==='ward'?t('Yansıt','Reflect'):a==='dash'?t('Sıyrıl','Dodge'):t('Uyanış','Awaken')
const boon=(id:string,t:Text)=>id==='ren'?t('Üçüncü vuruşu daha güçlüdür.','Stronger on every third hit.'):id==='kaede'?t('Ruh gücü %34 daha hızlı dolar.','Gains spirit 34% faster.'):t('28 ek canla savaşır.','Starts with 28 extra health.')

function Instructions({t,back,playing}:{t:Text;back:()=>void;playing:boolean}){
  const row=(a:Action,text:string)=><div><i className={`spell-art ${a}`}/><div><strong>{ability(a,t)} <kbd>{keycap(a,t)}</kbd></strong><span>{text}</span></div></div>
  return <div className="duel-modal duel-manual">
    <p className="type-label eyebrow">{t('Boss Savaşı','Boss Battle')}</p>
    <h2 className="display">{t('Nasıl oynanır?', 'How to play')}</h2>
    <p>{t('WASD, ok tuşları veya sol alttaki kumandayla hareket et. Ayaklarının altındaki halkayı tehlikeli bölgeden çıkar. Kırmızı şeritleri yansıtamazsın.', 'Move with WASD, the arrow keys or the left stick. Get the ring at your feet out of the marked areas. Red bands cannot be reflected.')}</p>
    <div className="duel-lessons">
      {row('strike',t('Basılı tutarak seri saldır. Hedefin otomatik seçilir.','Hold for a combo. Your attacks aim automatically.'))}
      {row('dash',t('Seçtiğin yönde hızla kay. Bir anlığına hasar almazsın.','Dash in the direction you choose for brief invulnerability.'))}
      {row('ward',t('Halka kapanırken bir kez dokun. Büyüyü geri gönderip rakibi sersemlet.','Tap once as the ring closes to return the spell and stun the boss.'))}
      {row('awaken',t('Ruh gücün dolduğunda turnayı çağır. 16 can yeniler.','At full spirit, summon the crane. Restores 16 health.'))}
    </div>
    <p className="duel-hint">{t('Hasar almak serini bozar. Boss yarı cana düştüğünde öfkelenir.', 'Damage breaks your combo. At half health the boss enters a fury.')}</p>
    <BrushButton onClick={back}>{playing?t('Savaşa Dön','Back to battle'):t('Devam Et','Continue')}</BrushButton>
  </div>
}

export default function Fight({boss,roster,t,audio,toggle,next,close,guide,onWin,record,local,completed}:Props){
  const field=useRef<HTMLCanvasElement>(null),model=useRef<HTMLCanvasElement>(null)
  const [info,setInfo]=useState(guide),[error,setError]=useState(false),[attempt,retry]=useState(0)
  const [view,setView]=useState<View|null>(null),[full,setFull]=useState(false),[recordSet,setRecord]=useState(false)
  const current=roster.list[roster.index], chosen=current.id
  const [music]=useState(()=>new Soundtrack(boss.id))
  const [duel]=useState(()=>new Encounter(boss,chosen,t,(cue,n)=>music.play(cue,n)))
  const held=useRef(new Set<string>()),padRef=useRef<HTMLDivElement>(null)
  const attackPointer=useRef<number|null>(null)
  const stick=useRef({pointer:-1,x:0,z:0})
  const redraw=useRef<()=>void>(()=>{})
  const result=useRef({onWin,record}),saved=useRef(false)
  useEffect(()=>{result.current={onWin,record}},[onWin,record])
  const mode=view?.mode,live=mode==='play'&&!view?.finished,ready=mode==='ready',won=mode==='victory',paused=mode==='paused'
  const resetStick=useCallback(()=>{
    stick.current={pointer:-1,x:0,z:0};padRef.current?.style.removeProperty('transform')
  },[])
  const release=useCallback(()=>{held.current.clear();attackPointer.current=null;resetStick()},[resetStick])
  const pause=useCallback(()=>{release();duel.pause();setView(duel.view())},[duel,release])
  const resume=useCallback(()=>{duel.resume();setView(duel.view());music.unlock()},[duel,music])
  const start=useCallback(()=>{release();saved.current=false;setRecord(false);duel.start();setView(duel.view());music.unlock()},[duel,music,release])
  const help=()=>{if(live)pause();setInfo(true)}
  const back=()=>{setInfo(false);if(paused)resume()}
  const leave=()=>{if(info)back();else if(live)pause();else close()}
  const expand=useCallback(async()=>{
    const node=field.current?.closest<HTMLElement>('.duel')
    if(!node||!document.fullscreenEnabled)return
    try{ if(document.fullscreenElement===node)await document.exitFullscreen();else await node.requestFullscreen() }catch{ setFull(false) }
  },[])
  useEffect(()=>{
    music.set(audio && !paused && !info && !document.hidden)
    const visible=()=>music.set(audio&&!paused&&!info&&!document.hidden)
    document.addEventListener('visibilitychange',visible)
    return ()=>document.removeEventListener('visibilitychange',visible)
  },[audio,music,paused,info])
  useEffect(()=>()=>music.destroy(),[music])
  useEffect(()=>{
    if(duel.mode==='ready'&&duel.hero!==chosen){duel.select(chosen);music.play('select');redraw.current()}
  },[chosen,duel,music])
  const axes=useCallback(()=>{
    const down=(a:string,b:string)=>Number(held.current.has(a)||held.current.has(b))
    return {x:down('ArrowRight','KeyD')-down('ArrowLeft','KeyA')+stick.current.x,z:down('ArrowDown','KeyS')-down('ArrowUp','KeyW')+stick.current.z}
  },[])
  useEffect(()=>{
    const canvas=field.current!,actor=model.current!
    let cancelled=false,request=0,last=0,lastUI=0,quality=1,lastRender=0,rendered=0,frameStart=0
    let painter:ReturnType<typeof stage>|undefined
    const resize=()=>{if(painter){painter.resize(quality);painter.render(duel)}}
    const observer=new ResizeObserver(resize)
    const frame=(now:number)=>{
      if(cancelled||!painter)return
      const active=duel.mode==='play',preview=duel.mode==='ready'
      if(document.hidden||(!active&&!preview)){last=0;request=requestAnimationFrame(frame);return}
      if(active||now-lastRender>=38){
        const dt=last?Math.max(0,Math.min((now-last)*.001,.095)):0
        last=lastRender=now
        const dir=axes(),pressed=held.current.has('KeyJ')||held.current.has('pointer')
        const steps=Math.ceil(dt*108)
        for(let i=0;i<steps;i++)duel.tick(dt/steps,dir.x,dir.z,pressed)
        if(active){
          if(!rendered)frameStart=now
          if(++rendered===24){
            const fps=23000/Math.max(1,now-frameStart)
            if(fps<27&&quality>.74){quality=Math.max(.72,quality*.853);painter.resize(quality)}
            rendered=0
          }
        }
        painter.render(duel)
        if(active&&(now-lastUI>48||duel.mode!=='play')){lastUI=now;setView(duel.view())}
        if(duel.ending&&duel.hp>0&&!saved.current){
          saved.current=true
          const {record:old,onWin:save}=result.current
          setRecord(!old||duel.score.elapsed_ms<old.elapsed_ms)
          save(duel.score)
        }
      }
      request=requestAnimationFrame(frame)
    }
    loadScene(boss.id).then(pics=>{
      if(cancelled)return
      painter=stage(canvas,actor,pics,boss);resize();observer.observe(canvas);setView(duel.view());redraw.current=()=>{painter?.render(duel);setView(duel.view())}
      request=requestAnimationFrame(frame)
    }).catch(()=>{if(!cancelled)setError(true)})
    const suspend=()=>{if(duel.mode==='play')pause();last=0}
    const changed=()=>{const wide=!!document.fullscreenElement;setFull(wide);if(!wide)suspend()}
    const up=(event:globalThis.PointerEvent)=>{
      if(event.pointerId===attackPointer.current){held.current.delete('pointer');attackPointer.current=null}
    }
    window.addEventListener('blur',suspend);document.addEventListener('visibilitychange',suspend);document.addEventListener('fullscreenchange',changed)
    window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up)
    return ()=>{
      cancelled=true;cancelAnimationFrame(request);observer.disconnect();painter?.destroy();redraw.current=()=>{}
      window.removeEventListener('blur',suspend);document.removeEventListener('visibilitychange',suspend);document.removeEventListener('fullscreenchange',changed)
      window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up)
    }
  },[boss,duel,axes,attempt,pause])
  useEffect(()=>{
    const down=(event:KeyboardEvent)=>{
      if(event.metaKey||event.ctrlKey||event.altKey||event.defaultPrevented||error||!mode||info)return
      const code=event.code,action=keys[code]
      if(event.target instanceof HTMLButtonElement && !event.target.classList.contains('portrait-thumb') && (code==='Enter'||(code==='Space'&&!live)))return
      if(action||moveKeys.test(code)||code==='Enter')event.preventDefault()
      if(event.repeat)return
      if(code==='KeyP'){if(live)pause();else if(paused)resume();return}
      if(code==='KeyF'){void expand();return}
      if(ready&&(code==='ArrowLeft'||code==='ArrowRight')){
        roster.select((roster.index+(code==='ArrowLeft'?-1:1)+roster.list.length)%roster.list.length);return
      }
      if(!live&&(code==='Enter'||code==='Space'||(ready&&code==='KeyJ'))){
        if(paused)resume();else if(!view?.finished || mode==='defeat' || won)start()
        if(code!=='KeyJ')return
      }
      if(duel.mode!=='play')return
      if(moveKeys.test(code)||code==='KeyJ')held.current.add(code)
      if(action){const v=axes();duel.act(action,v.x,v.z)}
    }
    const up=(e:KeyboardEvent)=>{held.current.delete(e.code)}
    window.addEventListener('keydown',down);window.addEventListener('keyup',up)
    return ()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up)}
  },[mode,view?.finished,won,ready,paused,live,info,roster,axes,expand,error,duel,pause,start,resume])
  const act=(a:Action)=>{const v=axes();duel.act(a,v.x,v.z)}
  const touch=(e:PointerEvent<HTMLElement>,a:Action)=>{
    if(!live || (e.button!==0 && e.button!==2))return
    e.preventDefault();music.unlock();e.currentTarget.setPointerCapture(e.pointerId)
    if(a==='strike'){attackPointer.current=e.pointerId;held.current.add('pointer')}
    act(a)
  }
  const joystick=(e:PointerEvent<HTMLDivElement>)=>{
    if(e.pointerId!==stick.current.pointer)return
    const rect=e.currentTarget.getBoundingClientRect(),radius=rect.width*.36
    const dx=e.clientX-rect.x-rect.width*.5,dy=e.clientY-rect.y-rect.height*.5
    const mag=Math.max(radius,Math.hypot(dx,dy)),x=dx/mag,z=dy/mag
    stick.current.x=Math.abs(x)>.104?x:0;stick.current.z=Math.abs(z)>.104?z:0
    if(padRef.current)padRef.current.style.transform=`translate3d(${x*radius}px,${z*radius}px,0)`
  }
  const spell=(a:Action)=>{
    const remaining=a==='ward'?view?.ward??0:a==='dash'?view?.dash??0:0
    const cover=remaining/(a==='ward'?cd.ward:cd.dash)
    const power=a==='awaken',lit=power && view?.charged
    const cue=view?.danger && !view.guarded && !remaining && (a==='dash' && (view.piercing||view.ward>0) || a==='ward' && !view.piercing && view.urgent)
    return <button key={a} aria-label={ability(a,t)} className={`duel-spell ${a}${lit?' is-lit':''}${a==='strike'&&view?.attacking?' active':''}${cue?' counter':''}${a==='ward'&&view?.piercing?' sealed':''}`}
      onPointerDown={e=>touch(e,a)} onClick={e=>{if(!e.detail)act(a)}}>
      <span className="spell-ring"><i className={`spell-art ${a}`}/>
        {power&&!lit && <span className="spell-cover">{view?.energy}%</span>}
        {remaining>0 && <span className="spell-cover" style={{background:`conic-gradient(#100b09df ${cover*360}deg,#09060662 0)`}}>{remaining.toFixed(1)}</span>}
      </span>
      <span className="spell-title">{ability(a,t)}</span><kbd>{keycap(a,t)}</kbd>
    </button>
  }
  const over=mode==='victory'||mode==='defeat'
  const controls=<div className="duel-tools flex items-center">
    <Sound on={audio} toggle={toggle} t={t}/>
    {document.fullscreenEnabled && <Circle className="duel-full" aria-label={full?t('Tam ekrandan çık','Exit full screen'):t('Tam ekran','Full screen')} onClick={expand}>{full?<Minimize size={17}/>:<Maximize size={17}/>}</Circle>}
    {live && !info&&<Circle aria-label={t('Duraklat','Pause')} onClick={pause}><Pause size={18} fill="currentColor"/></Circle>}
    <Close t={t} close={close}/>
  </div>
  return <Dialog label={`${t('Boss Savaşı','Boss Battle')} · ${boss.name}`} onClose={leave} extra={`duel duel-${boss.id}`}>
    <img className="duel-backdrop" src={`/boss/${boss.id}-key.webp`} alt=""/>
    <canvas ref={model} className="duel-model" aria-hidden="true"/>
    <canvas ref={field} className={`duel-scene${ready?' preview':''}`} aria-label={`${current.name[roster.lang]} · ${boss.name}`} onContextMenu={e=>e.preventDefault()} onPointerDown={e=>touch(e,e.button===2?'ward':'strike')}/>
    <div className="duel-film"/>
    {!info&&view&& !over&&!paused && <>
      <div className="duel-enemy" data-rage={view.fury}>
        <div className="enemy-legend type-label"><i/>{view.fury?t('II. Evre','Phase II'):boss.epithet[roster.lang]}<i/></div>
        <strong>{boss.name}</strong>
        {!ready&&<div className="enemy-hp" role="meter" aria-label={t('Boss canı','Boss health')} aria-valuemin={0} aria-valuemax={boss.life} aria-valuenow={view.boss}>
          <span><i style={{width:`${100*view.boss/boss.life}%`}}/></span><b>{Math.ceil(100*view.boss/boss.life)}%</b>
        </div>}
        {view.cue&&<div className={`duel-warning type-label${view.danger?' risk':''}${view.urgent?' urgent':''}`} key={view.cue}>{technique(view.cue,boss,t)}</div>}
        {view.stunned&&!view.banner&&<div className="duel-warning broken type-label">{t('Sersemledi','Stunned')}</div>}
      </div>
      {ready?<div className="duel-location type-label"><span>{pad(boss.ord)}</span>{boss.realm[roster.lang]}<small><Rotate3D size={17} strokeWidth={1.7}/>{t('Döndürmek için sürükle','Drag to rotate')}</small></div>:<div className="duel-heart">
        <img src={`/ink/${chosen}-ink.webp`} alt=""/>
        <div className="duel-gauges">
          <div className="duel-rank"><b>{current.name[roster.lang]}</b><span>{view.hp} / {view.maxHP}</span></div>
          <div className="life-bar" role="meter" aria-label={t('Can','Health')} aria-valuemin={0} aria-valuemax={view.maxHP} aria-valuenow={view.hp}><i style={{width:`${100*view.hp/view.maxHP}%`}}/></div>
          <div className="spirit-bar" role="meter" aria-label={t('Ruh gücü','Spirit')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={view.energy}><i style={{width:`${view.energy}%`}}/></div>
        </div>
      </div>}
      {ready ? <div className="duel-ready">
        <div className="duel-roster">
          <div className="flex items-center" role="group" aria-label={t('Karakter seç','Select character')}><RunnerPortraits roster={roster} painted/></div>
          <div key={chosen} className="duel-talent"><b>{current.name[roster.lang]}</b><span>{boon(chosen,t)}</span></div>
        </div>
        <div className="duel-launch"><BrushButton onClick={start}>{t('Savaşı Başlat','Start battle')}</BrushButton><span>{t('Seri saldırı için basılı tut','Hold to attack')} <kbd>J</kbd></span></div>
        <button className="duel-how type-label" onClick={help}><BookOpen size={19}/>{t('Nasıl oynanır','How to play')}</button>
      </div> : live && <>
        <div className="duel-input">
          <div className="duel-stick" role="group" aria-label={t('Hareket','Move')} onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);stick.current.pointer=e.pointerId;joystick(e)}} onPointerMove={joystick} onLostPointerCapture={e=>{if(e.pointerId===stick.current.pointer)resetStick()}}>
            <ChevronUp/><ChevronRight/><ChevronDown/><ChevronLeft/><div ref={padRef}/>
          </div>
          <div className="duel-steer"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><span>{t('Hareket','Move')}</span></div>
          <time>{clock(view.seconds*1000)}</time>
        </div>
        <div className="duel-spells">{spell('dash')}{spell('ward')}{spell('awaken')}{spell('strike')}</div>
        {view.combo>=3 && <div className="duel-combo"><b key={view.combo}>{view.combo}<i>×</i></b><span className="type-label">{t('Seri','Combo')}</span></div>}
        <div className="duel-call" aria-live="polite">
          {view.banner?<strong key={view.banner}>{view.banner}</strong>:view.notice?<span className="good" key={view.notice}>{view.notice}</span>:view.danger&&!view.guarded?
            <span className={view.urgent?'hot':''}>{view.piercing||view.ward>0 ? (view.urgent?t('Şimdi sıyrıl!','Dodge now!'):t('Alandan çık','Move away')) : view.urgent?t('Şimdi yansıt!','Reflect now!'):t('Sıyrıl ya da yansıt','Dodge or reflect')}</span>:!view.armed?<span>{t('Saldır’a basılı tut','Hold Attack')}</span>:view.charged?<span className="ready-power">{t('Uyanış hazır','Awakening ready')}</span>:null}
        </div>
      </>}
    </>}
    {!view||error?<div className="duel-loading">{!error?<Spinner/>:<><p>{t('Meydan yüklenemedi.','Arena unavailable.')}</p><BrushButton onClick={()=>{setError(false);retry(i=>i+1)}}>{t('Tekrar Dene','Retry')}</BrushButton></>}</div>:
      info?<Instructions t={t} back={back} playing={!!paused}/>: (paused||over)&& <div className={`duel-modal duel-summary ${won?'won':''}`}>
        <div className="result-stamp">{won?<Trophy size={32}/>:paused?<Pause size={29}/>:<RotateCcw size={29}/>}</div>
        <div className="type-label eyebrow">{won&&completed?t('Üç muhafız da yenildi','All three guardians defeated'):boss.name+' · '+boss.realm[roster.lang]}</div>
        <h2 className="display">{paused?t('Duraklatıldı','Paused'):won?t('Zafer','Victory'):t('Yenilgi','Defeat')}</h2>
        <div className="duel-results">
          <div>{clock(view.seconds*1000)}<small>{t('Süre','Time')}</small></div>
          <div>{view.peak}×<small>{t('En iyi seri','Best combo')}</small></div>
          <div>{view.reflections}<small>{t('Yansıtma','Reflections')}</small></div>
        </div>
        {won ? <div className="duel-personal"><Check size={16}/>{recordSet?t('Yeni rekor','New record'):t('En iyi süre','Best time')} · {clock(Math.min(duel.score.elapsed_ms,record?.elapsed_ms??Infinity))}{local && <small>{t('Bu cihazda kayıtlı','Saved on device')}</small>}</div>:
          <p className="duel-hint">{paused?t('Mühürlü alanlardan uzaklaş. Yansıtma için son anı bekle.','Leave the marked areas. Wait until the last moment to reflect.'):t('Halka kapanırken Yansıt’a dokun. Sersemleyen boss daha fazla hasar alır.','Tap Reflect as the ring closes. A stunned boss takes more damage.')}</p>}
        <div className="duel-result-actions">
          <BrushButton onClick={paused?resume:won?next:start}>{paused?t('Devam Et','Resume'):won?(completed?t('Yeni Tur','New round'):t('Sonraki Boss','Next boss')):t('Tekrar Dene','Retry')}</BrushButton>
          {(won||paused) && <button className="type-label" onClick={start}>{t('Yeniden Başlat','Restart')}</button>}
          {!won && <button className="type-label" onClick={help}>{t('Kontroller','Controls')}</button>}
          <button className="type-label" onClick={close}>{t('Boss Seç','Choose boss')}</button>
        </div>
      </div>}
    {controls}
  </Dialog>
}
