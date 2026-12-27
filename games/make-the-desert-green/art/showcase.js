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
    split.setAttribute('aria-valuetext', split.value + '% dry, ' + (100 - split.value) + '% flowing')
    frame.querySelector('.left-bank').hidden = split.value < 28
    frame.querySelector('.right-bank').hidden = split.value > 74
  }
  split.hidden = false
  document.querySelector('#compare-tip').textContent = 'Drag the divider or use the arrow keys to compare.'
  split.addEventListener('input', setSplit)
  setSplit()
})()
