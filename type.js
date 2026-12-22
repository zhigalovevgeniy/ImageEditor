const textToolButton=tools.children[3]
textToolButton.disabled=false;textToolButton.id='textMode'
hint(textToolButton,'Текст',['T'])
const isText=a=>isRect(a)&&a.form==='text'
formDefaults[4]={...structuredClone(formDefaults[0]),form:'text',alpha:0,outline:{width:0},font:{size:24,color:'#000000',alpha:1,align:0,vertical:0}}
textToolButton.onclick=()=>chooseForm(4,true)
document.addEventListener('keydown',e=>{
 if(e.code==='KeyT'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.repeat&&!e.target.closest('input,textarea,[contenteditable]')){
  e.preventDefault();textToolButton.click()
 }
})
function beginText(p,e){
 drag={newItem:true,down:p,last:p,end:1}
 selected=model.items.push(createShape(7,corners(...p,0,0)))-1
 c.setPointerCapture(e.pointerId);draw()
}
function finishTextBox(cancel){
 const a=active(),{w,h}=rectBox(a),start=drag.down
 drag=null;hover=-1
 if(cancel){model.items.pop();selected=-1;draw();return}
 a.auto=Math.max(w,h)<4*unit()
 if(a.auto)a.points=corners(...start,20,a.font.size*rectScale*1.2)
 else if(Math.min(w,h)<2)a.points=corners(...a.points[0],Math.max(w,20),Math.max(h,a.font.size*rectScale*1.2))
 newest=a;editLabel(a,true)
}
const families=['Arial','Courier New','Georgia','Inter','Montserrat','Open Sans','Oswald','PT Serif','Times New Roman','Calibri','Cambria','Consolas','Segoe UI','Tahoma','Verdana']
const familyButton=$('.fontTop span')
familyButton.tabIndex=0;familyButton.role='button';familyButton.title='Шрифт'
const fontList=document.createElement('div')
fontList.id='families';fontList.hidden=true;fontMenu.append(fontList)
function setFontProp(prop,value){
 const a=settingsTarget()
 if(!isRect(a))return
 a.font[prop]=value
 if(prop==='family')document.fonts.load(fontRule(a.font,24)).then(()=>{if(model.items.includes(a)&&a.auto){fitLabel(a,a.text);stack[pos]=JSON.stringify(model)}draw()})
 hideTypography();saveStyle()
}
families.forEach(name=>{
 const b=document.createElement('button')
 b.textContent=name;b.style.fontFamily='"'+name+'",sans-serif'
 b.onclick=()=>setFontProp('family',name);fontList.append(b)
})
const [horizontal,vertical]=document.querySelectorAll('.fontRow button:disabled')
const settingsBar=$('#settings')
const directH=btn('Выравнивание по горизонтали',0xe6c0)
textRoot.after(directH)
const typePopups=[]
function alignPicker(b,verticalMode){
 b.disabled=false
 b.title=verticalMode?'По вертикали':'По горизонтали'
 const names=verticalMode?['Сверху','По центру','Снизу']:['Слева','По центру','Справа','По ширине']
 const panel=menuAt(b,names,verticalMode?[0xe6f1,0xe6f0,0xe6ef]:[0xe6c0,0xe6bf,0xe6c1,0xe6c2],i=>setFontProp(verticalMode?'vertical':'align',i))
 panel.classList.add('alignChoices')
 typePopups.push(panel)
 b.onclick=()=>{const willOpen=panel.hidden;hideTypography();panel.hidden=!willOpen}
 return panel
}
const menuX=alignPicker(horizontal,false),menuY=alignPicker(vertical,true),directMenu=alignPicker(directH,false)
directH.parentElement.id='directAlign'
const plateButton=btn('Цвет подложки',0xebb8)
plateButton.id='plate';directH.parentElement.before(plateButton)
function hideTypography(){fontList.hidden=true;typePopups.forEach(el=>el.hidden=true)}
familyButton.onclick=()=>{const show=fontList.hidden;hideTypography();fontList.hidden=!show}
familyButton.onkeydown=e=>{if(e.key==='Enter'||e.key===' ')familyButton.click()}
document.addEventListener('pointerdown',e=>{
 if(!e.target.closest('#families,.fontTop,.alignChoices,#directAlign,.fontRow .pickRoot'))hideTypography()
},true)
plateButton.onclick=()=>openColors(false)
$('#paint').onclick=()=>openColors(false,isText(settingsTarget()))
function syncType(item){
 const a=settingsTarget(),standalone=isText(a)
 settingsBar.classList.toggle('standalone',standalone)
 settingsBar.classList.toggle('many',multi.size>1)
 $('#typeButton').textContent=standalone?'\ue764':'\ueac9'
 textToolButton.setAttribute('aria-pressed',armed&&kind===7&&currentForm===4)
 plateButton.hidden=directH.parentElement.hidden=!standalone
 if(!isRect(a))return
 const f=a.font
 if(standalone){
  $('.fill').style.background=f.alpha===0?noPaint:f.color
  $('#paint').setAttribute('aria-label','Цвет шрифта')
  plateButton.style.color=a.alpha?a.color:'#333'
 }
 familyButton.textContent=f.family||'Inter'
 for(const b of fontList.children)b.setAttribute('aria-pressed',b.textContent===familyButton.textContent)
 for(const [b,p,i] of [[horizontal,menuX,f.align??1],[vertical,menuY,f.vertical??1],[directH,directMenu,f.align??1]]){
  b.textContent=p.children[i].textContent;mark(p,i)
 }
}
const measure=bitmap(1,1).getContext('2d')
function fitLabel(a,value){
 const {matrix:m}=rectBox(a),size=a.font.size*rectScale
 measure.font=fontRule(a.font,size)
 const lines=value.split('\n')
 const width=Math.max(12,...lines.map(line=>measure.measureText(line).width))+16
 const height=lines.length*size*1.2
 a.points=corners(0,0,width,height).map(([x,y])=>[m.a*x+m.c*y+m.e,m.b*x+m.d*y+m.f])
}
function rectText(p,a,w,h){
 const f=a.font,size=f.size*rectScale,step=size*1.2,lines=[],align=f.align??1
 p.font=fontRule(f,size);p.fillStyle=f.color;p.globalAlpha=f.alpha
 p.textAlign='left';p.textBaseline='middle'
 for(const para of a.text.split('\n')){
  let line=''
  for(const word of para.split(/(\s+)/)){
   if(line&&p.measureText(line+word).width>w-12){lines.push([line.trimEnd(),true]);line=''}
   if(!line&&!word.trim())continue
   for(const char of word){
    if(line&&p.measureText(line+char).width>w-12){lines.push([line,true]);line=''}
    line+=char
   }
  }
  lines.push([line.trimEnd(),false])
 }
 const top=(h-step*lines.length)*(f.vertical??1)/2
 lines.forEach(([line,wrap],i)=>{
  const y=top+step*(i+.5)
  let width=p.measureText(line).width
  const x=align===1?(w-width)/2:align===2?w-width-6:6
  if(align===3&&wrap&&line.includes(' ')){
   const words=line.split(/ +/),sizes=words.map(t=>p.measureText(t).width)
   width=w-12
   const gap=(width-sizes.reduce((a,b)=>a+b,0))/(words.length-1)
   let left=x
   words.forEach((word,j)=>{p.fillText(word,left,y);left+=sizes[j]+gap})
  }else p.fillText(line,x,y)
  for(const offset of [f.underline ? .42 : null,f.strike?0:null])if(offset!==null)p.fillRect(x,y+offset*size,width,Math.max(1,size/18))
 })
}

let originalTextBox,creatingText=false
function layoutInput(){
 const a=editingRect
 if(a.auto)fitLabel(a,rectInput.value)
 const {matrix:m,w,h}=rectBox(a),u=unit(),f=a.font,size=f.size*rectScale/u
 Object.assign(rectInput.style,{width:w/u+'px',paddingInline:6/u+'px',height:'1px',font:fontRule(f,size),
 lineHeight:size*1.2+'px',color:f.color,opacity:f.alpha,textAlign:['left','center','right','justify'][f.align??1],
 textDecoration:[f.underline?'underline':'',f.strike?'line-through':''].join(' ').trim()||'none'})
 const height=Math.max(rectInput.scrollHeight,size*1.2)
 const y=(h/u-height)*(f.vertical??1)/2
 rectInput.style.height=height+'px'
 rectInput.style.transform='matrix('+[m.a,m.b,m.c,m.d,m.e/u+m.c*y,m.f/u+m.d*y]+')'
 draw()
}
function editLabel(a,fresh=false){
 clearRadiusHover();editingRect=a;creatingText=fresh
 originalTextBox=a.points
 rectInput.hidden=false;rectInput.value=a.text
 rectInput.setAttribute('aria-label','Введите текст')
 layoutInput();rectInput.focus({preventScroll:true});rectInput.select()
}
c.addEventListener('dblclick',e=>{
 const a=active()
 if(!isRect(a)||isMarker(a)||contourOnly(a)||drag||multi.size||hit(point(e))!==selected)return
 editLabel(a)
})
rectInput.oninput=layoutInput
rectInput.onkeydown=e=>{
 e.stopPropagation()
 if(e.key==='Escape'){rectInput.value=editingRect.text;editingRect.points=originalTextBox;rectInput.blur()}
 if(e.ctrlKey&&e.key==='Enter')rectInput.blur()
}
rectInput.onblur=()=>{
 const a=editingRect
 editingRect=null;rectInput.hidden=true
 if(!a||!model.items.includes(a))return
 if(isText(a)&&!rectInput.value.trim()){
  if(creatingText){model.items.pop();selected=-1;draw()}else removeSelection()
 }else if(a.text!==rectInput.value||creatingText){a.text=rectInput.value;commit()}else draw()
 creatingText=false
}
document.addEventListener('pointerdown',e=>{
 if(editingRect&&e.target!==rectInput)rectInput.blur()
},true)
document.fonts.ready.then(()=>{if(photo.naturalWidth)draw()})
dismissOnLeave([textRoot,palette],()=>{if(!fontMenu.hidden)closeType()})
dismissOnLeave([familyButton,fontList],()=>{fontList.hidden=true})
dismissOnLeave([$('#colors'),$('#ink'),fontInk,plateButton],()=>{if(!palette.hidden)hideColor()})
dismissOnLeave([$('#borderTool'),palette],()=>{if(!outline.hidden)hideOutline()})
dismissOnLeave([$('#ends'),tipMenu],()=>{if(!tipMenu.hidden)closeTips()})
