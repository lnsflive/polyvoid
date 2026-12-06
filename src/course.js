import { playerFar, playerNear, playerSlice } from './player-model.js'

export const turn = Math.PI * 2
export const flightRadius = 3.65
export const gateSpacing = 22
export const flightSpeed = 13
export const gateHalfDepth = 0.28

export function angularDistance(a, b) {
  const difference = a - b
  return Math.abs(Math.atan2(Math.sin(difference), Math.cos(difference)))
}

export function makeGate(index, previousAngle = 0) {
  const openings = [0, -0.92, 0.18, 1.52]
  const angle = openings[index] ?? previousAngle + (Math.random() < 0.5 ? -1 : 1) * (0.75 + Math.random() * 0.85)
  const halfWidth = Math.max(0.25, 0.59 - index * 0.012)
  const sideOpening = angle + (index % 2 === 0 ? 3.43 : 2.63)
  return {
    angle,
    gaps: [
      { angle, halfWidth },
      { angle: sideOpening, halfWidth: Math.max(0.13, halfWidth * 0.58) },
    ],
    touchedWall: false,
    touchedCore: false,
  }
}

export function playerFits(gaps, angle, section) {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  // The player and tunnel counter-rotate. Measure the mesh in the tunnel's frame.
  const vertexAngles = section.map(([x, y]) => {
    const rotatedX = x * cos - y * sin
    const rotatedY = x * sin + y * cos
    return angle + Math.atan2(rotatedX, flightRadius - rotatedY)
  })

  return gaps.some(gap => vertexAngles.every(vertex => angularDistance(vertex, gap.angle) < gap.halfWidth))
}

export function advancePassage(gate, angle, gateZ) {
  const near = gateZ - gateHalfDepth
  const far = gateZ + gateHalfDepth
  if (near <= playerFar && far >= playerNear) {
    gate.touchedWall ||= !playerFits(gate.gaps, angle, playerSlice(near, far))
    if (Math.abs(gateZ) < 0.22) gate.touchedCore ||= angularDistance(angle, gate.angle) < 0.17
  }

  if (far >= playerNear) return null
  if (gate.touchedWall) return 'hit'
  return gate.touchedCore ? 'core' : 'clear'
}
