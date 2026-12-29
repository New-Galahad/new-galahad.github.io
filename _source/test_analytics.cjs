// Run the real local script against a small DOM fixture. No network or Google code.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
const js = fs.readFileSync(path.join(__dirname, '../assets/analytics.js'), 'utf8')
  .replace(/const stream = '[^']*'/, "const stream = 'G-TEST123'")
const origin = 'https://newgalahad.com'
const key = 'ng-site-analytics-v1'
const route = '/games/make-the-desert-green/'
const saved = (choice, ms = 60000) => JSON.stringify({choice, until: Date.now() + ms})

class Element {
  dataset = {}
  children = {}
  listeners = {}
  hidden = true
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn) }
  fire(type, event = {}) {
    for (const fn of this.listeners[type] || []) fn({type, target: this, ...event})
  }
  querySelector(selector) { return this.children[selector] }
  querySelectorAll(selector) { return this.children[selector] || [] }
  setAttribute(key, value) { this[key] = value }
  getAttribute(key) { return this[key] }
  hasAttribute(key) { return key in this }
  focus() { this.focused = true }
}

function visit(options = {}) {
  const {eligible = true, blocked = false, granted = false, url = origin + route} = options
  const page = new Element()
  const win = new Element()
  const panel = new Element(), settings = new Element(), yes = new Element(), no = new Element()
  yes.dataset.choice = 'yes'
  no.dataset.choice = 'no'
  panel.children = {'[data-choice="yes"]': yes, '[data-choice="no"]': no}
  const video = new Element(), details = new Element(), frame = new Element()
  const gallery = new Element(), expand = new Element()
  frame.children['[data-scene]:not([hidden])'] = {dataset: {scene: 'Solstice Mill'}}
  gallery.children = {'.expand': expand, 'figure:not([hidden]) img': {getAttribute: () => '/art/scene.webp'}}
  details.dataset.topic = 'controls'
  details.open = !!options.open
  page.children = {
    'link[rel=canonical]': {href: origin + route},
    '#analytics-panel': panel, '.privacy-choice': [settings], '#analytics-title': new Element(),
    '#analytics-info': new Element(), '#trailer video': video, 'main details': [details],
    '.gallery': gallery, '.comparison': frame
  }
  const scripts = [], cookies = [], timers = []
  page.head = {append: script => scripts.push(script)}
  page.createElement = () => new Element()
  page.getElementById = id => scripts.find(s => s.id === id)
  page.documentElement = {scrollHeight: 2000}
  page.currentScript = {dataset: {measure: eligible ? 'yes' : 'no'}}
  page.referrer = options.referrer || ''
  page.title = 'Make the Desert Green'
  Object.defineProperty(page, 'cookie', {
    get() { if (blocked) throw Error('blocked')
      return '_ga=aa; _ga_TEST123=bb; theme=day' },
    set(v) { cookies.push(v) }
  })
  const storage = {
    value: options.choice ?? (granted ? saved('yes') : null),
    getItem(k) { if (blocked) throw Error('blocked')
      assert.equal(k, key)
      return this.value },
    setItem(k, v) { if (blocked) throw Error('blocked')
      assert.equal(k, key)
      this.value = v },
    removeItem(k) { assert.equal(k, key)
      this.value = null }
  }
  const location = new URL(url)
  let reloads = 0
  location.reload = () => reloads++
  let time = Date.now()
  class Clock extends Date { static now() { return time } }
  Object.assign(win, {
    window: win, document: page, navigator: options.navigator || {}, location,
    localStorage: storage, URL, URLSearchParams, Date: Clock, innerHeight: 400, scrollY: 0,
    setTimeout: fn => timers.push(fn), clearTimeout: () => {},
    IntersectionObserver: class {
      constructor(fn) { win.intersect = fn }
      unobserve() {}
    }
  })
  vm.runInNewContext(js, win)
  const events = name => Array.from(win.dataLayer || [])
    .filter(cmd => cmd[0] === 'event' && cmd[1] === name).map(cmd => cmd[2])
  return {
    win, page, panel, settings, yes, no, video, details, frame, gallery, expand, storage, scripts, cookies, events,
    choose: use => panel.fire('click', {target: use ? yes : no}), reloads: () => reloads,
    expire() { time += 181 * 86400000; timers[0]() }
  }
}

test('no tracking before choice, on Escape or after a refusal', () => {
  const f = visit()
  assert.equal(f.panel.hidden, false)
  f.page.fire('keydown', {key: 'Escape'})
  assert.equal(f.panel.hidden, true)
  assert.equal(f.storage.value, null)
  f.settings.fire('click')
  assert.equal(f.panel.hidden, false)
  f.choose(false)
  assert.equal(f.settings.focused, true)
  assert.equal(f.win.dataLayer, undefined)
  assert.equal(f.scripts.length, 0)
  assert.equal(visit({choice: f.storage.value}).panel.hidden, true)
})

test('fail closed for blocked, expired, invalid or missing consent and privacy signals', () => {
  for (const options of [{blocked: true}, {choice: 'broken'}, {choice: saved('yes', -1)},
    {choice: saved('yes', 999999999999)}, {choice: saved('maybe')}, {},
    {granted: true, navigator: {doNotTrack: '1'}}, {granted: true, navigator: {globalPrivacyControl: true}}]) {
    const f = visit(options)
    if (options.blocked) f.choose(true)
    if (options.navigator) {
      assert.equal(f.yes.hidden, true)
      assert.equal(f.panel.hidden, true)
      assert.equal(f.storage.value, null)
    }
    assert.equal(f.scripts.length, 0)
    assert.equal(f.win.dataLayer, undefined)
  }
})

test('no tag outside an eligible canonical page even with consent', () => {
  for (const o of [{url:'http://localhost/'}, {url:'http://newgalahad.com' + route},
    {url:origin + '/unknown/'}, {eligible:false}]) {
    const f = visit({...o, granted:true})
    assert.equal(f.scripts.length, 0)
    assert.equal(f.win.dataLayer, undefined)
  }
})

test('one explicit page view, advertising off and no free-form URL input', () => {
  const f = visit({url:origin + route + '?utm_source=reddit&utm_medium=social&utm_campaign=secret&email=secret#secret',
    referrer:'https://community.reddit.com/secret?secret'})
  f.choose(true)
  f.win.fire('pageshow', {persisted:true})
  f.choose(true)
  assert.equal(f.scripts.length, 1)
  assert.equal(f.scripts[0].src, 'https://www.googletagmanager.com/gtm.js?id=G-TEST123')
  assert.equal(f.events('page_view').length, 1)
  const [consent, settings] = f.win.dataLayer
  assert.deepEqual(Array.from(f.win.dataLayer, cmd => cmd[0]), ['consent','set','js','event'])
  assert.equal(f.events('page_view')[0].send_to, 'G-TEST123')
  assert.equal(consent[2].ad_storage, 'denied')
  assert.equal(consent[2].ad_user_data, 'denied')
  assert.equal(consent[2].ad_personalization, 'denied')
  assert.equal(settings[1].send_page_view, false)
  assert.equal(settings[1].page_location, origin + route)
  assert.equal(settings[1].campaign_source, 'reddit')
  assert.equal(settings[1].page_referrer, 'https://reddit.com/')
  assert.equal(settings[1].allow_google_signals, false)
  assert.ok(!JSON.stringify(f.win.dataLayer).includes('secret'))
  assert.equal(visit({granted:true, referrer:'https://reddit.com.example.org/path'}).win.dataLayer[1][1].page_referrer, '')
})

test('expiry, withdrawal, storage clearing and cached-page restores stop collection', () => {
  for (const action of ['withdraw', 'expire', 'storage', 'pageshow']) {
    const f = visit({granted:true})
    if (action === 'withdraw') f.choose(false)
    else if (action === 'expire') f.expire()
    else {
      f.storage.value = null
      f.win.fire(action, {key:null, persisted:true})
    }
    assert.equal(f.win['ga-disable-G-TEST123'], true)
    assert.equal(f.reloads(), 1)
    assert.ok(f.cookies.some(c => c.startsWith('_ga_TEST123=; Max-Age=0')))
    assert.ok(f.cookies.every(c => !c.includes('theme')))
    f.video.fire('playing')
    assert.equal(f.events('video_start').length, 0)
  }
})

test('separate store searches, product clicks, contact and story links without disclosing destinations', () => {
  const f = visit({granted:true})
  function click(href, data = {}) {
    const a = new URL(href, origin)
    a.dataset = data
    a.closest = selector => selector === 'a[href]' ? a : null
    a.hasAttribute = () => false
    f.page.fire('click', {target:a})
  }
  click('https://example.org/?term=secret', {search:'steam'})
  click('https://example.org/secret', {store:'google-play'})
  click('mailto:secret@example.org?body=secret')
  click('/devlog/unsettled/#note-behind-your-own-eyes')
  click('/games/make-the-desert-green/support/')
  assert.equal(f.events('store_search')[0].store_name, 'steam')
  assert.equal(f.events('store_visit')[0].store_name, 'google-play')
  assert.equal(f.events('contact_click').length, 1)
  assert.equal(f.events('devlog_open')[0].game_slug, 'unsettled')
  assert.equal(f.events('devlog_open')[0].item_label, 'behind-your-own-eyes')
  assert.equal(f.events('support_open').length, 1)
  assert.ok(!JSON.stringify(f.win.dataLayer).includes('secret'))
})

test('actual played ranges count once even on a skip, resume or replay', () => {
  const {video, events} = visit({granted:true})
  video.duration = 100
  video.played = {length:1, start:() => 0, end:() => 26}
  video.fire('playing')
  video.fire('playing')
  video.fire('timeupdate')
  video.fire('ended')
  assert.equal(events('video_complete').length, 0)
  video.played.end = () => 95
  video.fire('playing')
  video.fire('ended')
  video.fire('ended')
  assert.equal(events('video_start').length, 1)
  assert.deepEqual(events('video_progress').map(e => e.milestone), ['25','50','75'])
  assert.equal(events('video_complete').length, 1)
})

test('content exposure, scroll, help, comparison and screenshots use stable identifiers', () => {
  const f = visit({granted:true})
  const note = {id:'note-follow-the-water', dataset:{game:'make-the-desert-green'}}
  const target = {closest: s => s === '.note' ? note : null}
  f.win.intersect([{target, isIntersecting:true, intersectionRatio:0.5}])
  assert.equal(f.events('note_view').length, 0)
  f.win.intersect([{target, isIntersecting:true, intersectionRatio:1}])
  f.win.scrollY = 1500
  f.page.fire('scroll')
  f.page.fire('scroll')
  f.details.open = true
  f.details.fire('toggle')
  f.frame.fire('input')
  f.frame.fire('input')
  f.gallery.fire('slideview')
  f.expand.fire('click')
  assert.equal(f.events('note_view')[0].item_label, 'follow-the-water')
  assert.deepEqual(f.events('scroll_depth').map(e => e.milestone), ['25','50','75','90'])
  assert.equal(f.events('topic_open')[0].item_label, 'controls')
  assert.equal(f.events('compare_use').length, 1)
  assert.equal(f.events('gallery_view')[0].item_label, 'scene.webp')
  assert.equal(f.events('gallery_expand').length, 1)
})

test('a help topic initially open in markup is not a user action', () => {
  const f = visit({granted:true, open:true})
  f.details.fire('toggle')
  assert.equal(f.events('topic_open').length, 0)
  f.details.open = false
  f.details.fire('toggle')
  f.details.open = true
  f.details.fire('toggle')
  assert.equal(f.events('topic_open').length, 1)
})
