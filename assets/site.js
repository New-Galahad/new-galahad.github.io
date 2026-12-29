const menu = document.querySelector('.toggle')
const nav = document.querySelector('nav')
function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open))
  nav.classList.toggle('open', open)
}
menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')))
nav.addEventListener('click', () => setMenu(false))
document.addEventListener('click', e => {
  if (!e.target.closest('header')) setMenu(false)
})
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('open')) {
    setMenu(false)
    menu.focus()
  }
})
const gallery = document.querySelector('.gallery')
if (gallery) {
  const slides = [...gallery.querySelectorAll('figure')]
  const dialog = document.querySelector('dialog')
  const viewer = dialog.querySelector('img')
  const counters = document.querySelectorAll('.counter')
  const captions = document.querySelectorAll('.caption')
  const buttons = document.querySelectorAll('button[data-step]')
  const strip = document.querySelector('.game-thumbs')
  const thumbs = strip ? slides.map((slide, i) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.setAttribute('aria-label', 'Show ' + slide.querySelector('figcaption').textContent)
    button.setAttribute('aria-controls', gallery.id)
    const source = slide.querySelector('img')
    const image = new Image()
    image.width = 224
    image.height = 126
    image.loading = 'lazy'
    image.src = source.dataset.thumb || source.src
    image.alt = ''
    button.append(image)
    button.addEventListener('click', () => show(i))
    strip.append(button)
    return button
  }) : []
  let current = 0
  function show(n, userAction = true) {
    current = (n + slides.length) % slides.length
    slides.forEach((slide, i) => slide.hidden = i !== current)
    thumbs.forEach((button, i) => button.setAttribute('aria-pressed', String(i === current)))
    const img = slides[current].querySelector('img')
    const caption = slides[current].querySelector('figcaption').textContent
    counters.forEach(el => el.textContent = (current+1) + ' / ' + slides.length)
    captions.forEach(el => el.textContent = caption)
    if (dialog.open) viewer.src = img.src
    viewer.alt = img.alt
    if (userAction) gallery.dispatchEvent(new CustomEvent('slideview', {detail: current + 1}))
  }
  buttons.forEach(el => el.addEventListener('click', () => show(current + Number(el.dataset.step))))
  for (const area of [gallery, dialog]) {
    area.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault()
        show(current + (e.key === 'ArrowRight' ? 1 : -1))
      }
    })
    let touch
    area.addEventListener('touchstart', e => {touch = e.touches.length === 1 ? e.touches[0] : null}, {passive:true})
    area.addEventListener('touchend', e => {
      if (!touch) return
      const dx = touch.clientX - e.changedTouches[0].clientX
      if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(touch.clientY - e.changedTouches[0].clientY)) show(current + Math.sign(dx))
      touch = null
    })
  }
  const expand = gallery.querySelector('.expand')
  expand.addEventListener('click', () => {
    viewer.src = slides[current].querySelector('img').src
    dialog.showModal()
  })
  dialog.querySelector('.close').addEventListener('click', () => dialog.close())
  dialog.addEventListener('click', e => { if(e.target === dialog) dialog.close() })
  dialog.addEventListener('close', () => expand.focus({preventScroll:true}))
  show(0, false)
  gallery.classList.add('ready')
}
document.documentElement.classList.add('js')
