// Capture the rendered WebGL canvas and the simulator's mix only. No desktop,
// camera, or microphone permission is needed. HTML instruments stay off tape.
export class Recorder{
 constructor(canvas,sound,report){
  this.canvas=canvas;this.sound=sound;this.report=report
  this.rec=null;this.elapsed=0;this.bytes=0;this.pending=false
  this.supported=!!(canvas.captureStream&&window.MediaRecorder)
 }
 get active(){return !!this.rec&&this.rec.state!=='inactive'}
 get seconds(){return Math.floor(this.elapsed)}
 start(){
  if(!this.supported)return this.report('Запись недоступна в этом браузере','warn')
  if(this.pending||this.active)return
  let audioOut=null,stream=null
  const stopTracks=()=>{
   if(audioOut)this.sound.limiter.disconnect(audioOut)
   if(stream)for(const tr of stream.getTracks())tr.stop()
  }
  try{
   this.sound.start()
   stream=this.canvas.captureStream(30)
   if(this.sound.ready){
    audioOut=this.sound.c.createMediaStreamDestination()
    this.sound.limiter.connect(audioOut)
    stream.addTrack(audioOut.stream.getAudioTracks()[0])
   }
   const codecs=['video/mp4;codecs=avc1.42E028,mp4a.40.2','video/webm;codecs=vp8,opus','video/webm','video/mp4']
   const mimeType=codecs.find(f=>MediaRecorder.isTypeSupported(f))
   const parts=[],r=this.rec=new MediaRecorder(stream,{...(mimeType?{mimeType}:{}),videoBitsPerSecond:11000000,audioBitsPerSecond:160000})
   const name='Alley-'+new Date().toISOString().slice(0,19).replaceAll(':','-')
   this.elapsed=0;this.bytes=0
   r.ondataavailable=ev=>{
    if(ev.data.size){parts.push(ev.data);this.bytes+=ev.data.size}
   }
   r.onerror=()=>{this.report('Браузер прервал запись. Сохраняю доступный фрагмент.','warn')}
   r.onstop=()=>{
    stopTracks();this.pending=false;this.rec=null
    if(!parts.length){this.report('Запись пуста. Проверьте кодеки браузера.','warn');return}
    const type=r.mimeType||parts[0].type
    const blob=new Blob(parts,{type}),link=document.createElement('a')
    link.href=URL.createObjectURL(blob);link.download=name+(type.includes('mp4')?'.mp4':'.webm')
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    this.report('Клип готов · '+(blob.size/1048576).toFixed(1)+' МБ','good')
   }
   r.start(1000)
   this.report('Запись без интерфейса · O для сохранения','good')
  }catch{this.rec=null;stopTracks();this.report('Браузер не смог начать запись','warn')}
 }
 tick(dt,live){
  if(!this.active)return
  if(live){
   if(this.rec.state==='paused')this.rec.resume()
   this.elapsed+=dt
  }else if(this.rec.state==='recording')this.rec.pause()
 }
 stop(){
  if(!this.active)return
  this.pending=true;this.rec.stop()
 }
 toggle(){if(this.active)this.stop();else this.start()}
}
