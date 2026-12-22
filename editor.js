const $=s=>document.querySelector(s), c=$('canvas'),ctx=c.getContext('2d'),area=$('main')
let newest=null
let percent=100,stack=[],pos=-1,selected=-1,kind=0,armed=false,drag=null,hover=-1
let model={turn:0,items:[]},photo=new Image()
const names=['Стрелка','Линия','Прямоугольник','Текст','Карандаш','Заливка области','Нумерация','Распознавание текста','Вырезать вертикальную полосу','Выделить']
const icons=[0xec1d,0xe999,0xe94e,0xeac9,0xeac7,0xe664,0xec2d,0xe803,0xeb10,0xeb0c]
const tools=$('#tools')
tools.innerHTML='<div id="picker"><button id="arrow" aria-label="Стрелка"></button><div id="variants" hidden><button aria-label="Стандартная">&#xec1d;</button><button aria-label="Настраиваемая">&#xe634;</button></div></div>'
tools.insertAdjacentHTML('beforeend','<div id="lineTool"><button id="line" aria-label="Линия">&#xe999;</button><div id="lineMenu" hidden><button aria-label="Прямая">&#xe999;</button><button aria-label="Ломаная">&#xec1e;</button><button aria-label="Кривая Безье"><img class="curveIcon" src="bezier.svg" alt="Безье"></button></div></div>')
icons.slice(2).forEach((code,i)=>{
 const b=document.createElement('button')
 b.disabled=i!==2&&i!==3;if(i===3)b.id="bucket";if(i===2)b.id="pencil";b.title=i===3?'Заливка':names[i+2];b.textContent=String.fromCharCode(code);tools.append(b)
})
// A return to the trigger or its panel cancels a pending dismissal.
function dismissOnLeave(nodes,close){
 let timer
 function cancel(){clearTimeout(timer)}
 function leave(e){
  cancel()
  if(!nodes.some(n=>e.relatedTarget instanceof Node&&n.contains(e.relatedTarget)))timer=setTimeout(close,300)
 }
 for(const node of nodes){
  node.addEventListener('mouseenter',cancel)
  node.addEventListener('mouseleave',leave)
 }
 return cancel
}
function menus(root,button,panel){
 let timer
 const cancel=dismissOnLeave([root,panel],()=>show(false))
 function show(v){
  cancel();clearTimeout(timer);panel.hidden=!v;button.setAttribute('aria-expanded',v)
  if(v&&panel.classList.contains('longMenu')&&!panel.classList.contains('nestedOrders')){
   panel.style.transform=''
   const shift=Math.min(0,Math.max(600,document.documentElement.clientWidth)-224-panel.getBoundingClientRect().right)
   if(shift<0)panel.style.transform='translateX('+shift+'px)'
  }
 }
 function wait(){cancel();clearTimeout(timer);if(panel.hidden)timer=setTimeout(()=>show(true),500)}
 root.onmouseenter=wait
 root.onmouseleave=()=>clearTimeout(timer)
 button.onkeydown=e=>{if(e.key==='ArrowDown'){e.preventDefault();wait()}}
 const hide=()=>show(false)
 hide.open=()=>show(true)
 return hide
}
const hideZoom=menus($('#scale'),$('#zoom'),$('#menu')),hideTypes=menus($('#picker'),$('#arrow'),$('#variants'))
$('#zoom').onclick=e=>{if(e.detail===0||!$('#scale').matches(':hover'))$('#scale').onmouseenter()}
const flip=$('#flip'),axes=$('#axes')
const hideMirror=menus($('#mirror'),flip,axes)
let axis=0
function reflect(i){
 hideMirror()
 if(selected<0||drag)return
 axis=i
 const points=model.items[selected].points,values=points.map(p=>p[i])
 const sum=Math.min(...values)+Math.max(...values)
 for(const p of points)p[i]=sum-p[i]
 if(framed(active()))active().rotation=-(active().rotation||0)
 flip.textContent=axes.children[i].textContent
 flip.setAttribute('aria-label',axes.children[i].getAttribute('aria-label'))
 Array.from(axes.children).forEach((button,j)=>button.setAttribute('aria-pressed',j===i))
 hover=-1
 if(stack[pos]!==JSON.stringify(model))commit();else draw()
}
flip.onclick=()=>reflect(axis)
Array.from(axes.children).forEach((button,i)=>button.onclick=()=>reflect(i))
const hideLine=menus($('#lineTool'),$('#line'),$('#lineMenu'))
let lastArrow=0,lastLine=2
$('#line').onclick=()=>{hideLine();if(armed&&kind>=2&&kind<5)deselect();else activate(lastLine)}
Array.from($('#lineMenu').children).forEach((b,i)=>b.onclick=()=>activate(i+2))
function activate(n){
 clearRegion()
 hideColor();hideOutline();hideMirror();hideOrder()
 hideLine()
 if(n>=2&&n<5)lastLine=n;else if(n<2)lastArrow=n
 kind=n;selected=-1;armed=true;hover=-1;hideTypes();draw()
}
$('#arrow').onclick=()=>{hideTypes();if(armed&&kind<2)deselect();else activate(lastArrow)}
Array.from($('#variants').children).forEach((b,i)=>b.onclick=()=>activate(i))
$('#menu').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{
 zoom([percent-25,percent+25,fit(),25,50,100,200][i]);if(i>1)hideZoom()
})
function zoom(n){
 percent=Math.min(800,Math.max(1,Math.round(n)))
 $('#zoom').textContent=percent+'%'
 const w=c.width*810/1280*percent/100,h=w*c.height/c.width
 c.style.width=w+'px';c.style.height=h+'px'
 draw();area.scrollLeft=(w-area.clientWidth)/2
 area.scrollTop=(h-area.clientHeight+28)/2
}
function fit(){return Math.floor(100*1280/810*Math.min(area.clientWidth/c.width,(area.clientHeight-28)/c.height))}

function commit(){
 stack.splice(++pos,Infinity,JSON.stringify(model))
 if(stack.length>100){stack.shift();pos--}
 if(rasters.size>0){
  const used=new Set([storedObject?.image,...(storedObject?.batch||[]).map(a=>a.image)])
  for(const entry of stack)for(const m of entry.matchAll(/"(?:image|background)":(\d+)/g))used.add(Number(m[1]))
  for(const id of rasters.keys())if(!used.has(id))rasters.delete(id)
 }
 draw()
}
function restore(){
 clearRegion()
 model=JSON.parse(stack[pos]);selected=-1;armed=false;hover=-1;resize()
}
function resize(){
 const photo=backgroundSource()
 c.width=model.turn%2?photo.height:photo.width
 c.height=model.turn%2?photo.width:photo.height
 zoom(percent)
}
$('#undo').onclick=()=>{if(pos>0){pos--;restore()}}
$('#redo').onclick=()=>{if(pos+1<stack.length){pos++;restore()}}

function resetImage(){
 if(!photo.naturalWidth)return
 clearRegion();stopReading();lastResult=null;masks.clear()
 draft=null;drag=null;newest=null;selected=hover=-1;armed=false
 model={turn:0,items:[]};stack=[];pos=-1
 resize();zoom(Math.min(100,fit()));commit()
}
$('#exit').onclick=resetImage
function loadImage(src,png=src.startsWith("data:image/png")){
 const img=new Image()
 img.onload=()=>{
  c.classList.toggle("pngSource",png)
  photo=img
  resetImage()
  if(src.startsWith('blob:'))URL.revokeObjectURL(src)
 }
 img.onerror=()=>alert('Не удалось открыть изображение')
 img.src=src
}
function openFile(file){if(file)loadImage(URL.createObjectURL(file),file.type==='image/png'||/\.png$/i.test(file.name))}
$('input[type=file]').onchange=e=>{openFile(e.target.files[0]);e.target.value=''}
// Check the target before a line editor can remove the double-clicked node.
area.addEventListener('dblclick',e=>{
 if(e.target===c){
  if(armed||draft||drag||strip||selecting||reading||editingRect)return
  const p=point(e)
  if(hit(p)>=0||dot(p)>=0||radiusHit(p)>=0)return
 }else if(e.target!==area)return
 e.preventDefault()
 e.stopPropagation()
 $('input[type=file]').click()
},true)
window.ondragover=e=>e.preventDefault()
window.ondrop=e=>{e.preventDefault();openFile(e.dataTransfer.files[0])}
function point(e){
 const r=c.getBoundingClientRect()
 return [Math.round((e.clientX-r.left)*c.width/r.width),Math.round((e.clientY-r.top)*c.height/r.height)]
}

const badgeDiameter=40,badgeFontSize=22
const unit=()=>1280/810*100/percent
function badge(g,a){
 if(a.points[0][0]<0||a.points[0][1]<0||a.points[0][0]>c.width||a.points[0][1]>c.height)return
 const [p,q]=a.points,dx=p[0]-q[0],dy=p[1]-q[1],len=Math.hypot(dx,dy)||1
 const radius=badgeDiameter/2,offset=radius+10*unit()
 let x,y
 for(const angle of [0,1,-1,1.6,-1.6,2.4,-2.4,Math.PI]){
  x=Math.max(radius,Math.min(c.width-radius,p[0]+(dx*Math.cos(angle)-dy*Math.sin(angle))*offset/len))
  y=Math.max(radius,Math.min(c.height-radius,p[1]+(dy*Math.cos(angle)+dx*Math.sin(angle))*offset/len))
  if(Math.hypot(x-p[0],y-p[1])>=offset-1&&Math.hypot(x-q[0],y-q[1])>=offset-1)break
 }
 g.save();g.beginPath();g.arc(x,y,radius,0,Math.PI*2)
 g.fillStyle=color(a);g.fill()
 const [r,b,t]=color(a).slice(1).match(/../g).map(n=>parseInt(n,16))
 g.fillStyle=r*.299+b*.587+t*.114>150?'black':'white'
 g.font='bold '+badgeFontSize+'px Inter,Arial';g.textAlign='center';g.textBaseline='middle'
 g.fillText(a.number,x,y,34);g.restore()
}
const layer=document.createElement('canvas')
function arrow(g,a){
 if(isRect(a))return paintRect(g,a)
 if(a.kind===8)return paintImage(g,a)
 if(a.kind===5)return paintPencil(g,a)
 const [[x,y],[u,v]]=a.points,d=Math.hypot(u-x,v-y)
 if(!d&&a.kind<3)return
 const k=Math.min(1280/810,d/115),o=outlineFor(a)
 const path=new Path2D()
 const directions=[Math.PI,0]
 path.moveTo(0,0)
 if(a.kind>=2){
  const pts=ordered(a).map(([px,py])=>[px-x,py-y])
  for(const i of [0,1]){
   const tip=i?pts.at(-1):pts[0],adj=i?pts.at(-2):pts[1]
   const angle=Math.atan2(tip[1]-adj[1],tip[0]-adj[0])
   directions[i]=angle
   if(a.tips[i]>=3){tip[0]-=7*k*Math.cos(angle);tip[1]-=7*k*Math.sin(angle)}
  }
  path.moveTo(...pts[0])
  if(a.kind===4){
   for(let i=1;i<pts.length;i+=3)path.bezierCurveTo(...pts[i],...pts[i+1],...pts[i+2])
  }else for(const pt of pts.slice(1))path.lineTo(...pt)
 }else if(a.kind){
  const trim=t=>t>=3?7*k:0
  path.moveTo(trim(a.tips[0]),0);path.lineTo(d-trim(a.tips[1]),0)
 }else{
  for(const [dx,dy] of [[28,9],[37,22.5],[0,0],[37,-22.5],[28,-9]])path.lineTo(d-dx*k,dy*k)
  path.closePath()
 }
 function paint(p){
  p.save()
  p.globalAlpha=g===ctx?a.alpha??1:1
  p.lineJoin='round'
  if(!a.kind){
   p.fillStyle=color(a);p.fill(path)
  }
  if(o.width){
   const w=o.width*1280/810
   p.globalAlpha=g===ctx?o.alpha:1
   p.strokeStyle=o.color;p.lineWidth=w;p.lineCap='butt'
   if(o.dashed)p.setLineDash([2*w,2*w])
   p.stroke(path)
   if(a.kind){
    p.setLineDash([]);p.fillStyle=o.color
    a.tips.forEach((type,i)=>{
     if(!type)return
     p.save();p.translate(i?(a.kind>=2?u-x:d):0,i&&a.kind>=2?v-y:0);p.rotate(directions[i])
     p.beginPath()
     if(type>=3)p.arc(0,0,7*k,0,Math.PI*2)
     else{
      const length=(type===1?18:22)*k,half=(type===1?18:11)*k
      p.moveTo(-length,-half);p.lineTo(0,0);p.lineTo(-length,half)
     }
     if(type===2||type===4)p.fill();else p.stroke()
     p.restore()
    })
   }
  }
  p.restore()
 }
 const angle=a.kind>=2?0:Math.atan2(v-y,u-x)
 g.save()
 if(g===ctx&&a.shadow){
  // Composite once so neither the shaft nor the outline casts an internal shadow.
  const pad=Math.ceil(24*k+o.width*1280/810+3)
  const xs=a.points.map(p=>p[0]),ys=a.points.map(p=>p[1])
  const left=Math.max(0,Math.floor(Math.min(...xs))-pad),top=Math.max(0,Math.floor(Math.min(...ys))-pad)
  if(left>=c.width||top>=c.height||Math.max(...xs)+pad<=0||Math.max(...ys)+pad<=0){g.restore();return}
  layer.width=Math.min(c.width,Math.ceil(Math.max(...xs))+pad)-left
  layer.height=Math.min(c.height,Math.ceil(Math.max(...ys))+pad)-top
  const p=layer.getContext('2d')
  p.translate(x-left,y-top);p.rotate(angle);paint(p)
  g.shadowBlur=7;g.shadowColor='#0009';g.shadowOffsetY=4
  g.drawImage(layer,left,top)
 }else{
  g.translate(x,y);g.rotate(angle);paint(g)
 }
 g.restore()
 if(a.number)badge(g,a)
}
function draw(dots=true){
 const a=model.items[selected]
 refreshSettings(a)
 syncRectUI(a)
 syncType(a)
 $('#arrow').textContent=String.fromCharCode(lastArrow?0xe634:0xec1d)
 $('#arrow').setAttribute('aria-pressed',armed&&kind<2)
 pencil.setAttribute('aria-pressed',armed&&kind===5)
 $('#line').setAttribute('aria-pressed',armed&&kind>=2&&kind<5)
 $('#line').innerHTML=$('#lineMenu').children[lastLine-2].innerHTML
 Array.from($('#lineMenu').children).forEach((b,i)=>b.setAttribute('aria-pressed',lastLine===i+2))
 Array.from($('#variants').children).forEach((b,i)=>b.setAttribute('aria-pressed',lastArrow===i))
 $('#undo').disabled=pos<=0;$('#redo').disabled=pos+1>=stack.length
 if(!photo.naturalWidth)return
 renderBackground()
 model.items.forEach(item=>arrow(ctx,item))
 if(draft)drawDraft()
 if(multi.size){if(dots)drawMulti();c.style.cursor='default';return}
 if(a&&dots&&a.kind===4)guides(a)
 if(framed(a)&&dots){if(!drag?.newItem){pencilFrame(a);if(isRect(a))rectGrips(a)}}
 else if(a&&dots)a.points.forEach(([x,y],i)=>{
  ctx.beginPath()
  const r=(i===hover?5:3)*unit()
  if(a.kind>=3&&!isHandle(a,i))ctx.rect(x-r,y-r,2*r,2*r)
  else ctx.arc(x,y,a.kind>=3?r:r-1,0,Math.PI*2)
  ctx.fillStyle='white';ctx.fill();ctx.strokeStyle='#7b62f8';ctx.lineWidth=unit();ctx.stroke()
 })
 if(dots)drawRadiusDots()
 renderRegion(dots)
 c.style.cursor=selecting?'crosshair':filling()?bucketCursor:drag?.origin?'grabbing':armed?'crosshair':hover>=0?'grab':'default'
 if(strip&&dots)drawStrip()
}

const probe=document.createElement('canvas')
probe.width=probe.height=9
const g=probe.getContext('2d',{willReadFrequently:true})
function hit([x,y]){
 for(let i=model.items.length-1;i>=0;i--){
  g.clearRect(0,0,9,9);g.save();g.translate(4.5,4.5);g.scale(1/unit(),1/unit());g.translate(-x,-y)
  arrow(g,model.items[i]);g.restore()
  if(g.getImageData(0,0,9,9).data.some((v,n)=>n%4===3&&v>25))return i
 }
 return -1
}
function dot([x,y]){
 if(multi.size)return -1
 if(framed(active()))return frameGrip(active(),x,y)
 return model.items[selected]?.points.findIndex(([u,v])=>Math.hypot(x-u,y-v)<9*unit())??-1
}
function deselect(){
 clearRegion()
 selected=hover=-1;armed=false;draw()
}
area.onpointerdown=e=>{if(e.target===area&&!drag)deselect()}
c.onpointerdown=e=>{
 if(e.button||drag||!photo.naturalWidth)return
 if(strip)return startStrip(e)
 if(selecting)return regionStart(e)
 if(filling()){flood(e);return}
 const p=point(e),end=dot(p)
 if(multiDown(e,p,end))return
 if(startRadius(p,e))return
 clearRadiusHover()
 if(armed&&kind===7&&isText(presets[7])&&end<0&&!isText(model.items[hit(p)])){
  beginText(p,e);return
 }
 if(!draft&&armed&&kind>=3&&kind<5&&active()===newest&&end<0&&hit(p)<0){deselect();return}
 if(draft||(armed&&kind>=3&&kind<5&&end<0&&hit(p)<0)){
  addAnchor(p);return
 }
 if(end>=0&&framed(active()))drag={end,box:pencilBox(active()),original:active().points,down:p}
 else if(end>=0)drag={end,original:model.items[selected].points}
 else if(armed&&hit(p)<0){
  drag={end:1,newItem:true,down:p}
  selected=model.items.push(createShape(kind,kind===7?corners(...p,0,0):kind===5?[p]:[p,p]))-1
 }else{
  selected=hit(p);hover=-1
  if(selected<0){draw();return}
  const a=model.items[selected]

  if(a!==newest)armed=false
  drag={origin:p,original:a.points,end:-1}
 }
 if(isRect(active())){
  altCornerTarget=null
  drag.last=p
  if(drag.newItem)stretchRect(p,e)
 }
 hover=drag.end;c.setPointerCapture(e.pointerId);draw()
}
function moveBody(p){
 const delta=p.map((v,i)=>v-drag.origin[i])
 model.items[selected].points=drag.original.map(([x,y])=>[x+delta[0],y+delta[1]])
}
c.onpointermove=e=>{
 if(drag?.group)return moveMulti(point(e))
 if(strip)return moveStrip(e)
 if(selecting)return regionMove(e)
 if(filling())return
 if(draft){draft.cursor=point(e);draw();return}
 const p=point(e)
 const hitIndex=drag?-1:hit(p)
 if(!drag&&trackRadius(p,hitIndex))return
 if(drag?.radius){updateRadius(p);draw();return}
 if(drag?.origin){moveBody(p);draw();return}
 if(drag?.newItem&&isRect(active())){stretchRect(p,e);draw();return}
 if(drag&&framed(active())){updatePencil(p,e);draw();return}
 if(drag){updateNode(p,e.altKey);draw();return}
 const i=dot(p)
 if(i!==hover){hover=i;draw()}
 if(framed(active())&&i>=0)c.style.cursor=frameCursor(i,active())
 if(i<0)c.style.cursor=hitIndex>=0?'grab':armed?'crosshair':'default'
}
c.onpointerleave=()=>{if(!drag)clearRadiusHover();if(draft){draft.cursor=null;draw();return}if(!drag&&hover!==-1){hover=-1;draw()}}
function finish(e,cancel){
 if(drag?.group)return finishMulti(e,cancel)
 if(strip)return endStrip(e,cancel)
 if(selecting)return regionEnd(e,cancel)
 if(!drag)return
 const a=model.items[selected],{end,newItem,original}=drag
 if(drag.radius){
  if(cancel)a.radii=drag.before;else updateRadius(point(e))
  drag=null;if(cancel)draw();else saveStyle();return
 }
 if(drag.origin){
  if(cancel)a.points=original
  else moveBody(point(e))
  drag=null
  if(stack[pos]!==JSON.stringify(model))commit();else draw()
  return
 }
 if(isRect(a)&&newItem)return endRect(e,cancel)
 if(framed(a))return endPencil(e,cancel)
 if(!cancel)updateNode(point(e),e.altKey)
 const [[x,y],[u,v]]=a.points
 drag=null;hover=-1
 if(cancel||Math.hypot(u-x,v-y)<4*unit()){
  if(newItem){model.items.pop();selected=-1;armed=false}else a.points=original
  draw();return
 }
 if(newItem)newest=a
 if(stack[pos]!==JSON.stringify(model))commit();else draw()
}
c.onpointerup=e=>finish(e,false)
c.onpointercancel=e=>finish(e,true)
document.onkeydown=e=>{
 if(draft&&e.key==='Escape'){e.preventDefault();finishDraft();return}
 if(!e.target.closest?.('input,textarea,[contenteditable]')&&active()&&!drag){
  if(e.ctrlKey&&(e.code==='KeyD'||e.key.toLowerCase()==='d')){e.preventDefault();if(!e.repeat)$('#duplicate').click();return}
  if(e.key==='Delete'){
   e.preventDefault()
   removeSelection();return
  }
 }
 if(e.key==='Escape'){hideLine();hideTypes();hideZoom();hideMirror();hideOrder();hideColor();hideOutline();finish(e,true);deselect()}
 if(e.ctrlKey&&(e.code==='KeyO'||e.key.toLowerCase()==='o')){e.preventDefault();$('input[type=file]').click()}
}
const active=()=>model.items[selected]
const color=a=>a.color||'#c2140a'
const nextNumber=()=>1+Math.max(0,...model.items.map(o=>o.number||0))
function removeSelection(){
 if(multi.size)return deleteMulti()
 const [removed]=model.items.splice(selected,1)
 if(removed.number)for(const a of model.items)if(a.number>removed.number)a.number--
 selected=hover=-1;commit()
}
$('#duplicate').onclick=()=>multi.size?copyMulti(true):insertObject(active())
function insertObject(source,offset=true){
 if(source.batch)return insertMulti(source.batch,offset)
 clearRegion()
 const a=structuredClone(source)
 for(let j=0;j<2;j++){
  const values=a.points.map(p=>p[j]),limit=j?c.height:c.width
  const room=limit-Math.max(...values),back=Math.min(...values)
  const shift=!offset?0:room>=24||room>=back?Math.min(24,room):-Math.min(24,back)
  a.points.forEach(p=>p[j]+=shift)
 }
 if(a.number)a.number=nextNumber()
 selected=model.items.push(a)-1;newest=a;commit()
}
$('#shade').onclick=()=>{const a=settingsTarget();a.shadow=!a.shadow;saveStyle()}
$('#numbering').onclick=()=>{
 const a=settingsTarget()
 if(!active()){a.number=!a.number;draw();return}
 if(a.number){
  for(const b of model.items)if(b.number>a.number)b.number--
  delete a.number
 }else a.number=nextNumber()
 saveStyle()
}
const hideOrder=menus($('#layers'),$('#order'),$('#orders'))
Array.from($('#orders').children).forEach((b,i)=>b.onclick=()=>{
 hideOrder()
 const list=model.items
 const target=Math.max(0,Math.min(list.length-1,[list.length-1,selected+1,selected-1,0][i]))
 if(target===selected)return
 list.splice(target,0,list.splice(selected,1)[0]);selected=target;commit()
})
const palette=$('#palette'),hex=$('#hex'),opacity=$('#opacity')
