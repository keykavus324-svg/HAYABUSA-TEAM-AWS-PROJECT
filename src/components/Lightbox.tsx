import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Download, ImagePlus, Monitor, Move, RectangleVertical, RotateCcw, Share2, Smartphone, ZoomIn, ZoomOut } from 'lucide-react'
import { motion } from 'framer-motion'
import { Arrow, Brand, Circle, Close, Dialog, Spinner } from './Ink'
import { image, pad, thumb, useSwipe, type Artwork, type Language, type Text } from '../lib/chronicle'
import type { Inspect } from './Explore'

type PrintOptions = { art: Artwork; t: Text; ending?: string; score?: { metres: number; cranes: number; place: string } }
type Format = 'phone' | 'portrait' | 'wide'
const bound = (v: number) => Math.max(0, Math.min(1, v))

export function PosterButton(props: PrintOptions) {
  const [open, setOpen] = useState(false)
  const { t, score, ending } = props
  const label = score ? t('Skor kartı', 'Scorecard') : ending ? t('Son afişi', 'Ending poster') : t('Afiş oluştur', 'Create poster')
  return <>
    <button className="poster-launch type-label" aria-haspopup="dialog" aria-label={label} title={label} onClick={() => setOpen(true)}>
      <ImagePlus size={20} strokeWidth={1.7}/><span>{label}</span>
    </button>
    {open && createPortal(<PosterStudio {...props} close={() => setOpen(false)}/>, document.fullscreenElement ?? document.body)}
  </>
}

function PosterStudio({ art, t, ending, score, close }: PrintOptions & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const preview = useRef<HTMLCanvasElement>(null)
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const [assets, setAssets] = useState<{ scene: HTMLImageElement; mark: HTMLImageElement; reverse: HTMLCanvasElement }>()
  const [format, setFormat] = useState<Format>('portrait')
  const [zoom, setZoom] = useState(1)
  const initial = { x: art.focus / 100, y: score ? .23 : .38 }
  const [focus, setFocus] = useState(initial)
  const [signature, setSignature] = useState('')
  const [titles, setTitles] = useState(true)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<'load' | 'export' | null>(null)
  const [attempt, setAttempt] = useState(0)
  const wide = format === 'wide'
  const width = wide ? 1920 : 1080
  const height = wide ? 1080 : format === 'phone' ? 1920 : 1350
  const scale = assets ? Math.max(width / assets.scene.width, height / assets.scene.height) * zoom : 1
  const extraX = assets ? Math.max(0, assets.scene.width * scale - width) : 0
  const extraY = assets ? Math.max(0, assets.scene.height * scale - height) : 0
  const name = t(art.name.tr, art.name.en)
  const caption = score ? `${name}  ·  ${score.place}` : ending || (art.kind === 'key' ? t('Küllerin Yolu', 'Path of Ashes') : name)
  const result = score ? `${score.metres} m   ·   ${score.cranes} ${t('turna', score.cranes === 1 ? 'crane' : 'cranes')}` : ''
  const locale = t('tr', 'en')
  const heading = score ? t('Skor kartın', 'Your scorecard') : t('Afiş atölyesi', 'Poster studio')
  const reset = () => { setZoom(1); setFocus(initial) }

  useLayoutEffect(() => {
    const el = dialog.current!
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    el.showModal()
    // A native save sheet may return focus to the body. Keep the underlying
    // reader, carousel or run from reacting to the same keyboard event.
    const contain = (e: KeyboardEvent) => { if (!el.contains(e.target as Node)) e.stopPropagation() }
    window.addEventListener('keydown', contain, true)
    return () => {
      window.removeEventListener('keydown', contain, true)
      el.close()
      document.body.style.overflow = previous
    }
  }, [])
  useEffect(() => {
    let cancelled = false
    const scene = new Image(), mark = new Image()
    scene.src = image(art.id)
    mark.src = '/ink/ronin.webp'
    Promise.all([scene.decode(), mark.decode(), document.fonts.ready]).then(() => {
      if (cancelled) return
      const reverse = document.createElement('canvas')
      reverse.width = mark.width; reverse.height = mark.height
      const ctx = reverse.getContext('2d')!
      ctx.drawImage(mark, 0, 0)
      ctx.globalCompositeOperation = 'source-in'
      ctx.fillStyle = '#fff7e8'
      ctx.fillRect(0, 0, mark.width, mark.height)
      setAssets({scene, mark, reverse})
    }).catch(() => { if (!cancelled) setFailure('load') })
    return () => { cancelled = true }
  }, [art.id, attempt])

  // Export this exact canvas, so framing, accents and typography match the preview.
  useLayoutEffect(() => {
    const ctx = preview.current?.getContext('2d')
    if (!ctx || !assets) return
    const { scene, mark } = assets
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(scene, -extraX * focus.x, -extraY * focus.y, width + extraX, height + extraY)
    if (!titles) return
    const light = wide && art.kind === 'key'
    const right = wide && art.kind === 'portrait'
    const ink = light ? '#151310' : '#fff7e8'
    const fade = wide ? ctx.createLinearGradient(right ? width : 0,0,width * (right ? .30 : .70),0) : ctx.createLinearGradient(0,height,0,height - 830)
    fade.addColorStop(0, light ? '#f6efe4fc' : '#0b0908ff')
    fade.addColorStop(.4, light ? '#f6efe4c9' : '#0b0808c9')
    fade.addColorStop(1, light ? '#f6efe400' : '#0b080800')
    ctx.fillStyle = fade
    ctx.fillRect(0,0,width,height)
    ctx.strokeStyle = light ? '#3f2e2266' : '#fff1cd78'
    ctx.lineWidth = 2
    ctx.strokeRect(34,34,width-68,height-68)
    const centre = wide ? width * (right ? .734 : .266) : width / 2
    const baseline = wide ? 610 : height - 230
    const landscape = art.kind === 'world' && !wide
    const logoW = result ? 530 : landscape ? 455 : 652, logoH = logoW * mark.height / mark.width
    const bottom = baseline - (result ? 148 : landscape ? 69 : 111)
    ctx.drawImage(light ? mark : assets.reverse,centre - logoW/2,bottom-logoH,logoW,logoH)
    ctx.textAlign = 'center'
    ctx.fillStyle = ink
    ctx.font = '650 47px "Cormorant Garamond Variable", serif'
    ctx.letterSpacing = '8px'
    const line = caption.toLocaleUpperCase(locale)
    const lineWidth = Math.min(680, ctx.measureText(line).width)
    ctx.fillText(line,centre+4,baseline,680)
    for (const side of [-1,1]) {
      ctx.save()
      ctx.translate(centre + side * (lineWidth/2 + 35), baseline-16)
      ctx.fillRect(0,-1,side*60,2)
      ctx.rotate(Math.PI/4);ctx.fillStyle = '#d63920';ctx.fillRect(-7,-7,14,14)
      ctx.restore()
    }
    if (result) {
      ctx.font = '700 52px "Manrope Variable", sans-serif'
      ctx.letterSpacing = '1px'
      ctx.fillText(result,centre,baseline+88,760)
    }
    ctx.font = '650 23px "Manrope Variable", sans-serif'
    ctx.letterSpacing = '5px'
    ctx.fillText(signature.trim() || 'KAZE STUDIOS',centre,wide ? 904 : height-78,786)
  }, [assets, caption, extraX, extraY, focus, height, width, wide, art.kind, locale, result, signature, titles])

  function pan(dx: number, dy: number) {
    setFocus(p => ({x:extraX > 1 ? bound(p.x-dx/extraX) : p.x, y:extraY > 1 ? bound(p.y-dy/extraY) : p.y}))
  }
  async function save(share = false) {
    if (!preview.current || !assets || busy) return
    setBusy(true); setFailure(null)
    try {
      const blob = await new Promise<Blob | null>(resolve => preview.current!.toBlob(resolve, 'image/png'))
      if (!blob) throw new Error('PNG')
      const filename = `RONIN-${art.id}-${width}x${height}.png`
      if (share) {
        await navigator.share({files:[new File([blob],filename,{type:blob.type})]})
      } else {
        const link = document.createElement('a')
        link.href = URL.createObjectURL(blob); link.download = filename; link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 5000)
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) setFailure('export')
    } finally { setBusy(false) }
  }
  const size = (value: Format, icon: React.ReactNode, label: string) => <button aria-pressed={format===value} onClick={() => { setFormat(value); reset() }}>{icon}{label}</button>
  return <dialog ref={dialog} className="poster-studio" aria-label={heading} onCancel={e => { e.preventDefault(); close() }} onKeyDown={e => e.stopPropagation()} onTouchStart={e => e.stopPropagation()} onTouchEnd={e => e.stopPropagation()}>
    <div className="poster-bar"><Brand light/><Close close={close} t={t}/></div>
    <div className="poster-layout">
      <div className="poster-view">
        {assets ? <canvas ref={preview} width={width} height={height} aria-label={caption} tabIndex={0}
          onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag.current={id:e.pointerId,x:e.clientX,y:e.clientY}}}
          onPointerMove={e=>{
            const origin=drag.current
            if (!origin || origin.id!==e.pointerId) return
            pan((e.clientX-origin.x)*width/e.currentTarget.clientWidth,(e.clientY-origin.y)*height/e.currentTarget.clientHeight)
            origin.x=e.clientX;origin.y=e.clientY
          }} onLostPointerCapture={()=>{drag.current=null}}
          onKeyDown={e=>{
            if(!e.key.startsWith('Arrow'))return
            e.preventDefault()
            pan(e.key==='ArrowLeft'?-22:e.key==='ArrowRight'?22:0,e.key==='ArrowUp'?-22:e.key==='ArrowDown'?22:0)
          }}/> : failure==='load' ? <button className="underline" onClick={()=>{setFailure(null);setAttempt(v=>v+1)}}>{t('Görseli tekrar yükle','Reload artwork')}</button> : <Spinner/>}
      </div>
      <div className="poster-options">
        <p className="eyebrow type-label">RONIN · {ending || name}</p>
        <h2 className="display">{heading}</h2>
        <p className="poster-hint"><Move size={16}/>{t('Kadrajı ayarlamak için görseli sürükle.', 'Drag the image to frame your shot.')}</p>
        <div className="poster-sizes" role="group" aria-label={t('Afiş boyutu','Poster size')}>
          {size('phone',<Smartphone/>, '9:16')}{size('portrait',<RectangleVertical/>, '4:5')}{size('wide',<Monitor/>, '16:9')}
        </div>
        <div className="poster-zoom"><ZoomIn size={17}/><input aria-label={t('Yakınlaştırma','Zoom')} type="range" min="1" max="2.5" step="0.01" value={zoom} onChange={e=>setZoom(e.target.valueAsNumber)}/><button aria-label={t('Kadrajı sıfırla','Reset crop')} onClick={reset}><RotateCcw size={17}/></button></div>
        <label className="poster-check"><input type="checkbox" checked={titles} onChange={e=>setTitles(e.target.checked)}/>{t('Logo ve yazılar','Logo and text')}</label>
        <input className="poster-name" type="text" maxLength={26} disabled={!titles} autoComplete="off" aria-label={t('İmza','Signature')} placeholder={t('İmzanı ekle (isteğe bağlı)','Add a signature (optional)')} value={signature} onChange={e=>setSignature(e.target.value)}/>
        <div className="poster-export">
          <button className="brush-button type-label" disabled={!assets} aria-busy={busy} onClick={()=>save()}>{busy?<Spinner/>:<Download size={17}/>}{t('PNG indir','Download PNG')}</button>
          {navigator.canShare?.({files:[new File([''],'RONIN.png',{type:'image/png'})]}) && <Circle disabled={!assets} aria-busy={busy} aria-label={t('Paylaş','Share')} onClick={()=>save(true)}><Share2 size={18}/></Circle>}
          <small>{width} × {height}</small>
        </div>
        {failure==='export' && <p role="alert">{t('Dışa aktarılamadı. Lütfen yeniden dene.', 'Export failed. Please try again.')}</p>}
      </div>
    </div>
  </dialog>
}

export default function Lightbox({ start, t, lang, close }: { start: Inspect; t: Text; lang: Language; close: () => void }) {
  const [index, setIndex] = useState(start.index)
  const { list } = start
  const art = list[index]
  const picture = useRef<HTMLImageElement>(null)
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  useEffect(() => {
    if (list.length<2) return
    const preload = (i:number) => {
      const next=new Image()
      next.fetchPriority='low'
      next.src=image(list[(i+list.length)%list.length].id)
    }
    preload(index+1)
    if(list.length>2)preload(index-1)
  },[list,index])
  const reset = () => { setZoom(1); setPan({ x: 0, y: 0 }); drag.current = null }
  const step = (by: number) => {
    reset()
    setIndex(i => (i + list.length + by) % list.length)
  }
  const toggleZoom = () => {
    const img = picture.current
    if (!img?.naturalWidth || zoom !== 1) return reset()
    const ratio = img.naturalWidth / img.naturalHeight
    setZoom(Math.min(3.5, Math.max(2, img.clientHeight / img.clientWidth * ratio)))
  }
  const move = (e: React.PointerEvent) => {
    const img = picture.current
    if (!img || !drag.current || zoom === 1 || !e.buttons) return
    const scale = Math.min(img.clientWidth / img.naturalWidth, img.clientHeight / img.naturalHeight) * zoom
    const limitX = Math.max(0, (img.naturalWidth * scale - img.clientWidth) * .5)
    const limitY = Math.max(0, (img.naturalHeight * scale - img.clientHeight) * .5)
    const x = e.clientX - drag.current.x
    const y = e.clientY - drag.current.y
    if (Math.abs(x - pan.x) + Math.abs(y - pan.y) > 2) drag.current.moved = true
    setPan({ x: Math.min(limitX, Math.max(-limitX, x)), y: Math.min(limitY, Math.max(-limitY, y)) })
  }
  const swipe = useSwipe(step)
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') step(1)
      if (event.key === 'ArrowLeft') step(-1)
    }
    document.addEventListener('keydown', key)
    window.addEventListener('resize', reset)
    return () => { document.removeEventListener('keydown', key); window.removeEventListener('resize', reset) }
  })
  const zoomLabel = zoom === 1 ? t('Yakınlaştır', 'Zoom in') : t('Uzaklaştır', 'Zoom out')
  return <Dialog label={t('Galeri', 'Gallery')} onClose={close} extra="viewer">
    <div className="viewer-haze" style={{ backgroundImage: `url(${image(art.id)})` }}/>
    <div className="viewer-bar flex items-center justify-between">
      <span className="type-label">{pad(index + 1)} &nbsp; / &nbsp; {pad(list.length)}</span>
      <div className="flex items-center gap-5">
        <PosterButton t={t} art={art}/>
        <button className="viewer-zoom" onClick={toggleZoom} aria-label={zoomLabel}>{zoom === 1 ? <ZoomIn size={21}/> : <ZoomOut size={21}/>}</button>
        <a className="viewer-download type-label flex items-center gap-3" download={`RONIN-${art.id}.webp`} href={image(art.id)} aria-label={t('Görseli indir', 'Download artwork')}><Download size={20}/><span>{t('İndir', 'Download')}</span></a>
        <Close close={close} t={t}/>
      </div>
    </div>
    <button className={`viewer-art ${zoom > 1 ? 'zoomed' : ''}`} {...(zoom === 1 ? swipe : {})}
      aria-label={`${art.name[lang]} · ${zoomLabel}`}
      onClick={() => { if (!drag.current?.moved) toggleZoom(); drag.current = null }}
      onPointerDown={e => {
        drag.current = { x: e.clientX - pan.x, y: e.clientY - pan.y, moved: false }
        if (zoom > 1) e.currentTarget.setPointerCapture(e.pointerId)
      }} onPointerMove={move}>
      <motion.img key={art.id} ref={picture} draggable={false} initial={{ opacity: .32, scale: .963 }} animate={{ opacity: 1, scale: zoom, x: pan.x, y: pan.y }} transition={{ opacity: { duration: .34 }, scale: { duration: .43, ease:[.18,.66,.25,1] }, x: { duration: 0 }, y: { duration: 0 } }} style={{backgroundImage:`url(${thumb(art.id)})`}} src={image(art.id)} alt={art.name[lang]}/>
    </button>
    <div className="viewer-bar flex items-center justify-center gap-8">
      {list.length>1 && <Circle onClick={() => step(-1)} aria-label={t('Önceki görsel', 'Previous artwork')}><Arrow back/></Circle>}
      <p aria-live="polite"><span key={art.id}>{art.name[lang]}</span></p>
      {list.length>1 && <Circle onClick={() => step(1)} aria-label={t('Sonraki görsel', 'Next artwork')}><Arrow/></Circle>}
    </div>
  </Dialog>
}
