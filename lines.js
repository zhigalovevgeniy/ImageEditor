// Keep endpoints at indices 0 and 1 for the shared editing tools.
function ordered(a){return [a.points[0],...a.points.slice(2),a.points[1]]}
function pack(p){return [p[0],p.at(-1),...p.slice(1,-1)]}
function isHandle(a,i){return a.kind===4&&i>=2&&(i-1)%3!==0}
function mix(a,b,t){return a.map((x,i)=>x+(b[i]-x)*t)}
function clampNode(p){return p.map((x,i)=>Math.max(0,Math.min(i?c.height:c.width,x)))}
function updateNode(p,free){
 const a=active(),i=drag.end
 if(drag.newItem){
  a.points[1]=p
  return
 }
 const pts=ordered({points:drag.original}),j=i===0?0:i===1?pts.length-1:i-1
 const prev=pts[j]
 pts[j]=p
 if(a.kind===4){
  if(!isHandle(a,i)){
   for(const k of [j-1,j+1])if(pts[k])pts[k]=clampNode(pts[k].map((v,n)=>v+p[n]-prev[n]))
  }else if(!free){
   const anchor=j%3===1?j-1:j+1,opposite=2*anchor-j
   if(pts[opposite]){
    const [x,y]=pts[anchor],len=Math.hypot(p[0]-x,p[1]-y)
    const other=Math.hypot(pts[opposite][0]-x,pts[opposite][1]-y)
    if(len)pts[opposite]=clampNode(mix(pts[anchor],p,-other/len))
   }
  }
 }
 a.points=pack(pts)
}
function guides(a){
 const pts=ordered(a)
 ctx.save();ctx.lineWidth=unit();ctx.strokeStyle='#7b62f8';ctx.beginPath()
 for(let i=0;i+3<pts.length;i+=3){
  ctx.moveTo(...pts[i]);ctx.lineTo(...pts[i+1])
  ctx.moveTo(...pts[i+2]);ctx.lineTo(...pts[i+3])
 }
 ctx.stroke();ctx.restore()
}
function splitCurve([a,b,c,d],t){
 const e=mix(a,b,t),f=mix(b,c,t),g=mix(c,d,t),h=mix(e,f,t),i=mix(f,g,t)
 return [a,e,h,mix(h,i,t),i,g,d]
}
c.ondblclick=e=>{
 if(draft){e.preventDefault();finishDraft();return}
 const a=active(),p=point(e)
 if(!a||a.kind<3||framed(a)||multi.size)return
 const pts=ordered(a),curve=a.kind===4,step=curve?3:1
 const node=pts.findIndex(([x,y],i)=>i%step===0&&Math.hypot(x-p[0],y-p[1])<9*unit())
 if(node>=0){
  if(pts.length<=step+1)return removeSelection()
  const start=node===0?0:node===pts.length-1?pts.length-step:node-(curve?1:0)
  pts.splice(start,step)
  a.points=pack(pts);hover=-1;commit();return
 }
 if(dot(p)>=0)return
 let best=10*unit(),index=-1,t=0
 for(let i=0;i<pts.length-1;i+=step){
  const segment=pts.slice(i,i+step+1)
  const samples=Math.max(40,Math.ceil(segment.slice(1).reduce((sum,q,k)=>sum+Math.hypot(q[0]-segment[k][0],q[1]-segment[k][1]),0)/unit()))
  for(let j=1;j<samples;j++){
   const r=j/samples,q=curve?splitCurve(segment,r)[3]:mix(pts[i],pts[i+1],r)
   const dist=Math.hypot(p[0]-q[0],p[1]-q[1])
   if(dist<best){best=dist;index=i;t=r}
  }
 }
 if(index<0)return
 if(curve)pts.splice(index,4,...splitCurve(pts.slice(index,index+4),t))
 else pts.splice(index+1,0,mix(pts[index],pts[index+1],t))
 a.points=pack(pts);hover=-1;commit()
}




let draft=null
function addAnchor(p){
 if(!draft){
  draft={kind,nodes:[],cursor:null}
  selected=hover=-1
 }
 const prev=draft.nodes.at(-1)
 if(!prev||Math.hypot(p[0]-prev[0],p[1]-prev[1])>3*unit())draft.nodes.push(p)
 draft.cursor=null
 draw()
}
function makeLine(nodes){
 const pts=[nodes[0]]
 for(let i=1;i<nodes.length;i++){
  const a=nodes[i-1],b=nodes[i]
  if(draft.kind===4){
   // Shared tangents give adjacent cubic segments a smooth join.
   const before=nodes[i-2]||a,after=nodes[i+1]||b
   pts.push(clampNode(a.map((x,j)=>x+(b[j]-before[j])/6)),
            clampNode(b.map((x,j)=>x-(after[j]-a[j])/6)))
  }
  pts.push(b)
 }
 return createShape(draft.kind,pack(pts))
}
function drawDraft(){
 const {nodes,cursor}=draft
 const preview=cursor?[...nodes,cursor]:nodes
 if(preview.length>1)arrow(ctx,makeLine(preview))
 ctx.save();ctx.fillStyle='white';ctx.strokeStyle='#7b62f8';ctx.lineWidth=unit()
 const r=3*unit()
 for(const [x,y] of nodes){
  ctx.fillRect(x-r,y-r,2*r,2*r)
  ctx.strokeRect(x-r,y-r,2*r,2*r)
 }
 ctx.restore()
}
function finishDraft(){
 if(!draft)return
 const line=draft.nodes.length>=2?makeLine(draft.nodes):null
 draft=null
 if(!line){draw();return}
 newest=line;selected=model.items.push(line)-1;commit()
}
let suppressContext=false
document.addEventListener('pointerdown',e=>{
 suppressContext=false
 if(!draft)return
 if(e.button===2){
  suppressContext=true;e.preventDefault();e.stopPropagation();finishDraft()
 }else if(e.target!==c&&!e.target.closest?.('#settings'))finishDraft()
},true)
document.addEventListener('contextmenu',e=>{
 if(suppressContext||draft){e.preventDefault();suppressContext=false;finishDraft()}
})
