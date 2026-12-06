import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advancePassage, makeGate, playerFits, turn } from '../src/course.js'
import { playerNear, playerSlice, playerTriangles, playerVertices } from '../src/player-model.js'

const afterGate = playerNear - 0.30

test('the imported Unity player keeps its 12 vertices and 20 triangles', () => {
  assert.equal(playerVertices.length, 12)
  assert.equal(playerTriangles.length, 20)
})

test('a different roll angle lets the original model fit a tight gap', () => {
  const section = playerSlice(-0.28, 0.28)
  assert.equal(playerFits([{ angle: 0, halfWidth: 0.056 }], 0, section), false)
  assert.equal(playerFits([{ angle: Math.PI / 4, halfWidth: 0.056 }], Math.PI / 4, section), true)
})

test('an opening can straddle the full-turn boundary', () => {
  assert.equal(playerFits([{ angle: turn - 0.02, halfWidth: 0.18 }], 0.02, playerVertices), true)
})

test('a clean core pickup scores after the player clears the wall', () => {
  const gate = makeGate(0)
  assert.equal(advancePassage(gate, 0, 0.6), null)
  assert.equal(advancePassage(gate, 0, 0), null)
  assert.equal(advancePassage(gate, 0, -0.7), null)
  assert.equal(advancePassage(gate, 0, afterGate), 'core')
})

test('a core contact cannot score after the player clips a wall', () => {
  const gate = makeGate(0)
  gate.gaps[0].halfWidth = 0.03
  assert.equal(advancePassage(gate, 0, 0), null)
  assert.equal(gate.touchedCore, true)
  assert.equal(advancePassage(gate, 0, afterGate), 'hit')
})

test('turning into a wall after reaching the core cancels the pickup', () => {
  const gate = makeGate(0)
  advancePassage(gate, 0, 0)
  advancePassage(gate, 0.59, -0.5)
  assert.equal(advancePassage(gate, 0.59, afterGate), 'hit')
})

test('the second opening can clear a gate without collecting its core', () => {
  const gate = makeGate(0)
  const angle = gate.gaps[1].angle
  advancePassage(gate, angle, 0)
  assert.equal(advancePassage(gate, angle, afterGate), 'clear')
})
