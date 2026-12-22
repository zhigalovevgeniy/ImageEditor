const noPaint='linear-gradient(135deg,white 48%,#d2d6da 50%,white 52%)'
const presets=Array.from({length:6},(_,kind)=>({kind,tips:[0,kind<2?1:0]}))
function settingsTarget(){
 return active()||(armed?presets[kind]:null)
}
function createShape(type,points){
 const item=structuredClone(presets[type])
 if(item.number)item.number=nextNumber()
 item.points=points
 return item
}
// Only explicit style edits update the drawing tool. Selecting or moving an
// older object must not replace the last style, even after switching tools.
function rememberDrawingStyle(item){
 if(!item)return
 const preset=isRect(item)
  ?formDefaults[isText(item)?4:isMarker(item)?3:contourOnly(item)?2:item.form==='oval'?1:0]
  :presets[item.kind]
 if(!preset)return
 for(const key of ['color','alpha','outline','shadow','tips','font','radii','separate','form']){
  if(Object.hasOwn(item,key))preset[key]=structuredClone(item[key])
  else delete preset[key]
 }
 preset.number=!!item.number
}
function saveStyle(){
 rememberDrawingStyle(active())
 if(active()?.auto)fitLabel(active(),active().text)
 if(active()&&stack[pos]!==JSON.stringify(model))commit()
 else draw()
}
function refreshSettings(item){
 $('#colors').hidden=item?.kind===8
 const a=settingsTarget()
 bucketUI()
 $('#settings').hidden=!a&&!filling()
 for(const el of document.querySelectorAll('#settings > .divider,#layers,#duplicate,#mirror,#removeObject'))el.hidden=!item
 if(!item){hideMirror();hideOrder()}
 if(!a){
  if(!filling()){hideColor();hideOutline()}
  return
 }
 syncOutline()
 $('.fill').style.background=a.alpha===0?noPaint:color(a)
 $('#shade').setAttribute('aria-pressed',!!a.shadow)
 $('#numbering').setAttribute('aria-pressed',!!a.number)
}
const tipCodes=[0xe66c,0xe9ab,0xe673,0xe615,0xe624]
const tipNames=['Без наконечника','Открытая стрелка','Треугольник','Кольцо','Точка']
const tipMenu=$('#tipMenu'),tipButtons=[$('#startTip'),$('#endTip')]
let tipIndex=-1,tipTimer
function closeTips(){
 clearTimeout(tipTimer);tipMenu.hidden=true;tipIndex=-1
 tipButtons.forEach(b=>b.setAttribute('aria-expanded',false))
}
function syncTips(){
 const a=settingsTarget()
 $('#endLabel').hidden=$('#ends').hidden=!a.kind||framed(a)
 palette.classList.toggle('withEnds',!!a.kind&&!framed(a))
 $('#paint').setAttribute('aria-label',a.kind&&(!isRect(a)||contourOnly(a))?'Цвет контура':'Цвет заливки')
 if(!a.kind||framed(a))return
 tipButtons.forEach((b,i)=>{
  const type=a.tips[i]
  b.dataset.tip=type
  b.textContent=String.fromCharCode(tipCodes[type])
  b.title=(i?'Конец — ':'Начало — ')+tipNames[type]
 })
}
tipNames.forEach((name,i)=>{
 const b=document.createElement('button')
 b.title=name;b.textContent=String.fromCharCode(tipCodes[i])
 b.onclick=()=>{
  settingsTarget().tips[tipIndex]=i;closeTips()
  saveStyle()
 }
 tipMenu.append(b)
})
tipButtons.forEach((b,i)=>b.onclick=()=>{
 const same=tipIndex===i;closeTips()
 if(same)return
 tipIndex=i
 tipTimer=setTimeout(()=>{
  if(!settingsTarget()?.kind||outline.hidden)return
  tipMenu.style.left=(b.offsetLeft-2)+'px'
  Array.from(tipMenu.children).forEach((item,j)=>item.setAttribute('aria-pressed',settingsTarget().tips[i]===j))
  b.setAttribute('aria-expanded',true);tipMenu.hidden=false
 },500)
})
$('#swapTips').onclick=()=>{
 closeTips();settingsTarget().tips.reverse()
 saveStyle()
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#ends'))closeTips()},true)
let inkMode=false,outlineTimer
const outline=$('#outline'),pixels=$('#pixels')
function outlineFor(a){
 return {width:2,dashed:false,color:color(a),alpha:a.kind?(a.alpha??1):1,...a.outline}
}
const options=()=>outlineFor(settingsTarget())
const targetPaint=()=>textPaint&&isRect(settingsTarget())?settingsTarget().font:settingsTarget()?.kind===8?options():filling()?bucketPaint:inkMode?options():settingsTarget()
function syncOutline(){
 syncTips()
 const o=options()
 if(document.activeElement!==pixels)pixels.value=o.width
 $('#ink').style.background=o.alpha?o.color:noPaint
 document.querySelectorAll('.widths button').forEach((b,i)=>b.setAttribute('aria-pressed',o.width===[1,2,4][i]))
 document.querySelectorAll('.styles button').forEach((b,i)=>b.setAttribute('aria-pressed',o.dashed===!!i))
}
function changeOutline(props,final=true){
 settingsTarget().outline={...settingsTarget().outline,...props}
 if(final)saveStyle();else draw()
}
function hideOutline(){
 closeTips()
 clearTimeout(outlineTimer);outline.hidden=true;$('#weight').setAttribute('aria-expanded',false)
}
$('#weight').onclick=()=>{
 hideColor()
 if(!outline.hidden){hideOutline();return}
 clearTimeout(outlineTimer)
 outlineTimer=setTimeout(()=>{
  if(!settingsTarget())return
  hideOrder();hideMirror();syncOutline();outline.hidden=false;$('#weight').setAttribute('aria-expanded',true)
 },500)
}
document.querySelectorAll('.widths button').forEach((b,i)=>b.onclick=()=>changeOutline({width:[1,2,4][i]}))
document.querySelectorAll('.styles button').forEach((b,i)=>b.onclick=()=>changeOutline({dashed:!!i}))
pixels.onchange=()=>{
 const width=Number(pixels.value.replace(',','.'))
 if(Number.isFinite(width)&&width>=0&&pixels.value.trim())changeOutline({width})
 pixels.value=options().width
}
pixels.onkeydown=e=>{if(e.key==='Enter')pixels.blur()}
let timerColor,h=0,s=1,v=1,recent=[]
function hideColor(){
 textPaint=false
 clearTimeout(timerColor);palette.hidden=true
 $('#paint').setAttribute('aria-expanded',false);$('#ink').setAttribute('aria-expanded',false)
}
function hsv(value){
 const [r,g,b]=value.slice(1).match(/../g).map(t=>parseInt(t,16)/255)
 const m=Math.min(r,g,b);v=Math.max(r,g,b)
 const d=v-m;s=v?d/v:0
 h=d?((v===r?(g-b)/d:v===g?2+(b-r)/d:4+(r-g)/d)+6)%6:0
}
function rgb(){
 return '#'+[5,3,1].map(n=>{
  const k=(n+h)%6
  return Math.round(255*v*(1-s*Math.max(0,Math.min(k,4-k,1)))).toString(16).padStart(2,'0')
 }).join('')
}
function fields(){
 const a=targetPaint(),val=color(a),alpha=a.alpha??1
 hex.value=val.toUpperCase();opacity.value=Math.round(alpha*100)
 $('.chip').style.background=val;$('.chip').style.opacity=alpha
 $('#sv').style.background='linear-gradient(transparent,black),linear-gradient(90deg,white,transparent),hsl('+h*60+' 100% 50%)'
 $('#alpha').style.background='linear-gradient('+val+',transparent),url(fill.png) 0 0/6px 6px'
 $('#sv i').style.left=s*100+'%';$('#sv i').style.top=(1-v)*100+'%'
 $('#hue i').style.top=h/6*100+'%';$('#alpha i').style.top=(1-alpha)*100+'%'
}
function applyColor(val,alpha=1,final=true){
 if(filling()){Object.assign(bucketPaint,{color:val,alpha});fields();bucketUI();if(final)recent=[val,...recent.filter(x=>x!==val)].slice(0,9);return}
 if(textPaint&&isRect(settingsTarget()))Object.assign(settingsTarget().font,{color:val,alpha})
 else if(settingsTarget().kind===8)changeOutline({color:val,alpha},false)
 else if(settingsTarget().kind&&(!isRect(settingsTarget())||contourOnly(settingsTarget())))Object.assign(settingsTarget(),{color:val,alpha})
 else if(inkMode)changeOutline({color:val,alpha},false)
 else Object.assign(settingsTarget(),{color:val,alpha})
 fields()
 if(final){
  recent=[val,...recent.filter(x=>x!==val)].slice(0,9)
  saveStyle()
 }else draw()
}
function chips(root,values){
 root.replaceChildren()
 for(const value of values){
  const b=document.createElement('button')
  b.title=value||'Без заливки'
  b.style.background=value||noPaint
  b.onclick=()=>{applyColor(value||color(targetPaint()),value?1:0);hideColor()}
  root.append(b)
 }
}
chips($('.chips'),[null,'#ffffff','#000000','#cc3d00','#313e78','#d4090d','#ff7c09','#e4ca46','#019919','#29b6ce','#107df2','#723eff','#fe3175','#eeebff'])
$('#paint').onclick=()=>openColors(false)
$('#ink').onclick=()=>openColors(true)
function openColors(stroke,forText=false){
 palette.classList.toggle("textInk",forText)
 if(!stroke)hideOutline()
 if(inkMode!==stroke)hideColor()
 textPaint=forText
 inkMode=stroke;palette.classList.toggle('inkMode',stroke)
 if(!palette.hidden){hideColor();return}
 clearTimeout(timerColor)
 timerColor=setTimeout(()=>{
  if(!settingsTarget()&&!filling())return
  hideOrder();hideMirror();palette.hidden=false;$(inkMode?'#ink':'#paint').setAttribute('aria-expanded',true)
  $('#customPanel').hidden=true;$('#choices').hidden=false;hsv(color(targetPaint()));fields()
 },500)
}
$('#custom').onclick=()=>{$('#choices').hidden=true;$('#customPanel').hidden=false;chips($('#recent'),recent)}
$('#back').onclick=()=>{$('#choices').hidden=false;$('#customPanel').hidden=true}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#colors,#ink,#fontInk'))hideColor()
 if(!e.target.closest('#borderTool,#palette'))hideOutline()},true)
hex.onchange=()=>{
 if(/^#?[0-9a-f]{6}$/i.test(hex.value)){
  const val='#'+hex.value.slice(-6);hsv(val);applyColor(val)
 }else fields()
}
opacity.onchange=()=>applyColor(color(targetPaint()),Math.min(100,Math.max(0,Number(opacity.value)||0))/100)
for(const el of [hex,opacity])el.onkeydown=e=>{if(e.key==='Enter')el.blur()}
for(const el of document.querySelectorAll('.sliders div')){
 function update(e,final){
  const r=el.getBoundingClientRect(),clip=x=>Math.min(1,Math.max(0,x))
  const y=clip((e.clientY-r.top)/r.height)
  if(el.id==='sv'){s=clip((e.clientX-r.left)/r.width);v=1-y}
  if(el.id==='hue')h=y*6
  applyColor(rgb(),el.id==='alpha'?1-y:targetPaint().alpha??1,final)
 }
 el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);update(e,false)}
 el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))update(e,false)}
 el.onpointerup=e=>update(e,true)
}
$('#eye').onclick=async()=>{
 if(!window.EyeDropper){hex.select();return}
 try{const result=await new EyeDropper().open();applyColor(result.sRGBHex);hideColor()}catch{}
}
document.addEventListener('DOMContentLoaded',()=>loadImage(original),{once:true})

