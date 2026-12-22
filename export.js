(() => {
 const button = $('#save')
 const formats = [
  {description:'PNG', accept:{'image/png':['.png']}},
  {description:'JPEG', accept:{'image/jpeg':['.jpg','.jpeg']}},
  {description:'WebP', accept:{'image/webp':['.webp']}}
 ]
 function exportCanvas(type){
  // The display context includes opacity and shadows that hit testing omits.
  const previous = percent
  try {
   percent = 100
   ctx.clearRect(0,0,c.width,c.height)
   paintBase(ctx)
   for(const item of model.items) arrow(ctx,item)
   const result = bitmap()
   const g = result.getContext('2d')
   if(type==='image/jpeg'){
    g.fillStyle='#fff'
    g.fillRect(0,0,c.width,c.height)
   }
   g.drawImage(c,0,0)
   return result
  } finally {
   percent = previous
   draw()
  }
 }
 function downloadOptions(){
  const dialog=document.createElement('dialog')
  dialog.style.cssText='border:0;border-radius:14px;padding:20px;font:15px Arial;color:#222'
  dialog.innerHTML='<form method="dialog" style="display:grid;gap:14px"><strong>Сохранить изображение</strong><label>Имя файла <input required value="Изображение"></label><label>Формат <select><option>PNG</option><option>JPEG</option><option>WebP</option></select></label><small>Папка зависит от настроек загрузки браузера.</small><div style="display:flex;justify-content:flex-end;gap:10px"><button style="width:auto;font:inherit" value="ok">Сохранить</button><button style="width:auto;font:inherit" formnovalidate>Отмена</button></div></form>'
  document.body.append(dialog)
  return new Promise(resolve=>{
   dialog.onclose=()=>{
    const format=formats[dialog.querySelector('select').selectedIndex]
    const name=dialog.querySelector('input').value.trim().replace(/\.(png|jpe?g|webp)$/i,'')||'Изображение'
    dialog.remove()
    resolve(dialog.returnValue==='ok'?name+Object.values(format.accept)[0][0]:null)
   }
   dialog.showModal()
  })
 }
 button.onclick=async()=>{
  if(!photo.naturalWidth||button.disabled)return
  button.disabled=true
  try {
   let handle
   if(window.showSaveFilePicker){
    try {
     handle=await window.showSaveFilePicker({suggestedName:'Изображение',types:formats,excludeAcceptAllOption:true})
    } catch(error){
     if(!['SecurityError','NotAllowedError','NotSupportedError'].includes(error.name))throw error
    }
   }
   const name=handle?handle.name:await downloadOptions()
   if(!name)return
   const type=formats.flatMap(f=>Object.entries(f.accept)).find(([,extensions])=>extensions.some(ext=>name.toLowerCase().endsWith(ext)))?.[0]
   if(!type)throw Error('Укажите расширение .png, .jpg или .webp.')
   await document.fonts.ready
   const canvas=exportCanvas(type)
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,type,0.95))
   if(!blob||blob.type!==type)throw Error('Браузер не поддерживает выбранный формат.')
   if(handle){
    const stream=await handle.createWritable()
    try {await stream.write(blob);await stream.close()}
    catch(error){await stream.abort().catch(()=>{});throw error}
   }else{
    const link=document.createElement('a')
    link.href=URL.createObjectURL(blob)
    link.download=name
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),60000)
   }
  }catch(error){
   if(error.name!=='AbortError')alert('Не удалось сохранить изображение. '+error.message)
  }finally{button.disabled=false}
 }
})()
