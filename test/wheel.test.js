import test from 'node:test'
import assert from 'node:assert/strict'
import { landingRotation, maxLength, maxOptions, pointAt, randomBelow, readHash, readList, shorten, sliceColor, slicePath, sliceUnderPointer, writeHash } from '../wheel.js'

const awkward = ['Fish & chips', 'a,b', '100%', '#1', 'x|y', '<img src=x onerror=alert(1)>', '\u{1F355} night', '\u{1F469}\u200D\u{1F373}', 'Zo\u00eb', 'same', 'same']

test('a link written from options reads back the same', () => {
  assert.deepEqual(readHash(writeHash(awkward)), awkward)
  assert.equal(writeHash(['Pizza', 'Sushi']), '#Pizza,Sushi')
  assert.equal(writeHash([]), '')
})

test('malformed hashes never throw', () => {
  for (const hash of ['', '#', '#,,,,', '#%20,%09']) assert.deepEqual(readHash(hash), [])
  assert.deepEqual(readHash('#%'), ['%'])
  assert.deepEqual(readHash('#%zz,ok,%E0%A4%A'), ['%zz', 'ok', '%E0%A4%A'])
  assert.deepEqual(readHash('#two%0Alines,nul%00byte'), ['two lines', 'nul byte'])
})

test('blank lines go, duplicates stay', () => {
  assert.deepEqual(readList('  Tea \r\n\n \nTea\nCoffee\n'), ['Tea', 'Tea', 'Coffee'])
})

test('one, two and forty options', () => {
  for (const count of [1, 2, 40]) assert.equal(readList(Array.from({ length: count }, (_, index) => `option ${index}`).join('\n')).length, count)
})

test('long names and long lists are cut down without breaking characters', () => {
  const [name] = readList('\u{1F355}'.repeat(500))
  assert.equal([...name].length, maxLength)
  assert.doesNotThrow(() => writeHash([name]))
  assert.equal(readList('a\n'.repeat(500)).length, maxOptions)
})

test('a cut name ends in an ellipsis, keeps whole emoji and stays the same when shared', () => {
  const chef = '\u{1F469}\u200D\u{1F373}'
  const [name] = readList(chef.repeat(200))
  assert.equal(name, `${chef.repeat(maxLength - 1)}\u2026`)
  assert.deepEqual(readHash(writeHash([name])), [name])
  assert.deepEqual(readList('x'.repeat(maxLength)), ['x'.repeat(maxLength)])
})

test('a lone surrogate can still be shared', () => {
  assert.doesNotThrow(() => writeHash(readList('broken \ud83d here')))
})

test('randomBelow throws away values that would favour the low end', () => {
  const ceiling = 2 ** 32 - (2 ** 32 % 6)
  const draws = [2 ** 32 - 1, ceiling, ceiling - 1]
  assert.equal(randomBelow(6, (buffer) => { buffer[0] = draws.shift() }), 5)
  assert.equal(draws.length, 0)
})

test('randomBelow is even over many draws', () => {
  const seen = [0, 0, 0, 0, 0, 0]
  for (let draw = 0; draw < 60000; draw++) seen[randomBelow(6)]++
  for (const times of seen) assert.ok(Math.abs(times - 10000) < 600, `${seen}`)
  assert.equal(randomBelow(1), 0)
})

test('angles start at the top and run clockwise', () => {
  const rounded = (angle) => pointAt(angle, 10).map((value) => Math.round(value) + 0)
  assert.deepEqual(rounded(0), [0, -10])
  assert.deepEqual(rounded(90), [10, 0])
  assert.match(slicePath(0, 4), /^M0 0L0 -100A100 100 0 0 1 100 /)
})

test('after landing, the winner is under the pointer', () => {
  for (let count = 1; count <= maxOptions; count++)
    for (let winner = 0; winner < count; winner++)
      for (const within of [0.15, 0.5, 0.85])
        for (const from of [0, 37.5, 359.99, 12345.6]) {
          const to = landingRotation(from, winner, count, within)
          assert.equal(sliceUnderPointer(to, count), winner)
          assert.equal(sliceUnderPointer(to % 360, count), winner)
          assert.ok(to - from >= 6 * 360 && to - from < 7 * 360)
        }
})

test('rotating the drawn slice the way SVG does puts it at the top', () => {
  for (const count of [2, 3, 7, 40])
    for (let winner = 0; winner < count; winner++) {
      const turn = landingRotation(123, winner, count, 0.5) * Math.PI / 180
      const [x, y] = pointAt((winner + 0.5) * 360 / count, 90)
      assert.ok(Math.abs(x * Math.cos(turn) - y * Math.sin(turn)) < 1e-6)
      assert.ok(Math.abs(x * Math.sin(turn) + y * Math.cos(turn) + 90) < 1e-6)
    }
})

test('neighbouring slices never share a colour', () => {
  for (let count = 2; count <= maxOptions; count++)
    for (let index = 0; index < count; index++) assert.notEqual(sliceColor(index, count)[0], sliceColor((index + 1) % count, count)[0], `${count} options, slice ${index}`)
})

test('shorten keeps emoji whole', () => {
  assert.equal(shorten('\u{1F469}\u200D\u{1F373}\u{1F355}\u{1F363}', 2), '\u{1F469}\u200D\u{1F373}\u{1F355}\u2026')
  assert.equal(shorten('short', 9), 'short')
})

test('a shared link has no punctuation that chat apps cut off', () => {
  const names = ['Yes!', 'No.', 'Maybe (later)', "Mum's *pick*", 'snake_case~']
  const hash = writeHash(names)
  assert.match(hash, /^#[A-Za-z0-9%,-]+$/)
  assert.deepEqual(readHash(hash), names)
})
