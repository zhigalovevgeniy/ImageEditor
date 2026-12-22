const bucketButton=$('#bucket'),tolerance=$('#tolerance')
const bucketPaint={color:'#c2140a',alpha:1}
const filling=()=>armed&&kind===6
const masks=new Map()
let maskId=0
bucketButton.onclick=()=>filling()?deselect():activate(6)
tolerance.onchange=()=>{tolerance.value=Math.max(0,Math.min(100,Number(tolerance.value.replace(',','.'))||0))}
tolerance.onkeydown=e=>{if(e.key==='Enter')tolerance.blur()}
const cursorTile=document.createElement('canvas')
cursorTile.width=cursorTile.height=32
const pen=cursorTile.getContext('2d')
pen.font='24px cbuc-icons24';pen.textBaseline='middle';pen.lineJoin='round'
pen.strokeStyle='white';pen.lineWidth=3;pen.strokeText('\ue664',3,16);pen.fillText('\ue664',3,16)
const bucketCursor='url('+cursorTile.toDataURL()+') 6 18, crosshair'

function fillRegion(data,w,h,x,y,percent){
 const seed=y*w+x,offset=seed*4,limit=255*percent/100
 const state=new Uint8Array(w*h),queue=new Int32Array(w*h)
 let end=0
 function visit(i){
  if(state[i])return
  state[i]=1
  for(let channel=0;channel<4;channel++){
   if(Math.abs(data[4*i+channel]-data[offset+channel])>limit)return
  }
  state[i]=2;queue[end++]=i
 }
 visit(seed)
 for(let head=0;head<end;head++){
  const i=queue[head],col=i%w
  if(col>0)visit(i-1)
  if(col<w-1)visit(i+1)
  if(i>=w)visit(i-w)
  if(i+w<w*h)visit(i+w)
 }
 return state
}
function flood(e){
 const r=c.getBoundingClientRect(),w=c.width,h=c.height
 const x=Math.floor((e.clientX-r.left)*w/r.width),y=Math.floor((e.clientY-r.top)*h/r.height)
 if(x<0||x>=w||y<0||y>=h||!bucketPaint.alpha)return
 const data=ctx.getImageData(0,0,w,h).data
 const state=fillRegion(data,w,h,x,y,Number(tolerance.value))
 const path=new Path2D()
 for(let row=0;row<h;row++){
  for(let col=0;col<w;){
   if(state[row*w+col]!==2){col++;continue}
   const first=col
   while(col<w&&state[row*w+col]===2)col++
   path.rect(first,row,col-first,1)
  }
 }
 masks.set(++maskId,{path,w,h,turn:model.turn,...bucketPaint})
 ;(model.fills??=[]).push(maskId)
 commit()
}
function drawFills(p=ctx){
 for(const id of model.fills||[]){
  const m=masks.get(id)
  p.save();p.translate(c.width/2,c.height/2)
  p.rotate((model.turn-m.turn)*Math.PI/2);p.translate(-m.w/2,-m.h/2)
  p.globalAlpha=m.alpha;p.fillStyle=m.color;p.fill(m.path);p.restore()
 }
}
function bucketUI(){
 const enabled=filling()
 bucketButton.setAttribute('aria-pressed',enabled)
 $('#settings').classList.toggle('bucketMode',enabled)
 if(enabled){
  $('#paint').setAttribute('aria-label','Цвет заливки')
  $('.fill').style.background=bucketPaint.alpha?bucketPaint.color:noPaint
  $('.fill').style.opacity=bucketPaint.alpha||1
 }else $('.fill').style.opacity=''
}
