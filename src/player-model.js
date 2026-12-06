import model from './assets/polyvoid-player.json' with { type: 'json' }

const displayScale = 1.48
export const playerVertices = model.vertices.map(vertex => vertex.map(coordinate => coordinate * displayScale))
export const playerTriangles = model.triangles
export const playerNear = Math.min(...playerVertices.map(([, , z]) => z))
export const playerFar = Math.max(...playerVertices.map(([, , z]) => z))

const edges = new Map()
for (const face of playerTriangles) {
  for (const [index, a] of face.entries()) {
    const b = face[(index + 1) % face.length]
    const edge = [Math.min(a, b), Math.max(a, b)]
    edges.set(edge.join(','), edge)
  }
}

// Clip the imported mesh to the front and back faces of the shutter.
export function playerSlice(near, far) {
  const section = playerVertices.filter(([, , z]) => z >= near && z <= far)
  for (const [a, b] of edges.values()) {
    const [ax, ay, az] = playerVertices[a]
    const [bx, by, bz] = playerVertices[b]
    for (const plane of [near, far]) {
      if ((az < plane && bz > plane) || (bz < plane && az > plane)) {
        const fraction = (plane - az) / (bz - az)
        section.push([ax + (bx - ax) * fraction, ay + (by - ay) * fraction, plane])
      }
    }
  }
  return section
}
