import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {rng} from './math.js'
const cube=new T.BoxGeometry()
const cyls=new Map(),balls=new Map(),boxes=new Map()
const mat=new T.Matrix4(),quat=new T.Quaternion(),scale=new T.Vector3(),pos=new T.Vector3(),axis=new T.Vector3(0,1,0),euler=new T.Euler()
const c=new T.Color(),n=new T.Vector3(),v=new T.Vector3(),normalMatrix=new T.Matrix3()
export const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export function group(parent,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);parent?.add(g);return g}
export function mesh(parent,geometry,material,x=0,y=0,z=0,shadow=true){
 let m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=shadow;parent.add(m);return m
}
export function canvasTexture(w,h,draw,srgb=true){
 const a=document.createElement('canvas');a.width=w;a.height=h;draw(a.getContext('2d'),w,h)
 const map=new T.CanvasTexture(a);if(srgb)map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map
}
export function glowMap(){
 return canvasTexture(128,128,(ctx)=>{
  const g=ctx.createRadialGradient(64,64,0,64,64,63)
  for(const [at,a] of [[0,1],[.08,.72],[.24,.34],[.5,.1],[1,0]])g.addColorStop(at,'rgba(255,255,255,'+a+')')
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
 })
}
let halo
export function glow(parent,x,y,z,color,size,strength=.65){
 halo??=glowMap()
 const s=new T.Sprite(new T.SpriteMaterial({map:halo,color,blending:T.AdditiveBlending,opacity:strength,transparent:true,depthWrite:false,toneMapped:false}))
 s.scale.setScalar(size);s.position.set(x,y,z);parent.add(s);return s
}
export function sign(parent,x,y,z,w,h,texture,ry=0,rx=0,lit=false){
 const m=mesh(parent,new T.PlaneGeometry(w,h),lit?new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}):new T.MeshLambertMaterial({map:texture,alphaTest:.25}),x,y,z,false)
 m.rotation.set(rx,ry,0,'YXZ');return m
}
export function label(text,bg='#13262c',color='#f6faf3',font='bold 80px Arial',width=512,height=128){
 return canvasTexture(width,height,(ctx,w,h)=>{
  if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)}
  ctx.fillStyle=color;ctx.font=font;ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillText(text,w/2,h*.54,w*.925)
 })
}
export class Solid {
 constructor(){this.p=[];this.n=[];this.c=[];this.i=[]}
 primitive(geom,color,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
  if(rx?.isQuaternion)quat.copy(rx)
  else quat.setFromEuler(euler.set(rx,ry,rz,'YXZ'))
  mat.compose(pos.set(x,y,z),quat,scale.set(sx,sy,sz))
  normalMatrix.getNormalMatrix(mat)
  const {position,normal}=geom.attributes,idx=geom.index,off=this.p.length/3
  c.set(color)
  for(let k=0;k<position.count;k++){
   v.fromBufferAttribute(position,k).applyMatrix4(mat)
   n.fromBufferAttribute(normal,k).applyNormalMatrix(normalMatrix)
   this.p.push(v.x,v.y,v.z);this.n.push(n.x,n.y,n.z);this.c.push(c.r,c.g,c.b)
  }
  if(idx)for(let k=0;k<idx.count;k++)this.i.push(off+idx.getX(k))
  else for(let k=0;k<position.count;k++)this.i.push(off+k)
  return this
 }
 box(color,x,y,z,w,h,d,rx=0,ry=0,rz=0){return this.primitive(cube,color,x,y,z,w,h,d,rx,ry,rz)}
 bevel(color,x,y,z,w,h,d,r=.045,rx=0,ry=0,rz=0){
  const key=[w,h,d,r].join()
  if(!boxes.has(key))boxes.set(key,new RoundedBoxGeometry(w,h,d,1,r))
  return this.primitive(boxes.get(key),color,x,y,z,1,1,1,rx,ry,rz)
 }
 cyl(color,x,y,z,r,h,seg=10,rx=0,ry=0,rz=0,rt=1){
  const key=seg+':'+rt
  if(!cyls.has(key))cyls.set(key,new T.CylinderGeometry(rt,1,1,seg))
  return this.primitive(cyls.get(key),color,x,y,z,r,h,r,rx,ry,rz)
 }
 oval(color,x,y,z,rx,ry,rz,detail=0){
  if(!balls.has(detail))balls.set(detail,new T.IcosahedronGeometry(1,detail))
  return this.primitive(balls.get(detail),color,x,y,z,rx,ry,rz)
 }
 beam(color,a,b,r=.04,sides=6,rt=1){
  const delta=vec().fromArray(b).sub(vec().fromArray(a)),l=delta.length()
  const q=new T.Quaternion().setFromUnitVectors(axis,delta.normalize())
  return this.cyl(color,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,l,sides,q,0,0,rt)
 }
 face(color,...points){
  const offset=this.p.length/3
  c.set(color)
  const a=vec().fromArray(points[0])
  const nm=vec().fromArray(points[1]).sub(a).cross(vec().fromArray(points[2]).sub(a)).normalize()
  for(let j=0;j<points.length;j++){
   this.p.push(...points[j]);this.c.push(c.r,c.g,c.b);this.n.push(nm.x,nm.y,nm.z)
   if(j>1)this.i.push(offset,offset+j-1,offset+j)
  }
  return this
 }
 // Cross sections along the driving axis: z, half width, sill, roof, half roof width.
 hull(color,sections,cap=true){
  let prev
  sections.forEach(([z,r,y,h,w=r],i)=>{
    const pts=[[-r,y,z],[r,y,z],[w,h,z],[-w,h,z]]
    if(i===0&&cap)this.face(color,...[...pts].reverse())
    if(prev)for(let k=0;k<4;k++){
     const next=(k+1)%4;this.face(color,prev[k],prev[next],pts[next],pts[k])
    }
    prev=pts
  })
  if(cap)this.face(color,...prev)
  return this
 }
 geometry(){
  const g=new T.BufferGeometry()
  for(let [key,data] of [['position',this.p],['normal',this.n],['color',this.c]])g.setAttribute(key,new T.Float32BufferAttribute(data,3))
  g.setIndex(this.i);g.computeBoundingSphere();return g
 }
 bake(parent,options={},shadow=true){
  if(!this.p.length)return null
  return mesh(parent,this.geometry(),options.isMaterial?options:new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.72,metalness:.08,...options}),0,0,0,shadow)
 }
}
export function dispose(root){
 const materials=new Set(),geometries=new Set(),textures=new Set()
 root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material)})
 materials.forEach(m=>{if(m.map&&m.map!==halo)textures.add(m.map);m.dispose()});geometries.forEach(g=>g.dispose());textures.forEach(t=>t.dispose())
 root.removeFromParent()
}
export function environment(renderer){
 const map=canvasTexture(1024,512,(ctx,w,h)=>{
  const g=ctx.createLinearGradient(0,0,0,h)
  for(const [p,v] of [[0,'#526e7f'],[.27,'#7996b6'],[.38,'#405567'],[.435,'#abbed1'],[.487,'#fce5b5'],[.496,'#f4e3c9'],[.502,'#393938'],[.55,'#252620'],[1,'#0d1016']])g.addColorStop(p,v)
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
  const rand=rng(5)
  for(let i=0;i<200;i++){
    const x=rand()*w,y=100+rand()*138
    ctx.fillStyle='rgba(225,234,250,'+rand()*.21+')';ctx.fillRect(x,y,rand()*136,rand()*32)
    ctx.fillStyle='#353632';ctx.fillRect(x,251-rand()*12,rand()*15,25)
  }
  ctx.fillStyle='#fff9e2';ctx.fillRect(760,205,130,38)
 })
 map.mapping=T.EquirectangularReflectionMapping
 const pmrem=new T.PMREMGenerator(renderer)
 const env=pmrem.fromEquirectangular(map);pmrem.dispose();map.dispose()
 return env.texture
}
