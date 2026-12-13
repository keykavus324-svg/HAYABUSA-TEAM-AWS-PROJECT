import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { Arrow, BrushButton, Circle, Spinner, TitleArt } from './Ink'
import { PosterButton } from './Lightbox'
import LivingInk from './LivingInk'
import Wind from './Wind'
import { image, pad, useSwipe, type Artwork, type Text } from '../lib/chronicle'

type Props = { t: Text; slides: Artwork[]; play: () => void; watch: () => void; playLabel: string; loading: boolean; cast: Artwork[]; launch: (index:number) => void; onTurn: () => void }

export default function Hero({ t, slides, play, watch, playLabel, loading, cast, launch, onTurn }: Props) {
  const [index, setIndex] = useState(0)
  const [direction, setDirection] = useState(0)
  const reduce = useReducedMotion()
  const requested = useRef(0)
  const drag = useRef<{x:number;y:number}|null>(null)
  const hero = useRef<HTMLElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const choose = async (next: number, by: number) => {
    if (!slides[next]) return
    requested.current = next
    if (next === index) return
    // Keep the previous print in view until the incoming image can be painted.
    const incoming = new Image()
    incoming.src = image(slides[next].id)
    try { await incoming.decode() } catch {
      if (requested.current === next) requested.current = index
      return
    }
    if (requested.current !== next) return
    onTurn()
    setDirection(by)
    setIndex(next)
  }
  const step = (by: number) => {
    if (slides.length) void choose((requested.current + by + slides.length) % slides.length, by)
  }
  const swipes = useSwipe(step)
  const slide = slides[index]
  const actor = cast[index]
  const asset = slide?.id || 'ronin'
  useEffect(() => {
    const timer = setTimeout(() => {
      for (const poster of slides) {
        if (poster.id === asset) continue
        const media = new Image()
        media.fetchPriority = 'low'
        media.src = image(poster.id)
      }
    }, 2100)
    return () => clearTimeout(timer)
  }, [slides, asset])
  useEffect(() => {
    const field = hero.current, background = frame.current
    if (!field || !background || reduce) return
    let x = 0, y = 0, targetX = 0, targetY = 0, raf = 0
    const update = () => {
      x += (targetX - x) * .055
      y += (targetY - y) * .055
      background.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(1.018)`
      field.style.setProperty('--near-x', `${(x * 2.2).toFixed(2)}px`)
      field.style.setProperty('--near-y', `${(y * 1.85).toFixed(2)}px`)
      if (Math.abs(x - targetX) + Math.abs(y - targetY) > .05) raf = requestAnimationFrame(update)
      else raf = 0
    }
    const move = (e?: PointerEvent) => {
      targetX = e?.pointerType === 'mouse' ? (e.clientX / innerWidth - .5) * -16 : 0
      targetY = e?.pointerType === 'mouse' ? (e.clientY / innerHeight - .5) * -10 : 0
      if (!raf) raf = requestAnimationFrame(update)
    }
    const end = () => move()
    field.addEventListener('pointermove', move)
    field.addEventListener('pointerleave', end)
    return () => {
      cancelAnimationFrame(raf)
      field.removeEventListener('pointermove', move); field.removeEventListener('pointerleave', end)
      background.style.removeProperty('transform')
      field.style.removeProperty('--near-x'); field.style.removeProperty('--near-y')
    }
  }, [reduce])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return
      if (document.querySelector('[role=dialog], dialog[open]') || window.scrollY > innerHeight * .48) return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        step(e.key === 'ArrowLeft' ? -1 : 1)
        if (e.target instanceof HTMLElement && e.target.matches('.hero-face')) {
          hero.current?.querySelectorAll<HTMLButtonElement>('.hero-face')[requested.current]?.focus({preventScroll:true})
        }
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  return <section ref={hero} className="hero" id="home" {...swipes}
    onPointerDown={e=>{
      if (e.pointerType!=='mouse' || e.button!==0 || (e.target as Element).closest('button,a')) return
      drag.current={x:e.clientX,y:e.clientY}
      e.currentTarget.setPointerCapture(e.pointerId)
    }} onPointerCancel={()=>{drag.current=null}} onPointerUp={e=>{
      if (!drag.current) return
      const dx=e.clientX-drag.current.x, dy=e.clientY-drag.current.y
      drag.current=null
      if (Math.abs(dx)>65 && Math.abs(dx)>1.5*Math.abs(dy)) step(dx<0?1:-1)
    }}>
    <div className="hero-frame" ref={frame}>
      <AnimatePresence initial={false}>
        <motion.div data-art={asset} className={`hero-slide ${!direction || reduce ? '' : direction > 0 ? 'ink-next' : 'ink-prev'}`} key={asset}
          style={{ '--focus': `${slide?.focus ?? 77}%` } as CSSProperties}
          initial={{ opacity: 1, scale: 1.045 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, transition: { delay: reduce ? 0 : .65, duration: reduce ? 0 : .19 } }}
          transition={{ scale: { ease: [.19, .66, .32, 1], duration: 1.2 } }}>
          <LivingInk asset={asset}/>
        </motion.div>
      </AnimatePresence>
    </div>
    <div className="hero-shade"/>
    <div className="maple-branch" aria-hidden="true"/>
    <Wind print={asset}/>
    <div className="hero-content">
      <TitleArt t={t}/>
      <div className="hero-actions flex items-center justify-center">
        <BrushButton onClick={play}>{playLabel}</BrushButton>
        <button className="watch-button type-label" onClick={watch}>
          <span className="play-symbol"><svg width="17" height="19" viewBox="0 0 16 18" fill="currentColor" aria-hidden="true"><path d="M2 2.1c0-1 1-1.6 1.9-1l11 6.7a1.4 1.4 0 0 1 0 2.4L3.8 17c-.9.5-1.8-.2-1.8-1.2Z"/></svg></span>
          <span>{t('Fragmanı İzle', 'Watch trailer')}</span>
        </button>
      </div>
    </div>
    <div className="hero-footer flex items-center justify-between">
      <div className="hero-shortcuts">
        <a href="#hikaye" className="scroll-link type-label" aria-label={t('Hikâyeye kaydır', 'Scroll to story')}><span className="mouse-icon"><i/></span><span>{t('Aşağı Kaydır', 'Scroll down')}</span></a>
        {slide && <PosterButton art={slide} t={t}/>}
      </div>
      <div className="slider-control flex items-center" role="group" aria-label={t('Afişler', 'Key art')}>
        {loading ? <Spinner/> : slides.length > 0 && <>
          {actor && <div className="hero-cast">
            <div className="hero-faces" role="group" aria-label={t('Karakter seç', 'Choose character')}>
              {cast.map((person,i) => <button key={person.id} className="hero-face" aria-label={t(person.name.tr,person.name.en)} aria-pressed={i===index} onClick={() => choose(i,i-index)}>
                <img alt="" src={`/ink/${person.id}-ink.webp`}/>
                {i===index && <motion.i layoutId="hero-selection" transition={{type:'spring',stiffness:380,damping:33}}/>}
              </button>)}
            </div>
            <button className="featured-run type-label" onClick={() => launch(index)} aria-haspopup="dialog">
              <motion.span key={actor.id} initial={{opacity:.35, y:5}} animate={{opacity:1,y:0}}>
                <img src={`/ink/${actor.id}-ink.webp`} alt=""/>
                {t(`${actor.name.tr} ile oyna`, `Play as ${actor.name.en}`)}
                <ArrowUpRight size={17} strokeWidth={1.9}/>
              </motion.span>
            </button>
          </div>}
          <span className="slide-readout flex items-center" aria-live="polite" aria-atomic="true"><span className="sr-only">{slide && t(slide.name.tr, slide.name.en)}</span><b>{pad(index + 1)}</b><span className="slide-track"><i style={{ width: `${(index + 1) / slides.length * 100}%` }}/></span><span>{pad(slides.length)}</span></span>
          <Circle aria-label={t('Önceki afiş', 'Previous poster')} onClick={() => step(-1)}><Arrow back/></Circle>
          <Circle aria-label={t('Sonraki afiş', 'Next poster')} onClick={() => step(1)}><Arrow/></Circle>
        </>}
      </div>
    </div>
  </section>
}
