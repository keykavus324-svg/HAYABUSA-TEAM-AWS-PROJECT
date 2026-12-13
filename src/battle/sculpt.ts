// Native depth-tested renderer for the three Kiri guardian meshes. Both renderers
// consume the same joint matrices, perspective camera, indexed geometry and UVs.
type Vec=[number,number,number]
export type Geometry={vertices:Uint8Array;indices:Uint16Array;atlas:HTMLImageElement}
export type Light={color:Vec;left:Vec;right:Vec;mouth:Vec;clock:number;press:number;anger:number;hit:number;flare:number;loss:number;focus:number}
const aspect=1.32
export const projection={width:2.34,height:2.34/aspect,focal:2.82}
export const magnify=(z:number)=>1/(1-z/projection.focal)
const shadeHead=`#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
layout(location=3) in uvec4 joint;
layout(location=4) in vec4 weight;
layout(location=5) in vec4 surface;
uniform vec4 bones[192];
uniform float focal;
uniform vec2 magnification;
out vec3 P,N,shadow;
out vec4 mat;
out vec2 tc;
vec4 row(int j,int i){return bones[3*j+i];}
void main(){
 vec4 T[3];
 for(int i=0;i<3;i++) T[i]=row(int(joint.x),i)*weight.x+row(int(joint.y),i)*weight.y+row(int(joint.z),i)*weight.z+row(int(joint.w),i)*weight.w;
 vec4 h=vec4(pos,1.);
 P=vec3(dot(T[0],h),dot(T[1],h),dot(T[2],h));
 N=normalize(vec3(dot(T[0].xyz,normal),dot(T[1].xyz,normal),dot(T[2].xyz,normal)));
 tc=uv;mat=surface;
 shadow=vec3(dot(P,vec3(.768,0.,.641)),dot(P,vec3(.438,.730,-.525)),dot(P,vec3(.468,-.684,-.56)))*.90;
`
const mainVert=shadeHead+`
 float w=1.-P.z/focal;
 gl_Position=vec4(P.xy*magnification,-.52*P.z,w);
}`
const shadowVert=shadeHead+'gl_Position=vec4(shadow,1.);}'
const empty=`#version 300 es
precision highp float;
void main(){}`
const frag=`#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 P,N,shadow;
in vec4 mat;
in vec2 tc;
uniform sampler2D diffuse;
uniform sampler2DShadow depth;
uniform vec3 aura,core,handL,handR;
uniform vec4 power;
uniform float focal,decay,time;
out vec4 pixel;
float sat(float x){return clamp(x,0.,1.);}
float occluded(float slope){
  vec3 p=shadow*.5+.5;
  p.z-=.0014+.0027*slope;
  vec2 o=vec2(.0011,.0004);
  return (texture(depth,p+vec3(o,0.))+texture(depth,p-vec3(o,0.))+texture(depth,p+vec3(o.y,-o.x,0.))+texture(depth,p+vec3(-o.y,o.x,0.)))*.25;
}
float localLight(vec3 source,vec3 normal,float spread){
  vec3 l=source-P;
  return (.26+.74*sat(dot(normal,normalize(l))))/(1.+spread*dot(l,l));
}
float specular(vec3 halfV,vec3 v,vec3 n,float rough){
 float ndh=sat(dot(n,halfV)),ndv=sat(dot(v,n));
 float k=rough*rough;
 float denom=1.+ndh*ndh*(k*k-1.);
 return min(2.3,k*k/(2.3*denom*denom+.0004))*(.67+.33*(1.-ndv));
}
void main(){
  vec3 albedo=texture(diffuse,tc).rgb;
  vec3 n=normalize(N),v=normalize(vec3(0.,0.,focal)-P);
  float ao=mat.x,rough=mat.y,metal=mat.z,emit=mat.w;
  // Derivative-based surface gradient: pick up scale edges, tooling and fibrils
  // from each painted material at the footprint selected by the rasterizer.
  float lum=dot(albedo,vec3(.26,.6,.14));
  vec3 dpX=dFdx(P),dpY=dFdy(P);
  vec3 gx=cross(dpY,n),gy=cross(n,dpX);
  float det=dot(dpX,gx);
  vec3 grain=(gx*dFdx(lum)+gy*dFdy(lum))*sign(det)/max(.0000001,abs(det));
  n=normalize(n-clamp(grain*.0024,-.24,.24)*(1.-.48*rough));
  vec3 sun=normalize(vec3(-.468,.684,.560));
  float key=sat(dot(n,sun)),fill=sat(dot(n,vec3(.88,.3,.34))),up=.5+.5*n.y;
  float shadowing=occluded(1.-key);
  float sheen=pow(1.-sat(dot(n,v)),2.65);
  float warm=power.x,hit=power.y,rage=power.z,flash=power.w;
  vec3 moon=mix(vec3(1.07,.97,.87),vec3(.82,.93,1.09),aura.b);
  vec3 env=mix(vec3(.35,.286,.26),vec3(.73,.794,.902),up);
  vec3 col=albedo*(env*.89+vec3(.105)+moon*key*(.69+.14*metal)*shadowing+(.064+aura*.29)*fill);
  col*=mix(.47,1.04,ao);
  vec3 reflected=reflect(-v,n);
  float spec=specular(normalize(v+sun),v,n,rough)*shadowing;
  vec3 f0=mix(vec3(.052),albedo*1.35+.036,metal);
  col+=spec*f0*moon*.77;
  col+=f0*(.06+.41*pow(max(0.,reflected.y),6.))*ao;
  vec3 back=normalize(vec3(.67,.39,-.56));
  float rim=pow(sat(dot(n,back)),2.);
  vec3 edge=aura*(.69+.42*rage)+.29*moon;
  col+=edge*(rim*(.32+.34*sheen)+sheen*(.086+.36*up))*(.22+ao*.95);
  float lava=localLight(core+vec3(0.,.02,.08),n,61.)*warm;
  float magic=localLight(handL+vec3(0.,.06,.055),n,48.)+localLight(handR+vec3(0.,.06,.055),n,48.);
  col+=aura*(.41*lava+magic*warm*.37+.11*rage*up+.26*flash)*(albedo+vec3(.42));
  col+=emit*(aura+.28)*(.65+.58*warm+.29*rage+.12*sin(time*3.9+P.y*6.));
  col+=vec3(1.,.64,.32)*hit*(.037+localLight(core+vec3(.02,0.,.19),n,15.)*.61);
  float dissolve=P.y+.716-decay*1.65+.11*(lum-.37)+.021*sin(P.x*103.+time*5.);
  float alpha=smoothstep(.0,.09,dissolve);
  col+=aura*(1.-smoothstep(.0,.12,dissolve))*1.2;
  col=col/(1.+max(col-.83,0.)*.48);
  pixel=vec4(col,alpha);
}`
interface Device{render:(bones:Float32Array,light:Light)=>void;destroy:()=>void}
function hardware(canvas:HTMLCanvasElement,gl:WebGL2RenderingContext,asset:Geometry):Device{
  function compile(kind:number,source:string){
    const handle=gl.createShader(kind)!
    gl.shaderSource(handle,source);gl.compileShader(handle)
    if(!gl.getShaderParameter(handle,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(handle)||'Shader compilation failed')
    return handle
  }
  function link(vert:string,fragment:string){
    const program=gl.createProgram()!
    for(const shader of [compile(gl.VERTEX_SHADER,vert),compile(gl.FRAGMENT_SHADER,fragment)]){gl.attachShader(program,shader);gl.deleteShader(shader)}
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)||'Shader link failed')
    return program
  }
  const main=link(mainVert,frag),shadow=link(shadowVert,empty)
  const at=(name:string)=>gl.getUniformLocation(main,name)
  const matrix=at('bones[0]'),casts=gl.getUniformLocation(shadow,'bones[0]'),core=at('core'),left=at('handL'),right=at('handR'),aura=at('aura'),params=at('power'),decay=at('decay'),time=at('time')
  const vao=gl.createVertexArray();gl.bindVertexArray(vao)
  const buffer=gl.createBuffer(),elements=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,asset.vertices,gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,asset.indices,gl.STATIC_DRAW)
  for(let i=0;i<6;i++)gl.enableVertexAttribArray(i)
  gl.vertexAttribPointer(0,3,gl.SHORT,true,28,0);gl.vertexAttribPointer(1,3,gl.BYTE,true,28,8)
  gl.vertexAttribPointer(2,2,gl.UNSIGNED_SHORT,true,28,12);gl.vertexAttribIPointer(3,4,gl.UNSIGNED_BYTE,28,16)
  gl.vertexAttribPointer(4,4,gl.UNSIGNED_BYTE,true,28,20);gl.vertexAttribPointer(5,4,gl.UNSIGNED_BYTE,true,28,24)
  const albedo=gl.createTexture(),depth=gl.createTexture(),frame=gl.createFramebuffer()
  gl.useProgram(main);gl.uniform1f(at('focal'),projection.focal);gl.uniform2f(at('magnification'),2/projection.width,2/projection.height)
  gl.uniform1i(at('diffuse'),0);gl.uniform1i(at('depth'),1)
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,albedo)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,asset.atlas)
  gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  const filter=gl.getExtension('EXT_texture_filter_anisotropic')
  if(filter)gl.texParameterf(gl.TEXTURE_2D,filter.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(filter.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,depth)
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,1024,1024)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.bindFramebuffer(gl.FRAMEBUFFER,frame)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0)
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Depth target unavailable')
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.frontFace(gl.CCW);gl.clearColor(0,0,0,0)
  const draw=()=>gl.drawElements(gl.TRIANGLES,asset.indices.length,gl.UNSIGNED_SHORT,0)
  return {render(pose,s){
    gl.bindFramebuffer(gl.FRAMEBUFFER,frame);gl.viewport(0,0,1024,1024);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(shadow)
    gl.uniform4fv(casts,pose);draw()
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(main)
    gl.uniform4fv(matrix,pose);gl.uniform3fv(left,s.left);gl.uniform3fv(right,s.right);gl.uniform3fv(core,s.mouth);gl.uniform3fv(aura,s.color)
    gl.uniform4f(params,s.press,s.hit,s.anger,s.flare);gl.uniform1f(decay,s.loss);gl.uniform1f(time,s.clock)
    draw()
  },destroy(){
    gl.deleteTexture(albedo);gl.deleteFramebuffer(frame);gl.deleteTexture(depth);gl.deleteBuffer(elements);gl.deleteBuffer(buffer);gl.deleteVertexArray(vao);gl.deleteProgram(main);gl.deleteProgram(shadow)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }}
}

// Use the CPU depth pass if WebGL is unavailable or is itself emulated. The
// arena and the boss remain fully animated without requiring a second GPU.
let module:Promise<WebAssembly.Module>|undefined
export function prepareRaster(){
  if(!module)module=fetch('/boss/scan.wasm').then(async r=>WebAssembly.compile(await r.arrayBuffer())).catch(e=>{module=undefined;throw e})
  return module
}
interface Raster extends WebAssembly.Exports {memory:WebAssembly.Memory; draw:(verts:number,count:number,idx:number,tris:number,texture:number,width:number,rows:number,z:number,matrices:number,light:number,screen:number,depth:number,work:number)=>void; __heap_base:WebAssembly.Global}
function soft(canvas:HTMLCanvasElement,asset:Geometry,kernel:WebAssembly.Module):Device{
  const c=canvas.getContext('2d')!,module=new WebAssembly.Instance(kernel).exports as Raster
  const scratch=document.createElement('canvas'),get=scratch.getContext('2d',{willReadFrequently:true})!
  let addr=Number(module.__heap_base.value)
  function take(n:number){const from=addr;addr+=Math.ceil(n/16)*16;return from}
  const v=take(asset.vertices.byteLength),ix=take(asset.indices.byteLength),tex=take(2048*2048*4*1.375)
  const pose=take(64*12*4),values=take(96),work=take(64*asset.vertices.length/28+512*512*4)
  const screen=take(1440*1100*4),z=take(1440*1100*4)
  const memory=module.memory
  if(addr>memory.buffer.byteLength)memory.grow(Math.ceil((addr-memory.buffer.byteLength)/65536))
  const bytes=new Uint8Array(memory.buffer)
  bytes.set(asset.vertices,v);bytes.set(new Uint8Array(asset.indices.buffer,asset.indices.byteOffset,asset.indices.byteLength),ix)
  let offset=tex
  for(let size=2048;size>=512;size/=2){
    scratch.width=scratch.height=size;get.imageSmoothingQuality='high';get.drawImage(asset.atlas,0,0,size,size)
    bytes.set(get.getImageData(0,0,size,size).data,offset);offset+=size*size*4
  }
  scratch.width=0
  const matrices=new Float32Array(memory.buffer,pose,64*12),light=new Float32Array(memory.buffer,values,24)
  let frame:ImageData|undefined
  return {render(p,s){
    const W=canvas.width,H=canvas.height
    if(!frame||W!==frame.width||H!==frame.height)frame=new ImageData(new Uint8ClampedArray(memory.buffer,screen,W*H*4),W,H)
    matrices.set(p);light.set(s.color);light.set(s.mouth,3);light.set(s.left,6);light.set(s.right,9)
    light.set([s.press,s.anger,s.hit,s.flare,s.loss,s.clock,projection.focal,projection.width],12)
    module.draw(v,asset.vertices.length/28,ix,asset.indices.length/3,tex,W,H,512,pose,values,screen,z,work)
    c.putImageData(frame,0,0)
  },destroy(){frame=undefined;canvas.width=0}}
}
export function openRenderer(asset:Geometry,kernel:WebAssembly.Module){
  let canvas=document.createElement('canvas'),device:Device|undefined
  const gl=canvas.getContext('webgl2',{alpha:true,depth:true,antialias:true,premultipliedAlpha:false,powerPreference:'high-performance',failIfMajorPerformanceCaveat:true})
  let useGPU=!!gl
  if(gl){
    try{device=hardware(canvas,gl,asset)}catch{gl.getExtension('WEBGL_lose_context')?.loseContext();useGPU=false}
  }
  function fallback(){
    device?.destroy();canvas=document.createElement('canvas');device=soft(canvas,asset,kernel);useGPU=false
  }
  if(!device)fallback()
  return {draw(pose:Float32Array,state:Light,h:number){
    if(useGPU&&gl?.isContextLost())fallback()
    const w=Math.max(300,Math.min(useGPU?2112:1392,Math.round(h*projection.width*(useGPU?1.1:.97)/16)*16))
    if(canvas.width!==w){canvas.width=w;canvas.height=Math.round(w/aspect)}
    device!.render(pose,state)
    return canvas
  },destroy(){device?.destroy();canvas.width=0}}
}
