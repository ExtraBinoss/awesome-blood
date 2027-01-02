import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const read = name => readFileSync('public/'+name)
const {entries, categories, totalLoc} = JSON.parse(read('catalog.json'))
const {instance} = await WebAssembly.instantiate(read('watch.wasm'))
const w = instance.exports
const model = w.watch_open()
const input = w.blood_alloc(16384,16), out = w.blood_alloc(16384,16)
const max = Math.max(...entries.map(e => e.loc ?? 0))
const format = new Intl.NumberFormat('en-US')
for (const [index, e] of entries.entries()) {
  const data = Buffer.from([e.name,e.owner,e.repo ?? e.url,e.description,e.category].join('\n'))
  new Uint8Array(w.memory.buffer,input,16384).set(data)
  assert.ok(w.watch_add(model,categories.indexOf(e.category)+1,e.loc ?? 0,input,data.length),e.url)
  // Indexing and rendering use different fields and URL validation.
  const row = Buffer.from([e.name, e.owner, e.repo, e.url, e.description, e.category,
    e.loc == null ? '—' : format.format(e.loc), String(index+1).padStart(2,'0'),
    (100*Math.sqrt(e.loc/max)).toFixed(2)].join('\n'))
  new Uint8Array(w.memory.buffer,input,16384).set(row)
  assert.ok(w.watch_row(input,row.length,out,16384), 'Cannot render '+e.url)
}
assert.ok(w.watch_step(model,0,0,input,0,out,4096))
assert.deepEqual([...new Uint32Array(w.memory.buffer,out,2)], [entries.length,totalLoc])
assert.ok(w.watch_close(model))
const html = read('index.html').toString()
assert.ok(html.includes('https://extrabinoss.github.io/awesome-blood/card.png?v='))
assert.ok(html.includes(totalLoc.toLocaleString('en-US')+' lines of Blood code'))
