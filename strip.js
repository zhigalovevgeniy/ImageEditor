const manualStripWidth=false
const stripButton=tools.children[8]
stripButton.disabled=false
stripButton.id='strip'
let stripAxis=0
const stripNames=['Вырезать вертикальную полосу','Вырезать горизонтальную полосу']
const stripMenu=menuAt(stripButton,stripNames,[0xeb10,0xeb13],i=>activateStrip(i))
function stripLimit(){return stripAxis?c.height:c.width}
function setStripAxis(i){
 stripAxis=i;mark(stripMenu,i)
 stripButton.textContent=stripMenu.children[i].textContent
 stripButton.setAttribute('aria-label',stripNames[i])
 hint(stripButton,stripNames[i],[i?'H':'V'])
}
Array.from(stripMenu.children).forEach((b,i)=>hint(b,stripNames[i],[i?'H':'V']))
setStripAxis(0)
const stripBar=document.createElement('nav')
stripBar.hidden=true
stripBar.id='stripBar'
stripBar.innerHTML='<span></span><button title="Вырезать · Enter" aria-label="Вырезать">&#xe75e;</button><button title="Отменить · Esc" aria-label="Отменить"><img src="close.svg" alt=""></button>'
tools.after(stripBar)
const [cutStrip,cancelStrip]=stripBar.querySelectorAll('button')
let strip=null
function closeStrip(){
 strip=null
 stripBar.hidden=true
 stripButton.setAttribute('aria-pressed',false)
}
stripButton.onclick=()=>activateStrip(stripAxis,true)
function activateStrip(i,toggle=false){
 if(strip?.drag)return
 if(toggle&&strip&&stripAxis===i)return deselect()
 setStripAxis(i)
 if(drag||gesture||!photo.naturalWidth)return
 if(draft)finishDraft()
 stopReading();deselect()
 strip={left:0,right:0}
 stripButton.setAttribute('aria-pressed',true)
 stripBar.hidden=!manualStripWidth
 draw()
}
cancelStrip.onclick=deselect
function stripPart(x){
 const {left,right}=strip
 if(!manualStripWidth||right<=left)return 'new'
 const l=Math.abs(left-x),r=Math.abs(right-x)
 if(Math.min(l,r)<=6*unit())return l<r?'left':'right'
 return x>left&&x<right?'move':'new'
}
function drawStrip(){
 const {left,right}=strip,w=right-left
 stripBar.firstChild.textContent=w?w+' px':stripAxis?'Протяните по высоте':'Протяните по ширине'
 cutStrip.disabled=!w||w>=stripLimit()
 c.style.cursor='crosshair'
 if(!w)return
 const u=unit()
 ctx.save()
 ctx.fillStyle='rgba(123,98,248,.25)'
 if(stripAxis)ctx.transform(0,1,1,0,0,0)
 const span=stripAxis?c.width:c.height
 ctx.fillRect(left,0,w,span)
 if(manualStripWidth)for(const x of [left,right]){
  const line=new Path2D()
  line.moveTo(x,0);line.lineTo(x,span);dashed(line)
  ctx.fillStyle='white';ctx.strokeStyle='#7b62f8';ctx.lineWidth=u
  ctx.beginPath();ctx.roundRect(x-3*u,span/2-11*u,6*u,22*u,3*u)
  ctx.fill();ctx.stroke()
 }
 ctx.restore()
}
function startStrip(e){
 const x=point(e)[stripAxis],mode=stripPart(x)
 const {left,right}=strip
 strip.drag={x,left,right,mode}
 c.setPointerCapture(e.pointerId)
 moveStrip(e)
}
function moveStrip(e){
 const x=Math.max(0,Math.min(stripLimit(),point(e)[stripAxis])),d=strip.drag
 if(d){
  if(d.mode==='move'){
   const delta=Math.max(-d.left,Math.min(stripLimit()-d.right,x-d.x))
   strip.left=d.left+delta;strip.right=d.right+delta
  }else{
   const fixed=d.mode==='left'?d.right:d.mode==='right'?d.left:d.x
   strip.left=Math.min(x,fixed);strip.right=Math.max(x,fixed)
  }
  draw()
 }
 const mode=d?.mode||stripPart(x)
 c.style.cursor=mode==='move'?'move':mode==='new'?'crosshair':stripAxis?'ns-resize':'ew-resize'
}
function endStrip(e,cancel){
 const d=strip.drag
 if(!d)return
 if(cancel){strip.left=d.left;strip.right=d.right}else moveStrip(e)
 strip.drag=null
 if(!manualStripWidth&&!cancel){
  if(!cutStrip.disabled)return applyStrip()
  strip.left=strip.right=0
 }
 draw()
}
function splicePixels(src,l,r){
 if(stripAxis){
  const b=bitmap(c.width,c.height-r+l),p=b.getContext('2d')
  if(l)p.drawImage(src,0,0,c.width,l,0,0,c.width,l)
  const n=c.height-r
  if(n)p.drawImage(src,0,r,c.width,n,0,l,c.width,n)
  return b
 }
 const b=bitmap(c.width-r+l,c.height),p=b.getContext('2d')
 if(l)p.drawImage(src,0,0,l,c.height,0,0,l,c.height)
 const n=c.width-r
 if(n)p.drawImage(src,r,0,n,c.height,l,0,n,c.height)
 return b
}
cutStrip.onclick=applyStrip
function applyStrip(){
 if(!strip||strip.drag||cutStrip.disabled)return
 const {left,right}=strip
 const bg=splicePixels(snapshot(),left,right)


 newest=null;clearRegion();applyBase(bg)
}
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.target.closest('input,textarea,[contenteditable]'))return
 if(e.code==='KeyV'||e.code==='KeyH'){
  e.preventDefault()
  if(!e.repeat)activateStrip(e.code==='KeyH'?1:0,true)
 }else if(manualStripWidth&&strip&&e.key==='Enter'&&e.target!==cancelStrip){
  e.preventDefault();cutStrip.click()
 }
})

