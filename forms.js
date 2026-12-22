const markerTool=tools.children[6]
markerTool.id='marker';markerTool.disabled=false
hint(markerTool,'Номер в круге',['N'])
const isMarker=a=>isRect(a)&&a.form==='marker'
const hasCorners=a=>isRect(a)&&!a.form
const formNames=['Прямоугольник','Овал','Другая фигура','Номер в круге']
const formKeys=['S','O','F','N']
const formDefaults=[presets[7],...['oval','loop','marker'].map(form=>({...structuredClone(presets[7]),form}))]
Object.assign(formDefaults[3],{number:true,color:'#c2140a',outline:{width:0},font:{size:14,color:'#ffffff',alpha:1,bold:true}})
const contourOnly=a=>isRect(a)&&['loop','brace','star','flag'].includes(a.form)
Object.assign(formDefaults[2],{color:'#000000',outline:{width:2,dashed:false}})
let lastForm=0,currentForm=0
function menuAt(trigger,names,codes,action){
 const parent=trigger.parentElement,next=trigger.nextSibling
 const panel=flyout(parent,trigger,names,codes,action)
 parent.insertBefore(panel.parentElement,next)
 return panel
}
const formMenu=menuAt(rectTool,formNames.slice(0,3),[0xe94e,0xec21,0xec22],chooseForm)
Array.from(formMenu.children).forEach((b,i)=>hint(b,formNames[i],[formKeys[i]]))
function chooseForm(i,toggle=false){
 if(drag||gesture)return
 if(toggle&&armed&&kind===7&&currentForm===i){deselect();return}
 stopReading();clearRadiusHover()
 if(draft)finishDraft()
 currentForm=i
 if(i<3)lastForm=i
 presets[7]=formDefaults[i]
 activate(7)
}
rectTool.onclick=()=>chooseForm(lastForm,true)
markerTool.onclick=()=>chooseForm(3,true)
document.addEventListener('keydown',e=>{
 if(e.altKey||e.metaKey||e.ctrlKey||e.shiftKey||e.target.closest('input,textarea,[contenteditable]'))return
 const i=formKeys.indexOf(e.code?.slice(3))
 if(i<1)return
 e.preventDefault()
 if(!e.repeat)chooseForm(i,true)
})
// The toolbar previews and the canvas use the same SVG geometry.
const customForms=[
 ['loop','Разорванный круг',0xec23,'M48 2 C71 0 100 19 98 58 C96 93 64 98 38 96 C10 94 -3 76 4 48 C8 28 22 15 40 14 Q50 13 56 20'],
 ['brace','Фигурная скобка',0xec24,'M98 1 C56 1 49 6 49 16 L49 37 C49 46 37 49 2 50 C37 51 49 54 49 63 L49 84 C49 94 56 99 98 99'],
 ['star','Звезда',0,'M50 1 L64 33 99 37 73 61 80 97 50 79 20 97 27 61 1 37 36 33 Z'],
 ['flag','Флаг',0,'M4 99 V4 C36 -8 65 23 97 5 V63 C65 81 36 50 9 62 V99 Z']
]
const customButton=btn('Выбор фигуры',0xec23)
$('#settings').prepend(customButton)
const customMenu=menuAt(customButton,customForms.map(a=>a[1]),customForms.map(a=>a[2]),i=>{
 const item=settingsTarget()
 if(!isRect(item))return
 item.form=customForms[i][0]
 if(armed&&currentForm===2)formDefaults[2].form=item.form
 saveStyle()
})
customMenu.classList.add('formChoices')
customButton.onclick=()=>{customMenu.hidden=false}
customForms.forEach(([,name,code,path],i)=>{
 if(!code)customMenu.children[i].innerHTML='<svg width="19" height="19" viewBox="-4 -4 108 108" fill="none" stroke="currentColor" stroke-width="6" stroke-linejoin="round"><path d="'+path+'"/></svg>'
})
function syncFormControls(a){
 const drawing=armed&&kind===7
 markerTool.setAttribute('aria-pressed',drawing&&currentForm===3)
 rectTool.setAttribute('aria-pressed',drawing&&currentForm<3)
 rectTool.textContent=formMenu.children[lastForm].textContent
 rectTool.setAttribute('aria-label',formNames[lastForm])
 hint(rectTool,formNames[lastForm],[formKeys[lastForm]])
 mark(formMenu,lastForm)
 const i=customForms.findIndex(([id])=>id===a?.form)
 customButton.parentElement.hidden=i<0
 if(i>=0){
  mark(customMenu,i)
  customButton.innerHTML=customMenu.children[i].innerHTML
  customButton.title=customForms[i][1]+' · Выбор фигуры'
 }else customMenu.hidden=true
 $('#borderTool').hidden=$('#numbering').hidden=isMarker(a)
}
function shapePath(path,form,w,h){
 if(form==='oval'||form==='marker'){
  path.ellipse(w/2,h/2,w/2,h/2,0,0,2*Math.PI)
  return
 }
 const shape=customForms.find(a=>a[0]===form)
 path.addPath(new Path2D(shape[3]),new DOMMatrix().scale(w/100,h/100))
}
function paintMarker(p,a,w,h){
 const f=a.font,label=String(a.number)
 let size=Math.min(f.size*rectScale,h*.78)
 p.font=fontRule(f,size)
 size*=Math.min(1,w*.84/(p.measureText(label).width||1))
 p.font=fontRule(f,size)
 p.fillStyle=f.color;p.globalAlpha=f.alpha;p.textAlign='center'
 const metrics=p.measureText(label)
 p.textBaseline='alphabetic'
 p.fillText(label,w/2,h/2+(metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)/2)
 for(const offset of [f.underline ? .42 : null,f.strike?0:null])if(offset!==null)
  p.fillRect((w-metrics.width)/2,h/2+offset*size,metrics.width,Math.max(1,size/18))
}
const rotateTool=$('#rotate')
const viewTransforms=menuAt(rotateTool,['Повернуть по часовой стрелке','Повернуть против часовой стрелки','Отразить по горизонтали','Отразить по вертикали'],[0xec29,0xec2a,0xec27,0xec28],transformCanvas)
rotateTool.onclick=()=>transformCanvas(0)
mark(viewTransforms,0)
function transformCanvas(i){
 if(drag||gesture||!photo.naturalWidth)return
 if(draft)finishDraft()
 stopReading();clearRegion();clearRadiusHover()
 const w=c.width,h=c.height
 for(const a of model.items){
  for(const p of a.points){
   const [x,y]=p
   if(i===0){p[0]=h-y;p[1]=x}
   if(i===1){p[0]=y;p[1]=w-x}
   if(i===2)p[0]=w-x
   if(i===3)p[1]=h-y
  }
  if(framed(a)){
   const angle=a.rotation||0
   a.rotation=i<2?angle+(i===0?1:-1)*Math.PI/2:-angle
  }
 }
 if(i<2){
  model.turn=(model.turn+(i===0?1:3))%4
  resize();commit()
 }else{
  const b=bitmap(),p=b.getContext('2d')
  p.translate(i===2?w:0,i===3?h:0)
  p.scale(i===2?-1:1,i===3?-1:1)
  p.drawImage(snapshot(),0,0)
  applyBase(b)
 }
}
