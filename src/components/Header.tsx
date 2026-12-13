import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Check, ChevronDown } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { Brand, Close, Dialog, PaperCrane, Sound } from './Ink'
import type { Language, Text } from '../lib/chronicle'

type HeaderProps = {
  lang: Language; setLang: (l: Language) => void; t: Text; busy: boolean
  audio: boolean; toggle: () => void
}

export default function Header({ lang, setLang, t, busy, audio, toggle }: HeaderProps) {
  const [active, setActive] = useState('home')
  const [filled, setFilled] = useState(false)
  const [menu, setMenu] = useState(false)
  const [languages, setLanguages] = useState(false)
  const languageArea = useRef<HTMLDivElement>(null)
  const mast = useRef<HTMLElement>(null)
  useEffect(() => {
    const bar = mast.current!
    let frame = 0
    const update = () => {
      frame = 0
      setFilled(window.scrollY > 52)
      let id = 'home'
      let behind = id
      for (const section of document.querySelectorAll('main > section[id]')) {
        const top = section.getBoundingClientRect().top
        if (top > window.innerHeight * .43) break
        id = section.id
        if (top < 60) behind = id
      }
      const distance = Math.max(1, document.documentElement.scrollHeight - innerHeight)
      bar.dataset.surface = behind
      bar.style.setProperty('--progress', `${Math.min(1, Math.max(0, scrollY / distance))}`)
      setActive(id)
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update) }
    const outside = (event: Event) => { if (!languageArea.current?.contains(event.target as Node)) setLanguages(false) }
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setLanguages(false) }
    update()
    const size = new ResizeObserver(schedule)
    size.observe(document.body)
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', onKey)
    return () => {
      cancelAnimationFrame(frame)
      size.disconnect()
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', onKey)
    }
  }, [])
  const navLink = (id: string, text: string) => <a href={`#${id}`} className="nav-link type-label" aria-current={active === id ? 'location' : undefined} onClick={() => setMenu(false)}>
    {id === 'oyun' && <PaperCrane/>}
    {id === 'boss' && <svg className="oni" viewBox="0 0 32 30" aria-hidden="true" fill="currentColor" fillRule="evenodd">
      <path d="M3 .5c-.9 5.1.1 9.1 3.2 11.4l1.6 1.2L2 11l2 7.5 4.5 1.8L9 24l5.2 5h3.6l5.2-5 .5-3.7 4.5-1.8 2-7.5-5.8 2.1 1.6-1.2C28.9 9.6 29.9 5.6 29 .5c-2.9 5.3-5.1 6.3-7.8 7.2L16 5 10.8 7.7C8.1 6.8 5.9 5.8 3 .5ZM7.5 13.3l6.9 2.6-1 2.1c-3-.1-5-2.2-5.9-4.7Zm17 0-6.9 2.6 1 2.1c3-.1 5-2.2 5.9-4.7ZM11 19l4 4h2l4-4-.3 4.5-2.1 2.3.1-2.4-2.7 2-2.7-2 .1 2.4-2.1-2.3Z"/>
    </svg>}
    {text}<ArrowUpRight className="menu-arrow" aria-hidden="true" strokeWidth={1.4}/></a>
  const nav = <nav aria-label={t('Sayfalar', 'Pages')}>
    {navLink('home', t('Ana Sayfa', 'Home'))}
    {navLink('hikaye', t('Hikâye', 'Story'))}
    {navLink('karakterler', t('Karakterler', 'Characters'))}
    {navLink('oyun', t('Sonsuz Koşu', 'Endless Run'))}
    {navLink('boss', t('Boss Savaşı', 'Boss Battle'))}
    {navLink('atlas', 'Atlas')}
    {navLink('galeri', t('Galeri', 'Gallery'))}
  </nav>
  const option = (id: Language, title: string) => <button type="button" disabled={busy} aria-pressed={lang === id} onClick={() => { setLanguages(false); if (lang !== id) setLang(id) }}>{title}{lang === id && <Check size={15}/>}</button>
  return <>
    <header ref={mast} className={`header ${filled ? 'header-filled' : ''}`}>
      <a href="#home" aria-label={t('Kaze Studios · Ana sayfa', 'Kaze Studios · Home')}><Brand/></a>
      {nav}
      <div className="header-actions flex items-center justify-end">
        <Sound on={audio} toggle={toggle} t={t} music={active==='hikaye'}/>
        <span className="header-divider"/>
        <div className="language" ref={languageArea} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setLanguages(false) }}>
          <button className="language-toggle type-label" aria-label={t('Dil seçimi', 'Choose language')} aria-expanded={languages} onClick={() => setLanguages(!languages)}>{lang.toUpperCase()}<ChevronDown size={15} strokeWidth={2.2}/></button>
          <AnimatePresence>{languages && <motion.div initial={{ opacity: 0, y: -7 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }} transition={{ duration: .18 }} className="language-popover">{option('tr', 'Türkçe')}{option('en', 'English')}</motion.div>}</AnimatePresence>
        </div>
        <button className="burger" aria-expanded={menu} aria-label={t('Menüyü aç', 'Open menu')} onClick={() => setMenu(true)}><i/><i/></button>
      </div>
    </header>
    <AnimatePresence>{menu && <Dialog label={t('Menü', 'Menu')} onClose={() => setMenu(false)} extra="menu">
      <div className="flex items-center justify-between"><Brand/><Close t={t} close={() => setMenu(false)}/></div>{nav}
      <div className="flex items-center justify-between menu-footer"><Sound on={audio} toggle={toggle} t={t}/><span>KAZE STUDIOS</span></div>
    </Dialog>}</AnimatePresence>
  </>
}
