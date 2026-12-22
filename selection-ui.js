const regionTool=tools.lastElementChild
regionTool.disabled=false;regionTool.id='selectArea'
hint(regionTool,'Выделить',['M'])
const bar=$('#regionSettings')
function btn(name,code){
 const b=document.createElement('button')
 b.setAttribute('aria-label',name);b.title=name
 b.textContent=String.fromCharCode(code)
 return b
}
const hidePanels=[]
function flyout(parent,trigger,labels,codes,action){
 const wrap=document.createElement('div'),panel=document.createElement('div')
 wrap.className='pickRoot';panel.className='pickPanel';panel.hidden=true
 parent.append(wrap);wrap.append(trigger,panel)
 const hide=menus(wrap,trigger,panel)
 panel.openMenu=hide.open
 hidePanels.push(hide)
 labels.forEach((name,i)=>{
  const b=btn(name,codes[i])
  b.onclick=()=>{hide();action(i)}
  panel.append(b)
 })
 return panel
}
const shapes=flyout(tools,regionTool,['Прямоугольник','Овал','Свободное выделение'],[0xeb0c,0xeb2c,0xeb28],enableSelection)

const opButton=btn('Выделение',0xebff)
const modes=flyout(bar,opButton,['Простое выделение','Добавить область','Вычесть область'],[0xebff,0xec25,0xec26],i=>{combine=i;draw()})
opButton.onclick=()=>{combine=0;draw()}
const effects=[['Обрезать',0xea1d,'crop'],['Размытие',0xea51,'blur'],['Затенение',0xeac8,'shade']]
for(const [name,code,action] of effects){
 const b=btn(name,code);bar.append(b);b.onclick=()=>effect(action)
}
const regionFlip=btn('Отражение',0xec27)
let regionAxis=0
const flipPanel=flyout(bar,regionFlip,['По горизонтали','По вертикали'],[0xec27,0xec28],i=>{
 regionAxis=i;regionFlip.textContent=flipPanel.children[i].textContent;effect('flip')
})
regionFlip.onclick=()=>effect('flip')
const trash=btn('Удалить',0xeb72)
trash.className='trash';bar.append(trash);trash.onclick=()=>effect('erase')
$('#removeObject').onclick=()=>{if(active())removeSelection()}
const more=btn('Ещё',0xeab4)
const listing=flyout(bar,more,['Переместить','Вырезать','Скопировать','Вставить','Дублировать','Удалить'],[0xe61a,0xe969,0xe6fd,0xe9a1,0xe669,0xeb72],i=>regionCommand(i))
listing.classList.add('longMenu')
for(const b of listing.children){
 const icon=document.createElement('i')
 icon.textContent=b.textContent;b.replaceChildren(icon,b.title);b.removeAttribute('title')
}
const orderList=$('#orders').cloneNode(true)
orderList.removeAttribute('id');orderList.className='longMenu nestedOrders'
listing.append(orderList)
const moveEntry=listing.firstElementChild
const hideNested=menus(moveEntry,moveEntry,orderList)

hidePanels.push(hideNested)
Array.from(orderList.children).forEach((b,i)=>b.onclick=()=>lift(i))
more.onclick=()=>{if(listing.hidden)listing.openMenu();else closeRegionMenus()}
function closeRegionMenus(){for(const hide of hidePanels)hide()}
function mark(panel,index){Array.from(panel.children).forEach((b,i)=>b.setAttribute('aria-pressed',index===i))}
function syncRegionUI(){
 bar.hidden=!region||!selecting
 regionTool.setAttribute('aria-pressed',selecting)
 regionTool.textContent=shapes.children[shapeMode].textContent
 opButton.title=modes.children[combine].title
 opButton.textContent=modes.children[combine].textContent
 mark(shapes,shapeMode);mark(modes,combine);mark(flipPanel,regionAxis)
}
function enableSelection(i){
 multi.clear()
 closeStrip()
 if(drag||gesture)return
 stopReading();hideColor();hideOutline();hideMirror();hideOrder();hideLine();hideTypes()
 if(draft)finishDraft()
 selected=hover=-1;armed=false;selecting=true;shapeMode=i;draw()
}
regionTool.onclick=()=>{closeRegionMenus();if(selecting)deselect();else enableSelection(shapeMode)}
function effect(action){
 if(!region||gesture)return
 closeRegionMenus()
 const {mask,x,y,w,h}=region,src=snapshot(),p=src.getContext('2d')
 if(action==='crop'){
  const part=extract(src),q=part.getContext('2d')
  q.globalCompositeOperation='destination-over';q.fillStyle='black';q.fillRect(0,0,w,h)

  clearRegion();applyBase(part);zoom(Math.min(percent,fit()));return
 }
 if(action==='erase'){erase(src);region=null;combine=0}
 if(action==='shade'){
  const tint=bitmap(),q=tint.getContext('2d')
  q.fillStyle='rgba(0,0,0,.4)';q.fillRect(0,0,c.width,c.height)
  p.drawImage(clipped(tint,mask,'destination-out'),0,0)
 }
 if(action==='blur'){
  const blurred=bitmap(),q=blurred.getContext('2d')
  q.filter='blur('+Math.max(1,Math.min(w,h)*.05)+'px)'
  q.drawImage(src,0,0)
  p.drawImage(clipped(blurred,mask),0,0)
 }
 if(action==='flip'){
  const part=bitmap(w,h),temp=bitmap(),q=temp.getContext('2d')
  part.getContext('2d').drawImage(src,-x,-y)
  q.translate(x+w/2,y+h/2);q.scale(regionAxis?1:-1,regionAxis?-1:1)
  q.drawImage(part,-w/2,-h/2)
  p.drawImage(clipped(temp,mask),0,0)
 }
 applyBase(src)
}
function lift(order){
 if(!region||gesture)return
 const src=snapshot(),obj=imageObject(extract(src),region.x,region.y)
 erase(src);clearRegion()
 const n=model.items.length
 selected=[n,Math.min(n,1),0,0][order]
 model.items.splice(selected,0,obj);newest=obj;applyBase(src)
}
function regionCommand(i){
 closeRegionMenus()
 if(i===3){pastePiece();return}
 if(!region||gesture)return
 if(i===5){effect('erase');return}
 const part=extract(snapshot()),object=imageObject(part,region.x,region.y)
 if(i===4){insertObject(object);return}
 rememberCopy(object,i===1,part)
 if(i===1)effect('erase')
}
function handleRegionKey(e){
 if(e.isComposing||e.altKey||e.metaKey||e.target.closest?.('input,textarea,[contenteditable]'))return false
 if(!e.ctrlKey&&e.code==='KeyM'){
  e.preventDefault();if(!e.repeat)regionTool.click();return true
 }
 if(!selecting)return false
 if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();deselect();return true}
 if(gesture)return true
 const command=e.key==='Delete'?5:e.ctrlKey?({KeyX:1,KeyC:2,KeyD:4})[e.code]:undefined
 if(command===undefined||(!region&&command!==3))return false
 e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)regionCommand(command)
 return true
}
selectionMounted=true;syncRegionUI()
