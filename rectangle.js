const rectTool=tools.children[2],isRect=a=>a?.kind===7,rectScale=1280/810
rectTool.id='rectangle';rectTool.disabled=false
presets[7]={kind:7,color:'#ffffff',alpha:1,rotation:0,outline:{color:'#000000',width:2,alpha:1,dashed:false},
 radii:[0,0,0,0],separate:false,text:'',font:{size:24,color:'#000000',alpha:1}}
let textPaint=false,editingRect=null
function stretchRect([u,v],e){
 const a=active(),[x,y]=drag.down
 const dx=u-x,dy=v-y,alt=!!e.altKey
 const {w,h}=rectBox(a)
 const ratio=w&&h?w/h:a.form==='brace' ? .23 : 1
 if(alt&&!drag.alt)drag.altRatio=ratio
 if(e.shiftKey&&!drag.shift)drag.shiftRatio=ratio
 drag.alt=alt;drag.shift=e.shiftKey;drag.last=[u,v]
 let width=Math.abs(dx),height=Math.abs(dy)
 if(isMarker(a)&&Math.max(width,height)<3*unit()){
  const size=badgeDiameter
  a.points=corners(x-size/2,y-size/2,size,size)
  return
 }
 if(e.shiftKey||isMarker(a)){
  const lock=isMarker(a)||hasCorners(a)||a.form==='oval'?1:alt?drag.altRatio:drag.shiftRatio
  height=Math.max(height,width/lock);width=height*lock
 }
 a.points=alt?corners(x-width,y-height,2*width,2*height):
  corners(dx<0?x-width:x,dy<0?y-height:y,width,height)
}
function endRect(e,cancel){
 if(!cancel)stretchRect(point(e),e)
 if(isText(active()))return finishTextBox(cancel)
 const a=active(),{w,h}=rectBox(a)
 drag=null;hover=-1
 if(cancel||Math.min(w,h)<3*unit()){
  model.items.pop();selected=-1
  if(!cancel)armed=false
  draw();return
 }
 clampRadii(a);newest=a;commit()
}
// Local coordinates keep corner identity through rotations and reflections.
function rectBox(a){
 const [[x,y],b,,d]=a.points
 const w=Math.hypot(b[0]-x,b[1]-y),h=Math.hypot(d[0]-x,d[1]-y)
 const matrix=new DOMMatrix([(b[0]-x)/(w||1),(b[1]-y)/(w||1),(d[0]-x)/(h||1),(d[1]-y)/(h||1),x,y])
 const limit=Math.min(w,h)/2
 return {w,h,matrix,limit}
}
function clampRadii(a){
 const max=Math.floor(rectBox(a).limit/rectScale+1e-6)
 a.radii=a.radii.map(r=>Math.min(r,max))
}
function paintRect(p,a){
 const {matrix,w,h,limit}=rectBox(a)
 if(!limit)return
 const path=new Path2D(),o=outlineFor(a)
 if(isText(a))path.rect(0,0,w,h)
 else if(a.form)shapePath(path,a.form,w,h)
 else path.roundRect(0,0,w,h,a.radii.map(r=>Math.min(r*rectScale,limit)))
 p.save();p.transform(matrix.a,matrix.b,matrix.c,matrix.d,matrix.e,matrix.f)
 if(contourOnly(a)){
  p.lineWidth=o.width*rectScale;p.strokeStyle=o.color
  p.lineJoin='round';p.lineCap=o.dashed?'butt':'round'
  if(p!==g){
   p.globalAlpha=o.alpha
   if(o.dashed)p.setLineDash([2*p.lineWidth,2*p.lineWidth])
   if(a.shadow){p.shadowColor='#0009';p.shadowBlur=7;p.shadowOffsetY=4}
  }
  if(o.width)p.stroke(path)
  p.restore()
  if(a.number)badge(p,a)
  return
 }
 if(p===g){p.fillStyle='black';p.fill(path);p.restore();return}
 p.save()
 if(a.shadow){p.shadowColor='#0008';p.shadowBlur=8;p.shadowOffsetY=4}
 p.globalAlpha=a.alpha;p.fillStyle=a.color;p.fill(path)
 if(a.alpha)p.shadowColor='transparent'
 if(!isMarker(a)&&o.width&&o.alpha){
  p.strokeStyle=o.color;p.lineWidth=o.width*rectScale;p.globalAlpha=o.alpha
  if(o.dashed)p.setLineDash([2*p.lineWidth,2*p.lineWidth])
  p.stroke(path)
 }
 p.restore()
 if(isMarker(a)){p.clip(path);paintMarker(p,a,w,h)}
 else if(a.text&&a!==editingRect){rectText(p,a,w,h)}
 p.restore()
 if(a.number&&!isMarker(a))badge(p,a)
}
const fontRule=(f,size)=>(f.italic?'italic ':'')+(f.bold?'700 ':'400 ')+size+'px "'+(f.family||'Inter')+'",Arial,sans-serif'
const cornerImages=["PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjEyIiBoZWlnaHQ9IjEyIiB2aWV3Qm94PSIwIDAgMTIgMTIiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSImIzIwODsmIzE1OTsmIzIwODsmIzE4NzsmIzIwOTsmIzE0MjsmIzIwOTsmIzEyOTsmIzIwODsmIzE4NDsmIzIwODsmIzE4NjsmIzIwODsmIzE4NDsiPgo8Y2lyY2xlIGlkPSJFbGxpcHNlIDI3MyIgY3g9IjYiIGN5PSI2IiByPSIzIiBmaWxsPSIjN0I2MkY4IiBmaWxsLW9wYWNpdHk9IjAuNzUiLz4KPC9nPgo8L3N2Zz4K","PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjEyIiBoZWlnaHQ9IjEyIiB2aWV3Qm94PSIwIDAgMTIgMTIiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSImIzIwODsmIzE1OTsmIzIwODsmIzE4NzsmIzIwOTsmIzE0MjsmIzIwOTsmIzEyOTsmIzIwODsmIzE4NDsmIzIwODsmIzE4NjsmIzIwODsmIzE4NDsiPgo8Y2lyY2xlIGlkPSJFbGxpcHNlIDI3MyIgY3g9IjYiIGN5PSI2IiByPSIyLjUiIHN0cm9rZT0iIzdCNjJGOCIgc3Ryb2tlLW9wYWNpdHk9IjAuNzUiLz4KPC9nPgo8L3N2Zz4K","PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE2IiBoZWlnaHQ9IjE2IiB2aWV3Qm94PSIwIDAgMTYgMTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSImIzIwODsmIzE1OTsmIzIwODsmIzE4NzsmIzIwOTsmIzE0MjsmIzIwOTsmIzEyOTsmIzIwODsmIzE4NDsmIzIwODsmIzE4NjsmIzIwODsmIzE4NDsgJiMyMDg7JiMxODk7JiMyMDg7JiMxOTA7JiMyMDg7JiMxNzg7JiMyMDk7JiMxMzk7JiMyMDg7JiMxODE7Ij4KPGcgaWQ9IkVsbGlwc2UgMjczIj4KPGNpcmNsZSBjeD0iOCIgY3k9IjgiIHI9IjMiIGZpbGw9IndoaXRlIi8+CjxjaXJjbGUgY3g9IjgiIGN5PSI4IiByPSIyLjUiIHN0cm9rZT0iIzdCNjJGOCIgc3Ryb2tlLW9wYWNpdHk9IjAuNzUiLz4KPC9nPgo8L2c+Cjwvc3ZnPgo="].map(data=>{
 const img=new Image();img.src='data:image/svg+xml;base64,'+data;return img
})
function rectGrips(a){
 const img=cornerImages[2],u=unit()
 if(!img.naturalWidth)return
 pencilBox(a).handles.slice(0,4).forEach(([x,y],i)=>{
  const r=(i===hover?11:8)*u
  ctx.drawImage(img,x-r,y-r,2*r,2*r)
 })
}
let hoverRect=null,radiusTimer,radiusVisible=false
function clearRadiusHover(){
 clearTimeout(radiusTimer);hoverRect=null
 if(radiusVisible){radiusVisible=false;draw()}
}
function radiusDots(a){
 const {matrix,w,h,limit}=rectBox(a)
 return a.radii.map((r,i)=>{
  const d=Math.min(limit,r?rectScale*r:12*unit())
  const q=matrix.transformPoint(new DOMPoint(i===1||i===2?w-d:d,i>=2?h-d:d))
  return [q.x,q.y]
 })
}
function drawRadiusDots(){
 if(!radiusVisible||editingRect||!model.items.includes(hoverRect)||strip||selecting||reading)return
 const img=cornerImages[+hoverRect.separate],u=unit()
 if(img.naturalWidth)for(const [x,y] of radiusDots(hoverRect))ctx.drawImage(img,x-6*u,y-6*u,12*u,12*u)
}
function radiusHit(p){
 return radiusVisible&&model.items.includes(hoverRect)?radiusDots(hoverRect).findIndex(([x,y])=>Math.hypot(x-p[0],y-p[1])<=6*unit()):-1
}
function trackRadius(p,hitIndex){
 if(radiusHit(p)>=0){c.style.cursor='pointer';return true}
 const item=model.items[hitIndex],next=hasCorners(item)?item:null
 if(next!==hoverRect){
  clearRadiusHover();hoverRect=next
  if(next)radiusTimer=setTimeout(()=>{
   if(!drag&&!editingRect&&hoverRect===next){radiusVisible=true;draw()}
  },500)
 }
 return false
}
function startRadius(p,e){
 const index=radiusHit(p)
 if(index<0)return false
 selected=model.items.indexOf(hoverRect)
 if(hoverRect!==newest)armed=false
 drag={radius:true,index,before:hoverRect.radii.slice(),down:p}
 c.setPointerCapture(e.pointerId);return true
}
function changeRadius(a,index,value){
 const n=Math.max(0,Math.round(value))
 if(a.separate)a.radii[index]=n
 else a.radii.fill(n)
 if(a.points)clampRadii(a)
}
function updateRadius(p){
 const a=active(),{w,h,matrix}=rectBox(a),i=drag.index
 if(p.every((v,j)=>v===drag.down[j])){a.radii=drag.before.slice();return}
 const {x,y}=matrix.inverse().transformPoint(new DOMPoint(...p))
 changeRadius(a,i,((i===1||i===2?w-x:x)+(i>=2?h-y:y))/(2*rectScale))
}

outline.insertAdjacentHTML('beforeend',`
<div id="radiusLabel">Скругления</div><div id="radiusRow">
<label><img src="cornerAll.svg" alt=""><input aria-label="Все углы" inputmode="numeric"></label>
<div id="radiusGrid" hidden></div>
<button id="corners" title="Углы по отдельности · Alt" aria-label="Углы по отдельности">&#xe95f;</button></div>`)
const radiusRow=$('#radiusRow'),radiusGrid=$('#radiusGrid'),allRadius=radiusRow.querySelector('input')
const cornerFields=['Верхний левый','Верхний правый','Нижний правый','Нижний левый'].map((name,i)=>{
 const field=document.createElement('input')
 field.inputMode='numeric';field.setAttribute('aria-label',name);field.title=name
 radiusGrid.append(field);return field
})
radiusGrid.insertAdjacentHTML('beforeend','<i></i>'.repeat(4))
function numeric(field,update){
 field.onfocus=()=>field.select()
 field.onchange=()=>{
  const n=Number(field.value.replace(',','.'))
  if(field.value.trim()&&Number.isFinite(n))update(n)
  field.blur();draw()
 }
 field.onkeydown=e=>{if(e.key==='Enter')field.blur()}
}
;[allRadius,...cornerFields].forEach((field,i)=>numeric(field,n=>{
 const a=settingsTarget()
 if(!isRect(a))return
 changeRadius(a,Math.max(0,i-1),n);saveStyle()
}))
function toggleCorners(a){
 if(!hasCorners(a))return
 if(a.points&&active()!==a){selected=model.items.indexOf(a);armed=false}
 a.separate=!a.separate
 if(a.points&&!drag)saveStyle();else draw()
}
$('#corners').onclick=()=>toggleCorners(settingsTarget())
const textRoot=document.createElement('div')
textRoot.id='rectType'
textRoot.innerHTML=`<button id="typeButton" title="Текст" aria-label="Текст">&#xeac9;</button>
<div id="fontMenu" hidden><div class="fontTop"><span>Inter</span><input id="fontSize" aria-label="Размер текста" inputmode="numeric"></div>
<div class="fontRow"><i></i><button disabled title="Выравнивание">&#xe6c0;</button><i></i><button disabled title="Положение">&#xe6f1;</button><i></i><button id="fontInk" title="Цвет текста" aria-label="Цвет текста"></button></div></div>`
$('#shade').before(textRoot)
const fontMenu=$('#fontMenu'),fontSize=$('#fontSize'),fontInk=$('#fontInk')
const stylesRect=['bold','italic','underline','strike'].map((key,i)=>{
 const b=btn(['Жирный','Курсив','Подчёркивание','Зачёркивание'][i],[0xe6c3,0xe6c6,0xe6ce,0xe6cb][i])
 b.onclick=()=>{const f=settingsTarget().font;f[key]=!f[key];saveStyle()}
 $('.fontRow').insertBefore(b,$('.fontRow i'));return [b,key]
})
numeric(fontSize,n=>{if(isRect(settingsTarget())){settingsTarget().font.size=Math.max(1,Math.min(999,Math.round(n)));saveStyle()}})
let typeTimer
function closeType(){
 clearTimeout(typeTimer);fontMenu.hidden=true;hideTypography()
 $('#typeButton').setAttribute('aria-expanded',false)
}
$('#typeButton').onclick=()=>{
 if(!fontMenu.hidden){closeType();return}
 clearTimeout(typeTimer)
 typeTimer=setTimeout(()=>{
  if(isRect(settingsTarget())){fontMenu.hidden=false;$('#typeButton').setAttribute('aria-expanded',true)}
 },500)
}
fontInk.onclick=()=>openColors(false,true)
document.addEventListener('pointerdown',e=>{
 if(!e.target.closest('#rectType,#palette,#directAlign'))closeType()
},true)
const objectMore=btn('Ещё',0xeab4)
const optionsMenu=listing.cloneNode(true)
optionsMenu.hidden=true
const objectWrap=document.createElement('div')
objectWrap.className='pickRoot objectCommands'
objectWrap.append(objectMore,optionsMenu);$('#settings').append(objectWrap)
const hideObjectMore=menus(objectWrap,objectMore,optionsMenu)
const orderSub=optionsMenu.lastElementChild,firstOrder=optionsMenu.firstElementChild
const hideSub=menus(firstOrder,firstOrder,orderSub)
function closeObjectMenus(){hideObjectMore();hideSub()}
objectMore.onclick=()=>{if(optionsMenu.hidden)hideObjectMore.open();else closeObjectMenus()}

Array.from(orderSub.children).forEach((b,i)=>b.onclick=()=>{closeObjectMenus();$('#orders').children[i].click()})
Array.from(optionsMenu.children).slice(1,6).forEach((b,i)=>b.onclick=()=>{
 closeObjectMenus()
 if(!active())return
 if(multi.size&&i!==2){if(i===4)deleteMulti();else copyMulti(i===3,i===0);return}
 if(i<2){rememberCopy(active(),i===0);if(cutPending)removeSelection()}
 else if(i===2)pastePiece()
 else if(i===3)insertObject(active())
 else removeSelection()
})
function syncRectUI(item){
 const a=settingsTarget(),visible=isRect(a)
 syncFormControls(a)
 objectWrap.hidden=!item
 if(!item)closeObjectMenus()
 radiusRow.hidden=$('#radiusLabel').hidden=!hasCorners(a)
 textRoot.hidden=!visible||contourOnly(a)
 if(textRoot.hidden){closeType();return}
 const separate=a.separate
 radiusGrid.hidden=!separate;radiusRow.firstElementChild.hidden=separate
 $('#corners').setAttribute('aria-pressed',separate)
 const same=a.radii.every(r=>r===a.radii[0])
 allRadius.placeholder=same?'':'—'
 if(document.activeElement!==allRadius)allRadius.value=same?a.radii[0]:''
 cornerFields.forEach((field,i)=>{if(document.activeElement!==field)field.value=a.radii[i]})
 if(document.activeElement!==fontSize)fontSize.value=+a.font.size.toFixed(2)
 fontInk.style.background=a.font.alpha?a.font.color:noPaint; fontInk.style.opacity=a.font.alpha||1
 stylesRect.forEach(([b,key])=>b.setAttribute('aria-pressed',!!a.font[key]))
}
// A tap toggles corner editing. Holding Alt during a drag changes its origin.
let altCornerTarget=null
function updateFormKeys(e){
 if(!isRect(active())||!drag||drag.radius||drag.origin||drag.end===4||!drag.last)return
 if(drag.newItem)stretchRect(drag.last,e)
 else if(e.type==='keydown')updatePencil(drag.last,e)
 draw()
}
document.addEventListener('keyup',e=>{
 if(e.key==='Alt'){
  const a=altCornerTarget
  altCornerTarget=null
  if(a&&hasCorners(a)&&(!drag||drag.radius)&&(a===settingsTarget()||a===hoverRect))toggleCorners(a)
 }
 if(e.key==='Shift'||e.key==='Alt'||e.key==='Control')updateFormKeys(e)
})
window.addEventListener('blur',()=>altCornerTarget=null)
document.addEventListener('keydown',e=>{
 if(e.target.closest('input,textarea,[contenteditable]')||e.metaKey)return
 if(e.key==='Control'&&drag&&!drag.newItem){updateFormKeys(e);return}
 if(e.ctrlKey)return
 if(e.key==='Escape'){closeType();closeObjectMenus();clearRadiusHover()}
 if(e.key==='Alt'){
  const a=radiusVisible?hoverRect:settingsTarget()
  if(!isRect(a))return
  e.preventDefault()
  if(!e.repeat){
   altCornerTarget=hasCorners(a)&&(!drag||drag.radius)?a:null
   updateFormKeys(e)
  }
 }
 if(e.key==='Shift'&&!e.repeat)updateFormKeys(e)
 if(e.code==='KeyS'&&!e.shiftKey&&!e.altKey&&!drag&&!gesture){
  e.preventDefault()
  if(!e.repeat){stopReading();if(draft)finishDraft();chooseForm(0,true)}
 }
})
const rectInput=document.createElement('textarea')
rectInput.id='rectInput';rectInput.hidden=true;rectInput.spellcheck=false
rectInput.setAttribute('aria-label','Текст прямоугольника')
$('#surface').append(rectInput)


