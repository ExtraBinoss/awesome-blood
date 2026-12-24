// The Blood surface supplies the options and selected index. Replace the
// native popup with an accessible, select-only combobox.
export function picker(select) {
  const box = document.createElement('div')
  box.className = 'picker'
  const trigger = document.createElement('button')
  const caption = document.createElement('span')
  const list = document.createElement('div')
  const label = select.getAttribute('aria-label')
  list.id = select.id + '-options'
  list.setAttribute('role','listbox')
  list.setAttribute('aria-label',label)
  list.hidden = true
  trigger.setAttribute('role','combobox')
  trigger.setAttribute('aria-controls',list.id)
  trigger.setAttribute('aria-expanded','false')
  const wrapper = select.parentElement
  trigger.append(wrapper.querySelector('svg'),caption)
  wrapper.replaceWith(box)
  box.append(trigger,list)
  let current = 0, prefix = '', timer
  const items = Array.from(select.options, (option,i)=>{
    const item = document.createElement('div')
    item.id = list.id+'-'+i
    item.setAttribute('role','option')
    item.onclick = ()=>choose(i)
    list.append(item)
    return item
  })
  function sync(){
    items.forEach((item,i)=>{
      const text = select.options[i].textContent
      const parts = text.match(/^(.*) \((\d+)\)$/)
      item.textContent = parts ? parts[1] : text
      if(parts){
        const count = document.createElement('small')
        count.textContent = parts[2]
        item.append(count)
      }
      item.setAttribute('aria-selected',i===select.selectedIndex)
    })
    caption.textContent = select.selectedOptions[0].textContent
    trigger.setAttribute('aria-label',label+', '+caption.textContent)
  }
  function focusItem(i){
    current = Math.max(0, Math.min(i, items.length-1))
    items.forEach((item,j)=>item.classList.toggle('active',j===current))
    const item = items[current]
    trigger.setAttribute('aria-activedescendant',item.id)
    if(item.offsetTop<list.scrollTop) list.scrollTop=item.offsetTop
    if(item.offsetTop+item.offsetHeight>list.scrollTop+list.clientHeight)
      list.scrollTop=item.offsetTop+item.offsetHeight-list.clientHeight
  }
  function position(){
    if(list.hidden) return
    const rect=trigger.getBoundingClientRect()
    const below=innerHeight-rect.bottom
    const above=below<Math.min(270,list.scrollHeight+20) && rect.top>below
    list.classList.toggle('above',above)
    list.style.maxHeight=Math.max(80,Math.min(380,(above?rect.top:below)-18))+'px'
  }
  function open(){
    trigger.focus({preventScroll:true})
    trigger.setAttribute('aria-expanded','true')
    list.hidden=false
    position()
    focusItem(select.selectedIndex)
  }
  function close(){
    list.hidden=true
    prefix=''
    trigger.setAttribute('aria-expanded','false')
    trigger.removeAttribute('aria-activedescendant')
  }
  function choose(i){
    close()
    select.selectedIndex=i
    select.dispatchEvent(new Event('change'))
    trigger.focus({preventScroll:true})
  }
  trigger.onclick=()=>list.hidden?open():close()
  trigger.onkeydown=e=>{
    if(e.ctrlKey || e.metaKey || e.altKey) return
    if(e.key==='Tab' || e.key==='Escape') return close()
    if(e.key==='Enter' || e.key===' '){
      e.preventDefault()
      return list.hidden?open():choose(current)
    }
    const keys=['ArrowDown','ArrowUp','Home','End']
    if(!keys.includes(e.key) && (e.key.length!==1 || e.key==='/')) return
    e.preventDefault()
    if(list.hidden) open()
    if(keys.includes(e.key)) return focusItem([current+1,current-1,0,items.length-1][keys.indexOf(e.key)])
    prefix+=e.key.toLowerCase()
    clearTimeout(timer)
    timer=setTimeout(()=>prefix='',600)
    const i=items.findIndex(item=>item.textContent.toLowerCase().startsWith(prefix))
    if(i>=0) focusItem(i)
  }
  for(const event of ['pointerdown','focusin'])
    document.addEventListener(event,e=>{if(!list.hidden && !box.contains(e.target)) close()})
  window.addEventListener('resize',position)
  window.addEventListener('scroll',position,{passive:true})
  return sync
}
