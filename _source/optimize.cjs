// Optional asset build. Page generation uses the checked-in variants without Node.
const sharp = require('sharp')
const fs = require('node:fs')
const {join} = require('node:path')
const {createHash} = require('node:crypto')
const root = join(__dirname, '..')
const out = '/assets/sizes/'
const variants = {}
const art = '/games/make-the-desert-green/art/'
const data = file => JSON.parse(fs.readFileSync(join(__dirname, file)))
async function sizes(src, widths) {
  const bytes = fs.readFileSync(join(root, src))
  const {width, height} = await sharp(bytes).metadata()
  const digest = createHash('sha256').update(bytes).digest('hex')
  const images = {}
  for (const w of widths) {
    if (w >= width && !src.endsWith('.png')) continue
    if (w > width) continue
    const file = out + digest.slice(0, 14) + '-' + w + '.webp'
    await sharp(bytes).resize(w).webp({quality:w <= 320 ? 74 : 83, effort:5}).toFile(join(root, file))
    images[w] = file
  }
  variants[src] = {width, height, digest, images}
}
async function main() {
  fs.mkdirSync(join(root, out), {recursive:true})
  await sizes('/assets/highlands.webp', [1120, 1600])
  await sizes(art+'hero-mobile.webp', [820, 960])
  await sizes(art+'hero.webp', [1920])
  await sizes(art+'title.png', [680])
  await sizes(art+'cover.jpg', [320, 760])
  for (const slug of Object.keys(data('covers.json'))) {
    const base = '/assets/covers/'+slug
    await sizes(base + (fs.existsSync(join(root,base+'.webp')) ? '.webp' : '.png'), [760, 1280])
  }
  for (const {file} of data('games/make-the-desert-green/game.json').screenshots) await sizes(art+file, [224, 820])
  for (const name of ['mill','lantern','baths']) {
    for (const suffix of ['before','after']) await sizes(art+name+'-'+suffix+'.webp', [224, 960])
  }
  for (const {image} of data('devlog.json').entries) if (image && !variants[image]) await sizes(image, [780])
  for (const day of data('broken-symmetry.json').days) {
    if (day.pictures[0]) await sizes('/assets/broken-symmetry/'+day.pictures[0].file, [320])
  }
  fs.writeFileSync(join(__dirname,'sizes.json'), JSON.stringify(variants,null,2)+'\n')
}
main().catch(e => { console.error(e.message); process.exitCode = 1 })
