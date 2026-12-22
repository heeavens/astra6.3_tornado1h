import * as T from 'three'
import {Solid,group,glow,sign,mesh,label,canvasTexture,vec} from './geometry.js'
import {TAU,PI,sin,cos,clamp,mix,round} from './math.js'
import {height} from './map.js'


const rubber=0x1b1d1e,black=0x101419,edge=0x343d44,alum=0xc0c6c6,iron=0x596066,amber=0xff7315,white=0xe6e1d7,red=0xe32115,glass=0x213341
const sides=[-1,1]
const specs=[
 {color:0x303a42,front:-2.36,rear:2.43,width:1.04,roof:2.04,r:.445,axles:[-1.54,1.53],dash:0},
 {color:0xc94816,front:-2.82,rear:2.85,width:1.08,roof:2.1,r:.49,axles:[-1.81,1.87],dash:-.18},
 {color:0x166da4,front:-4.38,rear:4.34,width:1.2,roof:3.06,r:.55,axles:[-3.18,1.98,3.28],dash:-1.6},
 {color:0x515657,front:-3.04,rear:3.09,width:1.25,roof:2.21,r:.45,axles:[-1.92,1.42,2.38],dash:0}
]
function wheel(r,width,heavy){
 const m=new Solid(),rim=heavy?0xc2c3bd:0x43484a
 const cy=(c,x,rad,len)=>m.cyl(c,x,0,0,rad,len,32,0,0,PI/2)
 cy(rubber,0,r*.98,width*.84);cy(0x17191a,0,r*.92,width*.98)
 for(const s of sides){
  cy(0x262525,width*.46*s,r*.83,width*.1);cy(rubber,width*.51*s,r*.76,.016)
  cy(rim,width*.52*s,r*.576,.025);cy(black,width*.54*s,r*.5,.02)
  cy(iron,width*.57*s,r*.245,.035);cy(black,width*.6*s,r*.146,.035)
  for(let j=0;j<8;j++){
    const a=TAU*j/8
    m.box(rim,width*.55*s,r*.36*cos(a),r*.36*sin(a),.024,r*.33,r*.101,a)
    m.cyl(alum,width*.64*s,r*.20*cos(a),r*.2*sin(a),.016,.028,6,0,0,PI/2)
    m.box(0x393a38,width*.527*s,r*.687*cos(a),r*.687*sin(a),.01,.016,.034,a)
  }
 }
 for(let j=0;j<38;j++){
  const a=TAU*j/38
  m.box(0x282929,0,r*.975*cos(a),r*.975*sin(a),width*.91,.04,r*.105,a,j%2?.13:-.13)
 }
 return new T.Mesh(m.geometry(),new T.MeshStandardMaterial({vertexColors:true,metalness:.18,roughness:.7}))
}
export function equipment(S,x,y,z,scale=1){
 const box=(c,xx,yy,zz,w,h,d)=>S.box(c,x+xx*scale,y+yy*scale,z+zz*scale,w*scale,h*scale,d*scale)
 box(black,0,0,0,.82,.39,.61);box(0x555844,0,.02,0,.8,.345,.63)
 box(0x71755a,0,.19,0,.85,.07,.66)
 for(let s of sides){
  box(black,.3*s,.05,0,.057,.36,.68)
  box(alum,.3*s,.08,.352,.062,.1,.016)
 }
}
function insignia(kind){
 return canvasTexture(768,256,(c,w,h)=>{
  const letters=['SCOUT','OUTRIDER','DOPPLER','TITAN'][kind]
  c.fillStyle='#11191e';c.fillRect(0,0,w,h)
  c.fillStyle=kind===2?'#4daff7':'#ff922d'
  c.fillRect(0,0,13,h)
  for(let i=0;i<5;i++){
   c.beginPath()
   c.moveTo(40+i*18,53+i*31);c.lineTo(204-i*12,53+i*31)
   c.lineTo(171-i*9,75+i*31);c.lineTo(54+i*18,75+i*31);c.fill()
  }
  c.save();c.transform(1,0,-.17,1,30,0)
  c.fillStyle='#ecf2e9';c.font='900 110px Arial';c.fillText(letters,211,149,kind===3?306:409)
  c.fillStyle=kind===2?'#4daff7':'#ff922d'
  c.font='900 111px Arial';c.fillText(['01','X','6','II'][kind],kind===3?541:630,149,110)
  c.restore()
  c.font='bold 30px Arial'
  c.fillStyle='#f4eee8';c.fillText('S T O R M   R E S E A R C H',222,204,503)
 })
}
function patina(m){
 if(!m)return
 // Fine scuffs at the sills and road spray behind the wheel arches.
 m.material.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 panelPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npanelPos=position;')
  shader.fragmentShader='varying vec3 panelPos;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 panelUV=vec2(panelPos.x+panelPos.z,panelPos.y);
   float fading=1.-smoothstep(.007,.063,length(fwidth(panelUV)));
   float grit=fract(52.982*fract(dot(floor(panelUV*168.),vec2(.06711,.005837))));
   float dirt=fract(52.982*fract(dot(floor(panelUV*vec2(48.,75.)),vec2(.06711,.005837))));
   float mud=(1.-smoothstep(.437,1.169,panelUV.y+.11*sin(8.7*panelUV.x)+.31*(dirt-.5)));
   diffuseColor.rgb*=1.+fading*((grit-.5)*.167+.1*(dirt-.5));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.169,.117,.072),mud*(.125+.44*grit*grit)*fading);
  `)
 }
}
export function createCar(model){
 const root=group(),body=group(root),outside=group(body),skirt=group(body),interior=group(body)
 const pickup=model===1,dow=model===2,titan=model===3,suv=model===0
 const {r,width:w,axles,color:paint,front:f,rear:b,roof:h,dash}=specs[model]
 const S=new Solid(),P=new Solid(),G=new Solid(),A=new Solid(),guards=new Solid(),Ta=new Solid(),Head=new Solid(),Bar=new Solid()
 const wheels=[],lamps=[],brakes=[],beacons=[]
 const headlightMat=new T.MeshBasicMaterial({color:0xffffe6})
 const tailMat=new T.MeshBasicMaterial({color:0xff2e13})
 const spin=group(outside)
 const baseH=dow?1.98:titan?1.48:1.36
 const track=w-(titan?.249:.135)
 S.box(black,0,r+.01,(f+b)/2,w*1.52,.32,b-f-.28)
 for(let z of axles){
  S.cyl(iron,0,r,z,.1,track*2,10,0,0,PI/2);S.oval(black,0,r,z,.28,.2,.24,1)
  for(const s of sides){
   const pivot=group(root,s*track,r,z)
   const wh=wheel(r,dow?.4:.34,dow);wh.castShadow=true;wh.receiveShadow=true;pivot.add(wh)
   wheels.push({pivot,wh,front:z===axles[0]})
   if(!titan){
    const y=dow&&z>0?.97:r+.02
    S.cyl(black,s*(w-.036),r,z,r+.045,.115,28,0,0,PI/2)
    if(dow&&z>0){S.box(rubber,s*(w-.17),.61,z+.62,.45,.86,.06);continue}
    for(let i=0;i<16;i++){
     const a=(i-8)*.205
     S.box(0x22262b,s*(w-.018),y+(r+.07)*cos(a),z+(r+.07)*sin(a),.2,.1,.129,a)
    }
    S.box(black,s*(w-.126),.43,z+r+.11,.26,.38,.035)
   }
  }
 }
 if(!titan){
  const nose=dow?-2.68:pickup?-1.31:-1.19
  const stop=dow?-.36:pickup?.96:2.34
  const cabinStart=nose+(dow?.32:.6)
  const cabinEnd=stop-(suv?.24:.12)
  const belt=baseH-.025
  const topW=w-(dow?.065:.163)
  P.bevel(paint,0,(.59+baseH)/2,(f+stop)*.5,w*1.94,baseH-.59,stop-f,.09)
  P.hull(paint,[[f+.024,w*.89,baseH-.2,baseH-.035,w*.84],[nose,w*.91,baseH-.2,baseH+.055,w*.86]])
  P.bevel(paint,0,baseH+.024,(f+nose)*.5+.13,w*1.31,.074,nose-f-.23,.036,-.034)
  S.box(black,0,baseH-.04,(nose+stop)*.5,w*1.92,.1,stop-nose)
  G.hull(glass,[[nose,w*.93,belt,belt+.012,w*.93],[cabinStart,w*.93,belt,h-.075,topW],[cabinEnd,w*.93,belt,h-.075,topW],[stop,w*.93,belt,belt+.07,w*.93]])
  P.bevel(paint,0,h-.049,(cabinStart+cabinEnd)*.5,topW*2+.14,.148,cabinEnd-cabinStart+.21,.066)
  for(let s of sides){
   S.beam(black,[s*.937*w,belt,nose],[s*topW,h-.047,cabinStart],.067)
   P.beam(paint,[s*.955*w,belt,nose],[s*(topW+.04),h-.05,cabinStart],.047)
   P.beam(paint,[s*.935*w,belt,stop],[s*topW,h-.076,cabinEnd],.105)
   const mid=dow?-1.32:pickup?-.01:.44
   for(const z of suv?[mid,1.42]:[mid]){
    S.box(black,s*(topW+w*.943)/2,(h+belt-.06)*.5,z,.077,h-belt,.124,0,0,s*.175)
    S.box(black,s*(w*.973),1.025,z,.009,baseH-.69,.016)
   }
   for(const z of [mid-.185,(pickup||dow)?stop-.21:1.22]){
    S.bevel(black,s*(w*.99),baseH-.115,z,.05,.058,.197,.016)
    S.box(iron,s*w,baseH-.102,z,.025,.02,.128)
   }
   S.box(rubber,s*w,.58,(axles[0]+axles[1])*.5,.18,.147,axles[1]-axles[0]-1.12)
   S.box(iron,s*(w+.085),.585,(axles[0]+axles[1])*.5,.02,.033,axles[1]-axles[0]-1.14)
   S.beam(black,[s*w,baseH,nose+.4],[s*(w+.206),baseH+.136,nose+.45],.04)
   S.bevel(black,s*(w+.192),baseH+.187,nose+.46,dow?.305:.249,dow?.46:.186,.17,.052)
   G.bevel(0x647581,s*(w+.195),baseH+.188,nose+.55,dow?.25:.21,dow?.4:.142,.028,.011)
   S.box(iron,s*w*.965,baseH-.019,(nose+stop)/2,.027,.035,stop-nose)
   for(let j=0;j<2;j++)S.box(suv?amber:black,s*w*.975,.7+j*.09,.03,.021,j?.024:.065,1.91)
   for(let j=0;j<3;j++){
    let z=.37+j*.234
    const rr=s*(w*.982)
    A.face(suv?amber:edge,[rr,.855,z-.38],[rr,.855,z-.205],[rr,1.3,z+.155],[rr,1.3,z-.02])
   }
   if(suv){
    S.box(black,s*.79,h+.036,.73,.083,.061,2.52)
    P.box(paint,s*.831,1.652,2.274,.208,.567,.134,-.27)
   }
  }
  S.bevel(black,0,baseH-.27,f-.012,w*1.04,.46,.085,.033)
  for(let j=0;j<6;j++)S.box(dow?alum:iron,0,baseH-.43+j*.066,f-.065,w*.981,.018,.018)
  S.box(iron,0,baseH-.274,f-.087,.185,.126,.037)
  S.bevel(edge,0,.669,f-.05,w*2.03,.25,.255,.063)
  S.bevel(black,0,.48,f-.026,w*1.84,.18,.227,.037)
  S.bevel(iron,0,.478,f-.139,w*.92,.17,.115,.033)
  for(let j=0;j<5;j++)S.box(black,0,.411+j*.032,f-.2,.667,.012,.014)
  for(let s of sides){
   S.bevel(black,s*w*.736,baseH-.213,f-.009,w*.407,.28,.12,.038)
   G.bevel(0x8e9ba3,s*w*.736,baseH-.223,f-.076,w*.37,.202,.045,.02)
   Head.box(white,s*w*.724,baseH-.165,f-.104,w*.34,.068,.024)
   Head.box(white,s*w*.859,baseH-.254,f-.104,w*.054,.14,.024)
   A.box(amber,s*w*.926,baseH-.252,f-.025,.054,.148,.115)
   S.box(black,s*.79,.645,f-.187,.316,.116,.048)
   Head.box(white,s*.79,.652,f-.219,.152,.054,.018)
   S.beam(black,[s*.52,.566,f-.24],[s*.52,1.25,f-.242],.039)
   S.cyl(black,s*.63,baseH+.079,nose+.07,.018,.71,8,PI/2,.77)
  }
  S.box(black,0,1.223,f-.24,1.11,.079,.087)
  if(pickup){
   P.bevel(paint,0,.921,1.936,2.082,.73,1.835,.045)
   S.box(black,0,1.299,1.94,2.078,.055,1.848)
   for(let s of sides){
    P.box(paint,s*1.001,1.331,1.938,.099,.085,1.862)
    S.beam(edge,[s*.89,1.345,1.16],[s*.89,2.107,1.16],.05)
    S.beam(edge,[s*.89,1.353,1.926],[s*.89,2.107,1.16],.061)
    equipment(S,.478*s,1.558,2.39,.96)
   }
   S.beam(edge,[-.89,2.107,1.16],[.89,2.107,1.16],.062)
   S.cyl(iron,0,1.98,1.67,.054,1.316)
   for(let j=0;j<3;j++)S.cyl(white,0,2.066+j*.069,1.67,.185,.04,24)
   S.bevel(black,0,1.159,b+.015,.449,.099,.026)
  }
  if(suv){
   P.hull(paint,[[2.122,.956,1.012,1.468],[b,.938,.63,1.392]])
   S.bevel(black,0,1.308,2.427,1.657,.207,.086,.029)
   G.bevel(0x1d3039,0,1.696,2.25,1.577,.462,.05,.023,-.32)
   S.bevel(black,0,h-.108,cabinEnd+.093,1.818,.096,.197,.035)
   Ta.box(red,0,1.931,2.312,.61,.039,.037)
   S.box(black,.167,1.3,2.55,.254,.513,.217)
   const spare=wheel(r*.98,.329,false)
   spare.rotation.y=PI/2;spare.position.set(.192,1.297,2.696);spare.castShadow=true;outside.add(spare)
   S.box(black,-.486,1.237,2.536,.113,.07,.069)
  }
  if(dow){
   S.box(edge,0,1.07,1.993,2.49,.199,4.658)
   for(let s of sides){
    S.bevel(iron,s*.875,.764,.531,.55,.548,1.479,.048)
    for(let j=0;j<18;j++)A.box(j%2?white:red,1.247*s,1.073,-.178+j*.25,.026,.067,.25)
    for(let z of [.124,3.997]){
     S.cyl(black,1.211*s,.759,z,.105,1.316)
     S.cyl(alum,1.211*s,.481,z,.06,.441)
     S.cyl(iron,1.211*s,.245,z,.177,.054)
    }
   }
   P.bevel(paint,0,1.982,.283,2.297,1.64,1.234,.053)
   for(let s of sides)for(let i=0;i<9;i++)S.box(black,s*1.154,2.377-i*.076,.223,.037,.04,.787)
   S.cyl(black,0,1.251,2.635,1.018,.162,32)
   S.cyl(iron,0,1.396,2.635,.819,.243,32)
   P.cyl(paint,0,1.96,2.635,.592,1.01,20)
   spin.position.set(0,3.286,2.635)
   const dish=new Solid()
   dish.cyl(paint,0,-.617,0,.28,1.168,12)
   dish.box(edge,0,0,0,1.06,.886,.454)
   const rot=group(spin,0,.11,.242);rot.rotation.x=-.215
   const bowl=new Solid()
   for(let i=0;i<7;i++){
    const r0=i*.18,r1=(i+1)*.18
    for(let j=0;j<40;j++){
     const a=TAU*j/40,b=TAU*(j+1)/40
     const pt=(a,r)=>[r*cos(a),r*sin(a),.14+.203*r*r]
     bowl.face(0xe4e3df,pt(a,r0),pt(a,r1),pt(b,r1),pt(b,r0))
    }
   }
   for(let j=0;j<4;j++)bowl.beam(iron,[1.2*cos(j*PI/2),1.2*sin(j*PI/2),.431],[0,0,1.307],.022)
   bowl.cyl(alum,0,0,1.308,.115,.296,18,PI/2)
   bowl.bake(rot,{roughness:.49,metalness:.23});dish.bake(spin)
   S.cyl(iron,-.713,3.001,.676,.097,3.56)
   S.cyl(white,-.713,4.299,.676,.067,2.33)
   S.cyl(amber,-.713,5.47,.096+ .58,.091,.102)
  }
 }else{
  P.hull(paint,[[f,.85,.49,.9,.796],[-2.473,1.122,.48,1.323,.893],[-1.222,1.197,.48,1.464,1.024],[1.994,1.206,.48,1.476,1.04],[b,1.16,.5,1.28,.985]])
  P.hull(paint,[[-1.329,1.044,1.381,1.454],[-.632,1.044,1.36,h,.818],[1.497,1.045,1.36,h,.807],[2.687,1.063,1.36,1.415,.943]])
  G.box(0x1a303d,0,1.812,-1.017,1.717,.897,.065,.747)
  S.box(black,0,1.812,-.986,1.851,.992,.075,.747)
  S.box(black,0,1.793,2.115,1.703,1.183,.087,-1.0)
  G.box(glass,0,1.817,2.135,1.62,1.065,.077,-1.0)
  P.bevel(paint,0,h+.016,.419,1.769,.125,2.27,.042)
  for(let s of sides){
   S.box(black,s*.95,1.788,.411,.04,.755,2.184,0,0,s*.291)
   for(let z of [-.125,.936]){
    G.box(glass,s*.966,1.802,z,.042,.599,.908,0,0,s*.291)
    S.box(iron,s*1.137,1.035,z,.063,.831,.997,0,0,s*.191)
    S.box(black,s*1.11,1.318,z+.314,.052,.061,.215)
    for(let j=0;j<6;j++){
     S.cyl(alum,s*1.073,1.382,z-.417+j*.169,.015,.04,7,0,0,PI/2)
     S.cyl(alum,s*1.244,.693,z-.417+j*.169,.015,.04,7,0,0,PI/2)
    }
   }
   S.bevel(black,s*1.188,1.625,-.639,.135,.257,.324,.016)
   S.beam(alum,[s*1.16,1.628,-.632],[s*.972,1.468,-.704],.048)
   for(let z of [-2.025,-.881,.881,2.152]){
    S.beam(red,[s*1.269,.508,z],[s*1.084,1.504,z],.05)
    S.beam(alum,[s*1.301,.264,z],[s*1.236,.731,z],.036)
    guards.cyl(black,s*1.309,.329,z,.063,.584,10)
    guards.box(iron,s*1.307,.072,z,.142,.077,.247)
   }
   for(let z of [-1.941,-.012,1.956]){
    guards.box(0x42494c,s*1.285,.418,z,.074,.712,1.866,0,0,s*.164)
    guards.box(black,s*1.351,.08,z,.066,.094,1.894)
    for(let j=0;j<8;j++)guards.cyl(iron,s*1.266,.701,z-.812+j*.23,.013,.047,6,0,0,PI/2)
   }
   A.box(amber,s*1.234,.749,.039,.032,.066,5.59)
   S.box(black,s*.883,1.122,-2.631,.435,.307,.153,.82)
   Head.box(white,s*.883,1.138,-2.709,.32,.11,.112,.82)
   S.box(edge,s*1.221,.616,2.951,.15,.57,.149)
  }
  guards.box(edge,0,.417,-3.036,2.27,.819,.129,.445)
  guards.box(edge,0,.412,3.06,2.405,.755,.123,-.253)
  guards.box(black,0,.102,-3.233,2.334,.112,.156)
  S.box(black,0,1.085,-2.799,.881,.653,.062,.877)
  for(let j=0;j<11;j++)S.box(iron,0,.868+j*.047,-3.106+j*.059,.812,.025,.051)
  S.cyl(edge,0,h+.127,.675,.632,.263,12)
  G.cyl(glass,0,h+.339,.675,.53,.19,10)
  S.cyl(iron,0,h+.462,.675,.565,.081,12)
  S.box(black,0,1.067,b+.026,2.121,.24,.079)
  for(let j=0;j<12;j++)A.box(j%2?black:amber,-.935+j*.17,.77,b+.034,.162,.148,.031,0,0,-.34)
 }
 // Rear lights, bumper and number plate.
 const tailY=dow?.847:titan?1.096:1.112
 if(!titan){
  S.bevel(edge,0,dow?.654:.543,b+.067,w*2.032,.218,.193,.041)
  S.box(black,0,.391,b+.144,1.613,.163,.16)
  S.box(iron,0,.38,b+.269,.239,.102,.164)
 }
 for(let s of sides){
  const x=s*(w-.149)
  S.bevel(black,x,tailY,b+.063,.237,.495,.094,.035)
  if(suv||pickup){
   Ta.box(red,x,tailY,b+.12,.168,.414,.036)
   S.box(0x390605,x-.023*s,tailY+.014,b+.148,.117,.316,.038)
   Ta.box(red,x-s*.121,tailY+.183,b+.127,.258,.049,.043)
   S.box(white,x,tailY-.062,b+.159,.122,.045,.022)
   S.box(0x571312,x*.72,.552,b+.178,.282,.049,.016)
  }else{
   Ta.box(red,x*.919,tailY,b+.121,.338,.121,.037)
   A.box(amber,x*.923,tailY-.143,b+.122,.277,.047,.03)
  }
  brakes.push(glow(outside,x,tailY,b+.23,0xff1a06,1.01,.5))
  lamps.push(glow(outside,w*.723*s,baseH-.159,f-.222,0xffedc4,1.375,.53))
  S.cyl(iron,s*.698,.304,b-.042,.068,.38,16,PI/2)
  S.cyl(black,s*.698,.304,b+.153,.054,.04,16,PI/2)
 }
 const plateY=suv?.731:titan?.52:dow?.854:.863,plateX=suv?-.46:0
 S.box(black,plateX,plateY,b+.115,.478,.222,.063)
 const plate=canvasTexture(384,174,(ctx,w,h)=>{
  ctx.fillStyle='#eeeedd';ctx.fillRect(0,0,w,h);ctx.fillStyle='#063950'
  ctx.textAlign='center';ctx.font='bold 33px Arial';ctx.fillText('O K L A H O M A',w/2,36)
  ctx.font='bold 87px Arial';ctx.fillText(['TW  001','SKY  82','DOW  6','EF  005'][model],w/2,127)
  ctx.fillStyle='#cf4319';ctx.fillRect(8,145,368,11)
 })
 sign(outside,plateX,plateY,b+.149,.443,.193,plate)
 const emblem=insignia(model)
 for(const side of sides){
  const badge=sign(outside,side*(titan?1.158:w*.976),dow?1.495:titan?1.119:1.027,
    dow?-1.927:titan?.038:suv?-.493:-.596,dow?.995:titan?1.403:.804,dow?.398:titan?.301:.253,
    emblem,side*PI/2,titan?-.184:0)
  if(titan){
   badge.position.x=side*1.168
   for(let j=0;j<12;j++){
    const z=-2.69+j*.461
    guards.cyl(0x838789,side*1.363,.143,z,.021,.028,8,0,0,PI/2)
    guards.cyl(0x888c8b,side*1.289,.677,z,.018,.033,8,0,0,PI/2)
    S.cyl(alum,side*.964,1.479,z*.536,.019,.036,7,0,0,PI/2)
   }
   for(let j=0;j<7;j++)guards.box(black,side*1.314,.435,1.505+j*.147,.021,.149,.079,-.44,0,side*.164)
   for(let j=0;j<5;j++)S.box(iron,.379*side,1.45-j*.017,-1.535-j*.129,.527,.023,.059,-.11)
   S.beam(black,[side*.71,1.517,-1.359],[side*.736,2.117,-.77],.034)
   S.beam(iron,[side*.587,1.612,-1.311],[side*.691,1.948,-.929],.014)
   S.box(black,side*.698,1.081,b+.089,.413,.085,.081)
  }else if(dow){
   sign(outside,side*w*.978,1.351,-.843,.738,.263,label('D6',null,'#fdfcf2','900 112px Arial'),side*PI/2)
   for(let j=0;j<4;j++)S.box(alum,side*1.176,1.722-j*.107,-3.49,.018,.041,.684-j*.083)
   for(let j=0;j<6;j++)A.box(j%2?white:red,side*(.107+.182*j),1.097,b,.17,.078,.045)
  }else{
   S.box(black,side*w*.976,1.031,pickup?.91:1.405,.012,.633,.015)
   S.box(black,side*w*.976,.957,pickup?-1.049:-.994,.015,.587,.014)
   for(let j=0;j<4;j++)S.box(black,side*.601,baseH+.077,(pickup?-1.58:-1.43)-j*.058,.274,.021,.031,-.032)
  }
 }
 if(pickup){
  sign(outside,0,1.019,b+.036,1.18,.136,label('O U T R I D E R',null,'#222b31','900 91px Arial'))
  for(let side of sides)for(let j=0;j<5;j++)A.box(j%2?white:red,side*(.414+j*.104),.746,b+.026,.092,.032,.016)
 }
 if(suv){
  sign(outside,-.488,1.097,b+.02,.668,.184,emblem)
  for(let side of sides)for(let j=0;j<4;j++)S.box(black,side*.745,1.652+j*.06,2.303-j*.019,.071,.014,.063)
 }
 if(titan)sign(outside,0,1.096,b+.075,1.045,.191,emblem)
 // Instruments on the roof rack.
 const rz=dow?-1.33:pickup?.175:titan?-.328:.535
 const y=h+(titan?.157:.125)
 for(let s of sides){
  S.box(black,s*.683,y-.054,rz,.062,.146,titan?.455:1.322)
  S.box(edge,s*.764,y+.065,rz,.069,.081,titan?.62:1.477)
 }
 for(let j=0;j<(titan?3:6);j++)S.box(black,0,y,rz+(j-(titan?1:2.5))*.247,1.64,.077,.07)
 S.bevel(black,0,y+.116,rz-.537,1.606,.122,.185,.033)
 for(let j=0;j<17;j++){
  Bar.box(amber,(j-8)*.089,y+.117,rz-.534,.069,.082,.201)
  if(!(j%4))beacons.push(glow(outside,(j-8)*.089,y+.115,rz-.388,0xff880a,.541))
 }
 if(suv)equipment(S,-.063,y+.279,rz+.135,1.14)
 const ax=titan?.776:.645,az=rz+(titan?.351:.63)
 S.cyl(black,ax,y+.373,az,.026,.78)
 S.cyl(alum,ax,y+.764,az,.039,.127)
 const anemo=group(outside,ax,y+.818,az)
 const cups=new Solid()
 for(let j=0;j<3;j++){
  const a=j*TAU/3
  cups.beam(iron,[0,0,0],[.277*sin(a),0,.277*cos(a)],.012)
  cups.oval(black,.277*sin(a),0,.277*cos(a),.081,.081,.081,1)
 }
 cups.bake(anemo)
 S.cyl(iron,-.637,y+.213,az,.04,.44)
 S.cyl(white,-.637,y+.453,az,.102,.251,20)
 for(let i=0;i<5;i++)S.cyl(white,-.637,y+.321+.062*i,az,.166,.03,24)
 S.cyl(alum,-.627,y+.665,az-.467,.009,1.287,7,.074)
 S.cyl(black,-.627,y+.149,az-.51,.036,.201,10)
 S.cyl(alum,.28,y+.114,az,.11,.213,12)
 S.cyl(white,.28,y+.248,az,.177,.064,20)
 S.bake(outside,{metalness:.23,roughness:.57})
 patina(P.bake(outside,{metalness:.42,roughness:titan?.504:.345}))
 G.bake(outside,{metalness:.68,roughness:.166,envMapIntensity:1.38})
 A.bake(outside,{metalness:.18,roughness:.35})
 patina(guards.bake(skirt,{metalness:.51,roughness:.47}))
 Head.bake(outside,headlightMat,false);Ta.bake(outside,tailMat,false)
 const barMat=new T.MeshBasicMaterial({color:0xff9312})
 Bar.bake(outside,barMat,false)
 const cabin=makeCockpit(interior,model,h,dash,w,paint)
 const shadow=mesh(root,new T.PlaneGeometry(w*3.13,(b-f)*1.31),new T.MeshBasicMaterial({map:shadowMap(),depthWrite:false,transparent:true,opacity:.88}),0,.043,0,false)
 shadow.rotation.x=-PI/2
 const spot=new T.SpotLight(0xfff0ce,0,94,.445,.59,1.27)
 spot.position.set(0,baseH-.09,f-.12);spot.target.position.set(0,.01,f-23)
 body.add(spot,spot.target)
 interior.visible=false
 return {root,body,outside,interior,spot,cabin,model,spec:specs[model],wheels,anemo,spin,skirt,shadow,
  animate(dt,p,wind,t,first,night=false){
   const power=p.lights||night
   interior.visible=first;outside.visible=!first;skirt.visible=titan&&!first
   for(let a of wheels){a.pivot.rotation.y=a.front?-p.steer*.49:0;a.wh.rotation.x=p.spin;a.pivot.visible=!first}
   anemo.rotation.y-=dt*(1.9+wind*.34);spin.rotation.y+=dt*.555
   skirt.position.y=mix(skirt.position.y,p.anchor?-.016:.227,1-Math.exp(-dt*5))
   headlightMat.color.set(power?0xfffbdd:0xb9c7c7);tailMat.color.set(p.braking?0xff6244:0xee1809)
   barMat.color.set(sin(t*8)>.27?0xffc333:0xff7610)
   for(let [i,l] of beacons.entries())l.material.opacity=sin(t*8-i*.66)>.04?.83:.13
   for(let l of lamps)l.visible=power
   for(let l of brakes)l.material.opacity=p.braking?1:.45
   spot.intensity=power?275:0
   if(first)cabin.update(p,wind,t)
  }}
}
let ao
function shadowMap(){
 if(!ao)ao=canvasTexture(128,256,(ctx,w,h)=>{
  ctx.filter='blur(8px)';ctx.fillStyle='black';ctx.fillRect(23,28,w-46,h-56)
 })
 return ao
}

function makeCockpit(parent,kind,h,dash,w,paint){
 const g=group(parent,0,h-.32,dash)
 const S=new Solid(),wheel=group(g,-.424,-.349,-.309)
 S.bevel(0x161b1f,0,-.52,-.764,2.38,.499,.748,.073)
 S.bevel(0x242a2c,-.433,-.292,-.65,.719,.206,.474,.083)
 S.bevel(0x11151a,0,.598,0,2.39,.207,2.174,.06)
 S.box(0x171a1c,0,.498,-.811,2.236,.1,.132)
 S.box(iron,0,-.468,-.383,2.098,.041,.045)
 S.box(black,0,-.259,-.884,2.279,.044,.193)
 for(let s of sides){
  S.beam(0x272b2c,[s*1.1,-.379,-.941],[s*1.016,.496,-.738],.085,8)
  S.beam(iron,[s*1.119,-.379,-.982],[s*1.034,.496,-.766],.047)
  S.bevel(paint,s*.753,-.391,-1.718,.108,.107,1.57,.026,-.036)
  S.bevel(black,s*1.186,-.154,-.792,.249,.201,.133,.044)
  S.bevel(0x616d77,s*1.186,-.154,-.714,.217,.167,.031,.013)
  S.box(0x242426,s*1.049,-.369,-.377,.168,.346,1.326)
 }
 S.bevel(paint,0,-.439,-1.752,1.939,.165,1.831,.049,-.046)
 S.bevel(black,.051,.356,-.711,.388,.133,.045,.02)
 S.bevel(0x45545f,.051,.356,-.684,.351,.104,.014,.006)
 S.box(black,.051,.427,-.738,.037,.119,.037)
 for(let x of [-.853,-.047,.474]){
  S.box(black,x,-.346,-.377,.169,.103,.057)
  for(let i=0;i<5;i++)S.box(iron,x,-.387+i*.019,-.347,.151,.006,.014)
 }
 S.box(black,.244,-.213,-.61,.366,.259,.044)
 S.box(iron,.244,-.352,-.64,.046,.183,.041)
 S.box(black,-.43,-.284,-.418,.508,.164,.044)
 S.bake(g,{roughness:.7,metalness:.15},false)
 const sw=new Solid()
 sw.cyl(0x191c20,0,0,0,.086,.084,24,PI/2)
 for(let i=0;i<3;i++){
  const a=i===2?PI:PI*.5+i*PI
  sw.box(0x313336,.12*sin(a),.12*cos(a),0,.044,.156,.036,0,0,-a)
 }
 sw.cyl(alum,0,0,.043,.039,.012,16,PI/2);sw.cyl(edge,0,0,.049,.032,.016,16,PI/2)
 sw.bake(wheel,{},false)
 mesh(wheel,new T.TorusGeometry(.194,.022,10,40),new T.MeshStandardMaterial({color:0x15181b,roughness:.66}),0,0,0,false)
 wheel.rotation.x=-.215
 const digital=canvasTexture(512,320,()=>{}),gauges=canvasTexture(768,224,()=>{})
 sign(g,.244,-.213,-.586,.337,.227,digital,0,0,true)
 sign(g,-.43,-.277,-.389,.478,.138,gauges,0,0,true)
 // A separate render pass feeds the glass without asking for camera access.
 const mirrorMat=new T.ShaderMaterial({
  uniforms:{rearView:{value:null}},
  vertexShader:'varying vec2 viewUv;void main(){viewUv=vec2(1.-uv.x,uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`
   varying vec2 viewUv;
   uniform sampler2D rearView;
   void main(){
    vec3 srgb=texture2D(rearView,viewUv).rgb;
    float rim=smoothstep(.35,.52,length((viewUv-.5)*vec2(.81,.8)));
    gl_FragColor=vec4(pow(srgb*vec3(.85,.94,.98)+.021,vec3(2.2))*(1.-.56*rim),1.);
   }`
 })
 mesh(g,new T.PlaneGeometry(.349,.102),mirrorMat,.051,.356,-.675,false)
 const wipers=[]
 for(let s of [-1,1]){
  const arm=group(g,s*.439+.121,-.287,-.94)
  const metal=new Solid()
  metal.box(black,-.26,.014,0,.522,.012,.014)
  metal.box(black,-.452,.036,0,.555,.018,.02)
  metal.bake(arm,{},false);wipers.push(arm)
 }
 const pos=vec(-.419,h-.32,dash+.094)
 let last=-1
 const history=[]
 return {pos,wipers,mirror:mirrorMat.uniforms.rearView,update(p,wind,t){
  wheel.rotation.z=-p.steer*1.924
  if(t-last<.065&&t>=last)return
  if(t<last||t-last>3)history.length=0
  last=t
  history.push(wind);if(history.length>146)history.shift()
  const screen=digital.image.getContext('2d')
  screen.fillStyle='#061a21';screen.fillRect(0,0,512,320)
  screen.fillStyle='#ff882a';screen.fillRect(18,18,8,35)
  screen.font='bold 27px monospace';screen.fillText('VORTEX   /   '+('0'+(kind+1)),43,44)
  screen.fillStyle='#c9faff';screen.font='bold 76px monospace';screen.fillText(round(wind)+' км/ч',22,132)
  screen.strokeStyle='#285767';screen.lineWidth=2;screen.beginPath()
  for(let i=0;i<9;i++){screen.moveTo(i*60+17,160);screen.lineTo(i*60+17,300)}
  for(let i=0;i<5;i++){screen.moveTo(17,160+i*35);screen.lineTo(498,160+i*35)}
  screen.stroke();screen.lineWidth=4;screen.strokeStyle='#55dbc6';screen.beginPath()
  const peak=Math.max(100,Math.ceil(Math.max(...history)/50)*50)
  for(let i=0;i<history.length;i++){
   screen.lineTo(496-(history.length-i-1)*3.29,298-136*clamp(history[i]/peak))
  }
  screen.stroke();digital.needsUpdate=true
  const c=gauges.image.getContext('2d')
  c.fillStyle='#070e14';c.fillRect(0,0,768,224)
  c.lineWidth=6;c.textAlign='center';c.font='bold 78px monospace';c.fillStyle='#e2f5ee';c.fillText(round(Math.abs(p.speed)*3.6),384,115)
  c.font='bold 26px monospace';c.fillStyle='#9fb7ba';c.fillText('км/ч',384,149)
  for(let x of [154,614]){
   for(let j=0;j<=32;j++){
    const a=PI*(-1.14+j/23)
    c.strokeStyle=j>26?'#ff600d':'#d7e9f4';c.beginPath()
    c.moveTo(x+102*cos(a),151+102*sin(a));c.lineTo(x+(j%4?93:82)*cos(a),151+(j%4?93:82)*sin(a));c.stroke()
   }
   const a=PI*(-1.14+clamp(absSpeed(p.speed)/(x<200?60:30))*1.36)
   c.strokeStyle='#ff7011';c.beginPath();c.moveTo(x,151);c.lineTo(x+96*cos(a),151+96*sin(a));c.stroke()
  }
  gauges.needsUpdate=true
 }}
}
const absSpeed=Math.abs

export function groundCar(car,p){
 const {root,body,shadow}=car
 const y=height(p.x,p.z)
 const sx=sin(p.yaw),cz=cos(p.yaw)
 const slope=(height(p.x+sx*2,p.z-cz*2)-height(p.x-sx*2,p.z+cz*2))*.25
 const cross=(height(p.x+cz,p.z+sx)-height(p.x-cz,p.z-sx))*.5
 root.position.set(p.x,y+.032+p.lift,p.z)
 root.rotation.set(slope+p.tilt*(p.air>0?1:0),-p.yaw,cross+(p.air>0?p.roll:0),'YXZ')
 body.rotation.set(p.air?0:p.tilt,0,p.air?0:p.roll)
 body.position.y=p.anchor?-.042:0
 shadow.visible=!p.air
 return y
}

