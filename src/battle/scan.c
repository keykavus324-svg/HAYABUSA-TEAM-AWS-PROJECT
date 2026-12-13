// Raster path for devices with no accelerated GL. Compile as a freestanding
// wasm32 module with exported memory, __heap_base and draw (public/boss/scan.wasm).
typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
typedef struct {short p[4];signed char n[4];u16 uv[2];u8 bone[4],wt[4],mat[4];} Vertex;
typedef struct {float x,y,z,u,v,nx,ny,nz,r,g,b,l,m,h,q;} Projected;
static inline float sat(float k){return k<0?0:k>1?1:k;}
static inline float sq(float a){return a*a;}
static inline float oct(float a){return sq(sq(sq(a)));}
static inline float min(float a,float b){return a<b?a:b;}
static inline float max(float a,float b){return a>b?a:b;}
static inline float invlength(float x,float y,float z){return 1.f/__builtin_sqrtf(.000001f+x*x+y*y+z*z);}
static inline float point(float *p,float x,float y,float z,float nx,float ny,float nz,float s){
  x=p[0]-x;y=p[1]-y+.05f;z=p[2]-z+.076f;
  return (.27f+.73f*sat((nx*x+ny*y+nz*z)*invlength(x,y,z)))/(1.f+s*(x*x+y*y+z*z));
}
static inline u32 pack(float v){return (u32)min(255.f,max(0.f,v/(1.f+max(0.f,v-212.f)*.00212f)));}
static inline u32 lerp(u32 x,u32 y,int k){return (((x&0x00ff00ff)*(256-k)+(y&0x00ff00ff)*k)>>8&0x00ff00ff)|(((x&0xff00)*(256-k)+(y&0xff00)*k)>>8&0xff00);}
static inline u32 sample(u32 *p,int shift,float x,float y){
 int u=(int)x,v=(int)y,k=(int)((x-u)*256),f=(int)((y-v)*256);p+=u+(v<<shift);
 u32 *q=p+(1<<shift);return lerp(lerp(p[0],p[1],k),lerp(q[0],q[1],k),f);
}
static inline void triangles(const Projected* pt,const u16 *index,int faces,u32 *atlas,int w,int h,u32* output,float* z,int shadow){
  for(int j=0;j<faces*3;j+=3){
    const Projected *a=pt+index[j],*b=pt+index[j+1],*c=pt+index[j+2];
    float x=a->x,y=a->y,ab=b->x-x,by=b->y-y,ac=c->x-x,cy=c->y-y,det=ab*cy-by*ac;
    if(det>=-.0005f)continue;
    int lx=(int)max(0,min(x,min(b->x,c->x))+.5f),hx=(int)min(w,max(x,max(b->x,c->x))+.5f);
    int ly=(int)max(0,min(y,min(b->y,c->y))+.5f),hy=(int)min(h,max(y,max(b->y,c->y))+.5f);
    if(lx>=hx||ly>=hy)continue;
    float d=1.f/det,ds=cy*d,dt=-by*d;
    float ratio=shadow?0:__builtin_fabsf(((b->u-a->u)*(c->v-a->v)-(c->u-a->u)*(b->v-a->v))*d);
    int lod=ratio>11.f?2:ratio>3.1f?1:0,step=11-lod;
    float scale=lod==2?.25f:lod==1?.5f:1.f;
    u32* map=shadow?atlas:atlas+(lod==0?0:lod==1?4194304:5242880);
    for(int r=ly;r<hy;r++){
      float rx=lx+.5f-x,ry=r+.5f-y,s=(cy*rx-ac*ry)*d,t=(ab*ry-by*rx)*d;
      int i=r*w+lx;
      for(int col=lx;col<hx;col++,i++,s+=ds,t+=dt){
        float l=1.f-s-t;
        if(s<-.00005f||t<-.00005f||l<-.00005f)continue;
        float dist=a->z*l+b->z*s+c->z*t;
        if(dist<=z[i])continue;
        z[i]=dist;if(shadow)continue;
        float inv=1.f/dist,aa=l*a->z*inv,bb=s*b->z*inv,cc=1-aa-bb;
        #define A(k) (a->k*aa+b->k*bb+c->k*cc)
        float u=A(u)*scale-.5f,v=A(v)*scale-.5f;
        u32 texel=sample(map,step,u,v);
        float red=(texel&255)*A(r)+A(l),green=(texel>>8&255)*A(g)+A(m),blue=(texel>>16&255)*A(b)+A(h);
        output[i]=pack(red)|(pack(green)<<8)|(pack(blue)<<16)|((u32)(255.f*sat(A(q)))<<24);
        #undef A
      }
    }
  }
}
__attribute__((export_name("draw"))) void draw(const Vertex* in,int count,const u16 *idx,int faces,u32 *texture,int w,int h,int sh,const float *pose,float *light,u32 *pixels,float *depth,Projected *pts){
  float focal=light[18],scale=w/light[19],press=light[12],rage=light[13],hit=light[14],flare=light[15],decay=light[16];
  float *shade=(float*)(pts+count);for(int i=0;i<sh*sh;i++)shade[i]=-9.f;
  for(int i=0;i<count;i++){
    const Vertex *v=in+i;Projected *p=pts+i;
    float vx=v->p[0]/32767.f,vy=v->p[1]/32767.f,vz=v->p[2]/32767.f,px=0,py=0,pz=0,nx=0,ny=0,nz=0;
    for(int k=0;k<4;k++){
      if(v->wt[k]==0)continue;
      const float *m=pose+v->bone[k]*12;float weight=v->wt[k]/255.f;
      #define V(c,d,o) c+=(m[o]*vx+m[o+1]*vy+m[o+2]*vz+m[o+3])*weight; d+=(m[o]*v->n[0]+m[o+1]*v->n[1]+m[o+2]*v->n[2])*weight;
      V(px,nx,0) V(py,ny,4) V(pz,nz,8)
      #undef V
    }
    float f=invlength(nx,ny,nz);p->nx=nx*f;p->ny=ny*f;p->nz=nz*f;
    p->u=px;p->v=py;p->r=pz;
    p->x=sh*(.5f+.447f*(px*.768f+pz*.641f));p->y=sh*(.5f-.447f*(.438f*px+.73f*py-.525f*pz));p->z=-.468f*px+.684f*py+.56f*pz;
  }
  triangles(pts,idx,faces,texture,sh,sh,pixels,shade,1);
  for(int i=0;i<count;i++){
    const Vertex *v=in+i;Projected *p=pts+i;
    float x=p->u,y=p->v,z=p->r,nx=p->nx,ny=p->ny,nz=p->nz;
    float ao=v->mat[0]/255.f,rough=v->mat[1]/255.f,metal=v->mat[2]/255.f,fire=v->mat[3]/255.f;
    float bright=sat(-.468f*nx+.684f*ny+.56f*nz),shadow=1;
    int sx=p->x-.5f,sy=p->y-.5f;
    if(sx>=0&&sy>=0&&sx<sh-1&&sy<sh-1){
      const float *q=shade+sy*sh+sx;float bias=p->z+.006f+.009f*(1-bright);
      shadow-=.226f*((q[0]>bias)+(q[1]>bias)+(q[sh]>bias)+(q[sh+1]>bias));
    }
    float inv=1.f/(1.f-z/focal);p->x=w*.5f+x*scale*inv;p->y=h*.5f-y*scale*inv;p->z=inv;
    p->u=v->uv[0]*(2048.f/65535);p->v=v->uv[1]*(2048.f/65535);
    float mid=invlength(x,y,focal-z),view=sat((nz*(focal-z)-nx*x-ny*y)*mid);
    float rim=sq(1-view)*(1-view),b=sq(sat(nx*.67f+ny*.39f-nz*.56f));
    float sky=.5f+.5f*ny,fill=sat(nx*.88f+ny*.3f+nz*.34f);
    float gloss=oct(sat(-.26f*nx+.39f*ny+.884f*nz));gloss=gloss*gloss*(.29f+.71f*gloss)*(1-rough)*shadow;
    float edge=(b*(.258f+rim*.31f)+rim*(.107f+sky*.25f))*(ao+.16f);
    float mouth=point(light+3,x,y,z,nx,ny,nz,57);
    float flareX=press*(mouth*.45f+.35f*(point(light+6,x,y,z,nx,ny,nz,51)+point(light+9,x,y,z,nx,ny,nz,51)))+.086f*rage*sky+.21f*flare;
    float spec=gloss*(.13f+metal*1.07f)+metal*(.046f+.28f*oct(sat(2*ny*view+y*mid)));
    float key=.73f*bright*shadow,occ=.43f+.58f*ao;
    float ember=fire*(.71f+.56f*press+.27f*rage);
    float flash=hit*(.028f+.49f*mouth);
    float band=y+.704f-decay*1.65f+nx*.046f;
    p->q=sat(band/.092f);float glow=sat(1-band/.11f);
    #define L(C,D,K,U,T,HI) p->C=((.38f+sky*U+key*T+.055f*fill+light[K]*(.26f*fill+flareX))*occ+spec);p->D=255*(gloss*.039f+light[K]*(flareX*.42f+glow+edge*(.68f+.47f*rage)+ember)+.275f*(edge+ember)+HI*flash);
    L(r,l,0,.34f,1.04f,1.f) L(g,m,1,.45f,.962f,.67f) L(b,h,2,.54f,.92f,.4f)
    #undef L
  }
  for(int i=0;i<w*h;i++){depth[i]=0;pixels[i]=0;}
  triangles(pts,idx,faces,texture,w,h,pixels,depth,0);
}
