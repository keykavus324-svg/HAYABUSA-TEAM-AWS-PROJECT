import { useCallback, useEffect, useRef, useState } from 'react'
import { Maximize, Minimize, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import { Close, Dialog, Spinner } from './Ink'
import { pad, type Text } from '../lib/chronicle'

const clock = (n: number) => `${Math.floor(n / 60)}:${pad(Math.floor(n % 60))}`
export default function Trailer({ t, close, startAt = 0 }: { t: Text; close: () => void; startAt?: number }) {
  const ref = useRef<HTMLVideoElement>(null)
  const screen = useRef<HTMLDivElement>(null)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [full, setFull] = useState(false)
  const [quiet, setQuiet] = useState(false)
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const wake = useCallback(() => {
    setQuiet(false)
    clearTimeout(timeout.current)
    timeout.current = setTimeout(() => setQuiet(true), 2700)
  }, [])
  const start = useCallback(() => {
    const player = ref.current
    if (!player) return
    player.play().catch(() => { if (player.paused) { setPlaying(false); setLoading(false) } })
  }, [])
  const toggle = useCallback(() => { if (ref.current?.paused) start(); else ref.current?.pause(); wake() }, [start, wake])
  const switchMute = () => { if (ref.current) ref.current.muted = !ref.current.muted }
  const fullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    else if (screen.current?.requestFullscreen && document.fullscreenEnabled) void screen.current.requestFullscreen().catch(() => setFull(v => !v))
    else {
      const video = ref.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null
      if (video?.webkitEnterFullscreen) video.webkitEnterFullscreen()
      else setFull(v => !v)
    }
  }
  useEffect(() => {
    const video = ref.current
    if (video) { video.volume = .82; start() }
    const changed = () => setFull(!!document.fullscreenElement)
    const keys = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLButtonElement) return
      if (e.code === 'Space') { e.preventDefault(); toggle() }
      if (video && e.key === 'ArrowRight') video.currentTime += 4
      if (video && e.key === 'ArrowLeft') video.currentTime -= 4
      if (e.key === 'm') switchMute()
      wake()
    }
    document.addEventListener('fullscreenchange', changed)
    document.addEventListener('keydown', keys)
    return () => {
      clearTimeout(timeout.current)
      video?.pause()
      document.removeEventListener('fullscreenchange', changed)
      document.removeEventListener('keydown', keys)
    }
  }, [start, toggle, wake])
  const exit = () => { ref.current?.pause(); close() }
  return <Dialog label={t('Ronin fragmanı', 'Ronin trailer')} onClose={exit} extra="theater">
    <div className={`movie ${quiet && playing ? 'quiet' : ''} ${full ? 'expanded' : ''}`} ref={screen} onPointerMove={wake} onPointerDown={wake} onFocus={wake}>
      <video ref={ref} playsInline preload="auto" aria-label={t('RONIN · Japonca seslendirme, Türkçe altyazı', 'RONIN · Japanese audio, English subtitles')} src={t('/cinema/ronin.mp4', '/cinema/ronin-en.mp4')} onClick={toggle} onPlaying={() => { setPlaying(true); setLoading(false); wake() }} onPause={() => setPlaying(false)} onTimeUpdate={e => setTime(e.currentTarget.currentTime)} onVolumeChange={e => setMuted(e.currentTarget.muted)} onLoadedMetadata={e => {
        const video = e.currentTarget
        setDuration(video.duration)
        if (startAt > 0 && startAt < video.duration) video.currentTime = startAt
      }} onWaiting={() => setLoading(true)} onCanPlay={() => setLoading(false)} onError={() => { setFailed(true); setLoading(false) }}/>
      <div className="movie-top flex items-center justify-between"><span className="type-label">RONIN &nbsp; / &nbsp; {t('Fragman', 'Trailer')}</span><Close t={t} close={exit}/></div>
      {failed ? <div className="movie-error flex flex-col items-center gap-4"><p>{t('Fragman yüklenemedi.', 'The trailer could not be loaded.')}</p><button className="underline" onClick={() => { setFailed(false); setLoading(true); ref.current?.load(); start() }}>{t('Tekrar dene', 'Retry')}</button></div> : loading ? <div className="movie-loading"><Spinner/></div> : !playing && <button className="movie-play" aria-label={t('Oynat', 'Play')} onClick={toggle}>{duration && time >= duration ? <RotateCcw/> : <Play fill="currentColor"/>}</button>}
      <div className="movie-controls flex items-center gap-4 sm:gap-6">
        <button aria-label={playing ? t('Duraklat', 'Pause') : t('Oynat', 'Play')} onClick={toggle}>{playing ? <Pause fill="currentColor"/> : <Play fill="currentColor"/>}</button>
        <span>{clock(time)}</span>
        <input aria-label={t('Oynatma konumu', 'Playback position')} type="range" value={time} min={0} step={.05} max={duration || 1} onChange={e => { if (ref.current) { ref.current.currentTime = Number(e.currentTarget.value); setTime(Number(e.currentTarget.value)) } }}/>
        <span>{clock(duration)}</span>
        <button aria-label={muted ? t('Sesi aç', 'Unmute') : t('Sesi kapat', 'Mute')} onClick={switchMute}>{muted ? <VolumeX/> : <Volume2/>}</button>
        <button aria-label={full ? t('Tam ekrandan çık', 'Exit full screen') : t('Tam ekran', 'Full screen')} onClick={fullscreen}>{full ? <Minimize/> : <Maximize/>}</button>
      </div>
    </div>
  </Dialog>
}
