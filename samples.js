src.innerHTML=`<header>
<nav id="tools"></nav>
<nav id="settings" hidden aria-label="Настройки стрелки">
<button title="Цвет заливки"><span class="fill"></span></button>
<button title="Толщина обводки">&#xe94f;</button>
<button title="Тень"><span class="shadow"></span></button>
<button title="Нумерация">&#xec2e;</button>
<i class="divider"></i>
<button title="Перемещение по слоям">&#xea7d;</button>
<button title="Дублирование">&#xe669;</button>
<button title="Отражение">&#xec27;</button>
</nav>
<nav id="view">
<button title="Повернуть на 90°" id="rotate">&#xec29;</button>
<div id="scale"><button id="zoom" aria-expanded="false">100%</button>
<div id="menu" hidden>
<section><button title="Уменьшить">&#xe6ea;</button><button title="Увеличить">&#xe6e9;</button><button title="Вписать в окно">&#xe95f;<small>Вписать в окно</small></button></section>
<footer><button>25%</button><button>50%</button><button>100%</button><button>200%</button></footer>
</div></div>
<button id="undo" title="Отменить" disabled>&#xe6cf;</button>
<button id="redo" title="Повторить" disabled>&#xe6ca;</button>
<button id="save" title="Скачать PNG">&#xe75e;</button>
<button id="exit" title="Закрыть"><img src="close.svg" alt="Закрыть"></button>
</nav></header>`
const $=s=>src.querySelector(s)
const names=['Стрелка','Линия','Прямоугольник','Текст','Карандаш','Заливка области','Нумерация','Размытие','Вырезать вертикальную полосу','Обрезать']
let mode=-1,percent=100,stack=[],pos=-1,start,count=1
function choose(n){
 mode=n
 Array.from($('#tools').children).forEach((b,i)=>b.setAttribute('aria-pressed',i===mode))
 c.style.cursor=n<0?'default':'crosshair'
}
;[0xec1d,0xe999,0xe94e,0xeac9,0xeac7,0xe664,0xec2d,0xe803,0xeb10,0xeb0c].forEach((code,i)=>{
 const b=document.createElement('button')
 b.title=names[i];b.setAttribute('aria-label',b.title)
 b.textContent=String.fromCharCode(code)
 b.onclick=()=>choose(mode===i?-1:i)
 $('#tools').append(b)
})

Array.from($("#tools").children).slice(1).forEach(b=>b.disabled=true)
build()


