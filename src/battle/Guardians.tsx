import { lazy, Suspense, useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { BookOpen, Check, Trophy } from 'lucide-react'
import { Arrow, BrushButton, Circle, Spinner } from '../components/Ink'
import type { Roster } from '../components/Explore'
import Wind from '../components/Wind'
import { pad, useSwipe, visitorKey, type Text } from '../lib/chronicle'
import { shelf } from '../lib/device'
import { clock, type Warden, type Trophy as Result } from './combat'
import './battle.css'

const Fight=lazy(()=>import('./Fight'))
type Props={open:boolean; show:(active:boolean)=>void;audio:boolean;toggle:()=>void;t:Text;roster:Roster;turn:()=>void}
type Best=Record<string,Result>
const best=(records:Best,arr:Result[])=>{
  const next={...records}
  for(const row of arr)if(!next[row.warden]||next[row.warden].elapsed_ms>row.elapsed_ms)next[row.warden]=row
  return next
}
async function wardens(){
  const response=await fetch('/api/wardens').catch(()=>null)
  const edition=response?.ok && response.headers.get('content-type')?.includes('json')?response:await fetch('/library/wardens.json')
  const data:Warden[]=await edition.json()
  if(!data.length)throw new Error('catalog')
  return data
}

export default function Guardians({open,show,t,audio,toggle,roster,turn}:Props){
  const [list,setList]=useState<Warden[]>([]),[index,select]=useState(0)
  const [loading,setLoading]=useState(true),[guide,setGuide]=useState(false)
  const [records,setRecords]=useState<Best>({}),[local,setLocal]=useState(false)
  const book=useRef<Best>({})
  const boss=list[index],lang=roster.lang
  const load=useCallback(async()=>{
    setLoading(true)
    try{setList(await wardens())}catch{setList([])}finally{setLoading(false)}
  },[])
  const sync=useCallback(async(result?:Result)=>{
    const headers={'Content-Type':'application/json',Authorization:`Bearer ${visitorKey()}`}
    const merge=(values:Result[])=>{book.current=best(book.current,values);setRecords(book.current);void shelf('duel-medals',book.current)}
    try{
      if(result){
        merge([result])
        const saved=await fetch('/api/duels',{method:'POST',headers,body:JSON.stringify(result),keepalive:true})
        if(!saved.ok)throw Error('save')
      }else{
        const device=await shelf<Best>('duel-medals')
        if(device)merge(Object.values(device))
      }
      const response=await fetch('/api/duels',{headers,cache:'no-store'})
      if(!response.ok)throw Error('record')
      merge(await response.json());setLocal(false)
    }catch{setLocal(true)}
  },[])
  useEffect(()=>{let alive=true;queueMicrotask(()=>{if(alive){void load();void sync()}});return()=>{alive=false}},[load,sync])
  const choose=(n:number)=>{if(n!==index){turn();select(n)}}
  const step=(by:number)=>{if(list.length)choose((index+by+list.length)%list.length)}
  const swipe=useSwipe(step)
  const start=(info:boolean)=>{setGuide(info);show(true)}
  const completed=list.length>0 && list.every(item=>records[item.id])
  return <>
    <section id="boss" aria-labelledby="boss-name" className="guardian-gate" {...swipe} style={{'--element':boss?.color,'--gem':boss?.flare} as CSSProperties}>
      {boss ? <>
        <AnimatePresence initial={false}>
          <motion.div className="guardian-picture" key={boss.id} initial={{opacity:0,scale:1.07}} animate={{opacity:1,scale:1}} exit={{opacity:0}} transition={{duration:.72}}>
            <img src={`/boss/${boss.id}-key.webp`} alt="" draggable="false" loading="lazy"/>
          </motion.div>
        </AnimatePresence>
        <Wind scene={boss.ord===1?'embers':'mirror'} print={boss.id}/>
        <div className="section-copy guardian-copy">
          <h2 id="boss-name" className="type-label eyebrow">{t('Boss Savaşı','Boss Battle')}<span>{pad(index+1)} <i>/</i> {pad(list.length)}</span></h2>
          <div className="guardian-bio" key={boss.id} aria-live="polite">
            <h3 className="display">{boss.name}<em>.</em></h3>
            <div className="guardian-role type-label">{boss.epithet[lang]}<span aria-hidden="true">/</span><span className="duel-rating" aria-hidden="true">{list.map((r,i)=><i key={r.id} className={i<=index?'lit':''}/>)}</span>{index===0?t('Kolay','Easy'):index===1?t('Orta','Normal'):t('Zor','Hard')}</div>
            <p className="body-text">{boss.bio[lang]}</p>
          </div>
          <div className="guardian-pick" role="group" aria-label={t('Boss seç','Choose boss')}>
            <Circle aria-label={t('Önceki boss','Previous boss')} onClick={()=>step(-1)}><Arrow back/></Circle>
            {list.map((w,i)=><button className="boss-face" aria-label={w.name} key={w.id} aria-pressed={index===i} onClick={()=>choose(i)} onKeyDown={e=>{
              if(!['ArrowLeft','ArrowRight'].includes(e.key))return
              e.preventDefault();const n=(index+(e.key==='ArrowLeft'?-1:1)+list.length)%list.length;choose(n);e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('.boss-face')[n]?.focus({preventScroll:true})
            }}><img src={`/boss/${w.id}-icon.webp`} draggable="false" alt="" loading="lazy"/>{records[w.id]&&<Check size={17}/>}</button>)}
            <Circle aria-label={t('Sonraki boss','Next boss')} onClick={()=>step(1)}><Arrow/></Circle>
          </div>
          <div className="guardian-actions">
            <BrushButton onClick={()=>start(false)} aria-haspopup="dialog">{t('Savaşa Gir','Enter battle')}</BrushButton>
            <button className="type-label duel-how" onClick={()=>start(true)}><BookOpen size={18}/>{t('Nasıl oynanır','How to play')}</button>
          </div>
          {records[boss.id]&&<div className="guardian-record"><Trophy size={16}/>{t('En iyi süre','Best time')} · {clock(records[boss.id].elapsed_ms)}</div>}
        </div>
      </>:<div className="guardian-retry">{loading?<Spinner/>:<><p>{t('Muhafızlar yüklenemedi.','Guardians unavailable.')}</p><BrushButton onClick={load}>{t('Tekrar Dene','Retry')}</BrushButton></>}</div>}
    </section>
    <AnimatePresence>
      {open&&boss&&<Suspense key="spirit" fallback={<div className="dialog duel-loading"><Spinner/></div>}>
        <Fight key={boss.id} boss={boss} roster={roster} audio={audio} toggle={toggle} t={t} guide={guide} record={records[boss.id]} local={local} completed={completed} onWin={sync} close={()=>show(false)} next={()=>{
          setGuide(false)
          let target=(index+1)%list.length
          if(!completed)while(records[list[target].id])target=(target+1)%list.length
          select(target)
        }}/>
      </Suspense>}
    </AnimatePresence>
  </>
}
