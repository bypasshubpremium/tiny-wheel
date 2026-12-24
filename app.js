import { landingRotation, maxOptions, pointAt, randomBelow, readHash, readList, shorten, sliceColor, slicePath, writeHash } from './wheel.js'

const [sign, spin, list, disc, pointer, note, copy] = ['sign', 'spin', 'list', 'disc', 'pointer', 'note', 'copy'].map((id) => document.getElementById(id))
const calm = matchMedia('(prefers-reduced-motion: reduce)')
let options = []
let rotation = 0
let spinning = false
let frame
let pause
let saving

function shape(tag, attributes) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value)
  return node
}

function say(text, won = false) {
  const prefix = document.createElement('span')
  prefix.className = 'unseen'
  prefix.textContent = won ? 'Winner: ' : ''
  sign.replaceChildren(prefix, text)
  sign.classList.toggle('long', text.length > 22)
}

function label(name, index, count) {
  const size = Math.max(3.8, Math.min(11, 66 * Math.sin(Math.PI / Math.max(count, 2))))
  const inner = count > 2 ? Math.max(22, size / (2 * Math.sin(Math.PI / count))) : 22
  const middle = (index + 0.5) * 360 / count
  const place = count === 1 ? { y: 56, 'text-anchor': 'middle' } : { x: 89, 'text-anchor': 'end', transform: `rotate(${middle - 90})` }
  const node = shape('text', { ...place, fill: sliceColor(index, count)[1], 'font-size': size })
  return { node, size, room: count === 1 ? 140 : 89 - inner, name }
}

function fit({ node, size, room, name }) {
  node.textContent = shorten(name, 40)
  node.setAttribute('font-size', Math.max(Math.min(size, 8), size * Math.min(1, room / node.getComputedTextLength())))
  for (let length = 39; length > 0 && node.getComputedTextLength() > room; length--) node.textContent = shorten(name, length)
}

function slice(name, index, count) {
  const group = shape('g', { class: 'slice', 'data-index': index })
  const fill = sliceColor(index, count)[0]
  const face = count === 1 ? shape('circle', { r: 100, fill }) : shape('path', { d: slicePath(index, count), fill })
  const text = label(name, index, count)
  group.append(face, text.node)
  disc.append(group)
  fit(text)
}

const pegCount = () => options.length ? options.length * Math.ceil(12 / options.length) : 12

function draw() {
  disc.replaceChildren()
  options.forEach((name, index) => slice(name, index, options.length))
  if (!options.length) disc.append(...[0, 1, 2, 3, 4, 5].map((index) => shape('path', { class: 'blank', d: slicePath(index, 6) })))
  disc.append(...Array.from({ length: pegCount() }, (_, index) => {
    const [cx, cy] = pointAt(index * 360 / pegCount(), 105)
    return shape('circle', { class: 'peg', r: 2.6, cx, cy })
  }))
}

function setBusy(busy) {
  spinning = busy
  list.readOnly = busy
  spin.setAttribute('aria-disabled', String(busy || !options.length))
}

function show(names) {
  cancelAnimationFrame(frame)
  clearTimeout(pause)
  options = names
  pointer.removeAttribute('transform')
  draw()
  setBusy(false)
  say(options.length ? 'Give it a spin' : 'Add some options')
}

function turn(angle) {
  rotation = angle
  disc.setAttribute('transform', `rotate(${angle})`)
}

function land(winner, angle) {
  turn(angle % 360)
  pointer.removeAttribute('transform')
  setBusy(false)
  say(options[winner], true)
}

function animate(winner, to) {
  const from = rotation
  const began = performance.now()
  const step = (now) => {
    const progress = Math.min(Math.max((now - began) / 4500, 0), 1)
    if (progress === 1) return land(winner, to)
    turn(from + (to - from) * (1 - (1 - progress) ** 4))
    const spacing = 360 / pegCount()
    const flick = Math.max(0, 1 - 3 * (rotation % spacing) / spacing)
    pointer.setAttribute('transform', `rotate(${-22 * flick} 0 -118)`)
    frame = requestAnimationFrame(step)
  }
  frame = requestAnimationFrame(step)
}

function start() {
  if (spinning || !options.length) return
  const winner = randomBelow(options.length)
  const to = landingRotation(rotation, winner, options.length, (150 + randomBelow(701)) / 1000)
  setBusy(true)
  say('Spinning…')
  if (calm.matches) pause = setTimeout(land, 150, winner, to)
  else animate(winner, to)
}

function edit() {
  show(readList(list.value))
  const lines = list.value.split('\n').filter((line) => line.trim()).length
  note.textContent = lines > maxOptions ? `Only the first ${maxOptions} lines are on the wheel.` : ''
  clearTimeout(saving)
  saving = setTimeout(() => history.replaceState(null, '', writeHash(options) || location.pathname), 250)
}

function load() {
  const names = readHash(location.hash)
  list.value = names.join('\n')
  note.textContent = ''
  show(names)
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(new URL(writeHash(options) || location.pathname, location.href).href)
    note.textContent = 'Link copied.'
  } catch {
    note.textContent = 'The browser blocked copying. Copy the address bar instead.'
  }
}

spin.addEventListener('click', start)
list.addEventListener('input', edit)
copy.addEventListener('click', copyLink)
addEventListener('hashchange', load)
load()
