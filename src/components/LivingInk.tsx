import { useEffect, useRef } from 'react'
import { image } from '../lib/chronicle'

// The flow plate is painted for each composition: R = depth, G = fabric, B = grass.
// Displacing texture coordinates on a low-density mesh keeps the fragment pass cheap.
const vertex = `#version 300 es
precision highp float;
uniform sampler2D plate;
uniform vec2 gaze;
uniform float t;
out vec2 uv;
void main() {
  int q = gl_VertexID / 6;
  int k = gl_VertexID % 6;
  vec2 tile = vec2(q%98, q/98);
  vec2 corner = vec2(k == 1 || k == 4 || k == 5 ? 1.0 : 0.0, k == 2 || k == 3 || k == 5 ? 1.0 : 0.0);
  vec2 p = (tile+corner)/vec2(98.,68.);
  vec3 influence = textureLod(plate, p, 0.).rgb;
  float pulse = p.x * 41.0 - t * 4.35 + sin(p.y * 7.0 + t * 0.35);
  float gust = .89 + .29 * sin(t * .91) + .18 * cos(t * 1.59);
  vec2 breeze = vec2(0.0017 * cos(pulse), 0.012 * sin(pulse) + 0.0049 * sin(p.x * 71. - t * 7.1 + p.y * 4.)) * gust;
  vec2 rustle = vec2(0.0017 * sin(p.x * 28. - t * 3.2), 0.0011 * cos(p.x * 32. - t * 2.5));
  vec2 camera = gaze * vec2(0.015,0.012) + vec2(0., 0.0012 * sin(t * 1.28));
  uv = p + camera * (influence.r - 0.24) + influence.g * breeze + influence.b * rustle;
  gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0., 1.);
}`
const fragment = `#version 300 es
precision highp float;
uniform sampler2D printArt;
in vec2 uv;
out vec4 color;
void main() { color = texture(printArt, uv); }`

function illuminate(canvas: HTMLCanvasElement, art: HTMLImageElement, map: HTMLImageElement) {
  canvas.width = art.naturalWidth
  canvas.height = art.naturalHeight
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, alpha: false, failIfMajorPerformanceCaveat: true, powerPreference: 'low-power' })
  if (!gl) return
  const program = gl.createProgram()
  if (!program) return
  const shader = (source: string, kind: number) => {
    const s = gl.createShader(kind)
    if (!s) return
    gl.shaderSource(s, source)
    gl.compileShader(s)
    gl.attachShader(program, s)
    gl.deleteShader(s)
  }
  shader(vertex, gl.VERTEX_SHADER)
  shader(fragment, gl.FRAGMENT_SHADER)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    return
  }
  gl.useProgram(program)
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
  const texture = (source: HTMLImageElement, name: string, index: number) => {
    const tex = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + index)
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.uniform1i(gl.getUniformLocation(program, name), index)
    return tex
  }
  const paper = texture(art, 'printArt', 0)
  const flow = texture(map, 'plate', 1)
  const clock = gl.getUniformLocation(program, 't')
  const cursor = gl.getUniformLocation(program, 'gaze')
  gl.viewport(0, 0, canvas.width, canvas.height)
  let x = 0, y = 0, targetX = 0, targetY = 0, raf = 0, last = 0, elapsed = 0
  let samples = 0, batch = 0
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const point = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    targetX = e.clientX / innerWidth - .5
    targetY = e.clientY / innerHeight - .5
  }
  const rest = () => { targetX = 0; targetY = 0 }
  const draw = (now: number) => {
    if (reduced.matches || document.hidden || document.body.style.overflow === 'hidden') return
    // If the animated plate costs the device more than its frame budget,
    // dissolve back to the sharp still. Pointer parallax and wind remain.
    if (!samples) batch = now
    if (++samples > 18) {
      if (now - batch > 785) { lost(); return }
      samples = 0
    }
    if (now - last >= 32) {
      elapsed += Math.min((now - last) * .001, .055)
      last = now
      x += (targetX - x) * .11
      y += (targetY - y) * .11
      gl.uniform1f(clock, elapsed)
      gl.uniform2f(cursor, x, y)
      gl.drawArrays(gl.TRIANGLES, 0, 98 * 68 * 6)
      if (!canvas.style.opacity) canvas.style.opacity = '1'
    }
    raf = requestAnimationFrame(draw)
  }
  let visible = false
  const refresh = () => {
    cancelAnimationFrame(raf)
    samples = 0
    if (visible && !document.hidden && !reduced.matches && document.body.style.overflow!=='hidden') raf = requestAnimationFrame(draw)
  }
  const observer = new IntersectionObserver(([event]) => { visible = event.intersectionRatio >= .01; refresh() },{threshold:.01})
  const lock = new MutationObserver(refresh)
  const lost = () => {
    cancelAnimationFrame(raf)
    observer.disconnect()
    lock.disconnect()
    document.removeEventListener('visibilitychange', refresh)
    reduced.removeEventListener('change', refresh)
    canvas.style.opacity = '0'
  }
  observer.observe(canvas)
  lock.observe(document.body,{attributes:true,attributeFilter:['style']})
  document.addEventListener('visibilitychange', refresh)
  reduced.addEventListener('change', refresh)
  window.addEventListener('pointermove', point, { passive: true })
  document.documentElement.addEventListener('pointerleave', rest)
  canvas.addEventListener('webglcontextlost', lost)
  return () => {
    lost()
    window.removeEventListener('pointermove', point)
    document.documentElement.removeEventListener('pointerleave', rest)
    canvas.removeEventListener('webglcontextlost', lost)
    gl.deleteTexture(paper)
    gl.deleteTexture(flow)
    gl.deleteProgram(program)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}

export default function LivingInk({ asset }: { asset: string }) {
  const photo = useRef<HTMLImageElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const media = photo.current, surface = canvas.current
    if (!media || !surface || typeof WebGL2RenderingContext === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let cancelled = false
    let dispose: (() => void) | undefined
    const map = new Image()
    map.src = `/ink/${asset}-flow.png`
    const timer = setTimeout(() => {
      Promise.all([media.decode(), map.decode()]).then(() => {
        if (!cancelled) dispose = illuminate(surface, media, map)
      }).catch(() => { surface.style.opacity = '0' })
    }, 630)
    return () => { cancelled = true; clearTimeout(timer); dispose?.() }
  }, [asset])
  return <>
    <img ref={photo} className="hero-image" src={image(asset)} alt="" fetchPriority="high" draggable={false}/>
    <canvas className="hero-image living-ink" ref={canvas} aria-hidden="true"/>
    <div className="flyway" aria-hidden="true">
      <img alt="" src={`/ink/${asset}-sky.webp`} draggable={false}/>
      <div className="flock">{Array.from({length:6},(_,i)=><i key={i}/>)}</div>
      <div className="ridge-mist"/>
    </div>
  </>
}
