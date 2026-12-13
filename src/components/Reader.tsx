import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useIsPresent } from 'framer-motion'
import { BookOpen, Headphones, LockKeyhole, Map, Pause, Play, RotateCcw } from 'lucide-react'
import { Arrow, Brand, BrushButton, Close, Dialog, Sound, Spinner } from './Ink'
import { PosterButton } from './Lightbox'
import Wind from './Wind'
import { image, pad, thumb, type Chapter, type Language, type Text, type useChronicle } from '../lib/chronicle'

type Props = { chronicle: ReturnType<typeof useChronicle>; close: () => void; audio: boolean; toggle: () => void; visit: (id:string) => void; collection: React.ReactNode; onVoice: (active: boolean) => void }
type CueSheet = Record<string, { duration: number; cues: number[]; wave: number[] }>
type Listening = { enabled: boolean; rate: number }
type VoiceOptions = { chapter: Chapter; lang: Language; t: Text; onVoice: Props['onVoice']; covered?: boolean; follow?: (patch?:Partial<Listening>)=>Listening }
let timing: Promise<CueSheet> | undefined
const stamp = (s:number) => `${Math.floor(s / 60)}:${pad(Math.floor(s % 60))}`

export function ReadAlong({chapter, lang, t, onVoice, covered, follow}: VoiceOptions) {
  const track = `${chapter.id}-${lang}`
  const player = useRef<HTMLAudioElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const [sheet, setSheet] = useState<CueSheet[string]>()
  const [position, setPosition] = useState(0)
  const [rate, setRate] = useState(1)
  const [state, setState] = useState<'idle'|'loading'|'playing'|'paused'|'ended'|'error'>('idle')
  const present = useIsPresent()
  const active = state==='playing' || state==='loading'
  const words = chapter.story[lang]
  const phrases = words.match(/[^.!?:]+[.!?:]”?/gu) ?? [words]
  const current = state==='playing' || state==='paused' ? Math.max(0,(sheet?.cues.filter(s=>s<=position).length ?? 0)-1) : -1
  const duration = sheet?.duration ?? 0

  useEffect(() => {
    let disposed = false
    const audio = player.current!
    timing ??= fetch('/cinema/narration/cues.json').then(r => r.json())
    timing.then(data => { if (!disposed) setSheet(data[track]) }).catch(() => { timing = undefined })
    const pause = () => { if (document.hidden) audio.pause() }
    document.addEventListener('visibilitychange',pause)
    const observer = chapter.step===0 ? new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) audio.pause() }) : null
    observer?.observe(bar.current!)
    const preference = follow?.()
    audio.defaultPlaybackRate = audio.playbackRate = preference?.rate ?? 1
    if (preference?.enabled) void audio.play().catch(() => { if (!disposed) follow?.({enabled:false}) })
    return () => {
      disposed = true
      observer?.disconnect()
      document.removeEventListener('visibilitychange',pause)
      audio.pause()
    }
  }, [track, chapter.step, follow])
  useEffect(() => {
    if (covered || !present) player.current?.pause()
  }, [covered, present])
  useEffect(() => {
    if (state!=='playing') return
    onVoice(true)
    return () => onVoice(false)
  }, [state, onVoice])

  const toggle = () => {
    const audio = player.current!
    if (active) {
      follow?.({enabled:false})
      audio.pause()
      setState('paused')
      return
    }
    if (state==='error') audio.load()
    if (audio.ended) audio.currentTime = 0
    setState('loading')
    void audio.play().catch(e => { if (e.name!=='AbortError') setState('error') })
  }
  const speed = () => {
    const next = rate>=1.5 ? .8 : rate<1 ? 1 : rate+.25
    player.current!.defaultPlaybackRate = player.current!.playbackRate = next
    follow?.({rate:next})
  }
  const label = active ? t('Duraklat','Pause') : state==='paused' ? t('Sürdür','Resume') : state==='ended' ? t('Tekrar dinle','Replay') : state==='error' ? t('Tekrar dene','Retry') : t('Dinle','Listen')
  return <>
    <p className={chapter.step===0 ? 'body-text' : 'reader-text'}>
      {sheet && phrases.length===sheet.cues.length && phrases.join('')===words ? phrases.map((phrase,i)=><span key={i} className={i===current?'voiced':''}>{phrase}</span>) : words}
    </p>
    <div className="voice-bar" ref={bar} role="group" aria-label={t('Sesli anlatım','Narration')} aria-live="off">
      <audio ref={player} src={`/cinema/narration/${track}.mp3`} preload="none" lang={lang}
        onPlay={()=>setState('loading')}
        onPlaying={()=>{setState('playing'); follow?.({enabled:true})}}
        onPause={e=>setState(e.currentTarget.ended?'ended':'paused')}
        onTimeUpdate={e=>setPosition(e.currentTarget.currentTime)} onEnded={()=>setState('ended')}
        onRateChange={e=>setRate(e.currentTarget.playbackRate)} onError={()=>setState('error')}/>
      <button className="voice-play type-label" onClick={toggle} aria-label={label}>
        <span className="play-symbol">{state==='loading'? <Spinner/> : active ? <Pause fill="currentColor"/> : state==='idle'? <Headphones/> : state==='paused'? <Play fill="currentColor"/> : <RotateCcw/>}</span>{state==='ended' ? t('Tekrar','Replay') : label}
      </button>
      {state==='error' ? <span role="alert">{t('Anlatım yüklenemedi.','Narration unavailable.')}</span> : sheet && <>
        <div className="voice-wave">
          {sheet.wave.map((v,i)=><i key={i} style={{height:`${v}%`}} className={i/sheet.wave.length<position/duration?'heard':''}/>)}
          <input type="range" min={0} max={duration} step={.05} value={position} aria-label={t('Anlatım konumu','Narration position')} aria-valuetext={`${stamp(position)} / ${stamp(duration)}`}
            onChange={e=>{const audio=player.current!; if(!audio.readyState) audio.preload='auto';audio.currentTime=e.target.valueAsNumber;setPosition(audio.currentTime);if(audio.paused)setState('paused')}}/>
        </div>
        <time>{stamp(Math.max(0,Math.ceil(duration-position)))}</time>
        <button className="voice-speed" onClick={speed} aria-label={`${t('Anlatım hızı','Narration speed')} ${rate}×`}>{rate}×</button>
      </>}
    </div>
  </>
}

export default function Reader({ chronicle, close, audio, toggle, visit, collection, onVoice }: Props) {
  const { save, book, lang, t, commit, busy, error, loading, load } = chronicle
  const [confirm, setConfirm] = useState(false)
  const [journal, setJournal] = useState<string | null>(null)
  const started = useRef(false)
  const preference = useRef<Listening>({enabled:false, rate:1})
  const follow = useCallback((patch?:Partial<Listening>)=>{
    if (patch) preference.current = {...preference.current,...patch}
    return preference.current
  },[])
  const scroller = useRef<HTMLDivElement>(null)
  const node = book?.chapters.find(ch => ch.id === save?.node) ?? book?.chapters.find(ch => ch.step === 1)
  const ending = node && !node.choices.length
  const endings = book?.chapters.filter(ch => ch.step > 0 && !ch.choices.length) || []
  const browsing = journal !== null
  const entry = endings.find(ch => ch.id === journal && save?.endings.includes(ch.id))
  const art = book?.art.find(art => art.id === (entry ?? node)?.art_id)
  const leave = () => browsing ? setJournal(null) : close()
  useEffect(() => {
    if (book && save && !busy && !started.current) {
      started.current = true
      void commit({ action: 'begin' })
    }
  }, [save, book, busy, commit])
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0
    for (const option of node?.choices || []) {
      const dest = book?.chapters.find(ch => ch.id === option.to)
      if (dest) {
        const next = new Image()
        next.fetchPriority = 'low'
        next.src = image(dest.art_id)
      }
    }
  }, [node, confirm, book])
  const home = () => {
    close()
    window.location.hash = 'home'
  }
  const restart = async () => {
    if (await commit({ action: 'restart' })) setConfirm(false)
  }
  const retry = () => { started.current = false; void load() }
  return <Dialog label={t('İnteraktif hikâye', 'Interactive story')} onClose={leave} extra="reader">
    <div className={`reader-back ${art?.kind === 'key' ? 'pale-scene' : ''}`}>
      <AnimatePresence>{art && <motion.img src={image(art.id)} alt="" key={art.id} initial={{ opacity: 0, scale: 1.08 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ opacity: { duration: .63 }, scale: { duration: 7, ease: 'easeOut' } }} style={{ objectPosition: `${art.focus}% 50%` }} />}</AnimatePresence>
      <Wind scene={art?.id ?? 'embers'}/>
    </div>
    <div className="reader-top flex items-center justify-between">
      <Brand light/>
      <div className="flex items-center gap-5 sm:gap-8">
        <Sound t={t} on={audio} toggle={toggle} music/>
        {art && (browsing ? entry : ending) && <PosterButton art={art} t={t} ending={(entry ?? node)?.title[lang]}/>}
        {art?.kind === 'world' && art.details && !confirm && <a className="reader-map type-label" href="#atlas" aria-label={t(`Haritada gör: ${art.name.tr}`, `View on map: ${art.name.en}`)} onClick={() => visit(art.id)}><Map size={20}/><span>Atlas</span></a>}
        {node && node.step > 1 && !ending && !browsing && <button className="reset" disabled={busy} aria-label={t('Baştan başla', 'Restart')} title={t('Baştan başla', 'Restart')} onClick={() => setConfirm(true)}><RotateCcw size={21}/></button>}
        <Close t={t} close={leave}/>
      </div>
    </div>
    <div ref={scroller} className="reader-scroll">
      <div className="reader-align">
        {loading ? <Spinner/> : !node || !save || (!save.node && error) ? <div className="flex flex-col items-start gap-6">
          <p>{t('Hikâye yüklenemedi.', 'The story could not be loaded.')}</p><BrushButton onClick={retry}>{t('Tekrar dene', 'Retry')}</BrushButton>
        </div> : confirm ? <div className="confirm">
          <h2 className="display">{t('Baştan başla?', 'Start again?')}</h2>
          <p className="body-text">{t('Bu yolculuktaki seçimlerin sıfırlanacak. Keşfettiğin sonlar korunacak.', 'Your choices on this path will reset. Discovered endings will be kept.')}</p>
          <div className="choices"><button onClick={restart} disabled={busy}>{t('Baştan başla', 'Start again')}<RotateCcw size={18}/></button><button onClick={() => setConfirm(false)}>{t('Vazgeç', 'Cancel')}</button></div>
        </div> : <motion.div className="reader-copy" key={node.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .54, ease: 'easeOut' }} aria-live="polite">
          <div className="reader-label flex items-center gap-4">
            <p className="eyebrow type-label">{browsing ? t('Kader Defteri', 'Fate journal') : ending ? t('Son', 'Ending') : `${t('Bölüm', 'Chapter')} ${pad(node.step)}`}</p>
            <button className="journal-toggle type-label" aria-expanded={browsing} onClick={() => setJournal(browsing ? null : ending ? node.id : save.endings.at(-1) ?? '')}>
              {browsing ? <><Arrow back/>{t('Hikâyeye dön', 'Back to story')}</> : <><BookOpen size={17}/>{t('Sonlar', 'Endings')} {save.endings.length}/{endings.length}</>}
            </button>
            {busy && <Spinner/>}
          </div>
          {browsing ? <>
            <motion.div key={journal} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <h2 className="display">{entry?.title[lang] ?? t('Keşfedilecek sonlar', 'Undiscovered endings')}</h2>
              {entry ? <ReadAlong chapter={entry} lang={lang} t={t} onVoice={onVoice} follow={follow}/> : <p className="reader-text">{t('İlk yolculuğunu tamamladığında ulaştığın sonu burada yeniden okuyabilirsin. Diğer sonları keşfetmek için farklı seçimler yap.', 'Finish your first journey to revisit its ending here. Make different choices to discover the others.')}</p>}
            </motion.div>
            <div className="journal-pages" role="group" aria-label={t('Hikâye sonları', 'Story endings')}>
              {endings.map((ch, i) => {
                const found = save.endings.includes(ch.id)
                return <button key={ch.id} disabled={!found} aria-pressed={entry?.id === ch.id} onClick={() => setJournal(ch.id)}>
                  {found && <img src={thumb(ch.art_id)} alt=""/>}
                  <span className="type-label">{pad(i + 1)}{!found && <LockKeyhole size={15}/>}</span>
                  <span>{found ? ch.title[lang] : t('Kilitli', 'Locked')}</span>
                </button>
              })}
            </div>
          </> : <>
          <h2 className="display">{node.title[lang]}</h2>
          <ReadAlong chapter={node} lang={lang} t={t} onVoice={onVoice} follow={follow}/>
          {ending ? <div className="ending">
            <div className="choices"><button onClick={restart} disabled={busy}>{t('Yeniden oyna', 'Play again')}<RotateCcw size={18}/></button><button onClick={home}>{t('Ana sayfaya dön', 'Return home')}<Arrow/></button></div>
            {collection}
          </div> : <div className="choices">{node.choices.map(choice => <button key={choice.to} disabled={busy || !save.node} onClick={() => commit({ action: 'choose', from: node.id, to: choice.to })}>{choice.label[lang]}<Arrow/></button>)}</div>}
          </>}
        </motion.div>}
      </div>
    </div>
  </Dialog>
}
