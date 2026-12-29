(() => {
  const video = document.querySelector('#trailer video')
  const cover = document.querySelector('.film-cover')
  cover.hidden = false
  const uncover = () => {
    cover.hidden = true
    video.controls = true
  }
  video.controls = false
  video.addEventListener('play', uncover)
  video.addEventListener('error', uncover)
  document.querySelectorAll('[data-play]').forEach(trigger => {
    trigger.addEventListener('click', e => {
      e.preventDefault()
      uncover()
      video.scrollIntoView({block: 'center'})
      video.focus({preventScroll:true})
      video.play().catch(uncover)
    })
  })
  const frame = document.querySelector('.comparison')
  const split = frame.querySelector('input')
  const setSplit = () => {
    frame.style.setProperty('--split', split.value + '%')
    split.setAttribute('aria-valuetext', split.value + '% before, ' + (100 - split.value) + '% after')
    frame.querySelector('.left-bank').hidden = split.value < 28
    frame.querySelector('.right-bank').hidden = split.value > 74
  }
  const scenes = document.querySelector('.scenes')
  const pairs = [...frame.querySelectorAll('[data-scene]')]
  pairs.forEach(pair => {
    const button = document.createElement('button')
    const source = pair.querySelector('img')
    const preview = new Image()
    preview.width = 224
    preview.height = 126
    preview.loading = 'lazy'
    preview.src = source.dataset.thumb || source.src
    preview.alt = ''
    button.append(preview, pair.dataset.scene)
    button.setAttribute('aria-pressed', String(!pair.hidden))
    button.addEventListener('click', () => {
      for (const other of pairs) other.hidden = other !== pair
      for (const pick of scenes.children) pick.setAttribute('aria-pressed', String(pick === button))
      split.setAttribute('aria-label', 'Compare ' + pair.dataset.scene + ' before and after restoration')
      split.value = split.defaultValue
      setSplit()
    })
    scenes.append(button)
  })
  split.hidden = false
  document.querySelector('#compare-tip').textContent = 'Drag or use the arrow keys to compare.'
  split.addEventListener('input', setSplit)
  setSplit()
})()
