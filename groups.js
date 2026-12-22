const multi=new Set()
function lockScale(scale,from,fixed){
 const weights=from.map((x,i)=>(x-fixed[i])**2)
 scale.fill((scale[0]*weights[0]+scale[1]*weights[1])/(weights[0]+weights[1]||1))
}
function selectMany(items){
 clearRegion();clearRadiusHover()
 armed=false;hover=-1
 selected=items.length?model.items.indexOf(items.at(-1)):-1
 if(items.length>1)items.forEach(a=>multi.add(a))
 draw()
}
function multiDown(e,p,end){
 if(draft||end>=0)return false
 const toggle=e.ctrlKey||e.shiftKey
 if(!multi.size&&!toggle)return false
 const item=model.items[hit(p)]
 if(toggle){
  if(!item)return !e.shiftKey
  const items=new Set(multi.size?multi:active()?[active()]:[])
  if(!items.delete(item))items.add(item)
  selectMany([...items]);return true
 }
 if(!multi.has(item)){multi.clear();selected=-1;return false}
 drag={origin:p,group:[...multi].map(a=>[a,a.points])}
 c.setPointerCapture(e.pointerId);return true
}
function drawMulti(){
 ctx.save();ctx.lineWidth=unit();ctx.strokeStyle='#7b62f8';ctx.fillStyle='white'
 for(const a of multi){
  const box=pencilBox(a),handles=box.handles.slice(0,4)
  ctx.beginPath();handles.forEach(q=>ctx.lineTo(...q));ctx.closePath();ctx.stroke()
 }
 ctx.restore()
}
function moveMulti(p){
 const [x,y]=drag.origin
 for(const [a,pts] of drag.group)a.points=pts.map(([u,v])=>[u+p[0]-x,v+p[1]-y])
 draw()
}
function finishMulti(e,cancel){
 if(cancel)for(const [a,pts] of drag.group)a.points=pts
 else moveMulti(point(e))
 drag=null
 if(stack[pos]!==JSON.stringify(model))commit();else draw()
}
function deleteMulti(){
 model.items=model.items.filter(a=>!multi.has(a))
 model.items.filter(a=>a.number).sort((a,b)=>a.number-b.number).forEach((a,i)=>a.number=i+1)
 multi.clear();selected=hover=-1;commit()
}
function copyMulti(duplicate,cut=false){
 const batch=structuredClone(model.items.filter(a=>multi.has(a)))
 if(duplicate)return insertMulti(batch,true)
 rememberCopy({batch},cut)
 if(cut)deleteMulti()
}
function insertMulti(batch,offset){
 const items=structuredClone(batch)
 let n=nextNumber()
 items.filter(a=>a.number).sort((a,b)=>a.number-b.number).forEach(a=>a.number=n++)
 if(offset)for(const a of items)for(const p of a.points){p[0]+=24;p[1]+=24}
 model.items.push(...items);selectMany(items);commit()
}
function groupKeys(e){
 if(drag||reading||e.isComposing||e.target.closest('input,textarea,select,[contenteditable]'))return false
 if(e.ctrlKey&&e.code==='KeyA'){
  e.preventDefault();if(draft)finishDraft()
  selectMany(model.items);return true
 }
 if(multi.size&&e.ctrlKey&&['KeyD','KeyC','KeyX'].includes(e.code)){
  e.preventDefault();e.stopImmediatePropagation()
  if(!e.repeat)copyMulti(e.code==='KeyD',e.code==='KeyX')
  return true
 }
 return false
}
document.addEventListener('keydown',e=>{
 const field=e.target
 if(!field.matches?.('input[inputmode=numeric],input[inputmode=decimal],#pixels,#opacity,#tolerance')||!['ArrowUp','ArrowDown'].includes(e.key))return
 e.preventDefault()
 const n=Number(field.value.replace(',','.'))||0
 const min=field===fontSize?1:0,max=field===opacity?100:field===tolerance?100:field===fontSize?999:Infinity
 field.value=Math.min(max,Math.max(min,Math.round((n+(e.key==='ArrowUp'?1:-1))*100)/100))
 field.dispatchEvent(new Event('change',{bubbles:true}))
 field.focus();field.select()
},true)
