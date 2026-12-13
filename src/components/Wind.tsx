import { useEffect, useRef } from 'react'

type Props = { scene?: string; print?: string }

// The paper, the valley and the moonlit scenes share a wind field. The nearest
// leaves turn and catch a gust as the user moves through the prints.
export default function Wind({ scene='paper', print }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const previous = useRef(print)
  const gust = useRef(0)
  const paper = scene==='paper' || scene==='cast'
  const cool = scene==='mirror' || scene==='sanctuary'
  useEffect(() => {
    if (previous.current !== print) gust.current = 1
    previous.current = print
  }, [print])
  useEffect(() => {
    const field = ref.current
    if (!field) return
    const section = field.closest('section, .reader') as HTMLElement
    const inReader = section.classList.contains('reader')
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let seed = scene==='paper' ? 208 : 873 + scene.length*14
    const random = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647 }
    const petals = Array.from(field.querySelectorAll('i'), (node, i) => {
      const near=i<3, leaf=paper?i<20:!cool && i<8
      const phase=random()*Math.PI*2
      const size=leaf ? (near ? 38+random()*25 : 9+random()*18) : 1+random()*3.4
      const speed=.012+random()*.026
      let x=random(),y=random()
      // Start with an open sky around the birds. Two large leaves pass the
      // lens at the outer edges without crossing the characters' faces.
      if(scene==='paper'){
        if(i===1){x=.03;y=.5}
        if(i===2){x=.83;y=.66}
        if(i===12){x=.234;y=.18}
        if(i===15){x=.37;y=.763}
      }
      return {node,near,leaf,phase,size,speed,x,y}
    })
    let w=0,h=0,id=0,then=0,visible=false,age=0,travel=0,px=0,py=0,dx=0,dy=0
    const point = (e: PointerEvent) => {
      if (e.pointerType!=='mouse' || reduced.matches || !visible) return
      px=e.clientX/innerWidth-.5;py=e.clientY/innerHeight-.5
    }
    const settle = () => { px=py=0 }
    const draw = () => {
      const small=(w/h<.91 || w<760) && (w<h || h>580)
      if (!w || !h) return
      dx+=(px-dx)*.094;dy+=(py-dy)*.094
      for (const p of petals) {
        const t=p.phase+age*(p.near?1.49:.86),spark=!p.leaf&&!paper
        const depth=p.near?59:p.leaf?22:7
        const x=(((p.x+travel*p.speed*(p.near?1.75:spark?.42:1))%1)*1.14-.07)*w-dx*depth+Math.cos(t)*10
        const shift=spark?-age*p.speed*1.54:travel*p.speed*(p.near?-.21:.19)
        const y=((p.y+shift)%1+1)%1*h+Math.sin(t)*(p.near?44:19)-dy*depth
        if(y<62 || y>h || x< -32 || x>w+32){p.node.style.opacity='0';continue}
        const nx=x/w,ny=y/h
        // Fade the flecks individually. This avoids repainting a full-screen mask
        // on every frame where two adjacent scenes are visible.
        let clarity=small ? Math.max(0,Math.min(1,(.55-ny)*5)) : Math.max(0,Math.min(1,(nx-.28)*3.3))
        if(scene==='paper'){
          const title=small ? Math.abs(ny-.675)-.135 : Math.max(Math.abs(nx-.267)-.199,Math.abs(ny-.48)-.216)
          const face=Math.hypot((nx-(small?.564:.736))*(small?3.6:7.5),(ny-.36)*5.2)
          const sky=Math.hypot((nx-.479)*11,(ny-.245)*7)
          clarity=Math.max(0,Math.min(1,title*16,(face-.85)*3,small?1:sky-.48,(.92-ny)*8,(ny-.05)*7))
        } else if(scene==='cast'){
          clarity*=Math.max(0,Math.min(1,Math.abs(nx-(small?.46:.66))*(small?2:4),small?(.46-ny)*5:(nx-.37)*5))
        }
        if(clarity<.025){p.node.style.opacity='0';continue}
        const angle=Math.sin(t*.81)*1.26+t*.64
        const tilt=spark ? .91 : .6+.435*Math.cos(t*1.56)
        const alpha=Math.min(1,(y-62)/85,(h-y)/98)*clarity*(p.leaf?.86:spark?.64+.31*Math.sin(t*2.7):.58)
        p.node.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${angle.toFixed(3)}rad) scaleY(${tilt.toFixed(3)})`
        p.node.style.opacity = alpha.toFixed(2)
      }
    }
    const resize = () => {
      w = field.clientWidth
      h = field.clientHeight
      for (const p of petals) {
        const s = p.size * Math.min(1.4,Math.max(.65,w/1390))
        p.node.className=p.leaf ? p.near?'momiji near':'momiji' : paper?'ink-drop':'ember'
        p.node.style.cssText=`width:${s}px;height:${s}px;top:${-s/2}px;left:${-s/2}px;`
      }
      draw()
    }
    const frame = (now: number) => {
      if (!visible || reduced.matches || document.hidden) {
        section.classList.remove('in-motion')
        return
      }
      if (now-then>31 && (inReader || document.body.style.overflow!=='hidden')) {
        const dt=Math.min(now-then,50)*.001
        gust.current=Math.max(0,gust.current-dt*.81)
        age+=dt*(1+gust.current*1.4)
        travel+=dt*(1+Math.sin(age*.57)*.285+gust.current*5.1)
        then=now
        draw()
      }
      id = requestAnimationFrame(frame)
    }
    const update = () => {
      cancelAnimationFrame(id)
      const active=visible && !document.hidden && !reduced.matches && (inReader ? !document.querySelector('dialog[open]') : document.body.style.overflow!=='hidden')
      section.classList.toggle('in-motion',active)
      if (active) id=requestAnimationFrame(frame)
    }
    const observer = new IntersectionObserver(([entry]) => { visible = entry.intersectionRatio >= .01; update() },{threshold:.01})
    const sizer = new ResizeObserver(resize)
    const lock = new MutationObserver(update)
    lock.observe(document.body,{attributes:true,attributeFilter:['style']})
    observer.observe(field)
    sizer.observe(field)
    section.addEventListener('pointermove',point,{passive:true})
    section.addEventListener('pointerleave',settle)
    document.addEventListener('visibilitychange',update)
    reduced.addEventListener('change', update)
    return () => {
      cancelAnimationFrame(id); observer.disconnect(); sizer.disconnect(); lock.disconnect()
      section.removeEventListener('pointermove',point);section.removeEventListener('pointerleave',settle)
      reduced.removeEventListener('change',update);document.removeEventListener('visibilitychange',update)
    }
  }, [paper,cool,scene])
  return <div className={`wind ${paper?'paper':cool?'moon':'fire'}`} aria-hidden="true" ref={ref}>
    {Array.from({ length: paper ? 28 : 42 }, (_, i) => <i key={i}/>)}
  </div>
}
