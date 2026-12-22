const textTool=tools.children[7],words=$('#words'),copyText=$('#copyText')
textTool.disabled=false
textTool.id='recognize'
textTool.setAttribute('aria-label','Распознавание текста')
hint(textTool,'Распознавание текста',['R'])
let reading=false,job=0,workerReady,notice,recognized='',lastResult
function statusText(msg,ms=0){
 clearTimeout(notice)
 const el=$('#ocrStatus')
 el.hidden=!msg;el.textContent=msg
 if(ms)notice=setTimeout(()=>el.hidden=true,ms)
}
function localScript(src){
 return new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src=src;script.onload=resolve;script.onerror=()=>reject(Error(src))
  document.head.append(script)
 })
}
async function setupReader(){
 await Promise.all([localScript('ocr/tesseract.min.js'),localScript('ocr/assets.js')])
 const {core,worker,rus,eng}=window.ocrAssets
 const offline='const packs='+JSON.stringify({rus,eng})+';self.fetch=async url=>{const key=String(url).split("/").pop().split(".")[0];if(!packs[key])throw Error("Unknown OCR asset");return new Response(Uint8Array.from(atob(packs[key]),c=>c.charCodeAt(0)))};'
 const url=URL.createObjectURL(new Blob([offline,'\n',atob(core),'\n;',atob(worker)],{type:'text/javascript'}))
 try{
  const reader=await Tesseract.createWorker('rus+eng',1,{workerPath:url,workerBlobURL:false,cacheMethod:'none',gzip:false,langPath:'./ocr',corePath:'./ocr/local.js',errorHandler:console.error})
  await reader.setParameters({tessedit_pageseg_mode:'11',user_defined_dpi:'300'})
  return reader
 }finally{URL.revokeObjectURL(url);delete window.ocrAssets}
}
async function scanText(source){
 const reader=await (workerReady??=setupReader())
 const sample=document.createElement('canvas')
 const ratio=Math.min(2,3200/Math.max(source.width,source.height))
 sample.width=Math.round(source.width*ratio);sample.height=Math.round(source.height*ratio)
 const p=sample.getContext('2d')
 p.fillStyle='white';p.fillRect(0,0,sample.width,sample.height)
 p.drawImage(source,0,0,sample.width,sample.height)
 const {data}=await reader.recognize(sample,{}, {blocks:true,text:true})
 const lines=[]
 for(const block of data.blocks||[])for(const para of block.paragraphs)for(const line of para.lines){
  const tokens=line.words.filter(w=>w.text.trim()).map(w=>({text:w.text.trim(),box:w.bbox,bold:w.is_bold,italic:w.is_italic}))
  if(tokens.length)lines.push(tokens)
 }
 return {lines:groupText(lines),w:sample.width,h:sample.height}
}
function groupText(lines){
 const rows=[]
 function add(tokens){
  const boxes=tokens.map(t=>t.box)
  const heights=boxes.map(b=>b.y1-b.y0).sort((a,b)=>a-b)
  const size=Math.max(1,heights[Math.floor(heights.length/2)])
  rows.push({tokens,size,left:boxes[0].x0,right:boxes.at(-1).x1,
   top:Math.min(...boxes.map(b=>b.y0)),bottom:Math.max(...boxes.map(b=>b.y1)),
   style:tokens.map(t=>String(!!t.bold)+String(!!t.italic)).sort()[Math.floor(tokens.length/2)]})
 }
 for(const tokens of lines){
  let from=0
  for(let i=1;i<tokens.length;i++){
   const a=tokens[i-1].box,b=tokens[i].box
   if(b.x0-a.x1>2.4*Math.max(a.y1-a.y0,b.y1-b.y0)){add(tokens.slice(from,i));from=i}
  }
  add(tokens.slice(from))
 }
 rows.sort((a,b)=>a.top-b.top||a.left-b.left)
 const similar=(a,b)=>a.style===b.style&&Math.min(a.size,b.size)>=.72*Math.max(a.size,b.size)
 const ordered=[]
 for(const row of rows){
  const prev=ordered.find(a=>similar(a,row)&&Math.abs(a.bottom-row.bottom)<.38*a.size&&
    Math.max(a.left-row.right,row.left-a.right)<1.8*a.size)
  if(!prev){ordered.push(row);continue}
  prev.tokens.push(...row.tokens);prev.tokens.sort((a,b)=>a.box.x0-b.box.x0)
  prev.left=Math.min(prev.left,row.left);prev.right=Math.max(prev.right,row.right)
 }
 const groups=[]
 for(const row of ordered){
  const group=groups.findLast(({last:a})=>similar(a,row)&&row.top>=a.bottom-.2*a.size&&
    row.top-a.bottom<1.25*a.size&&Math.abs(row.left-a.left)<1.8*a.size&&
    !/^(?:[•▪–—]|\d+[.)]$)/.test(row.tokens[0].text))
  if(!group){groups.push({last:row,tokens:[...row.tokens]});continue}
  const end=group.tokens.at(-1)
  if(/\p{L}[-‐]$/u.test(end.text)&&/^\p{Ll}/u.test(row.tokens[0].text)){
   end.text=end.text.slice(0,-1);end.join=true
  }
  group.tokens.push(...row.tokens);group.last=row
 }
 return groups.map(({tokens})=>{
  tokens.forEach((t,i)=>{
   const next=tokens[i+1]
   t.space=!next||t.join||/^[,.;:!?%)»\]]/.test(next.text)||/[«(\[]$/.test(t.text)?'':' '
  })
  return tokens
 })
}
words.ondblclick=e=>{
 const span=e.target.closest('span')
 if(!span)return
 const row=span.parentElement
 const spans=Array.from(row.children)
 let offset=0
 const positions=spans.map(node=>{
  const start=offset;offset+=node.textContent.length
  return {node,start,end:offset}
 })
 const i=positions[spans.indexOf(span)].start
 const sentence=new Intl.Segmenter('ru',{granularity:'sentence'}).segment(row.textContent).containing(i)
 if(!sentence)return
 const start=sentence.index,end=start+sentence.segment.trimEnd().length
 const a=positions.find(t=>t.end>start),b=positions.find(t=>t.end>=end)
 if(!a||!b)return
 const r=document.createRange()
 r.setStart(a.node.firstChild,start-a.start);r.setEnd(b.node.firstChild,end-b.start)
 const sel=getSelection();sel.removeAllRanges();sel.addRange(r)
}
function renderWords(result){
 const {lines,w,h}=result
 words.replaceChildren()
 recognized=lines.map(row=>row.map(t=>t.text+t.space).join('')).join('\n')
 const measure=document.createElement('canvas').getContext('2d')
 measure.font='100px Arial'
 for(const row of lines){
  const line=document.createElement('div')
  for(const [i,{text,box:b}] of row.entries()){
   const span=document.createElement('span')
   const width=Math.max(1,b.x1-b.x0),height=Math.max(1,b.y1-b.y0)
   span.textContent=text+row[i].space
   Object.assign(span.style,{left:100*b.x0/w+'%',top:100*b.y0/h+'%',fontSize:height*100/h+'em',transform:'scaleX('+width*100/(height*measure.measureText(text).width)+')'})
   line.append(span)
  }
  words.append(line)
 }
 alignWords()
 copyText.disabled=!recognized
 statusText(recognized?'Двойной щелчок выделяет предложение · Ctrl+C копирует':'Текст не найден',3000)
}
function alignWords(){words.style.fontSize=c.getBoundingClientRect().height/100+'px'}
new ResizeObserver(alignWords).observe(c)
function stopReading(){
 if(!reading)return
 job++;reading=false;words.hidden=true;words.replaceChildren();recognized=''
 textTool.setAttribute('aria-pressed',false);$('#textActions').hidden=true;statusText('')
}
async function startReading(){
 if(!photo.naturalWidth||drag)return
 if(draft)finishDraft()
 deselect();hideZoom();hideTypes();hideLine()
 reading=true;const id=++job
 textTool.setAttribute('aria-pressed',true)
 words.hidden=false;$('#textActions').hidden=false;copyText.disabled=true
 statusText('Распознавание текста…')
 const key=stack[pos]
 try{
  const result=lastResult?.photo===photo&&lastResult.key===key?lastResult.result:await scanText(c)
  if(id!==job)return
  lastResult={photo,key,result};renderWords(result)
 }catch(err){
  if(id!==job)return
  console.error(err);workerReady=null;stopReading();statusText('Не удалось распознать текст. Проверьте папку ocr.',5000)
 }
}
function selectWords(){
 const range=document.createRange();range.selectNodeContents(words)
 const sel=getSelection();sel.removeAllRanges();sel.addRange(range)
}
function copyRecognized(){
 selectWords()
 if(document.execCommand('copy'))statusText('Текст скопирован',1800)
 else statusText('Нажмите Ctrl+C',2000)
}
copyText.onclick=copyRecognized
document.addEventListener('copy',e=>{
 if(!reading||!recognized||!e.clipboardData)return
 const sel=getSelection()
 if(!sel.rangeCount||!words.contains(sel.anchorNode))return
 const range=sel.getRangeAt(0)
 const fragment=range.cloneContents()
 const rows=Array.from(fragment.children).filter(el=>el.tagName==='DIV')
 const text=rows.length?rows.map(el=>el.textContent.trimEnd()).join('\n'):fragment.textContent
 if(!text)return
 e.preventDefault();e.clipboardData.setData('text/plain',text)
})
textTool.onclick=()=>reading?stopReading():startReading()

document.addEventListener('click',e=>{
 if(!reading)return
 if(e.target.closest('#tools')&&!textTool.contains(e.target))stopReading()
 if(e.target.closest('#rotate,#undo,#redo')){
  stopReading();setTimeout(()=>{if(!reading)startReading()},0)
 }
},true)
document.addEventListener('keydown',e=>{
 if(e.target.closest?.('input,textarea,[contenteditable]'))return
 if(!e.ctrlKey&&!e.altKey&&!e.shiftKey&&e.code==='KeyR'){
  e.preventDefault();if(!e.repeat)textTool.click();return
 }
 if(!reading)return
 if(e.ctrlKey&&e.code==='KeyA'){e.preventDefault();selectWords();return}
 if(e.ctrlKey&&['KeyC','KeyX','KeyV'].includes(e.code)){
  e.stopImmediatePropagation();if(e.code!=='KeyC')e.preventDefault();return
 }
 if(e.key==='Escape'||e.ctrlKey&&e.code==='KeyL'||!e.ctrlKey&&['KeyA','KeyB','KeyP','KeyL','KeyG'].includes(e.code))stopReading()
},true)
