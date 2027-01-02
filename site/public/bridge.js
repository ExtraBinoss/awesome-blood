import { picker } from './picker.js'
// Browser adapter for the Blood module. Buffers are reused for the page lifetime.
const $ = selector => document.querySelector(selector)
const format = new Intl.NumberFormat('en-US').format
const progress = n => $('#loading i').style.width = n + '%'


async function boot() {
  progress(28)
  const [{instance}, data] = await Promise.all([
    WebAssembly.instantiateStreaming(fetch('watch.wasm?v=3')),
    fetch('catalog.json').then(response => response.json()),
    document.fonts.ready
  ])
  progress(65)
  const w = instance.exports
  const model = w.watch_open()
  const capacity = 16384
  const input = w.blood_alloc(capacity, 16), output = w.blood_alloc(capacity, 16)
  const encoder = new TextEncoder(), decoder = new TextDecoder()
  function send(text) {
    const bytes = encoder.encode(text)
    if (bytes.length > capacity) throw Error('Oversized record')
    new Uint8Array(w.memory.buffer, input, capacity).set(bytes)
    return bytes.length
  }
  function read(length) {
    if (!length) throw Error('Missing output')
    return decoder.decode(new Uint8Array(w.memory.buffer, output, length))
  }
  $('#app').innerHTML = read(w.watch_surface(output,capacity))
  const query = $('#query'), category = $('#category'), sort = $('#sort')
  const {entries, categories} = data
  for (const e of entries) {
    const len = send([e.name,e.owner,e.repo ?? e.url,e.description,e.category].join('\n'))
    if (!w.watch_add(model,categories.indexOf(e.category)+1,e.loc ?? 0,input,len)) throw Error(e.repo)
  }
  const label = (action,index) => read(w.watch_label(action,index,output,capacity))
  for (const option of sort.options) option.textContent = label(3,option.index)
  const layouts = [$('#cards'),$('#list')]
  layouts.forEach((button,i) => {
    button.title = label(5,i) + ' view'
    button.onclick = () => render(5,i)
  })
  for (const name of categories) category.add(new Option(name))
  const syncCategory = picker(category), syncSort = picker(sort)
  const max = Math.max(...entries.map(e=>e.loc))
  function row(e,rank) {
    const len = send([e.name,e.owner,e.repo,e.url,e.description,e.category,
      e.loc == null ? "—" : format(e.loc),String(rank).padStart(2,'0'),(100*Math.sqrt(e.loc/max)).toFixed(2)].join('\n'))
    return read(w.watch_row(input,len,output,capacity))
  }
  function render(action=0,value=0) {
    const n = w.watch_step(model,action,value,input,send(query.value),output,capacity/4)
    if (!n) throw Error('Missing state')
    const state = new Uint32Array(w.memory.buffer,output,n).slice()
    const [total,lines,matches,foundLines,cat,order,page,pages,layout,size,shown] = state
    if (lines!==data.totalLoc || total!==entries.length) throw Error('Catalog mismatch')
    $('#lines').textContent = format(lines)
    $('#projects').textContent = format(total)
    $('#categories').textContent = categories.length
    category.selectedIndex = cat
    sort.selectedIndex = order
    categories.forEach((name,i)=>category.options[i+1].textContent = name+' ('+state[11+i]+')')
    syncCategory()
    syncSort()
    layouts.forEach((button,i)=>button.setAttribute('aria-pressed',i===layout))
    $('#directory').classList.toggle('grid',layout===0)
    $('#results').hidden = !cat && !query.value
    const unmeasured = matches === 1 && entries[state[11+categories.length]].loc == null
    $('#results').textContent = matches+(matches===1?' project · ':' projects · ')+
      (unmeasured ? 'LOC unavailable' : format(foundLines)+' Blood LOC')
    $('#empty').hidden = !!matches
    $('#rows').innerHTML = Array.from(state.slice(11+categories.length),
      (id,i)=>row(entries[id],(page-1)*size+i+1)).join('')
    $('#pages span').textContent = page+' / '+pages
    $('#prev').disabled = page===1
    $('#next').disabled = page===pages
    $('#prev').onclick = ()=>render(4,page-1)
    $('#next').onclick = ()=>render(4,page+1)
    if (action===4) $('#directory').scrollIntoView()
  }
  $('#date').textContent = 'Snapshot · '+data.date
  $('#snapshot').textContent = data.repoCount+' repositories measured on '+data.date+'.'
  $('#about').onclick = ()=>$('dialog').showModal()
  $('#empty button').onclick = ()=>{query.value=''; render(7); query.focus()}
  query.oninput = ()=>render(1)
  category.onchange = ()=>render(2,category.selectedIndex)
  sort.onchange = ()=>render(3,sort.selectedIndex)
  document.onkeydown = e=>{
    if(e.key==='/' && !e.ctrlKey && !e.metaKey && !$('dialog').open && document.activeElement!==query){
      e.preventDefault()
      query.focus()
    }
  }
  $('#rows').addEventListener('error',event=>{
    const img = event.target
    if(img.tagName==='IMG') img.replaceWith(img.alt.slice(0,2).toUpperCase())
  },true)
  render()
  progress(100)
  setTimeout(()=>{$('#loading').className='ready'; setTimeout(()=>$('#loading').remove(),320)},270)
}
boot().catch(error=>{
  console.error(error)
  $('#loading span').innerHTML='Index unavailable. <button>Retry</button>'
  $('#loading button').onclick=()=>location.reload()
})
