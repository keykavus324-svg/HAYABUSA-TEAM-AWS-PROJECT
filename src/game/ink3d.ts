// A small perspective renderer for the bridge. +Z points down the road, +Y up.
// The scenery is uploaded once. Only the actor, pickups and wind change per frame.
export type V = [number, number, number]
export const PI = Math.PI
export const TAU = PI * 2
export const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(n, hi))
export const between = (a: V, b: V, f: number): V => [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1]), a[2] + f * (b[2] - a[2])]
export const tint = (rgb: number, factor: number) => (clamp((rgb >> 16) * factor, 0, 255) << 16) | (clamp(((rgb >> 8) & 255) * factor, 0, 255) << 8) | clamp((rgb & 255) * factor, 0, 255)
export const rng = (seed: number) => () => { seed = seed * 16807 % 2147483647; return seed / 2147483647 }
export interface Camera { x: number; y: number; back: number; pitch: number; focal: number; turn: number; night: number }
// Atlas rectangles are in pixels. The last two kinds are soft light and ground shadows.
export type Rect = [number, number, number, number]
// The actor is indexed. Its middle three channels are skinned normals, not vertex colors.
export type Skin = { atlas: HTMLImageElement; vertices: Float32Array; indices: Uint16Array }
const stride = 9
export class Mesh {
  data: number[] = []
  transform?: (p: V) => V
  skin?: Skin
  clear() { this.data.length = 0 }
  private vert(p: V, color: number, kind: number, u = 0, v = 0) {
    if (this.transform) p = this.transform(p)
    this.data.push(p[0], p[1], p[2], (color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255, u / 2048, v / 2048, kind)
  }
  tri(a: V, b: V, c: V, color: number, kind = 0) {
    this.vert(a, color, kind); this.vert(b, color, kind); this.vert(c, color, kind)
  }
  quad(a: V, b: V, c: V, d: V, color: number, kind = 0) {
    this.tri(a,b,c,color,kind); this.tri(c,d,a,color,kind)
  }
  image(a: V, b: V, c: V, d: V, rect: Rect, kind = 2, color = 0xffffff) {
    const [x, y, w, h] = rect
    this.vert(a,color,kind,x,y); this.vert(b,color,kind,x+w,y); this.vert(c,color,kind,x+w,y+h)
    this.vert(c,color,kind,x+w,y+h); this.vert(d,color,kind,x,y+h); this.vert(a,color,kind,x,y)
  }
  sprite(x: number, y: number, z: number, w: number, h: number, rect: Rect, color = 0xffffff, kind = 2) {
    this.image([x-w/2,y+h/2,z],[x+w/2,y+h/2,z],[x+w/2,y-h/2,z],[x-w/2,y-h/2,z],rect,kind,color)
  }
  light(x: number, y: number, z: number, w: number, color = 0xff8527) {
    this.sprite(x,y,z,w,w,[0,0,2048,2048],color,4)
  }
  shadow(x: number, z: number, w: number, l: number, strength = 1) {
    this.image([x-w,.018,z+l],[x+w,.018,z+l],[x+w,.018,z-l],[x-w,.018,z-l],[0,0,2048,2048],5,tint(0xffffff,strength))
  }
  box(x: number, y: number, z: number, width: number, height: number, length: number, color: number, kind = 0) {
    const l = x - width/2, r = x + width/2, t = y + height/2, b = y - height/2, n = z - length/2, f = z + length/2
    this.quad([l,t,n],[r,t,n],[r,b,n],[l,b,n],color,kind)
    this.quad([l,t,n],[r,t,n],[r,t,f],[l,t,f],tint(color,1.48),kind)
    this.quad([l,t,n],[l,t,f],[l,b,f],[l,b,n],tint(color,.75),kind)
    this.quad([r,t,n],[r,t,f],[r,b,f],[r,b,n],tint(color,1.17),kind)
    this.quad([l,b,n],[r,b,n],[r,b,f],[l,b,f],tint(color,.45),kind)
  }
  // Tapered, faceted surface along an arbitrary axis. Rim facets catch the backlight.
  pole(a: V, b: V, r1: number, r2: number, color: number, sides = 8, caps = false) {
    const x=b[0]-a[0], y=b[1]-a[1], z=b[2]-a[2], len=Math.hypot(x,y,z) || 1
    const s=Math.hypot(x,y)
    const ux=s ? y/s : 1, uy=s ? -x/s : 0, vx=-uy*z/len, vy=ux*z/len, vz=(x*uy-y*ux)/len
    let p: V = [a[0]+r1*ux,a[1]+r1*uy,a[2]], q: V = [b[0]+r2*ux,b[1]+r2*uy,b[2]]
    for (let j=1; j<=sides; j++) {
      const c=Math.cos(TAU*j/sides), d=Math.sin(TAU*j/sides), dx=c*ux+d*vx, dy=c*uy+d*vy, dz=d*vz
      const u: V = [a[0]+dx*r1,a[1]+dy*r1,a[2]+dz*r1], v: V = [b[0]+dx*r2,b[1]+dy*r2,b[2]+dz*r2]
      const k=.91+.32*dx+.27*dy+.19*dz+((j&1) ? .055 : -.025)
      this.quad(p,q,v,u,tint(color,k))
      if (caps) { this.tri(p,u,a,tint(color,.65));this.tri(q,v,b,tint(color,1.2)) }
      p=u; q=v
    }
  }
}

const vertex = `
attribute vec3 pos, pigment, material;
uniform vec4 eye;
uniform vec3 lens;
uniform float offset;
varying vec3 paint, uvk, space;
void main(){
  vec3 p=pos+vec3(0.,0.,offset);
  space=p; uvk=material; paint=pigment;
  p.x+=lens.z*pow(max(0.,p.z),2.);
  p.y-=.0019*pow(max(0.,p.z-9.),2.);
  p-=eye.xyz;
  float s=sin(eye.w), c=cos(eye.w);
  float depth=p.z*c-p.y*s;
  gl_Position=vec4((p.x*lens.x)/lens.y, (p.y*c+p.z*s)*lens.x,depth*1.002-.22,depth);
}`
const fragment = `
precision highp float;
varying vec3 paint, uvk, space;
uniform vec4 eye;
uniform sampler2D atlas;
uniform float night;
uniform float walker;
uniform int surface;
void main(){
  vec3 col=paint;
  float alpha=1.;
  float k=uvk.z;
  float z=max(0.,space.z);
  float haze=smoothstep(1.,67.,z);
  vec3 mist=mix(vec3(1.,.835,.675),vec3(.41,.52,.68),night);
  vec3 ambient=mix(vec3(1.03,.99,.955),vec3(.58,.7,.91),night);
  if(surface!=0){
    vec4 texel=texture2D(atlas,uvk.xy);
    if(texel.a<.16) discard;
    if(surface==1){
      vec3 N=normalize(paint), V=normalize(eye.xyz-space);
      if(dot(N,V)<0.) N=-N;
      vec3 sky=mix(vec3(1.04,.995,.945),vec3(.71,.8,1.02),night);
      vec3 sun=mix(vec3(1.,.61,.29),vec3(.54,.72,1.),night);
      vec3 key=normalize(vec3(-.53,.8,-.56));
      float diffuse=.76+.29*max(0.,dot(N,key))+.21*N.y;
      float fire=pow(.5+.5*cos((walker+space.z-3.7)*.7854),3.);
      float rim=pow(clamp(1.-dot(N,V),0.,1.),3.);
      float back=max(0.,dot(N,vec3(.48,.4,.71)));
      float spec=pow(max(0.,dot(N,normalize(key+V))),32.);
      float lacquer=uvk.z*clamp(texel.r*2.1+.19,0.,1.);
      vec3 lamp=vec3(1.,.43,.11)*fire*(.08+.31*abs(N.x));
      col=texel.rgb*(sky*diffuse+lamp+sun*back*.62);
      col+=sun*(.022+rim)*(.062+.42*back+lacquer*.31)+sky*spec*lacquer*.55;
      col*=(.69+.31*smoothstep(.0,.43,space.y))*min(1.,.24+.85*length(paint));
    }else{
      haze=max(haze,.63*smoothstep(0.,13.,-space.y));
      col=mix(texel.rgb*paint*ambient,mist,haze);
    }
    gl_FragColor=vec4(col,smoothstep(.16,.76,texel.a));
    return;
  }
  if(k>6.5){
    vec4 trim=texture2D(atlas,uvk.xy);
    if(trim.a<.24)discard;
    // Paper windows retain their warm luminance on the moonlit stages.
    float wick=smoothstep(.45,.91,trim.r)*smoothstep(.24,.76,trim.g);
    col=trim.rgb*paint*mix(ambient,vec3(1.25,1.13,1.),wick);
    alpha=smoothstep(.24,.8,trim.a);
  }else if(k>3.5){
    float r=length(uvk.xy*2.-1.);
    if(r>1.) discard;
    if(k>4.5){ col=vec3(.047,.026,.034);alpha=.87*paint.r*(1.-smoothstep(.08,1.,r)); }
    else {alpha=pow(1.-r,3.)*.69;}
  }else if(k>2.5){
    col*=vec3(1.,.99,.93);
  }else if(k>1.5){
    vec4 ink=texture2D(atlas,uvk.xy);
    if(ink.a<.37) discard;
    col=paint*ink.rgb*ambient;
    haze=max(haze,.63*smoothstep(0.,13.,-space.y));
  }else if(k>.5){
    vec3 wood=texture2D(atlas,uvk.xy).rgb;
    float x=abs(space.x), path=space.z+walker;
    float patch=smoothstep(.225,.49,wood.g+.029*sin(path*5.3));
    float sheen=exp(-pow(abs(space.x+.17*sin(6.*path)),2.)*.60);
    float torch=exp(-pow(abs(x-2.85),2.)*7.)*(.53+.45*cos(path*.785-2.98));
    col=wood*vec3(.93,.99,1.06)*ambient;
    col+=mix(vec3(.67,.46,.30),vec3(.34,.39,.6),night)*sheen*(.17+patch*.9);
    col+=torch*vec3(.89,.38,.103)*(.28+.8*patch);
    float reflection=abs(x-2.45-.12*sin(wood.b*13.+path*8.));
    col+=vec3(1.,.54,.218)*(.75*torch+.24)*smoothstep(.255,.5,wood.r)*exp(-10.*reflection);
    col*=1.-.59*smoothstep(2.45,3.36,x);
    col*=.82+.18*smoothstep(.035,.3,abs(fract(path/8.)-.2));
    float joint=1.-smoothstep(.012,.031,abs(x-1.015));
    col=mix(col,vec3(.05,.03,.02),joint*.58);
    col+=vec3(.6,.44,.22)*(1.-smoothstep(.007,.022,abs(x-.98)))*(.07+.45*patch);
  }else{
    float grain=texture2D(atlas,vec2(.015)+fract(vec2(space.x+space.z*.78,space.y+.04*space.z)*.4)*.46).g;
    col*=mix(.80,1.25,grain)*ambient;
  }
  col=mix(col,mist,haze);
  alpha*=1.-smoothstep(57.,75.,z);
  // The chase camera passes above the runner. Dissolve overhead streamers
  // once behind the runner so they never clip across the lens.
  alpha*=1.-smoothstep(2.9,3.9,space.y)*(1.-smoothstep(-3.65,0.,space.z));
  if(alpha<.003)discard;
  gl_FragColor=vec4(col,alpha);
}`

export interface Painter {
  gpu?: boolean
  begin: (camera: Camera, distance: number) => void
  render: (mesh: Mesh, offset?: number, moving?: boolean, translucent?: boolean) => void
  finish: () => void
  resize: (ratio: number) => void
  destroy: () => void
}
export function painter(canvas: HTMLCanvasElement, atlas: HTMLImageElement): Painter {
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false })
  if (!gl) return software(canvas, atlas)
  function shader(g: WebGLRenderingContext, type: number, source: string) {
    const s = g.createShader(type)!
    g.shaderSource(s,source); g.compileShader(s)
    if (!g.getShaderParameter(s,g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s) || 'Shader')
    return s
  }
  const program=gl.createProgram()!
  for (const s of [shader(gl,gl.VERTEX_SHADER,vertex),shader(gl,gl.FRAGMENT_SHADER,fragment)]) { gl.attachShader(program,s);gl.deleteShader(s) }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error('Shader link')
  gl.useProgram(program)
  const eye=gl.getUniformLocation(program,'eye'), lens=gl.getUniformLocation(program,'lens'), offset=gl.getUniformLocation(program,'offset')
  const night=gl.getUniformLocation(program,'night'), road=gl.getUniformLocation(program,'walker')
  const surface=gl.getUniformLocation(program,'surface')
  const attributes=['pos','pigment','material'].map(name=>gl.getAttribLocation(program,name))
  for (const a of attributes) gl.enableVertexAttribArray(a)
  const upload=(source:HTMLImageElement)=>{
    const texture=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,texture)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    return texture
  }
  const texture=upload(atlas)
  let wardrobe:WebGLTexture|null=null
  const elements=gl.createBuffer()
  let current:Uint16Array|undefined
  const ext = gl.getExtension('EXT_texture_filter_anisotropic')
  if (ext) gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND)
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  const buffers=new Map<Mesh,WebGLBuffer>()
  // Reuse the upload space for cloth, sparks and the animated character.
  let stream=new Float32Array(65536)
  return {
    gpu:true,
    resize(ratio) {
      canvas.width=Math.max(1,Math.round(canvas.clientWidth*ratio));canvas.height=Math.max(1,Math.round(canvas.clientHeight*ratio))
      gl.viewport(0,0,canvas.width,canvas.height)
    },
    begin(c, distance) {
      gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.uniform4f(eye,c.x,c.y,-c.back,c.pitch)
      gl.uniform3f(lens,c.focal,canvas.width/canvas.height,c.turn)
      gl.uniform1f(night,c.night);gl.uniform1f(road,distance%8)
    },
    render(mesh, z=0, moving=false, translucent=false) {
      const skin=mesh.skin
      if (!skin && !mesh.data.length) return
      if(skin && !wardrobe)wardrobe=upload(skin.atlas)
      gl.bindTexture(gl.TEXTURE_2D,skin?wardrobe:texture)
      gl.uniform1i(surface,skin?1:mesh.data[8]===2?2:0)
      const cached=buffers.get(mesh)
      const buf=cached ?? gl.createBuffer()!
      gl.bindBuffer(gl.ARRAY_BUFFER,buf)
      if (skin) {
        gl.bufferData(gl.ARRAY_BUFFER,skin.vertices,gl.STREAM_DRAW)
        if(current!==skin.indices){
          current=skin.indices
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements)
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,current,gl.STATIC_DRAW)
        }
      } else if (moving) {
        if(stream.length<mesh.data.length)stream=new Float32Array(mesh.data.length*2)
        stream.set(mesh.data)
        gl.bufferData(gl.ARRAY_BUFFER,stream.subarray(0,mesh.data.length),gl.STREAM_DRAW)
      } else if (!cached) gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh.data),gl.STATIC_DRAW)
      if (!cached) buffers.set(mesh,buf)
      attributes.forEach((a,i)=>gl.vertexAttribPointer(a,3,gl.FLOAT,false,stride*4,12*i))
      gl.depthMask(!translucent);gl.uniform1f(offset,z)
      if(skin)gl.drawElements(gl.TRIANGLES,skin.indices.length,gl.UNSIGNED_SHORT,0)
      else gl.drawArrays(gl.TRIANGLES,0,mesh.data.length/stride)
    },
    finish() {},
    destroy() {
      for (const buffer of buffers.values()) gl.deleteBuffer(buffer)
      gl.deleteBuffer(elements)
      gl.deleteTexture(wardrobe);gl.deleteTexture(texture);gl.deleteProgram(program)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}

// Same course and polygon meshes on browsers that disable GPU canvases.
export function software(canvas: HTMLCanvasElement, atlas: HTMLImageElement): Painter {
  const ctx=canvas.getContext('2d',{willReadFrequently:true,desynchronized:true})!
  // Pre-light the deck rather than calculating the wet planks per pixel each frame.
  const stock=document.createElement('canvas')
  stock.width=stock.height=2048
  const ink=stock.getContext('2d',{willReadFrequently:true})!
  ink.drawImage(atlas,0,0)
  ink.globalCompositeOperation='source-atop'
  ink.fillStyle='#240e102b';ink.fillRect(0,0,2048,2048)
  const sun=ink.createLinearGradient(0,0,1024,0)
  sun.addColorStop(0,'#130908cf');sun.addColorStop(.09,'#d5541733');sun.addColorStop(.27,'#00000000')
  sun.addColorStop(.5,'#ffdab8b8');sun.addColorStop(.73,'#00000000');sun.addColorStop(.91,'#d5541733');sun.addColorStop(1,'#130908cf')
  ink.globalCompositeOperation='overlay';ink.fillStyle=sun;ink.fillRect(0,0,1024,1024)
  ink.globalCompositeOperation='source-over';ink.fillStyle='#180f0a99';ink.fillRect(355,0,5,1024);ink.fillRect(664,0,5,1024)
  for(const shadow of [false,true]) {
    const x=shadow?1664:1472, glow=ink.createRadialGradient(x,1250,0,x,1250,64)
    glow.addColorStop(0,shadow?'#100a09e8':'#ffaf44cc');glow.addColorStop(.46,shadow?'#100a0973':'#ff852229');glow.addColorStop(1,'#0000')
    ink.fillStyle=glow;ink.fillRect(x-64,1186,128,128)
  }
  let camera: Camera, w=0, h=0
  // Draw the moving costume to its own depth-tested buffer. This avoids visible
  // canvas clip seams where two fabric triangles share an edge.
  const costume=document.createElement('canvas'), cloth=costume.getContext('2d',{willReadFrequently:true})!
  let frame:ImageData, depths:Float32Array, dressed=false, road=0
  // Mip levels for costumes prevent the fine weave from flickering on narrow screens.
  const levels:Uint8ClampedArray[]=[]
  let projected=new Float32Array(0), xMin=0,xMax=0,yMin=0,yMax=0
  // Project shared vertices just once. Use the same articulated volume and z-buffer
  // on phones without hardware acceleration, including during a roll or a slide.
  function shadeSkin({atlas,vertices:d,indices}:Skin){
    const f=camera.focal*h/2, c=Math.cos(camera.pitch), s=Math.sin(camera.pitch)
    const level=f/camera.back>112?1:2, size=2048>>level
    if(!levels[level]){
      const source=document.createElement('canvas');source.width=source.height=size
      const read=source.getContext('2d')!
      read.imageSmoothingQuality='high';read.drawImage(atlas,0,0,size,size)
      levels[level]=read.getImageData(0,0,size,size).data
    }
    if(projected.length<d.length)projected=new Float32Array(d.length)
    const p=projected, pixels=levels[level], out=frame.data
    const row=size*4
    const bilinear=(i:number,x:number,y:number)=>{
      const top=pixels[i]+(pixels[i+4]-pixels[i])*x
      const bottom=pixels[i+row]+(pixels[i+row+4]-pixels[i+row])*x
      return top+(bottom-top)*y
    }
    const fire=(.5+.5*Math.cos((road-3.7)*.7854))**3
    xMin=w;xMax=0;yMin=h;yMax=0;dressed=true
    for(let i=0;i<d.length;i+=stride){
      const x=d[i]-camera.x, y=d[i+1]-camera.y, z=d[i+2]+camera.back, depth=c*z-s*y
      const occlusion=Math.sqrt(d[i+3]**2+d[i+4]**2+d[i+5]**2) || 1
      const nx=d[i+3]/occlusion, ny=d[i+4]/occlusion, nz=d[i+5]/occlusion, spec=d[i+8]
      const facing=clamp(-(nx*x+ny*y+nz*z)/Math.sqrt(x*x+y*y+z*z))
      const sun=clamp(.48*nx+.4*ny+.71*nz), edge=(1-facing)**3
      const glint=clamp(-.32*nx+.69*ny-.65*nz)**16*spec
      p[i]=w/2+f*x/depth;p[i+1]=h/2-f*(c*y+s*z)/depth;p[i+2]=depth
      p[i+3]=(.8+.21*ny+.28*clamp(-.48*nx+.72*ny-.505*nz)+.26*sun)*(.76+.24*clamp(d[i+1]*2.55))*Math.min(1,.24+.85*occlusion)
      p[i+4]=(edge*(18+sun*108+spec*74)+glint*78)*occlusion
      p[i+5]=fire*(.08+.31*Math.abs(nx))+.36*sun
      p[i+6]=d[i+6]*size;p[i+7]=d[i+7]*size
      xMin=Math.min(xMin,p[i]);xMax=Math.max(xMax,p[i]);yMin=Math.min(yMin,p[i+1]);yMax=Math.max(yMax,p[i+1])
    }
    xMin=clamp(Math.floor(xMin),0,w);xMax=clamp(Math.ceil(xMax),0,w)
    yMin=clamp(Math.floor(yMin),0,h);yMax=clamp(Math.ceil(yMax),0,h)
    for(let y=yMin;y<yMax;y++){
      depths.fill(Infinity,y*w+xMin,y*w+xMax);out.fill(0,(y*w+xMin)*4,(y*w+xMax)*4)
    }
    for(let i=0;i<indices.length;i+=3){
      const j=indices[i]*stride,u=indices[i+1]*stride,v=indices[i+2]*stride
      const x0=p[j],y0=p[j+1],a=p[u]-x0,b=p[u+1]-y0,l=p[v]-x0,e=p[v+1]-y0,det=a*e-b*l
      if(det<.001)continue
      const minX=Math.max(xMin,Math.floor(Math.min(x0,p[u],p[v]))),maxX=Math.min(xMax,Math.ceil(Math.max(x0,p[u],p[v])))
      const minY=Math.max(yMin,Math.floor(Math.min(y0,p[u+1],p[v+1]))),maxY=Math.min(yMax,Math.ceil(Math.max(y0,p[u+1],p[v+1])))
      for(let y=minY;y<maxY;y++)for(let x=minX;x<maxX;x++){
        const dx=x+.5-x0, dy=y+.5-y0, t=(e*dx-l*dy)/det, r=(a*dy-b*dx)/det, q=1-t-r
        if(t<0 || r<0 || q<0)continue
        const k=y*w+x,depth=q*p[j+2]+t*p[u+2]+r*p[v+2]
        if(depth>=depths[k])continue
        const tx=q*p[j+6]+t*p[u+6]+r*p[v+6]-.5,ty=q*p[j+7]+t*p[u+7]+r*p[v+7]-.5
        const src=((ty|0)*size+(tx|0))*4,fx=tx-(tx|0),fy=ty-(ty|0),alpha=bilinear(src+3,fx,fy)
        if(alpha<75)continue
        depths[k]=depth
        const lit=q*p[j+3]+t*p[u+3]+r*p[v+3],rim=q*p[j+4]+t*p[u+4]+r*p[v+4],warm=q*p[j+5]+t*p[u+5]+r*p[v+5]
        out[k*4]=bilinear(src,fx,fy)*(lit*1.058+warm)+rim
        out[k*4+1]=bilinear(src+1,fx,fy)*(lit+warm*.48)+rim*.63
        out[k*4+2]=bilinear(src+2,fx,fy)*(lit*.974+warm*.15)+rim*.34
        out[k*4+3]=alpha*1.42
      }
    }
  }
  const list: { depth: number; pts: number[]; data: number[]; start: number; opacity:number }[]=[]
  return {
    resize(r) {
      w=costume.width=canvas.width=Math.max(1,Math.round(canvas.clientWidth*Math.min(1,r)))
      h=costume.height=canvas.height=Math.max(1,Math.round(canvas.clientHeight*Math.min(1,r)))
      frame=cloth.createImageData(w,h);depths=new Float32Array(w*h)
    },
    begin(c,distance) { camera=c;road=distance;ctx.clearRect(0,0,w,h);list.length=0;dressed=false },
    render(mesh,offset=0) {
      if (offset>39) return
      if(mesh.skin)return shadeSkin(mesh.skin)
      const d=mesh.data, f=camera.focal*h/2, c=Math.cos(camera.pitch), s=Math.sin(camera.pitch)
      for (let i=0; i<d.length;) {
        const k=d[i+8], rect=k===1 || k===2 || k===4 || k===5 || k===7
        let depth=0, visible=true
        const pts:number[]=[]
        for (let j=0; j<(rect ? 4 : 3); j++) {
          const p=i+(j===3 ? 4 : j)*stride, z=d[p+2]+offset, x=d[p]-camera.x+Math.max(0,z)**2*camera.turn
          const y=d[p+1]-camera.y-.0019*Math.max(0,z-9)**2, dz=z+camera.back, dd=c*dz-s*y
          if (dd<.3) { visible=false;break }
          depth+=dd;pts.push(w/2+f*x/dd,h/2-f*(c*y+s*dz)/dd)
        }
        if (visible && Math.max(pts[0],pts[2],pts[4])>0 && Math.min(pts[0],pts[2],pts[4])<w && Math.max(pts[1],pts[3],pts[5])>0 && Math.min(pts[1],pts[3],pts[5])<h) {
          const opacity=k===2 || d[i+1]<2.91 ? 1 : clamp(1+(d[i+2]+offset)/3.65)
          if(opacity && (rect || Math.abs((pts[2]-pts[0])*(pts[5]-pts[1])-(pts[3]-pts[1])*(pts[4]-pts[0]))>.56))
            list.push({ depth: depth/(rect ? 4 : 3), pts, data:d, start:i, opacity })
        }
        i+=stride*(rect ? 6 : 3)
      }
    },
    finish() {
      const layer=(k:number)=>k===2?3:k===1?2:k===5?1:0
      list.sort((a,b)=>layer(b.data[b.start+8])-layer(a.data[a.start+8]) || b.depth-a.depth)
      const bringForward=()=>{
        const width=xMax-xMin,height=yMax-yMin
        if(width>0 && height>0){
          cloth.putImageData(frame,0,0,xMin,yMin,width,height)
          ctx.globalAlpha=1;ctx.drawImage(costume,xMin,yMin,width,height,xMin,yMin,width,height)
        }
        dressed=false
      }
      for (const {depth,pts:p,data:d,start:i,opacity} of list) {
        const k=d[i+8], a=opacity*clamp((53-depth)/39), r=d[i+3]*255,g=d[i+4]*255,b=d[i+5]*255
        if(dressed && layer(k)===0 && depth<camera.back-.48)bringForward()
        ctx.globalAlpha=a
        if (k===1 || k===2 || k===7) {
          const u=d[i+6]*2048,v=d[i+7]*2048,tw=d[i+stride*2+6]*2048-u,th=d[i+stride*2+7]*2048-v
          const x=Math.min(p[0],p[2],p[4],p[6]),y=Math.min(p[1],p[3],p[5],p[7])
          const width=Math.max(p[0],p[2],p[4],p[6])-x, height=Math.max(p[1],p[3],p[5],p[7])-y
          if (k===1) {
            ctx.save();ctx.beginPath();ctx.moveTo(p[0],p[1]-.7);ctx.lineTo(p[2],p[3]-.7);ctx.lineTo(p[4],p[5]+.7);ctx.lineTo(p[6],p[7]+.7);ctx.closePath();ctx.clip()
            ctx.drawImage(stock,u,v,tw,th,x,y-1,width+1,height+2);ctx.restore()
          } else if (p[0]>p[2]) {
            ctx.save();ctx.scale(-1,1);ctx.drawImage(stock,u,v,tw,th,-x-width,y,width,height);ctx.restore()
          } else ctx.drawImage(stock,u,v,tw,th,x,y,width,height)
        } else if (k>=4) {
          if(k===5)ctx.globalAlpha=a*r/255
          ctx.drawImage(stock,k===5?1600:1408,1186,128,128,p[0],p[1],p[2]-p[0],p[5]-p[1])
        } else {
          ctx.fillStyle=`rgb(${r|0},${g|0},${b|0})`;ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(p[2],p[3]);ctx.lineTo(p[4],p[5]);ctx.closePath();ctx.fill()
        }
      }
      if(dressed)bringForward()
      if(camera.night>.01){
        ctx.globalAlpha=camera.night*.29;ctx.globalCompositeOperation='source-atop';ctx.fillStyle='#122043';ctx.fillRect(0,0,w,h);ctx.globalCompositeOperation='source-over'
      }
      ctx.globalAlpha=1
    },destroy() { list.length=0 },
  }
}
