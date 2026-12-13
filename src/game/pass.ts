import { Mesh, TAU, between, rng, tint, type Rect, type V } from './ink3d'

export const laneWidth = 2.03
export type Hazard = 'jump' | 'slide' | 'dodge'
export type Barrier = { at: number; kind: Hazard; lanes: number[]; cleared: boolean }
const maple: Rect=[1030,6,1012,1012], pine: Rect=[6,1030,668,1012], cliff: Rect=[688,1030,668,1012]
export const lantern: Rect=[1378,1336,160,330]
const lanternBox: Rect=[1554,1336,258,296]
const stone: Rect=[1826,1336,210,420], banner: Rect=[1378,1677,437,264], braid: Rect=[1380,1955,426,77]
export const leaf: Rect=[1829,1770,201,201]
const red=0x962718, ink=0x251b1a, gold=0xc08a4c

function lamp(m:Mesh,x:number,z:number) {
  m.box(x,1.09,z,.48,.11,.48,ink)
  m.box(x,1.142,z,.467,.019,.46,gold)
  m.sprite(x,1.556,z-.085,.765,.904,lanternBox,0xffffff,7)
}

function gate(m:Mesh,z:number) {
  for (const s of [-1,1]) {
    const a:V=[s*3.55,-.8,z], b:V=[s*3.23,6.55,z]
    m.pole(a,b,.345,.257,0xae301b,14)
    m.pole(a,between(a,b,.252),.37,.354,0x251c20,14)
    for (const y of [.245,.28,.697,.814,.921]) m.pole(between(a,b,y),between(a,b,y+.012),.355,.355,y===.245 ? gold : ink,14)
    m.box(b[0],6.13,z,.93,.28,.72,red)
    m.box(b[0],6.27,z,1.12,.105,.87,ink)
    const lx=s*2.58
    m.box(lx,4.73,z-.12,.024,.84,.024,ink)
    m.sprite(lx,3.633,z-.12,.724,1.535,lantern,0xffffff,7)
    // Folded paper streamers along the plaited shrine rope.
    for (let i=1;i<=4;i++) {
      const x=s*i*.701, y=4.53+x*x*.067
      for (let j=0;j<3;j++) {
        const h=y-.16*j,dx=x+(j%2)*.05
        m.quad([dx-.075,h,z],[dx+.075,h+.05,z],[dx+.1,h-.16,z],[dx-.068,h-.23,z],0xf2dcbc)
      }
    }
  }
  m.box(0,5.3,z,9.45,.32,.36,red);m.box(0,5.12,z,9.55,.064,.43,ink)
  m.box(0,5.84,z,.48,.9,.34,0x7b2011);m.box(0,5.69,z-.24,.61,.84,.11,gold);m.box(0,5.69,z-.312,.5,.74,.04,ink)
  for (const h of [5.55,5.85]) m.quad([0,h+.114,z-.34],[.113,h,z-.34],[0,h-.114,z-.34],[-.113,h,z-.34],gold)
  for (let i=-12;i<12;i++) {
    const l=i*.451, r=(i+1)*.451, a=6.34+.48*(l/5.4)**4, b=6.34+.48*(r/5.4)**4
    m.quad([l,a,z-.36],[r,b,z-.36],[r,b+.3,z-.36],[l,a+.3,z-.36],0x91200f)
    m.quad([l,a,z-.36],[r,b,z-.36],[r,b,z+.36],[l,a,z+.36],0x401a14)
    m.quad([l,a+.28,z-.46],[r,b+.28,z-.46],[r,b+.58,z-.46],[l,a+.58,z-.46],0x191719)
    m.quad([l,a+.57,z-.47],[r,b+.57,z-.47],[r,b+.61,z-.47],[l,a+.61,z-.47],gold)
    const x=i*.265,u=(i+1)*.265
    m.pole([x,4.53+.067*x*x,z],[u,4.53+.067*u*u,z],.053,.053,0x90623e,5)
  }
}

export function bridge(index:number,detail=true) {
  const m=new Mesh(), random=rng(34257+index*131)
  for (let i=0;i<12;i++) {
    const z=i*8/12, t=(i+1)*8/12
    m.image([-3.37,0,t],[3.37,0,t],[3.37,0,z],[-3.37,0,z],[4,1020-(i+1)*1016/12,1016,1016/12],1)
  }
  for (const s of [-1,1]) {
    const x=3.17*s
    m.box(x,.044,4,.44,.17,8,0x271b1a)
    m.box(x,.32,4,.134,.136,8,0x661e18)
    m.box(x,.881,4,.213,.146,8,0x8c2618)
    m.box(x,.973,4,.238,.057,8,0x271b1a)
    for (let j=0;j<4;j++) {
      const z=1.7+j*2
      m.box(x,.52,z,.253,1.16,.253,0x6b2019)
      if (!detail) continue
      m.box(x,.137,z,.28,.26,.29,0x201b1b)
      m.box(x,1.042,z,.295,.065,.30,0x251916)
      if (j!==1) m.box(x,1.094,z,.229,.053,.235,0xb68852)
      for (let a=0;a<2;a++) {
        const pos=z-.65-a*.62
        m.box(x,.59,pos,.064,.65,.065,0x401d1b)
      }
    }
    if(!detail) {
      m.sprite(x,1.556,3.615,.765,.904,lanternBox,0xffffff,7)
      continue
    }
    lamp(m,x,3.7)
    for (let i=0;i<8;i++) {
      const pos=i+.35
      m.box(s*2.93,.024,pos,.055,.023,.067,0xc38951)
    }
    for (let j=0;j<35;j++) {
      const pos=random()*8, side=s*(3.03-2.9*random()**3), r=random()*.066+.019
      const c=random()>.3 ? 0xa12512 : 0xde6820
      m.tri([side-r,.009,pos],[side,.006,pos+r],[side+r,.017,pos-r],c)
      m.tri([side,.01,pos-r],[side+r*.38,.039,pos],[side-r*.43,.012,pos+r*.89],tint(c,1.36))
    }
  }
  if (index%4===0) gate(m,1.65)
  return m
}

export function mountains(index:number,rocky=false) {
  const m=new Mesh(), random=rng(4469+index*111151)
  for (const s of [-1,1]) {
    if (rocky) {
      if (index%3===(s===1?1:0)) m.sprite(s*(15+random()*5),-6-random()*6,6,15*s,27,cliff,0xf3e9e0)
      if (index%2===(s===1?0:1)) m.sprite(s*8.8,-5.4,3,10*s,15.2,pine,0x9f9c99)
      continue
    }
    const w=7.6+random()*5
    m.sprite((5.65+w*.5)*s,-3+random()*3,random()*8,w*s,1.53*w,pine,0xbfb0a3)
    const scarlet=(index+(s===1 ? 1 : 0))%3!==1
    const width=scarlet ? 9+random()*4 : 8+random()*3
    const pos=scarlet ? width*.47+2.3+random()*1.9 : width*.5+4.4
    const level=.5+random()*2, depth=random()*7
    m.sprite(pos*s,level,depth,-s*width,width*(scarlet ? 1 : 1.52),scarlet ? maple : pine,scarlet ? 0xd7aba0 : 0xc1b3aa)
    m.sprite((pos+width*.18)*s,level-width,depth-.22,s*width,width*1.52,pine,0x786f69)
  }
  return m
}

function arrow(m:Mesh,x:number,y:number,z:number,dir:number) {
  for (const s of [-1,1]) {
    m.quad([x,y+.24*dir,z],[x+s*.389,y-.035*dir,z],[x+s*.389,y-.222*dir,z],[x,y+.033*dir,z],0xffedb9,3)
  }
}
export function obstacle(type:Hazard) {
  const m=new Mesh()
  if (type==='jump') {
    for (const s of [-1,1]) {
      m.box(.79*s,.48,0,.15,.96,.29,ink);m.box(.79*s,.943,0,.17,.08,.31,gold)
    }
    m.box(0,.425,0,1.97,.62,.34,0x902716)
    m.box(0,.772,0,2.014,.14,.408,0xb2321e)
    m.box(0,.856,0,2.014,.043,.41,0xf09a43)
    for (const s of [-1,1]) {
      m.box(s*.694,.433,0,.16,.882,.428,0x2c201c)
      for (let i=0;i<3;i++) m.box(s*.694,.59+.081*i,0,.19,.045,.45,0xcd9952)
    }
    m.sprite(0,.441,-.194,1.967,.666,braid,0xffffff,7)
    arrow(m,0,.469,-.262,1)
  } else if (type==='slide') {
    m.box(0,2.85,0,2.06,.078,.14,ink)
    m.sprite(0,1.955,-.09,2.048,2.02,banner,0xffffff,7)
    arrow(m,0,1.838,-.182,-1);arrow(m,0,2.168,-.182,-1)
  } else {
    // An upright basalt waystone tied in ceremonial cord blocks this lane.
    m.box(0,.18,.16,1.614,.35,.78,0x342e2b)
    m.box(0,1.36,.16,1.088,2.15,.66,0x322d29)
    m.sprite(0,1.273,-.49,1.947,2.62,stone,0xffffff,7)
    for (const s of [-1,1]) {
      m.pole([-.285,1.176-s*.29,-.65],[.285,1.176+s*.29,-.65],.051,.051,0xff773e,6,true)
    }
  }
  return m
}

export function origami(m:Mesh,x:number,y:number,z:number,t:number) {
  const wing=.135+.144*Math.sin(t*5), f:V=[x,y-.127,z-.135], b:V=[x,y+.03,z+.15], h:V=[x,y+.15,z]
  const crown:V=[x+.192,y+.41,z-.061], beak:V=[x+.31,y+.304,z-.11]
  m.tri(f,crown,[x+.032,y+.05,z+.021],0xff712c,3)
  m.tri(f,crown,[x+.125,y+.015,z-.028],0xdc1d09,3)
  m.tri(crown,beak,[x+.16,y+.318,z-.068],0xff4120,3)
  m.tri(f,[x-.28,y+.313,z+.15],b,0xff3a16,3)
  for (const s of [-1,1]) {
    const tip:V=[x+.554*s,y+wing,z+.09], fold:V=[x+.15*s,y+.028,z-.084]
    m.tri(h,fold,tip,s===1 ? 0xff3522 : 0xd7190a,3);m.tri(h,b,tip,0xb51410,3)
    m.tri(f,tip,fold,0xff5224,3);m.tri(f,fold,h,0xed220f,3)
    m.tri(f,tip,[x+s*.143,y-.125,z-.11],0xffbf51,3)
  }
}
// Ren's second leap scatters a brief ring of leaves from the point of takeoff.
export function updraft(m:Mesh,x:number,y:number,t:number) {
  const turn=(s:number,i:number,d:number):V=>{
    const a=s*Math.PI+i*.155+t*3.5, r=.28+t*1.4+.008*i
    return [x+r*Math.cos(a),y+.15+t*t+.18*Math.sin(a*2+t)+d,r*Math.sin(a)-1.45*t]
  }
  for(let s=0;s<2;s++)for(let i=0;i<17;i++){
    const edge=.038*(1-t)*Math.sin(Math.PI*i/17)
    m.quad(turn(s,i,0),turn(s,i+1,0),turn(s,i+1,edge),turn(s,i,edge),0xffd3a1,3)
    if(i%3===0){
      const [u,v,w]=turn(s,i,.19*t*Math.cos(i))
      m.sprite(u,v,w,.274*(1-t),.195*(1-t),leaf,0xffffff,7)
    }
  }
}

export function shield(m:Mesh,x:number,y:number,t:number) {
  // Two fine rising bands and orbiting points of light.
  for (const s of [-1,1]) {
    const point=(i:number,edge:number):V=>{
      const a=i*.205+t*2.15+(s>0?Math.PI:0), r=.668+.066*Math.sin(a*2.4+t)
      return [x+r*Math.cos(a),y+.12+.245*i/28+.072*s*Math.sin(a+t)+edge*i/28,r*Math.sin(a)]
    }
    for(let i=0;i<28;i++)m.quad(point(i,0),point(i+1,0),point(i+1,.032),point(i,.032),tint(0xffdb81,.66+i/53),3)
    for(let i=0;i<9;i++){
      const a=i*TAU/9+t*1.72, v=y+.2+((i*.33+t*.52)%1.48), u=x+.602*s*Math.cos(a), z=.65*s*Math.sin(a)
      const d=.018+.012*Math.sin(i+t*5)
      m.quad([u-d,v,z],[u,v+d*2.3,z],[u+d,v,z],[u,v-d*2.3,z],0xffde84,3)
    }
  }
}
