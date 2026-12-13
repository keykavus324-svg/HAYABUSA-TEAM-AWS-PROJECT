import { useLayoutEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { LoaderCircle, X } from 'lucide-react'
import type { Text } from '../lib/chronicle'

export function Brand({ light = false }: { light?: boolean }) {
  return <span className={`brand${light ? ' brand-light' : ''}`}>
    <svg viewBox="0 0 66 56" aria-hidden="true" fill="currentColor">
      <path fill="#c22a1b" d="M53.7 23.4C54 11.3 44.4 2 32.1 2.2 19.6 2.4 10.6 12 10.8 23.5c0 11.7 9.5 20.3 21.3 20.3 11.8 0 21.4-9.3 21.6-20.4Z"/>
      <path d="M1.7 11c9 3.6 21.1 4.2 31.9 4 9.9-.1 19.2-.7 30.4-4.4l-3.2 5.2-1.4.6-.9 2.6-6.7.8-1.1 2.6-36.4.6-1.5-2.7-6.5-.9-.8-2.3-1.4-.8ZM7 26.2l51.7-.8-.2 4.7-50.8.5Z"/>
      <path d="m17.8 21 6-.1-2.4 29.7-9.8 1.8.5-3.2 1.4-.8L17.8 21Zm23.6-.3 6.1-.2 4.9 27.8 1.1.7.9 3.2-10-1.5-3-30ZM29 21h7.4v8H29Z"/>
      <path d="m1 55 17-6 6.6.2 6.5-2.7 6.3 1.7 3.4-.3 5.8 1.8 6.5.2 11.5 4.6-24-1.8-19.7.4ZM8 9.6l5.3 1.5-1.5.3ZM54.4 10.6l6.9-2-4 2Z"/>
    </svg>
    <span className="brand-text"><b>KAZE</b><small>STUDIOS</small></span>
  </span>
}

export function Arrow({ back = false }: { back?: boolean }) {
  return <svg aria-hidden="true" className={back ? 'arrow arrow-back' : 'arrow'} width="27" height="16" viewBox="0 0 27 16" fill="none">
    <path d="M1 8h24M18.5 1.5 25.2 8l-6.7 6.5" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
}

export function PaperCrane() {
  return <svg className="paper-crane" aria-hidden="true" viewBox="0 0 44 32" width="32" fill="currentColor">
    <path d="M1 3 20 13 23 25 15 21Z M21 15 43 5 30 22 23 25Z"/>
    <path d="m12 21 6-18 5 1-4 2-3 12zm12-3 10-17-4 15-7 9z"/>
    <path d="m1 3 22 22L43 5 28 27 20 30Z" fill="#861710"/>
    <path d="m2 4 21 18L42 6 23 25Z" fill="#ff805c"/>
  </svg>
}

function Seal() {
  return <svg className="seal" viewBox="0 0 38 80" fill="currentColor" aria-hidden="true">
    <path fillRule="evenodd" d="M2 2 10 1.1 18 2l16-1 2.1 1.3.5 9.3-.8 11.2 1 12.4-.8 10.4.5 6.6-.8 7 .6 9-.4 8.8-6.5 1.6-9.2-.6-6.9.6-11.6-1.1L1.3 65l.5-7-.8-6.2.9-12.3L1 22.6l.9-9.6L1 7Zm3.2 3.3 9.1-.5 7.4.4L33 4.5l-.4 11.3.6 8.1-.4 19 .7 16.6-.7 15.2-7-.2-12.2.5-8.2-.6.1-12.2-.7-9.7.6-20.8-.5-14.6Z"/>
    <path d="m8 12 3.3.9 2.6 4-1.7 1.6L8 15Zm-.9 9.4 5.1.8.7 3-2.3.2-3.7-2.9Zm1.5 12 4.8-7.4-.9 8.3-1.8 3.8-2.8-2.5Zm10.5-25 4 1.1-.2 4.2 5-1 .4 12.7-8.6 1-.6 7.1 4.7-2.3-3-5.6L24 25l.9 2.3 4.7-3.7.7 3.5-3.8 2.4 4.8 5.8-2.3 2.4-4.7-5.5-7.2 5.6-1.7-.8 1-22 3.6-.7Zm.5 8.1.1 2 5-.7-.3-1.5Zm0 4.7-.1 2.1 5.7-.6-.4-2.1ZM16.1 43.3l6-.1-.9 7.2c1 6.7 4.6 12.5 11 16l-3.1 3.8c-4.6-2.6-8.5-8.8-9.7-13.7-1.2 6.6-5.5 11.3-11.4 13.9l-.6-2.1c7.3-6.6 9.1-14.4 8.7-25Z"/>
    <path d="M3 40h32v1H3Z" opacity=".65"/>
  </svg>
}

export function TitleArt({ t }: { t: Text }) {
  return <h1 className="title-art">
    <span className="title-ink"><img className="ink-type" width={1502} height={566} src="/ink/ronin.webp" fetchPriority="high" draggable={false} alt="Ronin"/><Seal/></span>
    <span className="subtitle"><i/><span>{t('KÜLLERİN YOLU', 'PATH OF ASHES')}</span><i/></span>
  </h1>
}

export function BrushButton({ children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className={`brush-button type-label ${props.className || ''}`}><span>{children}</span><Arrow/></button>
}
export function Circle({ children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className={`circle-btn ${props.className || ''}`}>{children}</button>
}
export function Close({ close, t }: { close: () => void; t: Text }) {
  return <Circle onClick={close} aria-label={t('Kapat', 'Close')} className="close"><X size={23} strokeWidth={1.6}/></Circle>
}
export function Spinner() {
  return <LoaderCircle role="status" aria-label="Loading" className="animate-spin" size={23} strokeWidth={1.7}/>
}
export function Sound({ on, toggle, t, music = false }: { on: boolean; toggle: () => void; t: Text; music?: boolean }) {
  const label = music ? (on ? t('Müzik açık', 'Music on') : t('Müzik kapalı', 'Music off')) : (on ? t('Ses açık', 'Sound on') : t('Ses kapalı', 'Sound off'))
  return <button className={`audio-switch type-label ${on ? 'is-on' : ''}`} aria-pressed={on} aria-label={label} onClick={toggle}>
    <span className="equalizer" aria-hidden="true"><i/><i/><i/><i/><i/><i/><i/></span><span className="audio-label">{label}</span>
  </button>
}

export function Dialog({ children, onClose, label, extra = '' }: { children: ReactNode; onClose: () => void; label: string; extra?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  useLayoutEffect(() => { close.current = onClose }, [onClose])
  useLayoutEffect(() => {
    const el = ref.current
    const before = document.activeElement as HTMLElement | null
    const initial = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    el?.focus({ preventScroll: true })
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) close.current()
      if (e.key !== 'Tab') return
      const btns = Array.from(el?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input') ?? []).filter(b => b.offsetParent !== null)
      if (!btns.length) return
      const first = btns[0], last = btns[btns.length - 1]
      if (e.shiftKey && (document.activeElement === first || document.activeElement === el || !el?.contains(document.activeElement))) { e.preventDefault(); last.focus() }
      if (!e.shiftKey && (document.activeElement === last || !el?.contains(document.activeElement))) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('keydown', key)
      document.body.style.overflow = initial
      before?.focus({ preventScroll: true })
    }
  }, [])
  return <motion.div ref={ref} className={`dialog ${extra}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .32 }} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>{children}</motion.div>
}
