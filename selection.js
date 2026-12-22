let selectionMounted=false
// Raster snapshots are immutable. The undo stack stores only their IDs.
const rasters=new Map()
let rasterId=0,selecting=false,region=null,gesture=null,shapeMode=0,combine=0
const framed=a=>a?.kind===7||a?.kind===5||a?.kind===8
function bitmap(w=c.width,h=c.height){
 const el=document.createElement('canvas')
 el.width=w;el.height=h
 return el
}
function remember(value){rasters.set(++rasterId,value);return rasterId}
function backgroundSource(){return rasters.get(model.background)||photo}
function paintBase(p){
 const src=backgroundSource()
 p.save();p.translate(c.width/2,c.height/2);p.rotate(model.turn*Math.PI/2)
 p.drawImage(src,-src.width/2,-src.height/2);p.restore()
 drawFills(p)
}
function snapshot(){
 const b=bitmap();paintBase(b.getContext('2d'));return b
}
function applyBase(b){
 model.background=remember(b);model.turn=0;model.fills=[]
 if(c.width!==b.width||c.height!==b.height)resize()
 commit()
}
function renderBackground(){
 ctx.clearRect(0,0,c.width,c.height)
 if(gesture?.back&&!gesture.maskOnly){
  ctx.drawImage(gesture.back,0,0)
  place(ctx,gesture.piece,gesture.frame.points)
 }else paintBase(ctx)
}
function place(p,src,[a,b,,d]){
 p.save()
 p.transform((b[0]-a[0])/src.width,(b[1]-a[1])/src.width,(d[0]-a[0])/src.height,(d[1]-a[1])/src.height,...a)
 p.drawImage(src,0,0);p.restore()
}
function corners(x,y,w,h){return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]]}
function paintImage(p,a){
 const src=rasters.get(a.image)
 if(!src)return
 p.save()
 if(a.shadow&&p===ctx){p.shadowColor='#0008';p.shadowBlur=8;p.shadowOffsetY=4}
 place(p,src,a.points)
 p.restore()
 const o=outlineFor(a)
 if(o.width&&o.alpha){
  const w=o.width*1280/810
  p.save();p.lineWidth=w;p.strokeStyle=o.color;p.globalAlpha=o.alpha
  if(o.dashed)p.setLineDash([2*w,2*w])
  p.beginPath();a.points.forEach(q=>p.lineTo(...q));p.closePath();p.stroke();p.restore()
 }
 if(a.number)badge(p,a)
}
function imageObject(src,x,y){
 return {kind:8,image:remember(src),points:corners(x,y,src.width,src.height),outline:{width:0,color:'#333333',alpha:1},rotation:0}
}
// Follow the outer and inner pixel boundaries, including disconnected islands.
function analyze(mask){
 const w=mask.width,h=mask.height,data=mask.getContext('2d').getImageData(0,0,w,h).data
 const inside=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&data[(y*w+x)*4+3]>=128
 let l=w,t=h,r=0,b=0
 const edges=new Map(),ring=new Set(),stride=w+1
 function edge(a,z,x,y){
  if(!edges.has(a))edges.set(a,[])
  edges.get(a).push(z)
  if(x>=0&&x<w&&y>=0&&y<h)ring.add(y*w+x)
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  if(!inside(x,y))continue
  l=Math.min(l,x);r=Math.max(r,x+1);t=Math.min(t,y);b=Math.max(b,y+1)
  const i=y*stride+x
  if(!inside(x,y-1))edge(i,i+1,x,y-1)
  if(!inside(x+1,y))edge(i+1,i+1+stride,x+1,y)
  if(!inside(x,y+1))edge(i+1+stride,i+stride,x,y+1)
  if(!inside(x-1,y))edge(i+stride,i,x-1,y)
 }
 if(l>=r||t>=b)return null
 const path=new Path2D()
 for(const start of edges.keys()){
  while(edges.get(start).length){
   let n=start
   path.moveTo(n%stride,Math.floor(n/stride))
   do{
    n=edges.get(n).pop()
    path.lineTo(n%stride,Math.floor(n/stride))
   }while(n!==start)
   path.closePath()
  }
 }
 return {mask,path,inside,ring,x:l,y:t,w:r-l,h:b-t,points:corners(l,t,r-l,b-t),rotation:0}
}
function clipped(src,mask,op='destination-in'){
 const b=bitmap(),p=b.getContext('2d')
 p.drawImage(src,0,0);p.globalCompositeOperation=op;p.drawImage(mask,0,0)
 return b
}
function extract(src){
 const {x,y,w,h,mask}=region,b=bitmap(w,h),p=b.getContext('2d')
 p.drawImage(src,-x,-y);p.globalCompositeOperation='destination-in';p.drawImage(mask,-x,-y)
 return b
}
function erase(src){
 const p=src.getContext('2d'),pixels=p.getImageData(0,0,c.width,c.height).data
 const sum=[0,0,0]
 for(const i of region.ring)for(let j=0;j<3;j++)sum[j]+=pixels[4*i+j]
 const fill=bitmap(),q=fill.getContext('2d')
 q.fillStyle='rgb('+sum.map(v=>Math.round(v/(region.ring.size||1))).join(',')+')'
 q.fillRect(0,0,c.width,c.height)
 p.drawImage(clipped(fill,region.mask),0,0)
 return src
}
function clearRegion(){
 multi.clear()
 closeStrip()
 selecting=false;region=null;gesture=null;combine=0;if(selectionMounted)closeRegionMenus()
}
function selectionShape(g){
 const path=new Path2D(),[x,y]=g.start,[u,v]=g.last
 if(shapeMode===0)path.rect(x,y,u-x,v-y)
 else if(shapeMode===1)path.ellipse((x+u)/2,(y+v)/2,Math.abs(u-x)/2,Math.abs(y-v)/2,0,0,Math.PI*2)
 else{path.moveTo(x,y);for(const p of g.nodes)path.lineTo(...p);path.closePath()}
 return path
}
function dashed(path){
 const u=unit()
 ctx.save();ctx.lineWidth=u;ctx.strokeStyle='white';ctx.stroke(path)
 ctx.setLineDash([4*u,4*u]);ctx.strokeStyle='#202020';ctx.stroke(path);ctx.restore()
}
function renderRegion(dots){
 if(selectionMounted)syncRegionUI()
 if(!selecting||!dots)return
 if(region){
  if(gesture?.back){
   const [a,b,,d]=gesture.frame.points
   const m=new DOMMatrix([(b[0]-a[0])/region.w,(b[1]-a[1])/region.w,(d[0]-a[0])/region.h,(d[1]-a[1])/region.h,...a])
   const transformed=new Path2D()
   transformed.addPath(region.path,m.translate(-region.x,-region.y))
   dashed(transformed);pencilFrame(gesture.frame)
  }else{dashed(region.path);pencilFrame(region)}
 }
 if(gesture?.nodes)dashed(selectionShape(gesture))
}
function grip(p){
 return region?frameGrip(region,...p):-1
}
function regionStart(e){
 const p=point(e),end=grip(p)
 if(region&&(end>=0||(!combine&&region.inside(...p)))){
  const src=snapshot(),piece=extract(src)
  const mask=bitmap(region.w,region.h);mask.getContext("2d").drawImage(region.mask,-region.x,-region.y)
  gesture={start:p,end,piece,mask,back:erase(src),box:pencilBox(region),frame:{points:corners(region.x,region.y,region.w,region.h),rotation:0}}
  gesture.original=gesture.frame.points
 }else gesture={start:p,last:p,nodes:[p]}
 c.setPointerCapture(e.pointerId)
}
function regionMove(e){
 const p=point(e),g=gesture
 if(!g){
  const i=grip(p)
  c.style.cursor=i>=0?frameCursor(i,region):!combine&&region?.inside(...p)?'move':'crosshair'
  return
 }
 if(g.nodes){g.last=p;g.nodes.push(p)}
 else{
  const {start,original,box,frame,end}=g
  const dx=p[0]-start[0],dy=p[1]-start[1]
  g.maskOnly=e.altKey&&end!==4
  if(end===4){
   const [x,y]=box.center
   frame.rotation=Math.atan2(p[1]-y,p[0]-x)-Math.atan2(start[1]-y,start[0]-x)
   frame.points=original.map(q=>turnPoint(q,frame.rotation,box.center))
  }else if(end<0)frame.points=original.map(([x,y])=>[x+dx,y+dy])
  else{
   if(end>=5){frame.points=edgeResize(original,g.box,end,start,p,e);draw();return}
   const fixed=e.ctrlKey?box.center:original[(end+2)%4]
   const scale=[dx,dy].map((v,i)=>Math.max(.02,1+v/(original[end][i]-fixed[i])))
   if(e.shiftKey)lockScale(scale,original[end],fixed)
   frame.points=original.map(q=>q.map((v,i)=>fixed[i]+(v-fixed[i])*scale[i]))
  }
 }
 draw()
}
function regionEnd(e,cancel){
 if(!gesture)return
 if(!cancel)regionMove(e)
 const g=gesture;gesture=null
 if(cancel){draw();return}
 const mask=bitmap(),p=mask.getContext('2d')
 if(g.nodes){
  if(combine&&region)p.drawImage(region.mask,0,0)
  if(combine===2)p.globalCompositeOperation='destination-out'
  p.fill(selectionShape(g))
  region=analyze(mask)
  if(!region)combine=0
  draw()
 }else{
  if(Math.hypot(...point(e).map((x,i)=>x-g.start[i]))<unit()){draw();return}
  place(p,g.mask,g.frame.points)
  if(g.maskOnly){region=analyze(mask);draw();return}
  place(g.back.getContext('2d'),g.piece,g.frame.points)
  region=analyze(mask);applyBase(g.back)
 }
}
