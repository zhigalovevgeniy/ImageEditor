(() => {
 const view=$('#view'),settings=$('#settings')
 function overflow(nav,label){
  const trigger=btn(label,0xeab4)
  trigger.className='foldButton'
  trigger.hidden=true
  nav.append(trigger)
  let timer
  function show(open){
   clearTimeout(timer)
   nav.classList.toggle('expanded',open)
   if(!open&&nav!==view){
    if(nav===settings)closeObjectMenus()
    else hideNested()
   }
   trigger.setAttribute('aria-expanded',open)
  }
  nav.addEventListener('click',e=>{
   if(e.target.closest('.folded .longMenu button:not(:first-child),.folded .nestedOrders button'))show(false)
  })
  trigger.onclick=()=>show(!nav.classList.contains('expanded'))
  trigger.onmouseenter=()=>{timer=setTimeout(()=>show(true),500)}
  trigger.onmouseleave=()=>clearTimeout(timer)
  dismissOnLeave([nav],()=>show(false))
  document.addEventListener('pointerdown',e=>{if(!nav.contains(e.target))show(false)},true)
  document.addEventListener('keydown',e=>{if(e.key==='Escape')show(false)})
  let last=[]
  return function fold(nodes){
   if(last.length===nodes.length&&nodes.every((n,i)=>last[i]===n))return
   show(false)
   last.forEach(n=>n.classList.remove('folded'))
   last=nodes
   trigger.hidden=!nodes.length
   if(!nodes.length)return

   let y=12
   for(const node of nodes){
    node.dataset.originalWidth=node.offsetWidth
    node.classList.add('folded')
    if(node.classList.contains('divider'))continue
    node.style.setProperty('--fold-y',y+'px')
    const menu=node.querySelector(':scope > .longMenu')
    if(menu){
     const duplicates=nav===settings?[multi.size>1||nodes.includes($('#layers')),false,false,false,nodes.includes($('#duplicate')),nodes.includes($('#removeObject'))]:[false,false,false,false,false,nodes.includes(trash)]
     Array.from(menu.children).slice(0,6).forEach((b,i)=>b.classList.toggle('repeated',duplicates[i]))
     y+=38*duplicates.filter(skip=>!skip).length
    }else y+=38
   }
   nav.style.setProperty('--fold-height',(y+6)+'px')
  }
 }
 function width(n){return n.classList.contains('divider')?5:n.classList.contains('folded')?Number(n.dataset.originalWidth):n.offsetWidth}
 const historyFold=overflow(view,'Отменить или повторить')
 const bars=[settings,bar].map(nav=>({nav,fold:overflow(nav,'Дополнительные команды')}))
 function layout(){
  const available=$('header').clientWidth-8-tools.offsetWidth-8
  let compact=false
  for(const {nav,fold} of bars){
   if(nav.hidden){fold([]);continue}
   const nodes=Array.from(nav.children).filter(n=>!n.classList.contains('foldButton')&&n.offsetWidth)
    .sort((a,b)=>getComputedStyle(a).order-getComputedStyle(b).order)
   let total=nodes.reduce((sum,n)=>sum+width(n)+2,2)
   compact=total+231>available
   const room=available-(compact?197:231)
   let i=nodes.length
   if(total>room){
    while(i&&(total+34>room||nodes[i-1].classList.contains('divider')))total-=width(nodes[--i])+2
   }
   fold(nodes.slice(i))
  }
  view.classList.toggle('compact',compact)
  historyFold(compact?[$('#undo'),$('#redo')]:[])
 }
 // Keep popups reachable when their trigger moves into the overflow row.
 function fitPopup(panel){
  if(panel.hidden)return
  panel.style.translate=''
  const box=panel.getBoundingClientRect()
  const limit=Math.max(600,document.documentElement.clientWidth)-4
  const offset=Math.max(4-box.left,Math.min(0,limit-box.right))
  if(offset)panel.style.translate=offset+'px'
 }
 const popups=document.querySelectorAll('#palette,#fontMenu,#outline,#orders,#axes,#families,#tipMenu,#settings .pickPanel:not(.longMenu),#regionSettings .pickPanel:not(.longMenu)')
 const popupObserver=new MutationObserver(records=>{
  for(const {target} of records)fitPopup(target)
 })
 for(const panel of popups)popupObserver.observe(panel,{attributes:true,attributeFilter:['hidden','class']})
 const observer=new MutationObserver(layout)
 for(const {nav} of bars){
  observer.observe(nav,{attributes:true,attributeFilter:['hidden','class']})
  for(const child of nav.children)if(!child.classList.contains('foldButton'))
   observer.observe(child,{attributes:true,attributeFilter:['hidden']})
 }
 window.addEventListener('resize',()=>{layout();popups.forEach(fitPopup)})
 const fieldHints={hex:'Код цвета',opacity:'Непрозрачность',tolerance:'Допуск заливки, от 0 до 100%',zoom:'Масштаб',back:'Назад к палитре'}
 function describe(el){
  const label=fieldHints[el.id]||el.getAttribute('aria-label')||el.title||el.textContent.replace(/[\uE000-\uF8FF]/g,'').trim()
  if(!label)return
  if(!el.title||el.dataset.autoTitle) {
   el.dataset.autoTitle='1'
   if(el.title!==label)el.title=label
  }
  const short={order:'Переместить',flip:'Отражение',weight:'Обводка',removeObject:'Удалить'}
  el.dataset.caption=short[el.id]||(el===directH?'Выравнивание':label.split(' ·')[0].trim())
 }
 document.querySelectorAll('header button,header input').forEach(describe)
 for(const [id,hint] of Object.entries({sv:'Насыщенность и яркость',hue:'Цветовой тон',alpha:'Прозрачность'}))$('#'+id).title=hint
 new MutationObserver(records=>{
  for(const {target} of records)if(target.matches('button,input'))describe(target)
 }).observe($('header'),{subtree:true,attributes:true,attributeFilter:['aria-label']})
 document.fonts.ready.then(layout)
 layout()
})()
