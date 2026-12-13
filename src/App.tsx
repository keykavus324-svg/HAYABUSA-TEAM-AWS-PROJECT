import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, MotionConfig } from 'framer-motion'
import { ArrowUpRight, Award, X } from 'lucide-react'
import Header from './components/Header'
import Hero from './components/Hero'
import Explore, { Footer, type GalleryFilter, type Inspect } from './components/Explore'
import Lightbox from './components/Lightbox'
import Reader from './components/Reader'
import Trailer from './components/Trailer'
import Runner from './game/Runner'
import './game/runner.css'
import Guardians from './battle/Guardians'
import { Spinner } from './components/Ink'
import { useChronicle, type Place } from './lib/chronicle'

type Overlay = 'read' | 'duel' | { film: number } | { run: number } | Inspect | null

export default function App() {
  const chronicle = useChronicle()
  const { book, save, lang, t, commit, busy, loading, error, setError, load } = chronicle
  const [overlay, setOverlay] = useState<Overlay>(null)
  const [filter, setFilter] = useState<GalleryFilter>('all')
  const { seals, runs } = chronicle
  const earned = seals.filter(item => item.earned).length
  const [region, setRegion] = useState(0)
  const [fromBook, setFromBook] = useState(false)
  const places = useMemo(() => book?.art.filter((a): a is Place => a.kind === 'world' && !!a.details && 'film' in a.details) ?? [], [book])
  const [runner, selectRunner] = useState(0)
  const roster = { list: book?.art.filter(art => art.kind === 'portrait') ?? [], index: runner, select: selectRunner, lang }
  const launch = (index: number) => { selectRunner(index); setOverlay({run: 0}) }
  const [sound, setSound] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [audioError, setAudioError] = useState(false)
  const ambience = useRef<HTMLAudioElement>(null)
  const brush = useRef<HTMLAudioElement>(null)
  const bell = useRef<HTMLAudioElement>(null)
  const cue = (soundEffect: HTMLAudioElement | null) => {
    if (!soundEffect || !sound || overlay || document.hidden || speaking || ambience.current?.paused) return
    soundEffect.currentTime = 0
    void soundEffect.play().catch(() => { /* An interrupted effect should not interrupt the music. */ })
  }
  const close = () => setOverlay(null)
  const collection = seals.length > 0 && <a href="#galeri" className="seal-link type-label" onClick={() => { setFilter('seal'); close() }}>
    <Award size={19}/>{t('Kiri Mühürleri', 'Kiri Seals')} · {earned}/{seals.length}<ArrowUpRight size={15}/>
  </a>
  const play = () => { setFromBook(false); setOverlay('read') }
  const film = !!overlay && typeof overlay === 'object' && 'film' in overlay
  const separateScore = film || overlay === 'duel'
  const visit = (id: string) => {
    setRegion(Math.max(0, places.findIndex(p => p.id === id)))
    setFromBook(true)
    close()
  }
  const toggle = () => { setAudioError(false); setSound(s => !s) }
  useEffect(() => {
    const music = ambience.current
    if (!music) return
    music.volume = speaking ? .105 : .55
    // On mobile browsers that reserve volume control for the device, mute the bed instead.
    music.muted = speaking && music.volume > .2
  }, [speaking])
  useEffect(() => {
    const audio = ambience.current
    if (!audio) return
    if (!sound || separateScore) { brush.current?.pause(); bell.current?.pause() }
    if (sound && !separateScore) {
      audio.play().catch((err) => {
        if (err.name !== 'AbortError') { setSound(false); setAudioError(true) }
      })
    } else audio.pause()
    const pause = () => {
      if (document.hidden) audio.pause()
      else if (sound && !separateScore) audio.play().catch(() => setSound(false))
    }
    document.addEventListener('visibilitychange', pause)
    return () => document.removeEventListener('visibilitychange', pause)
  }, [sound, separateScore])
  useEffect(() => {
    if (book && window.location.hash) {
      const target = document.getElementById(window.location.hash.slice(1))
      if (target && window.scrollY < 1) target.scrollIntoView({ behavior: 'instant' })
    }
  }, [book])
  const current = book?.chapters.find(item => item.id === save?.node)
  const playLabel = !current ? t('Hikâyeye Başla', 'Begin story') : !current.choices.length ? t('Sonu Gör', 'View ending') : t('Devam Et', 'Continue')
  return <MotionConfig reducedMotion="user">
    <audio ref={ambience} loop preload="none" src="/cinema/kaze.mp3"/>
    <audio ref={brush} preload="none" src="/cinema/sumi.wav"/>
    <audio ref={bell} preload="none" src="/cinema/suzu.wav"/>
    <Header t={t} lang={lang} setLang={language => void commit({ action: 'language', language })} busy={busy || loading} audio={sound} toggle={toggle}/>
    <main>
      <Hero slides={book?.art.filter(item => item.kind === 'key') ?? []} t={t} play={play} watch={() => setOverlay({film: 0})} playLabel={playLabel} loading={loading} cast={roster.list} launch={launch} onTurn={()=>cue(brush.current)}/>
      {book ? <Explore book={book} lang={lang} t={t} play={play} playLabel={playLabel} run={() => setOverlay({run: 0})} inspect={setOverlay}
        battle={<Guardians open={overlay==='duel'} show={active=>setOverlay(active?'duel':null)} audio={sound} toggle={toggle} t={t} roster={roster} turn={()=>cue(brush.current)}/>}
        roster={{...roster, select: i => { if (i!==runner) cue(brush.current); selectRunner(i) }}}
        onVoice={setSpeaking} covered={overlay!==null}
        gallery={{ seals, earned, filter, setFilter, pending: !runs.record }}
        atlas={{ places, region, setRegion: i => { if (i!==region) cue(bell.current); setRegion(i) }, watch: film => setOverlay({film}), runHere: () => setOverlay({run: region}), resume: fromBook ? play : undefined }}/> : <div className="loading-world flex items-center justify-center">{loading ? <Spinner/> : <button className="underline" onClick={load}>{t('Tekrar dene', 'Retry')}</button>}</div>}
    </main>
    <Footer t={t}/>
    <AnimatePresence>
      {overlay === 'read' && <Reader key="reader" chronicle={chronicle} close={close} audio={sound} toggle={toggle} visit={visit} collection={collection} onVoice={setSpeaking}/>}
      {film && <Trailer key="film" close={close} t={t} startAt={overlay.film}/>}
      {overlay && typeof overlay === 'object' && 'run' in overlay && book && <Runner key="run" t={t} roster={roster} close={close} audio={sound} toggle={toggle} places={places} origin={overlay.run} runs={runs} collection={collection}/>}
      {overlay && typeof overlay === 'object' && 'list' in overlay && <Lightbox key="art" start={overlay} t={t} lang={lang} close={close}/>}
    </AnimatePresence>
    {(error || audioError) && <div className="notice flex items-center gap-4" role="alert">
      <span>{audioError ? t('Ses oynatılamadı.', 'Audio could not be played.') : error === 'load' ? t('Bağlantı kurulamadı.', 'Connection failed.') : error === 'changed' ? t('Hikâye başka bir sekmede ilerledi.', 'Your story progressed in another tab.') : t('Kayıt başarısız. Lütfen tekrar dene.', 'Save failed. Please try again.')}</span>
      {error === 'load' && <button onClick={load} className="underline whitespace-nowrap">{t('Tekrar dene', 'Retry')}</button>}
      <button aria-label={t('Kapat', 'Close')} onClick={() => { setAudioError(false); setError(null) }}><X size={17}/></button>
    </div>}
  </MotionConfig>
}
