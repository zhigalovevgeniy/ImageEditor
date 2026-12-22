const shortcuts=[
 ['Стандартная стрелка','A'],['Настраиваемая стрелка','Shift+A'],
 ['Прямая линия','L'],['Ломаная','Shift+L'],['Кривая Безье','B'],
 ['Карандаш','P'],['Заливка','G']
]
function hint(el,name,keys){
 el.title=name+'  ·  '+keys.join(' / ')
 el.setAttribute('aria-keyshortcuts',keys.join(' ').replaceAll('Ctrl+','Control+'))
}
const toolButtons=[...document.querySelectorAll('#variants button,#lineMenu button'),pencil,bucketButton]
shortcuts.forEach(([name,key],i)=>hint(toolButtons[i],name,[key]))
hint($('#arrow'),'Стрелка',['A','Shift+A'])
hint($('#line'),'Линия',['Ctrl+L','L','Shift+L','B'])
hint($('#duplicate'),'Дублировать',['Ctrl+D'])
let storedObject=null,cutPending=false
document.addEventListener('keydown',e=>{
 if(groupKeys(e))return
 if(handleRegionKey(e))return
 if(reading&&e.ctrlKey&&["KeyC","KeyX","KeyV"].includes(e.code))return
 if(e.isComposing||e.altKey||e.metaKey||e.target.closest?.('input,textarea,select,[contenteditable]'))return
 const code=e.code?.startsWith('Key')?e.code.slice(3):e.key.toUpperCase()
 const combo=(e.shiftKey?'Shift+':'')+code
 const index=e.ctrlKey?-1:shortcuts.findIndex(([,k])=>k===combo)
 const line=e.ctrlKey&&combo==='L'
 const clip=e.ctrlKey&&['C','X'].includes(combo)
 if(!clip&&!line&&index<0)return
 if(clip&&!active())return
 e.preventDefault()
 if(e.repeat||drag)return
 if(draft)finishDraft()
 if(!clip){
  hideZoom()
  activate(line?lastLine:index)
  return
 }
 rememberCopy(active(),combo==='X')
 if(cutPending)removeSelection()
},true)
