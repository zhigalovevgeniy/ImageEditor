const pencil=$('#pencil')
pencil.onclick=()=>armed&&kind===5?deselect():activate(5)
function turnPoint([x,y],angle,[cx,cy]=[0,0]){
 const co=Math.cos(angle),si=Math.sin(angle)
 return [cx+(x-cx)*co-(y-cy)*si,cy+(x-cx)*si+(y-cy)*co]
}
function pencilBox(a){
 const angle=a.rotation||0,local=a.points.map(p=>turnPoint(p,-angle))
 const bounds=[0,1].map(i=>{
  const values=local.map(p=>p[i]),lo=Math.min(...values),hi=Math.max(...values)
  const pad=Math.max(unit()+(a.kind===undefined?0:outlineFor(a).width*rectScale/2),(18*unit()-hi+lo)/2)
  return [lo-pad,hi+pad]
 })
 const [[l,r],[t,b]]=bounds
 const center=turnPoint([(l+r)/2,(t+b)/2],angle)
 const handles=[[l,t],[r,t],[r,b],[l,b],[r+8*unit(),b+8*unit()]].map(p=>turnPoint(p,angle))
 return {center,handles,angle}
}
function frameGrip(a,x,y){
 let nearest=-1,distance=9*unit()
 pencilBox(a).handles.forEach(([u,v],i)=>{
  const d=Math.hypot(x-u,y-v)
  if(d<distance){nearest=i;distance=d}
 })
 if(nearest>=0)return nearest
 const {handles,angle}=pencilBox(a)
 const [u,v]=turnPoint([x,y],-angle,handles[0])
 const [l,t]=handles[0],[r,b]=turnPoint(handles[2],-angle,handles[0])
 const margin=4*unit()
 if(u<l-margin||u>r+margin||v<t-margin||v>b+margin)return -1
 return [v-t,u-r,v-b,u-l].reduce((best,d,i)=>{
  if(Math.abs(d)<distance&&Math.abs(d)<=margin){distance=Math.abs(d);return i+5}
  return best
 },-1)
}
function frameCursor(index,a){
 if(index===4)return 'grab'
 const direction=index>=5?(index%2?2:0):(index%2?3:1)
 const turn=Math.round((a.rotation||0)*4/Math.PI)
 return ['ew-resize','nwse-resize','ns-resize','nesw-resize'][((direction+turn)%4+4)%4]
}
function edgeResize(points,{angle,center},end,start,p,e,uniform=false){
 const local=q=>turnPoint(q,-angle,center)
 const coords=points.map(local),axis=end%2
 const values=coords.map(q=>q[axis])
 const min=Math.min(...values),max=Math.max(...values)
 const low=end===5||end===8
 const fixed=center.slice()
 if(!e.ctrlKey)fixed[axis]=low?max:min
 const span=(low?min:max)-fixed[axis]
 if(!span)return points
 const ratio=Math.max(.04,1+(local(p)[axis]-local(start)[axis])/span)
 return coords.map(q=>turnPoint(q.map((v,i)=>i===axis||uniform||e.shiftKey?fixed[i]+(v-fixed[i])*ratio:v),angle,center))
}
function pencilFrame(a){
 const {handles}=pencilBox(a),u=unit()
 ctx.save();ctx.lineWidth=u;ctx.strokeStyle='#7b62f8bf';ctx.fillStyle='white'
 ctx.beginPath();handles.slice(0,4).forEach(([x,y])=>ctx.lineTo(x,y));ctx.closePath();ctx.stroke()
 if(!isRect(a))handles.slice(0,4).forEach(([x,y],i)=>{
  ctx.beginPath();ctx.arc(x,y,(hover===i?4:2.5)*u,0,Math.PI*2);ctx.fill();ctx.stroke()
 })
 ctx.translate(...handles[4]);ctx.scale(-u,u);ctx.font='12px cbuc-icons';ctx.fillStyle='#7b62f8'
 ctx.shadowColor='rgba(0,0,0,.42)';ctx.shadowBlur=2*u;ctx.shadowOffsetY=u
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('\ue629',0,0);ctx.restore()
}
function updatePencil(p,e){
 const a=active(),{box,original,end}=drag
 drag.last=p
 if(drag.newItem){
  const last=a.points.at(-1)
  if(Math.hypot(p[0]-last[0],p[1]-last[1])>=unit()*.6)a.points.push(p)
  return
 }
 const {center,angle,handles}=box
 if(end>=5){
  if(isText(a))a.auto=false
  a.points=edgeResize(drag.base||original,box,end,drag.down,p,e,isMarker(a))
  return
 }
 if(end===4){
  const polar=q=>Math.atan2(q[1]-center[1],q[0]-center[0])
  const delta=polar(p)-polar(drag.down)
  a.rotation=angle+delta
  a.points=original.map(q=>turnPoint(q,delta,center))
 }else{
  const opposite=handles[(end+2)%4]
  const fixed=e.ctrlKey?center:isRect(a)||a.kind===8?original.reduce((best,q)=>
   Math.hypot(q[0]-opposite[0],q[1]-opposite[1])<Math.hypot(best[0]-opposite[0],best[1]-opposite[1])?q:best):opposite
  const local=q=>turnPoint(q,-angle,fixed)
  const from=local(handles[end]),to=local(p),down=local(drag.down)
  const scale=from.map((v,i)=>Math.max(.04,1+(to[i]-down[i])/(v-fixed[i])))
  if(isMarker(a)||e.shiftKey)lockScale(scale,from,fixed)
  if(isText(a))a.auto=false
  a.points=(drag.base||original).map(q=>turnPoint(local(q).map((v,i)=>fixed[i]+(v-fixed[i])*scale[i]),angle,fixed))
 }
}
function endPencil(e,cancel){
 const a=active()
 if(!cancel)updatePencil(point(e),e)
 if(isRect(a)&&!cancel)clampRadii(a)
 if(drag.newItem){
  if(cancel||a.points.length<2){model.items.pop();selected=-1;armed=false}
  else newest=a
 }else if(cancel){a.points=drag.original;a.rotation=drag.box.angle}
 drag=null;hover=-1
 if(!cancel&&stack[pos]!==JSON.stringify(model))commit();else draw()
}
function paintPencil(g,a){
 if(a.points.length<2)return
 const o=outlineFor(a)
 if(!o.width)return
 const w=o.width*1280/810
 g.save();g.lineWidth=w;g.lineJoin='round';g.lineCap=o.dashed?'butt':'round'
 if(o.dashed)g.setLineDash([2*w,2*w])
 g.strokeStyle=o.color
 if(g===ctx){
  g.globalAlpha=o.alpha
  if(a.shadow){g.shadowColor='#0009';g.shadowBlur=7;g.shadowOffsetY=4}
 }
 g.beginPath();g.moveTo(...a.points[0])
 for(let i=1;i<a.points.length-1;i++){
  const p=a.points[i],q=a.points[i+1]
  g.quadraticCurveTo(...p,(p[0]+q[0])/2,(p[1]+q[1])/2)
 }
 g.lineTo(...a.points.at(-1));g.stroke();g.restore()
 if(a.number)badge(g,a)
}
