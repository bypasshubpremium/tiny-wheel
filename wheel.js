export const maxOptions = 100
export const maxLength = 80

const palette = [['#d93a26', '#fff'], ['#ffc52b', '#14213d'], ['#17794a', '#fff'], ['#fffdf5', '#14213d'], ['#f5821f', '#14213d'], ['#8ccfee', '#14213d']]
const graphemes = new Intl.Segmenter()

const letters = (text) => Array.from(graphemes.segment(text), (piece) => piece.segment)

function tidyName(name) {
  const clean = name.replace(/\p{Cs}/gu, '\ufffd').replace(/[\s\p{Cc}]+/gu, ' ').trim()
  return letters(clean).length > maxLength ? shorten(clean, maxLength - 1) : clean
}

const tidy = (names) => names.map(tidyName).filter(Boolean).slice(0, maxOptions)

function decode(text) {
  try {
    return decodeURIComponent(text)
  } catch {
    return text
  }
}

const encode = (name) => encodeURIComponent(name).replace(/[!'()*._~]/g, (mark) => `%${mark.charCodeAt(0).toString(16).toUpperCase()}`)

export const readList = (text) => tidy(text.split('\n'))
export const readHash = (hash) => tidy(hash.replace(/^#/, '').split(',').map(decode))
export const writeHash = (names) => names.length ? `#${names.map(encode).join(',')}` : ''

export function randomBelow(limit, fill = (buffer) => crypto.getRandomValues(buffer)) {
  const buffer = new Uint32Array(1)
  const ceiling = 2 ** 32 - (2 ** 32 % limit)
  do fill(buffer)
  while (buffer[0] >= ceiling)
  return buffer[0] % limit
}

export function pointAt(angle, radius) {
  const turn = angle * Math.PI / 180
  return [radius * Math.sin(turn), -radius * Math.cos(turn)]
}

export function slicePath(index, count) {
  const [start, end] = [index, index + 1].map((edge) => pointAt(edge * 360 / count, 100).map((value) => +value.toFixed(3)).join(' '))
  return `M0 0L${start}A100 100 0 0 1 ${end}Z`
}

export function sliceUnderPointer(rotation, count) {
  const angle = ((-rotation % 360) + 360) % 360
  return Math.floor(angle / (360 / count)) % count
}

export function landingRotation(from, winner, count, within, turns = 6) {
  const target = (winner + within) * (360 / count)
  const rest = ((360 - target - from) % 360 + 360) % 360
  return from + turns * 360 + rest
}

export function sliceColor(index, count) {
  const meetsFirst = index > 0 && index === count - 1 && index % palette.length === 0
  return palette[meetsFirst ? 3 : index % palette.length]
}

export function shorten(label, length) {
  const all = letters(label)
  return all.length > length ? `${all.slice(0, length).join('').trimEnd()}…` : label
}
