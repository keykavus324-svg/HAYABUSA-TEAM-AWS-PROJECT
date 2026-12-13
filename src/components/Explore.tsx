import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { animate, AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowUp, ArrowUpRight, Award, ChevronsUp, Expand, LockKeyhole, Play, ShieldCheck, Wind as Breeze } from 'lucide-react'
import { Arrow, Brand, BrushButton, Circle, Spinner } from './Ink'
import { ReadAlong } from './Reader'
import Wind from './Wind'
import { image, pad, thumb, useSwipe, type Artwork, type Book, type Language, type Place, type Seal, type Text } from '../lib/chronicle'

export type Inspect = { list: Artwork[]; index: number }
export type Roster = Inspect & { select: (index: number) => void; lang: Language }
export type GalleryFilter = 'all' | 'key' | 'world' | 'seal'
type Collection = { seals: Seal[]; earned: number; filter: GalleryFilter; setFilter: (filter: GalleryFilter) => void; pending: boolean }
type AtlasControls = { places: Place[]; region: number; setRegion: (i: number) => void; watch: (time: number) => void; runHere: () => void; resume?: () => void }
type Props = { book: Book; t: Text; lang: Language; play: () => void; playLabel: string; run: () => void; roster: Roster; inspect: (slide: Inspect) => void; atlas: AtlasControls; gallery: Collection; covered: boolean; onVoice: (active:boolean) => void; battle: React.ReactNode }

export function RunnerPortraits({ roster, painted=false }: { roster: Roster; painted?: boolean }) {
  return roster.list.map((p, i) => <button key={p.id} className="portrait-thumb" onClick={() => roster.select(i)} aria-label={p.name[roster.lang]} aria-pressed={i === roster.index} onKeyDown={event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    event.stopPropagation()
    const next = (i + (event.key === 'ArrowLeft' ? -1 : 1) + roster.list.length) % roster.list.length
    roster.select(next)
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('.portrait-thumb')[next]?.focus({ preventScroll: true })
  }}>
    <img src={painted?`/ink/${p.id}-ink.webp`:`/run/${p.id}-portrait.webp`} alt="" loading="lazy"/>
  </button>)
}

export function RunnerSkill({ id, t }: { id: string; t: Text }) {
  const Icon = id === 'kaede' ? Breeze : id === 'masaru' ? ShieldCheck : ChevronsUp
  return <span className="runner-skill"><Icon size={19} aria-hidden="true"/>{id === 'kaede' ? t('Turna çekimi', 'Crane magnet') : id === 'masaru' ? t('İlk kalkan', 'Starting shield') : t('Çift sıçrayış', 'Double jump')}</span>
}

function Characters({ roster, t, run }: Pick<Props, 'roster' | 't' | 'run'>) {
  const [view,setView] = useState<'art'|'front'|'back'>('art')
  const { list: cast, index, select, lang } = roster
  const person = cast[index]
  const step = (by: number) => select((index + cast.length + by) % cast.length)
  const swipe = useSwipe(step)
  const reduced = useReducedMotion()
  if (!person?.details || !('role' in person.details)) return null
  const angle = (id:typeof view, label:string) => <button className="type-label" aria-pressed={view===id} onClick={()=>setView(id)}>{label}</button>
  return <section className="cast" id="karakterler" {...swipe}>
    <div className={`portrait${view==='art' ? '' : ' fitting'}`} aria-hidden="true">
      <AnimatePresence initial={false}>
        {view==='art' ? <motion.div className="cast-print" key={person.id} initial={{ opacity: .75, scale: 1.035 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, transition: { duration: reduced ? 0 : .46 } }} transition={{ duration: .71 }}>
          <img src={image(person.id)} alt="" loading="lazy" draggable="false"/>
          <img className="enso" src={`/ink/${person.id}-mark.webp`} alt="" loading="lazy" draggable="false"/>
        </motion.div> :
          <motion.div key={`${person.id}-${view}`} className="fitting-stage" initial={{opacity:0,scale:.96}} animate={{opacity:1,scale:1}} exit={{opacity:0}} transition={{duration:.37}}>
            <div className="fitting-figure"><img src={`/run/${person.id}-look.webp`} className={view} alt="" draggable="false"/></div>
          </motion.div>}
      </AnimatePresence>
    </div>
    <Wind scene="cast" print={person.id}/>
    <div className="section-copy cast-copy">
      <div className="cast-heading">
        <h2 className="eyebrow type-label">{t('Karakterler', 'Characters')}</h2>
        <div role="group" className="cast-views" aria-label={t('Karakter görünümü','Character view')}>
          {angle('art',t('Portre','Portrait'))}{angle('front',t('Önden','Front'))}{angle('back',t('Arkadan','Back'))}
        </div>
      </div>
      <div className="cast-detail" aria-live="polite">
        <motion.div key={person.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .46 }}>
          <h3 className="display">{person.name[lang]}<img className="cast-seal" src={`/run/${person.id}-seal.webp`} alt="" loading="lazy"/></h3>
          <p className="character-role type-label">{person.details.role[lang]}</p>
          <p className="body-text">{person.details.bio[lang]}</p>
        </motion.div>
      </div>
      <div className="cast-picker flex items-center">
        <Circle onClick={() => step(-1)} aria-label={t('Önceki karakter', 'Previous character')}><Arrow back/></Circle>
        <RunnerPortraits roster={roster} painted/>
        <Circle onClick={() => step(1)} aria-label={t('Sonraki karakter', 'Next character')}><Arrow/></Circle>
      </div>
      <div className="cast-play">
        <BrushButton onClick={run}>{t(`${person.name[lang]} ile oyna`, `Play as ${person.name[lang]}`)}</BrushButton>
        <RunnerSkill id={person.id} t={t}/>
      </div>
    </div>
  </section>
}

function Atlas({ atlas, lang, t, inspect }: Pick<Props, 'atlas' | 'lang' | 't' | 'inspect'>) {
  const { places, region, setRegion, watch, runHere } = atlas
  const place = places[region]
  const step = (by: number) => setRegion((region + by + places.length) % places.length)
  const swipe = useSwipe(step)
  const line = useRef<SVGPathElement>(null)
  const destination = useRef<SVGPathElement>(null)
  const crane = useRef<HTMLDivElement>(null)
  const distance = useRef(0)
  const reduced = useReducedMotion()
  useLayoutEffect(() => {
    const route=line.current, bird=crane.current
    if (!route || !bird || !destination.current) return
    const length=route.getTotalLength(), end=destination.current.getTotalLength()
    const move = (progress:number) => {
      const p=route.getPointAtLength(progress)
      distance.current=progress
      route.style.strokeDasharray=`${progress} ${length+1}`
      bird.style.transform=`translate3d(${p.x*10}%,${p.y*10}%,0)`
    }
    if (reduced || distance.current===end) { move(end); return }
    const flight=animate(distance.current,end,{duration:Math.min(1.45,.41+Math.abs(distance.current-end)*.008),ease:[.47,.02,.2,1],onUpdate:move})
    return () => flight.stop()
  },[region,place,reduced])
  if (!place) return null
  const segments = places.map(({ details: { x, y } }, i) => {
    if (!i) return `M${x} ${y}`
    const previous = places[i-1].details
    const mid = (x + previous.x) / 2
    return `C${mid} ${previous.y} ${mid} ${y} ${x} ${y}`
  })
  const path=segments.join(' ')
  return <section id="atlas" className="atlas" aria-labelledby="atlas-heading">
    <div className="atlas-tools">
      <h2 id="atlas-heading" className="type-label eyebrow">{t('Kiri Atlası', 'Kiri Atlas')}</h2>
      <div className="flex items-center gap-3">
        <span className="atlas-count">{pad(region+1)} <i>/</i> {pad(places.length)}</span>
        <Circle aria-label={t('Önceki bölge', 'Previous location')} onClick={()=>step(-1)}><Arrow back/></Circle>
        <Circle aria-label={t('Sonraki bölge', 'Next location')} onClick={()=>step(1)}><Arrow/></Circle>
      </div>
    </div>
    <div className="atlas-map" role="group" aria-label={t('Kiri Vadisi haritası','Kiri Valley map')} {...swipe}>
      <img src="/ink/kiri.webp" loading="lazy" width="1024" height="1024" alt="" draggable="false"/>
      <svg viewBox="0 0 100 100" aria-hidden="true" fill="none">
        <path d={path} stroke="#fff5d9" strokeWidth=".64" opacity=".73"/>
        <path d={path} stroke="#90241a" strokeWidth=".32" strokeLinecap="round" strokeDasharray=".54 .85"/>
        <path ref={line} d={path} stroke="#c32314" strokeWidth=".46" strokeLinecap="round"/>
        <path ref={destination} d={segments.slice(0,region+1).join(' ')}/>
      </svg>
      <div ref={crane} className="map-crane" aria-hidden="true"><img src="/ink/crane.webp" loading="lazy" draggable="false" alt=""/></div>
      {places.map((p,i)=><button className="atlas-pin" key={p.id} aria-label={p.name[lang]} aria-pressed={region===i}
        style={{left:`${p.details.x}%`,top:`${p.details.y}%`}} onClick={()=>setRegion(i)} onKeyDown={e=>{
          if(e.key!=='ArrowRight' && e.key!=='ArrowLeft')return
          e.preventDefault()
          const next=(i+places.length+(e.key==='ArrowLeft'?-1:1))%places.length
          setRegion(next)
          e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('.atlas-pin')[next]?.focus({preventScroll:true})
        }}><span>{pad(i+1)}</span><em>{p.name[lang]}</em></button>)}
    </div>
    <div className="atlas-info">
      <div aria-live="polite" aria-atomic="true" {...swipe}>
        <h3 key={place.id+'-name'} className="display">{place.name[lang]}</h3>
        <button className="atlas-scene" data-place={place.id} onClick={()=>inspect({list:places,index:region})} aria-label={t(`${place.name.tr} görselini büyüt`,`Enlarge ${place.name.en}`)}>
          <img key={place.id} src={thumb(place.id)} loading="lazy" alt=""/><Expand size={19}/>
        </button>
        <p className="body-text" key={place.id}>{place.details.note[lang]}</p>
      </div>
      <div className="atlas-actions">
        <BrushButton onClick={runHere}>{t('Burada koş','Run here')}</BrushButton>
        <button className="watch-button type-label" onClick={()=>watch(place.details.film)}><span className="play-symbol"><Play fill="currentColor" size={16}/></span>{t('Fragmanda gör','See in trailer')}</button>
      </div>
      {atlas.resume && <button className="atlas-resume type-label" onClick={atlas.resume}><Arrow back/>{t('Hikâyeye dön', 'Return to story')}</button>}
    </div>
  </section>
}

function Gallery({ book, lang, t, inspect, gallery, play, run }: Pick<Props, 'book' | 'lang' | 't' | 'inspect' | 'gallery' | 'play' | 'run'>) {
  const { seals, earned, filter, setFilter, pending } = gallery
  const cast=book.art.filter(a=>a.kind==='portrait')
  const unlocked = seals.filter(s => s.earned).map(s => s.art)
  const list = book.art.filter(art => filter === 'all' ? art.kind === 'world' || art.kind === 'key' || unlocked.includes(art) : art.kind === filter)
  const tab = (f: GalleryFilter, label: string) => <button className="type-label" aria-pressed={filter === f} onClick={() => setFilter(f)}>{label}</button>
  return <section id="galeri" className="gallery">
    <div className="gallery-header flex flex-wrap items-end justify-between gap-6">
      <h2 className="display">{t('Galeri', 'Gallery')}<em>.</em></h2>
      <div className="gallery-filter flex items-center">
        {tab('all', t('Tümü', 'All'))}{tab('world', t('Manzaralar', 'Landscapes'))}{tab('key', t('Afişler', 'Posters'))}
        {seals.length > 0 && <button className="type-label seal-tab" aria-pressed={filter==='seal'} onClick={()=>setFilter('seal')}>
          <Award size={17}/>{t('Mühürler', 'Seals')}<b>{pending ? '…' : `${earned}/${seals.length}`}</b>
        </button>}
      </div>
    </div>
    {filter==='seal' ? <div className="seal-collection">
      <p className="eyebrow type-label">{t('Kiri Mühürleri', 'Kiri Seals')}</p>
      <p className="seal-hint">{earned===seals.length ? t('Koleksiyon tamamlandı. Tüm baskılar Afiş Atölyesi’nde kullanıma hazır.', 'Collection complete. All prints are ready for the Poster Studio.') : t('Hikâyede farklı sonlara ulaş ve koşu görevlerini tamamla. Her mühür özel bir baskı açar.', 'Find new story endings and complete running challenges. Each seal unlocks a special print.')}</p>
      {pending ? <Spinner/> : <div className="art-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        {seals.map(({art,rule,progress,earned:open},index)=>{
          const story = rule.metric==='endings'
          const action = story ? t('Hikâyeye git','Open story') : t('Oyuna git','Open game')
          return <button key={art.id} className={`seal-print${open ? ' earned' : ''}`}
            aria-label={`${art.name[lang]} · ${open ? t('Baskıyı aç','View print') : `${rule.task[lang]} · ${action}`}`}
            onClick={()=>open ? inspect({list:unlocked,index:unlocked.indexOf(art)}) : story ? play() : run()}>
            <img src={thumb(art.id)} alt="" loading="lazy"/>
            <span className="seal-top type-label"><span>{pad(index+1)} &nbsp; / &nbsp; {story ? t('Hikâye','Story') : t('Koşu','Run')}</span>{open ? <Award/> : <LockKeyhole/>}</span>
            <span className="seal-copy">
              <strong>{art.name[lang]}</strong>
              <span>{open ? t('Baskıyı aç','View print') : rule.task[lang]}{open ? <Expand size={16}/> : <ArrowUpRight size={18}/>}</span>
              {!open && <span className="seal-progress"><progress value={progress} max={rule.goal} aria-label={rule.task[lang]}/>{progress} / {rule.goal}{rule.metric==='metres' && rule.goal>1 && ' m'}</span>}
            </span>
          </button>
        })}
      </div>}
    </div> : <div className="art-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" key={filter}>
      {list.map((art, index) => <button key={art.id} className="art-item" data-kind={art.kind} onClick={() => inspect({ list, index })}>
        <img src={thumb(art.id)} alt={art.name[lang]} loading="lazy"/>
        {art.kind==='key' && cast[index] && <strong className="folio-name" aria-hidden="true">{cast[index].name[lang]}<img src={`/run/${cast[index].id}-seal.webp`} alt="" loading="lazy"/></strong>}
        <span aria-hidden="true"><i>{pad(index + 1)}</i>{art.name[lang]}<Expand size={20}/></span>
      </button>)}
    </div>}
  </section>
}

export default function Explore({ book, t, lang, play, playLabel, run, roster, inspect, atlas, gallery, covered, onVoice, battle }: Props) {
  const intro = book.chapters.find(ch => ch.step === 0)
  const selected = roster.list[roster.index]
  const scene = !selected || selected.id==='ren' ? 'flight' : `${selected.id}-run`
  return <>
    {intro && <section id="hikaye" className="story">
      <img className="story-back" loading="lazy" src={image(intro.art_id)} alt="" style={{ '--focus': `${book.art.find(art => art.id === intro.art_id)?.focus ?? 60}%` } as CSSProperties}/>
      <div className="messenger" aria-hidden="true"><img alt="" src="/ink/crane.webp" loading="lazy" draggable="false"/></div>
      <Wind scene={intro.art_id}/>
      <div className="section-copy">
        <h2 className="eyebrow type-label">{t('Hikâye', 'Story')}</h2>
        <h3 className="display">{intro.title[lang]}</h3>
        <ReadAlong key={lang} chapter={intro} lang={lang} t={t} covered={covered} onVoice={onVoice}/>
        <BrushButton onClick={play}>{playLabel}</BrushButton>
      </div>
    </section>}
    <Characters roster={roster} t={t} run={run}/>
    <section id="oyun" className="story run-invite">
      <AnimatePresence initial={false}>
        <motion.img className="story-back" key={scene} loading="lazy" src={`/run/${scene}.webp`} alt="" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:.62}}/>
      </AnimatePresence>
      <Wind scene="flight" print={scene}/>
      <div className="section-copy">
        <p className="eyebrow type-label">{t('3B Sonsuz Koşu', '3D Endless Runner')}</p>
        <h2 className="display">{t('Şafaktan Önce', 'Before Dawn')}<span>.</span></h2>
        <p className="body-text">{t('Kiri’de aynı gece sonsuza dek tekrarlanıyor. Karakterini seç, köprüleri aş ve Hana’nın kızıl turnalarını topla. Yedi turna seni bir çarpışmadan korur.', 'The same night repeats forever in Kiri. Choose your runner, cross the bridges and collect Hana’s crimson cranes. Seven cranes shield you from one hit.')}</p>
        {selected && <div className="run-pick">
          <div className="cast-picker flex items-center" role="group" aria-label={t('Koşucu seç','Choose your runner')}><RunnerPortraits roster={roster}/></div>
          <div className="run-choice" aria-live="polite"><strong>{selected.name[lang]}</strong><RunnerSkill id={selected.id} t={t}/></div>
        </div>}
        <BrushButton onClick={run}>{t('Oyunu Oyna', 'Play game')}</BrushButton>
      </div>
    </section>
    {battle}
    <Atlas atlas={atlas} lang={lang} t={t} inspect={inspect}/>
    <Gallery book={book} lang={lang} t={t} inspect={inspect} gallery={gallery} play={play} run={run}/>
  </>
}

export function Footer({ t }: { t: Text }) {
  return <footer className="site-footer flex items-center justify-between">
    <a href="#home" aria-label={t('Kaze Studios · Ana sayfa', 'Kaze Studios · Home')}><Brand light/></a>
    <p>© {new Date().getFullYear()} Kaze Studios. {t('Tüm hakları saklıdır.', 'All rights reserved.')}</p>
    <a className="type-label flex items-center gap-3" href="#home">{t('Başa dön', 'Back to top')}<ArrowUp size={18}/></a>
  </footer>
}
