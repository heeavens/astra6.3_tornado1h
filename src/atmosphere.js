import * as T from 'three'
import {rng,clamp,sin,cos,max,smooth,mix,PI} from './math.js'
import {height} from './map.js'
import {vec} from './geometry.js'

// A periodic 3D fractal field. The independent channels separate the large
// rolling billows from the irregular edges sampled by both volume integrators.
function volumeNoise(){
 const n=128,vox=n*n*n,data=new Uint8Array(vox*4),values=new Float32Array(vox),random=rng(7744)
 function octave(size,weight){
  const grid=Float32Array.from({length:size**3},()=>random()-.5)
  const base=new Uint16Array(n),off=new Float32Array(n)
  for(let i=0;i<n;i++){let p=i*size/n,b=Math.floor(p),f=p-b;base[i]=b;off[i]=f*f*(3-2*f)}
  for(let z=0,j=0;z<n;z++){
   const z0=base[z]*size*size,z1=((base[z]+1)%size)*size*size
   for(let y=0;y<n;y++){
    let y0=base[y]*size,y1=((base[y]+1)%size)*size
    const a=z0+y0,b=z0+y1,c=z1+y0,d=z1+y1
    for(let x=0;x<n;x++,j++){
     const x0=base[x],x1=(x0+1)%size
     const A=mix(grid[a+x0],grid[a+x1],off[x]),B=mix(grid[b+x0],grid[b+x1],off[x])
     const C=mix(grid[c+x0],grid[c+x1],off[x]),D=mix(grid[d+x0],grid[d+x1],off[x])
     values[j]+=mix(mix(A,B,off[y]),mix(C,D,off[y]),off[z])*weight
    }
   }
  }
 }
 octave(8,1)
 for(let i=0;i<vox;i++)data[i*4+1]=(values[i]+.5)*255
 octave(16,.53);octave(32,.28);octave(64,.147);octave(128,.073)
 for(let i=0;i<vox;i++){
  data[i*4]=clamp(.5+values[i]*.72)*255
  data[i*4+2]=random()*255;data[i*4+3]=255
 }
 const tex=new T.Data3DTexture(data,n,n,n)
 tex.format=T.RGBAFormat;tex.type=T.UnsignedByteType
 tex.minFilter=T.LinearFilter;tex.magFilter=T.LinearFilter
 tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping
 tex.needsUpdate=true
 return tex
}

const vertex=`
varying vec2 vUv;
varying vec3 vRay;
uniform mat3 camRotation;
uniform vec2 dirScale;
void main(){
 vUv=uv;
 vRay=camRotation*vec3(position.xy*dirScale,-1.);
 gl_Position=vec4(position.xy,0.,1.);
}`
const common=`
precision highp sampler3D;
varying vec2 vUv;
varying vec3 vRay;
uniform sampler3D cloudNoise;
uniform vec3 eye,stormPos,toSun,boltPos;
uniform float time,cover,drop,radius,power,flash,light,rain,redness,stormDist;
uniform int kind,quality;
const float PI=3.14159265;
float sat(float n){return clamp(n,0.,1.);}
float sq(float n){return n*n;}
float rand(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
mat2 rot(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
float noise(vec3 p){return texture(cloudNoise,p).r;}
vec3 horizonColor(vec3 d){
 float face=sat(dot(normalize(d.xz),normalize(toSun.xz))*.5+.5);
 float glow=pow(face,6.);
 vec3 horizon=mix(vec3(.81,.878,.921),vec3(1.,.854,.674),glow*.91+redness*.08);
 horizon=mix(horizon,mix(vec3(.626,.689,.72),vec3(1.09,.779,.538),glow),cover);
 horizon=mix(horizon,mix(vec3(.539,.516,.586),vec3(1.336,.696,.281),glow),redness);
 return mix(vec3(.139,.192,.25)+glow*vec3(.11,.094,.084),horizon,light);
}
vec3 skyColor(vec3 d){
 float sun=sat(dot(d,toSun)),sunlight=pow(sun,5.);
 float y=max(0.,d.y);
 vec3 hz=horizonColor(d);
 vec3 zenith=mix(vec3(.073,.283,.492),vec3(.072,.144,.22),cover*.83+redness*.165);
 zenith=mix(vec3(.015,.031,.065),zenith,light);
 vec3 color=mix(zenith,hz,exp(-y*(3.25+cover*3.)));
 color+=vec3(.94,.77,.555)*(sunlight*.19+pow(sun,88.)*.41+pow(sun,1300.)*.6+smoothstep(.99991,.99998,sun)*1.6)*light;
 if(light<.5){
  float stars=pow(rand(floor(d.xz*1545.)),180.);
  color+=stars*smoothstep(.03,.44,y)*(1.-light*2.)*.61;
  color+=vec3(.7,.82,.97)*(pow(sun,195.)*.28+smoothstep(.99987,.99996,sun));
 }
 return color;
}
`

const skyShader=common+`
// Fields use kilometres for cloud positions. The tapered wall lowers under
// the mesocyclone. Horizontal rotation varies with both height and radius.
float cloudDensity(vec3 p,out float h,out float core,out float under){
 vec3 r=p-stormPos*.001;
 float d=length(r.xz);
 core=cover*exp(-d*d*.16);
 float slope=1.-exp(-d*d*1.52);
 float shelf=sin(12.*d-.23*time+1.6*sin(p.z*2.7))*.044*core;
 float feeder=noise(vec3(r.xz*.147,r.y*.36+time*.009))-.5;
 shelf+=core*(.187*feeder-.061*exp(-sq((d-.84)*4.3)));
 float base=1.115-cover*.183-core*(.554-.211*slope)+shelf;
 float cloudTop=2.31+.47*core;
 vec3 q=p;
 float turn=core*(1.12*exp(-d*1.5)-.55*r.y+.31*sin(.14*time-d*1.5))+.041*time;
 q.xz=rot(turn)*r.xz;
 q.y+=.074*sin(5.*q.x-3.*q.z+time*.1)*core;
 vec3 shear=vec3(-time*.0035,-time*.00066,time*.00052);
 vec3 shape=p*vec3(.156,.234,.155)+shear;
 vec2 broad=texture(cloudNoise,shape).rg;
 float rolling=noise(q*vec3(.259,.414,.259)+vec3(0.,-.003*time,.28))-.5;
 float detail=noise((p+vec3(38.,12.,33.))*vec3(.681,.983,.67)+shear*4.8)-.5;
 float field=(broad.r-.49)*.8+(broad.g-.47)*.43+rolling*(.24+.32*core)+detail*.22;
 h=p.y-base;
 under=1.-smoothstep(-.13,.53,h);
 float y=smoothstep(-.14,.28,h+.42*field)*smoothstep(-.1,.4,cloudTop-p.y+.25*field);
 float mass=field-.208+.38*cover+.448*core;
 float body=mass-(1.-y)*1.58;
 return (smoothstep(-.11,.16,body)*.43+max(body,0.)*.83);
}
vec3 clouds(vec3 ro,vec3 rd,vec3 clear,out float opacity){
 opacity=0.;
 if(rd.y<.006 && ro.y<.21)return clear;
 float beg=max(0.,(.19-ro.y)/max(.001,rd.y));
 float end=min(17.,(3.1-ro.y)/max(.001,rd.y));
 if(rd.y<=0.){beg=0.;end=min(17.,(.09-ro.y)/min(-.001,rd.y));}
 if(beg>=end||end<0.)return clear;
 float jitter=rand(gl_FragCoord.xy)*.77;
 vec3 col=vec3(0.);
 float trans=1.,t=beg;
 float glare=pow(sat(dot(toSun,rd)),7.);
 float steps=quality==0?21.:quality==1?33.:46.;
 float hi=min(1.,rd.y*2.);
 vec3 sunTint=mix(vec3(1.,.916,.78),vec3(1.,.632,.36),redness);
 vec3 fog=horizonColor(rd);
 for(int i=0;i<52;i++){
  if(t>end||trans<.014||float(i)>=steps)break;
  float stride=min((end-beg)*.19,((end-beg)*.287+(t-beg)*2.22)/steps);
  vec3 p=ro+rd*(t+jitter*stride);
  float h,core,under;
  float density=cloudDensity(p,h,core,under);
  if(density>.001){
   float h1,c1,u1;
   float occlusion=cloudDensity(p+toSun*.134+vec3(0.,.044,0.),h1,c1,u1);
   float illum=sat((density-occlusion)*1.08+.39-occlusion*.26);
   float silver=pow(1.-sat(occlusion*1.56),3.);
   vec3 base=mix(vec3(.608,.693,.764),vec3(.164,.236,.297),sat(.76*cover+.42*core));
   base*=1.-under*(.26+.16*core);
   base*=mix(.75,1.27,sat(h+.13));
   base+=vec3(.116,.139,.149)*sat(1.-density)*(.7+.3*cover);
   vec3 lit=base+sunTint*(illum*(.51-.22*cover)+silver*(.127+.57*glare))*(1.-core*.68);
   lit=mix(vec3(.052,.073,.12)+lit*.098,lit,light);
   lit+=flash*vec3(.66,.756,1.024)*exp(-length(p-boltPos*.001)*1.63);
   lit=mix(lit,fog,1.-exp(-t*(.047+.038*rain)));
   float alpha=1.-exp(-density*stride*(7.+5.*cover));
   col+=lit*alpha*trans;
   trans*=1.-alpha;
  }
  t+=stride;
 }
 opacity=1.-trans;
 return col+clear*trans;
}
void main(){
 vec3 rd=normalize(vRay);
 vec3 col=skyColor(rd);
 vec3 ro=eye*.001;
 float opacity;
 col=clouds(ro,rd,col,opacity);
 vec3 rel=(stormPos-eye)*.001;
 float r=length(rel.xz);
 float f=sat(dot(normalize(rel.xz),normalize(rd.xz)));
 float k=rd.y*r/max(.001,length(rd.xz));
 // Uneven rain curtains on the rear flank.
 if(cover>.04&&rd.y<.77){
  vec3 rainp=ro+rd*max(.3,r+1.04);
  vec2 zone=rainp.xz-stormPos.xz*.001-vec2(.883,-.911);
  float streak=.49+noise(vec3(rainp.xz*.5+rd.y*.047-time*.005,.5))+.241*(noise(vec3(rainp.xz*4.43+rd.y*.252-time*.04,.3))-.5);
  float fall=cover*streak*exp(-dot(zone,zone)*.429)*smoothstep(.97,.23,k);
  col=mix(col,vec3(.274,.341,.405)*(.45+.55*light),sat(fall)*.665);
 }
 col+=flash*vec3(.15,.16,.23)*pow(sat(dot(rd,normalize(boltPos-eye))),25.);
 gl_FragColor=vec4(col,opacity);
}`

const finalShader=common+`
uniform sampler2D groundTex,depthTex,skyTex;
uniform vec2 planes,resolution;
uniform float water,damage,exposure,glass,streakAngle,wind,blur,wetGlass;
uniform float wipe;
uniform vec2 boltUV;
float distanceAt(vec2 uv){
 float z=texture2D(depthTex,uv).r;
 return planes.x*planes.y/(planes.y-z*(planes.y-planes.x))*length(vRay);
}
vec3 fogColor(vec3 d){
 vec3 color=horizonColor(d);
 return mix(color,vec3(.445,.502,.536)*(.33+.67*light),cover*.37+rain*.34)+vec3(flash*.092);
}
vec2 axis(float h){
 float rope=kind==0?1.:0.;
 float phase=time*.24;
 float curve=sin(h*4.87-phase)*h*(26.+rope*66.)+sin(h*10.4+phase)*h*(9.+rope*34.);
 return vec2(59.*h+curve,-31.*h+sin(h*6.66+phase)*h*(47.+rope*47.))*(1.-smoothstep(.7,1.18,h)*.632);
}
float profile(float h){
 float foot=radius;
 if(kind==0)foot*=.63+.274*sin(h*10.1+time*.53);
 if(kind==1)foot*=.69+1.39*h;
 if(kind==2)foot*=1.04-.19*sin(h*PI);
 if(kind==3)foot*=.97+.39*h;
 float shoulder=(kind==0?82.:kind==3?153.:126.)*h*h*h;
 return max(8.,foot+shoulder+350.*pow(h,6.)+radius*.225*exp(-h*12.));
}
vec3 funnel(vec3 color,vec3 rd,float depth){
 vec3 ro=eye-stormPos;
 float top=522.;
 float low=top*(1.-drop)*.841-19.;
 float outer=radius*1.72+422.;
 float xy=max(.00001,dot(rd.xz,rd.xz));
 float a=dot(ro.xz,rd.xz);
 float disc=a*a-xy*(dot(ro.xz,ro.xz)-outer*outer);
 if(disc<0.)return color;
 float root=sqrt(disc);
 float t=max(0.,(-a-root)/xy);
 float end=min(depth,(-a+root)/xy);
 if(abs(rd.y)>.00001){
  float t1=(low-ro.y)/rd.y,t2=(top-ro.y)/rd.y;
  t=max(t,min(t1,t2));end=min(end,max(t1,t2));
 }
 if(end<=t)return color;
 float start=t,trans=1.,jitter=rand(gl_FragCoord.xy+34.5);
 float lean=kind==0?1.06:.71;
 vec3 sum=vec3(0.);
 float limit=quality==0?22.:quality==1?34.:48.;
 for(int i=0;i<52;i++){
  if(t>end||trans<.023||float(i)>limit)break;
  vec3 p=ro+rd*t;
  float h=sat(p.y/top);
  vec2 rel=p.xz-axis(h);
  float rad=profile(h);
  float dist=length(rel);
  float dust=exp(-max(0.,p.y)*.023)*smoothstep(.921,1.,drop);
  float reach=rad*(1.42+.74*dust)+dust*85.;
  float stride=max(max((end-start)/limit*.44,rad*(quality==2?.075:.112)),(dist-reach)*.54);
  stride=min(stride+1.,end-t+.005);
  if(dist<reach*1.18){
   p=ro+rd*(t+stride*jitter);
   h=sat(p.y/top);
   rel=p.xz-axis(h);
   dist=length(rel);
   rad=profile(h);
   float norm=dist/rad;
   // The condensing tip tapers during touchdown and the rope-out.
   float tip=smoothstep(low-3.,low+103.,p.y);
   float solid=smoothstep(.929,.999,drop);
   norm/=mix(.116+.884*tip,1.,solid);
   float fadeIn=mix(smoothstep(low-2.,low+44.,p.y),1.,solid);
   float tw=time*(kind==0?.764:kind==3?.231:.454)
      -h*(5.07+1.32*sin(h*4.+time*.17))+norm*.58;
   tw+=.26*sin(h*7.7-time*.65);
   vec2 local=rot(tw)*rel/(rad*.51+38.);
   vec3 q=vec3(local.x,p.y*.015-time*.34,local.y);
   float n1=noise(q*vec3(.117,.109,.117));
   float n2=noise(q*vec3(.339,.312,.339)+vec3(.11,.47,.121)+n1*.163);
   float n3=noise(q*vec3(.989,.893,.941)+vec3(.68,-time*.027,.5));
   float edge=(n1-.5)*.641+(n2-.5)*.419+(n3-.5)*.201;
   float cutoff=1.+edge+.052*sin(p.y*.089-time*1.4);
   float shell=1.-smoothstep(cutoff-.211,cutoff+.147,norm);
   float vapor=smoothstep(.35,.76,n1*.53+n2*.47)*smoothstep(1.48,.93,norm);
   float funnel=(shell+.53*vapor)*fadeIn;
   float plume=dust*smoothstep(rad*2.25+65.,rad*.79,dist)*smoothstep(.187,.752,n1*.48+n2*.32+n3*.2)*1.84;
   float density=(funnel+plume*1.1)*(1.-smoothstep(.69,.989,h));
   if(density>.001){
    vec2 nr=normalize(rel+vec2(.01));
    float face=dot(nr,normalize(toSun.xz));
    float lambert=sat(.36+face*.48+edge*.72+.64*(n3-.5));
    float rim=sat(1.-abs(dot(nr,rd.xz)));
    float high=smoothstep(.41,1.,h);
    vec3 base=mix(vec3(.068,.091,.108),vec3(.14,.186,.219),high);
    base+=vec3(.164,.161,.147)*(n1+n2-.77);
    vec3 warm=mix(vec3(.82,.808,.749),vec3(.98,.61,.318),redness);
    base+=warm*(lambert*.408+rim*.155)*(.32+.68*sat(norm))*(1.-high*.59);
    base=mix(base,vec3(.24,.182,.118)+vec3(n1*.147+lambert*.272),sat(plume)*.91);
    base*=.265+.735*light;
    base+=flash*vec3(.149,.175,.217)*(1.+face*.43);
    base=mix(base,fogColor(rd),1.-exp(-t*(.000066+.000101*rain)));
    float alpha=1.-exp(-density*stride*4.7/max(22.,rad));
    sum+=base*alpha*trans;trans*=1.-alpha;
   }
  }
  t+=stride;
 }
 // Rim scattering from the bright slot beneath the cloud base.
 vec3 back=color;
 float depthFall=smoothstep(start+6.,start+620.,depth);
 float sideGlow=pow(sat(dot(normalize(-ro.xz),rd.xz)),9.)*smoothstep(0.,320.,root)*smoothstep(.2,.6,drop)*smoothstep(0.,310.,-a);
 back+=vec3(.159,.102,.056)*sideGlow*sat(1.-rd.y*3.2)*light*depthFall;
 return mix(color,sum+trans*back,smoothstep(.02,.35,drop));
}
vec2 rainDrops(vec2 uv,float size,float speed){
 vec2 q=uv*vec2(resolution.x/resolution.y,1.)*size;
 q.x+=q.y*streakAngle*.031;
 q.y+=time*speed;
 vec2 id=floor(q);float hash=rand(id);
 vec2 p=fract(q)-.5;
 p.x+=.28*sin(hash*23.);p.y+=.21*cos(hash*73.);
 p.y*=.77;
 float r=length(p);
 return p*(1.-smoothstep(.028,.161,r))*(.4+hash)*smoothstep(.73,.97,hash);
}
float shower(vec2 uv,float freq,float speed){
 vec2 p=uv*vec2(resolution.x/resolution.y,1.);
 p.x+=p.y*streakAngle;
 p*=vec2(freq,freq*.067);
 float x=floor(p.x);
 p.y+=time*speed*(.7+rand(vec2(x,21.))*.65);
 float a=rand(floor(p));
 p=fract(p);
 return smoothstep(.72,1.,a)*smoothstep(.0,.44,p.y)*smoothstep(1.,.51,p.y)*(1.-smoothstep(.01,.315,abs(p.x-.5)));
}
vec3 gammaSRGB(vec3 c){
 return max(vec3(0.),1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055);
}
void main(){
 vec3 rd=normalize(vRay);
 vec2 uv=vUv,drip=vec2(0.);
 float drops=0.;
 if(rain>.015&&wetGlass>.001){
  float mask=1.;
  if(glass>.5&&wipe>0.){
   vec2 v=(uv-vec2(.325,.176))*vec2(resolution.x/resolution.y,1.);
   vec2 w=(uv-vec2(.755,.176))*vec2(resolution.x/resolution.y,1.);
   mask=.12+.88*smoothstep(.58,.68,min(length(v),length(w)));
  }
  drip=(rainDrops(uv,12.,.49)+rainDrops(uv*1.31+vec2(.26,.17),24.,.25))*wetGlass*mask;
  drops=length(drip)*.78*rain;uv+=drip*.074*rain;
 }
 float depth=distanceAt(uv);
 float z=texture2D(depthTex,uv).r;
 vec3 c;
 vec4 skySample=texture2D(skyTex,uv);
 if(z>=.99999997){
  vec2 q=vec2(1.33)/resolution;
  c=texture2D(skyTex,uv).rgb*.25;
  c+=.1875*(texture2D(skyTex,uv+q).rgb+texture2D(skyTex,uv-q).rgb+texture2D(skyTex,uv+vec2(q.x,-q.y)).rgb+texture2D(skyTex,uv+vec2(-q.x,q.y)).rgb);
 }else{
  c=gammaSRGB(texture2D(groundTex,uv).rgb*exposure);
  float haze=.000259+cover*.000113+rain*.000373;
  float fog=1.-exp(-max(0.,depth-7.)*haze);
  fog=mix(fog,1.,smoothstep(4100.,7100.,depth));
  vec3 world=eye+depth*rd;
  float midair=smoothstep(16.,170.,eye.y);
  vec3 mist=mix(fogColor(rd),skySample.rgb,midair*smoothstep(830.,3950.,depth));
  if(depth>14.){
   float shadow=exp(-sq(length(world.xz-stormPos.xz)*.00146));
   float cloudSample=noise(vec3(world.xz*.000287-time*.0018,.84));
   float lightPatch=smoothstep(.245,.78,cloudSample);
   c*=mix(1.,.693+.317*lightPatch-.163*shadow,cover*light*smoothstep(14.,100.,depth));
   c+=vec3(.093,.047,.01)*lightPatch*redness*smoothstep(125.,1150.,depth);
  }
  c=mix(c,mist,fog);
 }
 if(drop>.002)c=funnel(c,rd,depth);
 // A high drone may be level with, or inside, the rotating cloud base.
 if(eye.y>235.){
  float inCloud=smoothstep(235.,641.,eye.y)*skySample.a;
  float path=min(depth,length(eye-stormPos));
  c=mix(c,skySample.rgb,smoothstep(23.,700.,path)*inCloud*.965);
 }
 if(rain>.015){
  float streak=shower(vUv,373.,26.)+.6*shower(vUv+vec2(.73,.0),239.,18.);
  c+=vec3(.536,.677,.748)*streak*rain*(.133+.18*light)*smoothstep(.3,4.,depth);
  c+=drops;
 }
 // Shoulder rolloff and a restrained split tone.
 c=max(vec3(.001),(c-.392)*1.084+.39);
 c+=vec3(-.018,.001,.012)*smoothstep(.42,.04,c.g);
 c+=vec3(.023,.007,-.009)*smoothstep(.52,.98,c.r);
 c=mix(c,vec3(1.)-.18*exp(-(c-.82)*5.555),step(.82,c));
 vec2 q=(vUv-.5)*2.;
 float vign=smoothstep(.18,1.72,dot(q,q));
 c*=1.-.221*vign;
 c+=vec3(.43,.025,.013)*damage*vign;
 c+=(rand(gl_FragCoord.xy)-.5)*.014;
 gl_FragColor=vec4(c,1.);
}`

export class Atmosphere{
 constructor(renderer){
  this.renderer=renderer
  const uniform={cloudNoise:volumeNoise(),camRotation:new T.Matrix3(),dirScale:new T.Vector2(),eye:vec(),stormPos:vec(),toSun:vec(),boltPos:vec(),time:0,cover:0,drop:0,radius:50,power:0,flash:0,light:1,rain:0,redness:0,stormDist:1000,kind:1,quality:2,groundTex:null,depthTex:null,skyTex:null,planes:new T.Vector2(),resolution:new T.Vector2(),water:0,damage:0,exposure:1,glass:0,streakAngle:0,wind:0,blur:0,wetGlass:0,wipe:0}
  const u=this.uniforms={}
  for(let key in uniform)u[key]={value:uniform[key]}
  const pass=fragmentShader=>{
   const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({vertexShader:vertex,fragmentShader,uniforms:u,depthTest:false,depthWrite:false}))
   quad.frustumCulled=false;return quad
  }
  this.skyPass=pass(skyShader);this.postPass=pass(finalShader)
  this.flatCamera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  this.sky=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:T.HalfFloatType})
  this.ground=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType})
  this.ground.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
  u.skyTex.value=this.sky.texture;u.groundTex.value=this.ground.texture;u.depthTex.value=this.ground.depthTexture
 }
 resize(w,h,q){
  const u=this.uniforms
  u.quality.value=q
  this.ground.samples=q===2?4:q===1?2:0
  this.ground.setSize(w,h)
  const scale=[.335,.49,.665][q]
  this.sky.setSize(Math.ceil(w*scale),Math.ceil(h*scale))
  u.resolution.value.set(w,h)
 }
 // The rear-view feed reuses the atmosphere shaders and volume noise but
 // has its own tiny depth buffer. There is no recursive mirror rendering.
 rearView(scene,car,g,light,options){
  if(this.lastRear!=null && this.lastRear<=g.time&&g.time-this.lastRear<([.125,.079,.053][options.quality])&&car.cabin.mirror.value)return
  this.lastRear=g.time
  if(!this.rear){
   const ground=new T.WebGLRenderTarget(384,112,{type:T.HalfFloatType})
   ground.depthTexture=new T.DepthTexture(384,112,T.UnsignedIntType)
   this.rear={
    camera:new T.PerspectiveCamera(26,384/112,.21,6800),ground,
    sky:new T.WebGLRenderTarget(192,56,{type:T.HalfFloatType,depthBuffer:false}),
    output:new T.WebGLRenderTarget(384,112,{depthBuffer:false})
   }
  }
  const {camera,output}=this.rear
  camera.position.set(0,car.spec.roof-.206,car.spec.rear-.14).applyMatrix4(car.body.matrixWorld)
  car.body.getWorldQuaternion(camera.quaternion)
  camera.rotateY(PI);camera.rotateX(-.048)
  const auto=this.renderer.shadowMap.autoUpdate
  this.renderer.shadowMap.autoUpdate=false
  car.interior.visible=false
  try{
   this.render(scene,camera,g,light,{drone:true},options,this.rear)
   car.cabin.mirror.value=output.texture
  }finally{
   car.interior.visible=true
   this.renderer.shadowMap.autoUpdate=auto
  }
 }
 render(scene,camera,session,light,cam,options,rear=null){
  const renderer=this.renderer,u=this.uniforms,s=session.storm
  camera.updateMatrixWorld()
  u.eye.value.copy(camera.position)
  u.camRotation.value.setFromMatrix4(camera.matrixWorld)
  u.dirScale.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5])
  u.planes.value.set(camera.near,camera.far)
  u.time.value=session.time;u.stormPos.value.set(s.x,height(s.x,s.z),s.z)
  u.cover.value=s.cover;u.drop.value=s.drop;u.radius.value=s.radius;u.kind.value=s.kind
  u.stormDist.value=session.wind.d;u.power.value=s.strength
  u.toSun.value.copy(light.dir)
  u.light.value=light.sun;u.redness.value=light.red;u.flash.value=light.flash
  u.boltPos.value.copy(light.boltPos)
  u.rain.value=session.rain;u.water.value=session.wet
  u.streakAngle.value=clamp((session.wind.x*camera.matrixWorld.elements[0]+session.wind.z*camera.matrixWorld.elements[2])*.019,-.95,.95)
  u.wind.value=session.wind.v
  u.damage.value=cam.drone||cam.probe?0:max(.7*session.p.impact,.47*smooth(38,0,session.p.hp))
  u.glass.value=cam.first?1:0;u.wetGlass.value=cam.first?1:.54
  u.wipe.value=options.autoWiper?1:0
  const {sky,ground}=rear||this
  u.skyTex.value=sky.texture;u.groundTex.value=ground.texture;u.depthTex.value=ground.depthTexture
  u.quality.value=rear?0:options.quality
  u.resolution.value.set(ground.width,ground.height)
  if(rear)u.wetGlass.value=0
  renderer.setRenderTarget(sky);renderer.render(this.skyPass,this.flatCamera)
  renderer.setRenderTarget(ground);renderer.render(scene,camera)
  renderer.setRenderTarget(rear?.output||null);renderer.render(this.postPass,this.flatCamera)
 }
}
export function updateLight(light,session,options,eye){
 const {hour,storm:s,rain}=session
 const altitude=sin((hour-6)*PI/14)
 light.sun=smooth(-.23,.27,altitude)
 light.red=smooth(.74,.055,altitude)*light.sun
 const dir=light.dir.set(-.42+.2*cos(hour*.54),max(.055,altitude*.84),-.977).normalize()
 if(hour<12)dir.x*=-1
 const flash=light.flash=options.flashes?(session.flash>.76?session.flash:session.flash>.68?.07:session.flash**2*1.1):0
 const overcast=s.cover*.86+rain*.14
 const key=light.key,fill=light.fill
 key.color.setRGB(1.,.927-.33*light.red,.791-.444*light.red)
 key.intensity=(2.76-.61*light.red)*light.sun*(1.-.84*overcast)+flash*2.7
 fill.color.setRGB(.723,.852,1)
 fill.groundColor.setRGB(.438,.357,.248)
 fill.intensity=.126+light.sun*(1.71-.654*overcast)+flash*2.9
 const x=eye.x,z=eye.z,y=eye.y
 key.position.set(x+dir.x*129,y+max(.38,dir.y)*129,z+dir.z*129)
 key.target.position.set(x,y-2,z)
 key.target.updateMatrixWorld()
}

