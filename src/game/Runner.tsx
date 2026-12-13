import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronLeft, ChevronRight, Maximize, Minimize, Pause, ShieldCheck, Trophy } from 'lucide-react'
import { BrushButton, Circle, Close, Dialog, PaperCrane, Sound, Spinner } from '../components/Ink'
import { RunnerPortraits, RunnerSkill, type Roster } from '../components/Explore'
import { PosterButton } from '../components/Lightbox'
import { image, useSwipe, type Place, type Text, type useChronicle } from '../lib/chronicle'
import type { Command, Run, Stats } from './play'

type Props = { t: Text; close: () => void; audio: boolean; toggle: () => void; places: Place[]; origin: number; roster: Roster; runs: ReturnType<typeof useChronicle>['runs']; collection: React.ReactNode }
const arrows = { left:ArrowLeft, right:ArrowRight, jump:ArrowUp, slide:ArrowDown }
const keys:Record<string,Command> = { ArrowLeft:'left', KeyA:'left', ArrowRight:'right', KeyD:'right', ArrowUp:'jump', KeyW:'jump', Space:'jump', ArrowDown:'slide', KeyS:'slide' }

export default function Runner({t,close,audio,toggle,places,origin,roster,runs,collection}:Props){
  const canvas=useRef<HTMLCanvasElement>(null), moon=useRef<HTMLImageElement>(null), engine=useRef<Run | null>(null)
  const person=roster.list[roster.index]
  const hero=person?.id ?? 'ren'
  const selected=useRef(hero)
  const [stats,setStats]=useState<Stats|null>(null)
  const [attempt,setAttempt]=useState(0),[error,setError]=useState(false)
  const [medal,setMedal]=useState(false)
  const {record,finish,local}=runs
  const best=record?.metres ?? 0
  const [wide,setWide]=useState(false)
  const [canExpand,setCanExpand]=useState(Boolean(document.fullscreenEnabled))
  const active=useRef(false), mode=stats?.mode
  const touch=useRef<{x:number;y:number;id:number}|null>(null)
  const playing=mode==='play', ready=mode==='ready', over=mode==='end'
  const {index,list,select}=roster
  const change=useCallback((by:number)=>{
    if(list.length)select((index+by+list.length)%list.length)
  },[index,list.length,select])
  const browse=useSwipe(change)
  const leave=()=>playing ? engine.current?.pause() : close()
  const primary=()=>mode==='paused' ? engine.current?.resume() : engine.current?.start()
  const controls={left:t('Sola geç','Move left'),right:t('Sağa geç','Move right'),jump:t('Zıpla','Jump'),slide:t('Kay','Slide')}
  const prompt=stats?.cue, Prompt=prompt && arrows[prompt]
  const distance=stats?.metres ?? 0
  const stage=Math.floor(distance/225)
  const location=places[(origin+stage)%places.length]
  const place=location?.name[roster.lang] ?? t('Kiri Geçidi','Kiri Pass')
  const expand=useCallback(async()=>{
    const game=canvas.current?.closest<HTMLElement>('.kiri-game')
    if(!game || !canExpand)return
    try {
      if(document.fullscreenElement===game)await document.exitFullscreen()
      else await game.requestFullscreen()
    } catch { setCanExpand(false) }
  },[canExpand])
  useEffect(()=>{
    let released=false
    const screen=canvas.current, sky=moon.current
    if(!screen || !sky)return
    const atlas=new Image();atlas.src='/run/materials.webp'
    const horizon=new Image();horizon.src='/run/valley.webp'
    // Keep the re-cut UVs and the matching textile atlas on the same cache revision.
    const cut='lined-2'
    const wardrobe=new Image();wardrobe.src=`/run/wardrobe.webp?v=${cut}`
    const models=fetch(`/run/travellers.glb?v=${cut}`).then(res=>{
      if(!res.ok || res.headers.get('Content-Type')?.includes('text/html'))throw new Error('Character models unavailable')
      return res.arrayBuffer()
    })
    const outfit=Promise.all([models,wardrobe.decode()]).then(([file])=>({file,atlas:wardrobe})).catch(()=>undefined)
    Promise.all([import('./play'),outfit,atlas.decode(),horizon.decode()]).then(([game,skin])=>{
      if(released)return
      engine.current=game.mount(screen,atlas,sky,(s)=>{
        if(released)return
        setStats(s)
        if(s.mode==='end' && s.metres>0)setMedal(finish(s))
      },selected.current,places.map((_,i)=>places[(origin+i)%places.length].id),skin)
      engine.current.sound(active.current)
    }).catch(()=>{if(!released)setError(true)})
    const lost=(e:Event)=>{e.preventDefault();engine.current?.pause();setError(true)}
    const pause=()=>{touch.current=null;engine.current?.pause()}
    const resized=()=>{
      const full=document.fullscreenElement===screen.closest('.kiri-game')
      setWide(full)
      if(!full)pause()
    }
    screen.addEventListener('webglcontextlost',lost)
    document.addEventListener('fullscreenchange',resized)
    window.addEventListener('blur',pause);document.addEventListener('visibilitychange',pause)
    return ()=>{
      released=true;screen.removeEventListener('webglcontextlost',lost)
      document.removeEventListener('fullscreenchange',resized)
      window.removeEventListener('blur',pause);document.removeEventListener('visibilitychange',pause)
      engine.current?.destroy();engine.current=null
    }
  },[attempt,places,origin,finish])
  useEffect(()=>{
    selected.current=hero
    engine.current?.select(hero)
  },[hero])
  useEffect(()=>{active.current=audio;engine.current?.sound(audio)},[audio])
  useEffect(()=>{
    const key=(event:KeyboardEvent)=>{
      if(error || event.altKey || event.ctrlKey || event.metaKey || !mode)return
      const e=engine.current
      if(!e)return
      if((event.code==='Enter' || (event.code==='Space' && !playing)) && event.target instanceof HTMLButtonElement && !event.target.matches('.portrait-thumb[aria-pressed="true"]'))return
      if(keys[event.code]||event.code==='KeyP'||event.code==='Enter')event.preventDefault()
      if(event.repeat)return
      if(mode==='ready' && (keys[event.code]==='left' || keys[event.code]==='right')){
        change(keys[event.code]==='left'?-1:1);return
      }
      if(event.code==='KeyF'){void expand();return}
      if(event.code==='KeyP'){if(playing)e.pause();else if(mode==='paused')e.resume();return}
      if(!playing && (event.code==='Space'||event.code==='Enter')){if(mode==='paused')e.resume();else e.start();return}
      if(keys[event.code])e.move(keys[event.code])
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  },[mode,playing,error,expand,change])
  const moveButton=(action:Command)=>{
    const Icon=arrows[action]
    return <Circle aria-label={controls[action]} className={prompt===action?'suggested':''} onPointerDown={e=>{e.preventDefault();engine.current?.move(action)}} onClick={e=>{if(!e.detail)engine.current?.move(action)}}><Icon size={21}/></Circle>
  }
  // Touch UAs can swallow the next synthetic click after swiping the roster.
  const primaryInput={
    onClick:primary,
    onPointerDown(e:PointerEvent<HTMLButtonElement>){
      if(e.pointerType==='touch' && e.isPrimary)touch.current={x:e.clientX,y:e.clientY,id:e.pointerId}
    },
    onPointerUp(e:PointerEvent<HTMLButtonElement>){
      const start=touch.current
      if(!start || start.id!==e.pointerId || e.pointerType!=='touch')return
      touch.current=null
      if(Math.hypot(e.clientX-start.x,e.clientY-start.y)<16)primary()
    },
  }
  const swipe=(e:PointerEvent<HTMLCanvasElement>)=>{
    const p=touch.current
    if(!p || p.id!==e.pointerId || !playing)return
    const dx=e.clientX-p.x, dy=e.clientY-p.y
    const tap=Math.max(Math.abs(dx),Math.abs(dy))<18
    if(tap && e.type!=='pointerup')return
    touch.current=null
    engine.current?.move(tap?'jump':Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'slide':'jump')
  }
  const retry=()=>{setStats(null);setError(false);setAttempt(v=>v+1)}
  return <Dialog label={t('Şafaktan Önce · Sonsuz Koşu','Before Dawn · Endless Runner')} onClose={leave} extra="kiri-game">
    <div className="kiri-sky"><img alt="" src="/run/valley.webp"/><img ref={moon} alt="" src="/run/moon.webp"/>
      <AnimatePresence initial={false}>
        {location && location.id!=='embers' && location.id!=='sanctuary' && <motion.img key={location.id} src={image(location.id)} alt="" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:1.25}} style={{objectPosition:'69% 5%'}}/>}
      </AnimatePresence>
    </div>
    <canvas key={attempt} ref={canvas} aria-label={`${place} · ${person?.name[roster.lang] ?? ''}`}
      onPointerDown={e=>{if(playing && e.isPrimary && e.button===0){touch.current={x:e.clientX,y:e.clientY,id:e.pointerId};e.currentTarget.setPointerCapture(e.pointerId)}}}
      onPointerCancel={()=>{touch.current=null}}
      onPointerMove={swipe} onPointerUp={swipe}/>
    <div className="kiri-shade"/>
    {ready && <div key={hero} className="kiri-reveal" aria-hidden="true"/>}
    <div className="kiri-top">
      {playing && stats ? <div className="kiri-metrics">
        <div className="kiri-distance">{stats.metres}<small> m</small></div>
        <div className="kiri-birds">
          <div className="flex items-center gap-2"><PaperCrane key={stats.cranes}/><span>{stats.cranes}</span>{stats.charge===7 && <ShieldCheck size={19}/>}</div>
          <div className="kiri-charge" aria-label={`${stats.charge}/7`}>{Array.from({length:7},(_,i)=><i key={i} className={i<stats.charge?'lit':''}/>)}</div>
        </div>
      </div> : <div className="kiri-caption"><span className="eyebrow type-label">{ready ? place : t('Sonsuz Koşu','Endless Runner')}</span><strong>{t('Şafaktan Önce','Before Dawn')}</strong></div>}
      <div className="kiri-tools flex items-center">
        {over && person && stats && <PosterButton art={person} t={t} score={{metres:stats.metres,cranes:stats.cranes,place}}/>}
        <Sound on={audio} toggle={toggle} t={t}/>
        {canExpand && <Circle className="kiri-expand" aria-keyshortcuts="F" aria-label={wide?t('Tam ekrandan çık','Exit full screen'):t('Tam ekran','Full screen')} onClick={expand}>{wide?<Minimize size={18}/>:<Maximize size={18}/>}</Circle>}
        {playing && <Circle aria-keyshortcuts="P" aria-label={t('Duraklat','Pause')} onClick={()=>engine.current?.pause()}><Pause size={19} fill="currentColor"/></Circle>}
        <Close close={close} t={t}/>
      </div>
    </div>
    {error || !stats ? <div className="kiri-screen">{error?<><p>{t('Geçit yüklenemedi.','The pass could not be loaded.')}</p><BrushButton onClick={retry}>{t('Tekrar dene','Retry')}</BrushButton></>:<Spinner/>}</div>
    : ready ? <div className="kiri-start" {...browse}>
      {best>0 && <div className="kiri-best type-label"><Trophy size={16}/> {t('Rekor','Best')} · {best} m</div>}
      {person && <>
        <div className="kiri-browse">
          <button aria-label={t('Önceki karakter','Previous character')} onClick={()=>change(-1)}><ChevronLeft strokeWidth={1.3}/></button>
          <button aria-label={t('Sonraki karakter','Next character')} onClick={()=>change(1)}><ChevronRight strokeWidth={1.3}/></button>
        </div>
        <div className="kiri-crew" role="group" aria-label={t('Karakter seç','Choose runner')}>
          <span className="eyebrow type-label">{t('Karakter seç','Choose runner')}</span>
          <div className="flex items-center"><RunnerPortraits roster={roster}/></div>
        </div>
        <div className="kiri-trait" aria-live="polite" key={hero}>
          <div><img className="kiri-seal" src={`/run/${hero}-seal.webp`} alt=""/><strong>{person.name[roster.lang]}</strong><RunnerSkill id={hero} t={t}/></div>
          <span>{hero==='kaede' ? t('Yan şeritlerdeki turnaları kendine çeker.','Draws in cranes from adjacent lanes.') : hero==='masaru' ? t('Koşuya bir kalkanla başlar.','Starts each run with a shield.') : t('Taşları aşmak için havada tekrar zıpla.','Jump again in midair to clear the stones.')}</span>
        </div>
      </>}
      <BrushButton {...primaryInput}>{t('Koşuya Başla','Start run')}</BrushButton>
      <div className="kiri-guide"><span><ArrowLeft/><ArrowRight/>{t('Yön değiştir','Steer')}</span><span><ArrowUp/>{controls.jump}</span><span><ArrowDown/>{controls.slide}</span></div>
      <p>{t('7 kızıl turna topla, bir çarpışmadan korun.','Collect 7 crimson cranes to shield yourself from one hit.')}</p>
    </div> : playing ? <>
      <div className="kiri-controls"><div>{moveButton('left')}{moveButton('right')}</div><div>{moveButton('slide')}{moveButton('jump')}</div></div>
      {prompt && Prompt && <div className="kiri-cue type-label" key={prompt}><Prompt size={22}/>{controls[prompt]}</div>}
      <div className="kiri-message">
        <span key={`place-${stats.flash || stage}`} aria-live="polite">{stats.flash ? <><ShieldCheck size={21}/>{stats.flash==='ward'?t('Hana’nın koruması','Hana’s blessing'):t('Kalkan seni korudu','Shield absorbed the hit')}</> : place}</span>
        <div className="kiri-route" key={stage} role="progressbar" aria-label={place} aria-valuemin={0} aria-valuemax={225} aria-valuenow={distance%225}><i style={{transform:`scaleX(${distance%225/225})`}}/></div>
      </div>
      {stats.flash && <div className="kiri-aura" key={stats.flash} aria-hidden="true"/>}
      {stats.bonus && <span className="kiri-perfect type-label" key={stats.perfect} role="status">{t('Kusursuz','Perfect')} +1 <PaperCrane/></span>}
    </> : <div className="kiri-screen">
      <p className="eyebrow type-label">{over && medal?t('Yeni Rekor','New record'):place}</p>
      <h2 className="display">{over?t('Çan sustu.','The bell fell silent.'):t('Duraklatıldı','Paused')}</h2>
      <div className="kiri-summary"><div>{stats.metres} m<span>{t('Mesafe','Distance')}</span></div><div>{stats.cranes}<span>{t('Turna','Cranes')}</span></div><div>{best} m<span>{t('Rekor','Best')}</span></div></div>
      {stats.perfect>0 && <div className="kiri-count type-label">{t('Kusursuz geçiş','Perfect moves')} · {stats.perfect}</div>}
      <p className="kiri-tip">{!over?t('Sıçrayışının zirvesinde engeli aş veya son anda kay ya da şerit değiştir. Her kusursuz geçiş bir turna kazandırır.','Clear a hurdle at the peak of your jump, or slide or switch lanes at the last moment. Each perfect move earns a crane.'):stats.impact==='jump'?t('Ahşap engellerin üzerinden zıpla.','Jump over wooden hurdles.'):stats.impact==='slide'?t('Kızıl sancakların altından kay.','Slide under crimson banners.'):t('Taşların etrafından geçmek için şerit değiştir.','Switch lanes to avoid the stones.')}</p>
      <div className="kiri-actions">
        <BrushButton {...primaryInput}>{over?t('Tekrar Koş','Run again'):t('Devam Et','Resume')}</BrushButton>
        {over && person && <button className="type-label" onClick={()=>engine.current?.select(hero)}>{t('Karakter değiştir','Change runner')}</button>}
        <button className="type-label" onClick={over?close:()=>engine.current?.start()}>{over?t('Oyundan Çık','Exit game'):t('Yeniden başla','Restart')}</button>
      </div>
      {over && collection}
      {over && local && <small>{t('Rekor bu cihazda saklandı.','Best distance saved on this device.')}</small>}
    </div>}
  </Dialog>
}
