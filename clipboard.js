// Keep editable objects local. Only the latest matching clipboard tag restores them.
let copyTag='',localOnly=false
function rememberCopy(item,cut,part){
 storedObject=structuredClone(item);cutPending=cut
 const tag=copyTag='imageeditor-'+crypto.randomUUID()
 localOnly=true
 if(!navigator.clipboard?.write||!window.ClipboardItem)return
 const text=isText(item)?item.text:''
 const span=document.createElement('span')
 span.dataset.imageeditor=tag;span.textContent=text||'\u200b'
 const data={'text/html':new Blob([span.outerHTML],{type:'text/html'})}
 if(text)data['text/plain']=new Blob([text],{type:'text/plain'})
 if(!text){
  const src=part||copyBitmap(item)
  data['image/png']=new Promise(resolve=>src.toBlob(resolve,'image/png'))
 }
 try{
  navigator.clipboard.write([new ClipboardItem(data)]).then(()=>{
   if(tag===copyTag)localOnly=false
  }).catch(()=>{})
 }catch{}
}
function copyBitmap(item){
 const b=bitmap(),p=b.getContext('2d')
 try{
  ctx.clearRect(0,0,c.width,c.height)
  for(const a of item.batch||[item])arrow(ctx,a)
  p.drawImage(c,0,0)
 }finally{draw()}
 const bytes=p.getImageData(0,0,b.width,b.height).data
 let l=b.width,t=b.height,r=-1,d=-1
 for(let y=0,i=3;y<b.height;y++)for(let x=0;x<b.width;x++,i+=4)if(bytes[i]){
  l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);d=Math.max(d,y)
 }
 if(r<l)return bitmap(1,1)
 const crop=bitmap(r-l+1,d-t+1)
 crop.getContext('2d').drawImage(b,-l,-t)
 return crop
}
function preparePaste(){
 if(draft)finishDraft()
 hideColor();hideOutline();hideMirror();hideOrder();closeType()
 armed=false
}
function pasteLocal(){
 if(!storedObject)return
 preparePaste()
 insertObject(storedObject,!cutPending)
 storedObject=structuredClone(multi.size?{batch:model.items.filter(a=>multi.has(a))}:active())
 cutPending=false
}
function pasteLabel(text){
 if(!text.trim())return
 preparePaste()
 const a=structuredClone(formDefaults[4])
 a.text=text.replace(/\r\n?/g,'\n')
 a.auto=true;a.points=corners(0,0,10,10)
 fitLabel(a,a.text)
 const {w,h}=rectBox(a)
 const width=Math.min(w,c.width*.9)
 a.auto=width===w
 a.points=corners(Math.round((c.width-width)/2),Math.max(0,Math.round((c.height-h)/2)),width,h)
 insertObject(a,false)
}
async function pasteFile(file){
 const base=photo
 const img=await createImageBitmap(file)
 if(base!==photo){img.close();return}
 const w=img.width,h=img.height
 const b=bitmap(w,h);b.getContext('2d').drawImage(img,0,0);img.close()
 const scale=Math.min(1,c.width/w,c.height/h)
 const a=imageObject(b,0,0)
 a.points=corners((c.width-w*scale)/2,(c.height-h*scale)/2,w*scale,h*scale)
 preparePaste();insertObject(a,false)
}
function ourCopy(html){return !!(storedObject&&copyTag&&html.includes(copyTag))}
async function pastePiece(){
 if(localOnly&&storedObject)return pasteLocal()
 try{
  const items=await navigator.clipboard.read()
  for(const item of items){
   if(item.types.includes('text/html')&&ourCopy(await (await item.getType('text/html')).text()))return pasteLocal()
   const type=item.types.find(t=>t.startsWith('image/'))
   if(type)return await pasteFile(await item.getType(type))
   if(item.types.includes('text/plain'))return pasteLabel(await (await item.getType('text/plain')).text())
  }
 }catch{
  if(storedObject)return pasteLocal()
 }
 statusText('Для вставки изображения или текста нажмите Ctrl+V.',3500)
}
document.addEventListener('paste',e=>{
 if(reading||drag||gesture||!photo.naturalWidth||e.target.closest('input,textarea,[contenteditable]'))return
 const data=e.clipboardData
 if(!data)return
 const file=Array.from(data.files).find(f=>f.type.startsWith('image/'))
 const text=data.getData('text/plain')
 e.preventDefault()
 if(ourCopy(data.getData('text/html')))pasteLocal()
 else if(file)pasteFile(file).catch(()=>statusText('Не удалось вставить изображение.',3500))
 else if(text)pasteLabel(text)
 else if(storedObject)pasteLocal()
})
