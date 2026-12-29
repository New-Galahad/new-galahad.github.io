// Local, basic opt-in. Only the published site can load the Google tag.
(() => {
  'use strict'
  const stream = 'G-8RKLQ0GQN7'
  const origin = 'https://newgalahad.com'
  const canonical = new URL(document.querySelector('link[rel=canonical]').href)
  const eligible = document.currentScript.dataset.measure === 'yes'
  const configured = /^G-[A-Z0-9]+$/.test(stream)
  if (location.origin === origin && !configured) return
  const live = location.origin === origin && canonical.origin === origin &&
    (location.pathname === canonical.pathname || location.pathname === canonical.pathname + 'index.html')
  const key = 'ng-site-analytics-v1'
  const lifetime = 180 * 86400
  const panel = document.querySelector('#analytics-panel')
  const settings = [...document.querySelectorAll('.privacy-choice')]
  const heading = document.querySelector('#analytics-title')
  const privateMode = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1'
  let active = false
  let opener
  let expires
  let timer

  function preference() {
    try {
      const p = JSON.parse(localStorage.getItem(key))
      if (p && ['yes', 'no'].includes(p.choice) && Number.isFinite(p.until) &&
          p.until > Date.now() && p.until <= Date.now() + lifetime * 1000) {
        expires = p.until
        return p.choice
      }
    } catch { /* A blocked or invalid preference is never permission. */ }
    return null
  }

  function clearCookies() {
    if (!live) return
    // Only GA cookies, never game preferences or other site storage.
    let cookies
    try { cookies = document.cookie } catch { return }
    for (const cookie of cookies.split(';')) {
      const name = cookie.split('=')[0].trim()
      if (/^_ga(?:_[A-Z0-9]+)?$/.test(name)) {
        for (const scope of ['', '; Domain=newgalahad.com']) {
          try { document.cookie = name + '=; Max-Age=0; Path=/; Secure; SameSite=Lax' + scope }
          catch { return }
        }
      }
    }
  }

  function display(show) {
    panel.hidden = !show
    for (const button of settings) button.setAttribute('aria-expanded', String(show))
    if (!show && opener) {
      opener.focus({preventScroll: true})
      opener = null
    }
  }

  function apply(choice) {
    const allowed = choice === 'yes' && !privateMode
    display(!choice && eligible && !privateMode)
    if (!allowed) {
      clearTimeout(timer)
      if (active) {
        window['ga-disable-' + stream] = true
        active = false
      }
      clearCookies()
      // Drop the entire third-party runtime on withdrawal, including in other tabs.
      if (document.getElementById('studio-google-tag')) location.reload()
      return
    }
    if (active || !eligible || !live) return
    active = true
    function expire() {
      if (Date.now() >= expires) apply(preference())
      else timer = setTimeout(expire, Math.min(expires - Date.now(), 86400000))
    }
    expire()
    measure()
  }

  for (const button of settings) {
    button.hidden = false
    button.addEventListener('click', () => {
      opener = button
      heading.textContent = preference() === 'yes' && !privateMode ? 'Analytics are on' : 'Analytics are off'
      display(true)
      heading.focus({preventScroll: true})
    })
  }
  if (privateMode) {
    if (preference() === 'yes') {
      try { localStorage.removeItem(key) } catch { /* Enforced even without storage. */ }
    }
    document.querySelector('#analytics-info').textContent = 'We respect your browser’s privacy signal. Google Analytics is off.'
    panel.querySelector('[data-choice="yes"]').hidden = true
    panel.querySelector('[data-choice="no"]').textContent = 'Close'
  }
  panel.addEventListener('click', event => {
    const choice = event.target.dataset.choice
    if (!['yes', 'no'].includes(choice)) return
    if (privateMode) return display(false)
    try {
      localStorage.setItem(key, JSON.stringify({choice, until: Date.now() + lifetime * 1000}))
    } catch {
      // With storage blocked, decline for this page and do not start a session.
      apply('no')
      return
    }
    apply(preference() || 'no')
  })
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !panel.hidden) display(false)
  })
  window.addEventListener('storage', e => {
    if (e.key === key || e.key === null) apply(preference())
  })
  window.addEventListener('pageshow', e => { if (e.persisted) apply(preference()) })
  apply(preference())

  function measure() {
    const [area, slug, subpage] = canonical.pathname.split('/').filter(Boolean)
    const game = ['games', 'devlog'].includes(area) && slug ? slug : 'studio'
    let kind = area || 'home'
    if (area === 'games' && slug) kind = subpage || 'game'
    if (area === 'devlog' && slug) kind = subpage ? 'archive_day' : 'game_log'

    const layer = window.dataLayer = window.dataLayer || []
    function tag() { layer.push(arguments) }
    tag('consent', 'default', {
      analytics_storage: 'granted', ad_storage: 'denied',
      ad_user_data: 'denied', ad_personalization: 'denied'
    })
    // Never pass the current URL, anchor, arbitrary campaign text or a referring path.
    const context = {
      page_location: canonical.href, page_referrer: referral(), page_title: document.title,
      content_group: kind, page_kind: kind, game_slug: game, language: navigator.language,
      allow_google_signals: false, allow_ad_personalization_signals: false,
      cookie_domain: 'none', cookie_expires: lifetime, cookie_update: false,
      cookie_flags: 'SameSite=Lax;Secure', send_page_view: false
    }
    // Only known, public campaign names. Discard unknown values, IDs and search terms.
    const params = new URLSearchParams(location.search)
    const games = [...document.querySelectorAll('.entry[data-game]')].map(card => card.dataset.game)
    const allowed = {
      source: ['youtube','reddit','discord','bluesky','instagram','facebook','tiktok','steam','itch','newsletter','threads','mastodon','x','google'],
      medium: ['organic','social','email','referral','video','community','paid_social','cpc'],
      name: ['studio','launch','trailer','devlog','playtest','demo','wishlist', ...games]
    }
    if (game !== 'studio') allowed.name.push(game)
    for (const field of ['source','medium','name']) {
      const value = params.get(field === 'name' ? 'utm_campaign' : 'utm_' + field)
      if (allowed[field].includes(value)) context['campaign_' + field] = value
    }
    // A single Analytics destination is already attached in the Google tag.
    // Set parameters before initialization so it never starts with the raw page URL.
    tag('set', context)
    tag('js', new Date())
    function send(name, properties = {}) {
      if (!active || Date.now() >= expires) return
      tag('event', name, {send_to: stream, page_kind: kind, game_slug: game, ...properties})
    }
    send('page_view')
    const script = document.createElement('script')
    script.id = 'studio-google-tag'
    script.async = true
    script.referrerPolicy = 'origin'
    script.src = 'https://www.googletagmanager.com/gtm.js?id=' + stream
    document.head.append(script)
    watchLinks(send, game)
    watchContent(send)
    watchShowcase(send)
  }

  function referral() {
    if (!document.referrer) return ''
    let ref
    try { ref = new URL(document.referrer) } catch { return '' }
    if (ref.origin === origin) return ''
    // Group common referring sites, including their subdomains. No private hosts.
    const site = ['google.com','google.ca','bing.com','duckduckgo.com','search.yahoo.com',
      'youtube.com','reddit.com','discord.com','instagram.com','facebook.com','t.co','x.com',
      'bsky.app','tiktok.com','steampowered.com','itch.io','github.com'].find(
      host => ref.hostname === host || ref.hostname.endsWith('.' + host))
    return site ? 'https://' + site + '/' : ''
  }

  function watchLinks(send, game) {
    function click(event) {
      if (event.type === 'auxclick' && event.button !== 1) return
      const a = event.target.closest('a[href]')
      if (!a || a.closest('#analytics-panel') || a.hasAttribute('data-play')) return
      const article = a.closest('[data-game]')
      const placement = a.closest('header') ? 'header' : a.closest('footer') ? 'footer' :
        a.closest('.entry,.lab-game') ? 'catalog' : a.closest('.note') ? 'note' :
        a.closest('.archive-index') ? 'archive' : a.closest('.field-jump') ? 'section_nav' : 'body'
      const props = {placement, game_slug: article?.dataset.game || game}
      if (a.dataset.store) return send('store_visit', {...props, store_name: a.dataset.store})
      if (a.dataset.search) return send('store_search', {...props, store_name: a.dataset.search})
      if (a.protocol === 'mailto:') return send('contact_click', props)
      if (a.origin !== location.origin) return
      const [area, slug, sub] = a.pathname.split('/').filter(Boolean)
      if (a.pathname === canonical.pathname && ['#games','#studio','#game','#restoration',
        '#photos','#help','#languages','#accessibility','#pictures','#highlights','#archive'].includes(a.hash)) {
        return send('section_jump', {...props, item_label: a.hash.slice(1)})
      }
      if (['games','devlog'].includes(area) && slug && slug !== 'feed.xml') props.game_slug = slug
      if (a.pathname.endsWith('/feed.xml')) send('rss_open', props)
      else if (area === 'support' || sub === 'support') send('support_open', props)
      else if (area === 'devlog') {
        const id = a.hash.match(/^#note-([a-z0-9-]+)$/)?.[1]
        const entry = a.hash.match(/^#entry-([0-9]+)$/)?.[1]
        const label = id || (entry && sub ? sub + '-' + entry : sub || 'index')
        send('devlog_open', {...props, item_label: label})
      }
      else if (area === 'games' && slug && !sub && !a.hash) send('game_open', props)
      else if (a.closest('.note figure,.day-shots')) send('log_photo', props)
      else if (area === 'roblox' || (area === 'games' && !slug)) send('catalog_open', {...props, item_label: area})
    }
    document.addEventListener('click', click)
    document.addEventListener('auxclick', click)
  }

  function watchContent(send) {
    const milestones = [25, 50, 75, 90]
    document.addEventListener('scroll', () => {
      const height = document.documentElement.scrollHeight
      if (height <= innerHeight || scrollY <= 0) return
      const percent = 100 * (scrollY + innerHeight) / height
      while (milestones.length && percent >= milestones[0]) {
        send('scroll_depth', {milestone: String(milestones.shift())})
      }
    }, {passive:true})
    for (const details of document.querySelectorAll('main details')) {
      let open = details.open
      details.addEventListener('toggle', () => {
        if (!open && details.open && details.dataset.topic) send('topic_open', {item_label: details.dataset.topic})
        open = details.open
      })
    }
    if (!('IntersectionObserver' in window)) return
    const day = canonical.pathname.split('/').filter(Boolean)[2]
    // Observe headings, not whole articles which may be taller than a phone screen.
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting || entry.intersectionRatio < 0.75) continue
        const el = entry.target
        observer.unobserve(el)
        const note = el.closest('.note')
        const card = el.closest('.entry,.lab-game')
        const daily = el.closest('.day-notes article')
        if (note) send('note_view', {game_slug: note.dataset.game, item_label: note.id.slice(5)})
        else if (daily) send('note_view', {item_label: day + '-' + daily.id.slice(6)})
        else if (card) send('game_impression', {game_slug: card.dataset.game, placement: 'catalog'})
        else send('section_view', {item_label: el.closest('section').id})
      }
    }, {threshold: 0.75})
    for (const el of document.querySelectorAll('.entry h3,.entry h2,.lab-game h2,.note h3,.day-notes article h3,main section[id] h2')) {
      observer.observe(el)
    }
  }

  function watchShowcase(send) {
    const video = document.querySelector('#trailer video')
    if (video) {
      let started = false
      let completed = false
      let origin = 'player'
      const marks = [25, 50, 75]
      document.querySelectorAll('[data-play]').forEach(button => {
        button.addEventListener('click', () => {
          if (!started) origin = button.closest('#trailer') ? 'cover' : 'hero'
        })
      })
      video.addEventListener('playing', () => {
        if (!started) send('video_start', {placement: origin})
        started = true
      })
      // Native played ranges exclude seeks and merge replays. Count once per page.
      function progress() {
        if (!started || video.seeking || !video.duration) return 0
        let watched = 0
        const ranges = video.played
        for (let i = 0; i < ranges.length; i++) watched += ranges.end(i) - ranges.start(i)
        const percent = 100 * watched / video.duration
        while (marks.length && percent >= marks[0]) {
          send('video_progress', {milestone: String(marks.shift())})
        }
        return percent
      }
      video.addEventListener('timeupdate', progress)
      video.addEventListener('ended', () => {
        if (!completed && progress() >= 90) {
          send('video_complete', {placement: origin})
          completed = true
        }
      })
      video.addEventListener('error', () => send('video_error'), {once:true})
    }
    const frame = document.querySelector('.comparison')
    if (frame) {
      const scene = () => frame.querySelector('[data-scene]:not([hidden])').dataset.scene
      const used = new Set()
      document.querySelector('.scenes')?.addEventListener('click', e => {
        if (e.target.closest('button')) send('scene_select', {item_label: scene()})
      })
      frame.addEventListener('input', () => {
        const label = scene()
        if (used.has(label)) return
        used.add(label)
        send('compare_use', {item_label: label})
      })
    }
    const gallery = document.querySelector('.gallery')
    if (gallery) {
      const label = () => new URL(gallery.querySelector('figure:not([hidden]) img').getAttribute('src'), origin).pathname.split('/').pop()
      gallery.addEventListener('slideview', () => send('gallery_view', {item_label: label()}))
      gallery.querySelector('.expand')?.addEventListener('click', () => send('gallery_expand', {item_label: label()}))
    }
  }
})()
