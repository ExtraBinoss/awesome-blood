// Render a social card from the exact catalog that ships with the page.
import { readFileSync, writeFileSync, mkdtempSync, rmSync, copyFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'

const publish = process.argv[2] === '--publish'
const dir = resolve(publish ? 'public' : process.argv[2] || 'public')
const read = file => readFileSync(join(dir,file),'utf8')
const data = JSON.parse(read('catalog.json'))
const number = n => n.toLocaleString('en-US')
const projects = number(data.entries.length)
const loc = number(data.totalLoc)
const url = 'https://extrabinoss.github.io/blood-watch/'
const work = mkdtempSync(join(tmpdir(),'watch-share-'))
try {
  for (const asset of ['anton.woff2','ibm-plex-mono.woff2','mark.svg','ink.svg','noise.svg'])
    copyFileSync(join(dir,asset),join(work,asset))
  copyFileSync('tools/artwork.webp',join(work,'artwork.webp'))
  const template = readFileSync('tools/share.html','utf8')
    .replace('ink.svg','data:image/svg+xml;base64,'+readFileSync(join(dir,'ink.svg')).toString('base64'))
  writeFileSync(join(work,'share.html'),template.replace('{{projects}}',projects).replace('{{loc}}',loc))
  execFileSync(process.env.CHROME || 'chromium', [
    '--headless','--disable-gpu','--no-first-run','--no-default-browser-check',
    '--user-data-dir='+join(work,'profile'),'--window-size=1200,630','--hide-scrollbars',
    '--force-device-scale-factor=1','--virtual-time-budget=2000',
    '--screenshot='+join(work,'card.png'),pathToFileURL(join(work,'share.html')).href
  ],{stdio:'pipe',timeout:30000})
  const card = readFileSync(join(work,'card.png'))
  if(card.readUInt32BE(16)!==1200 || card.readUInt32BE(20)!==630) throw Error('Invalid card dimensions')
  const version = createHash('sha256').update(card).digest('hex').slice(0,12)
  const description = 'Explore '+projects+' projects across '+data.categories.length+' categories and '+loc+' lines of Blood code.'
  const image = url+'card.png?v='+version
  const alt = 'Blood Watch — '+projects+' projects, '+loc+' lines of Blood code. A crimson anatomical heart on black.'
  const meta = `<!-- share -->
<link rel="canonical" href="${url}">
<meta name="description" content="${description}">
<meta name="theme-color" content="#ff263d">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:site_name" content="Awesome Blood">
<meta property="og:title" content="Blood Watch">
<meta property="og:description" content="${description}">
<meta property="og:image" content="${image}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${alt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Blood Watch">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${image}">
<meta name="twitter:image:alt" content="${alt}">
<!-- /share -->`
  const html = read('index.html')
  const block = /<!-- share -->[\s\S]*?<!-- \/share -->/
  if(!block.test(html)) throw Error('Missing metadata block')
  const updated = html.replace(block,meta)
  if (publish) {
    // Use a private index so publishing never modifies the developer's checkout.
    const git = (args,input) => execFileSync('git',args,{
      input,env:{...process.env,GIT_INDEX_FILE:join(work,'index')}
    }).toString().trim()
    git(['read-tree','HEAD:public'])
    for(const [name,bytes] of [['card.png',card],['index.html',updated]]){
      const oid=git(['hash-object','-w','--stdin'],bytes)
      git(['update-index','--add','--cacheinfo','100644',oid,name])
    }
    console.log(git(['write-tree']))
  } else {
    writeFileSync(join(dir,'card.png'),card)
    writeFileSync(join(dir,'index.html'),updated)
    console.log(description,image)
  }
} finally { rmSync(work,{recursive:true,force:true}) }
