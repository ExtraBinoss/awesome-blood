import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const read = name => readFileSync('public/'+name)
const {entries, categories, totalLoc} = JSON.parse(read('catalog.json'))
const {instance} = await WebAssembly.instantiate(read('watch.wasm'))
const w = instance.exports
const model = w.watch_open()
const input = w.blood_alloc(16384,16), out = w.blood_alloc(16384,16)
for (const e of entries) {
  const data = Buffer.from([e.name,e.owner,e.repo ?? e.url,e.description,e.category].join('\n'))
  new Uint8Array(w.memory.buffer,input,16384).set(data)
  assert.ok(w.watch_add(model,categories.indexOf(e.category)+1,e.loc ?? 0,input,data.length),e.repo)
}
assert.ok(w.watch_step(model,0,0,input,0,out,4096))
assert.deepEqual([...new Uint32Array(w.memory.buffer,out,2)], [entries.length,totalLoc])
assert.ok(w.watch_close(model))
const html = read('index.html').toString()
assert.ok(html.includes('https://extrabinoss.github.io/awesome-blood/card.png?v='))
assert.ok(html.includes(totalLoc.toLocaleString('en-US')+' lines of Blood code'))
