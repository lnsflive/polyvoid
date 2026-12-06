import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Camera } from '@babylonjs/core/Cameras/camera'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { CreateLines, CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder'
import { CreatePolyhedron } from '@babylonjs/core/Meshes/Builders/polyhedronBuilder'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { GlowLayer } from '@babylonjs/core/Layers/glowLayer'
import { flightRadius, gateHalfDepth, turn } from './course.js'
import { createFlightEffects } from './flight-effects.js'
import { playerTriangles, playerVertices } from './player-model.js'

const polar = (angle, radius, z = 0) => new Vector3(Math.sin(angle) * radius, -Math.cos(angle) * radius, z)

export function createFlightScene(canvas) {
  const engine = new Engine(canvas, true, { stencil: true })
  const scene = new Scene(engine)
  scene.skipPointerMovePicking = true
  const fog = Color3.FromHexString('#102c33')
  scene.clearColor = Color4.FromColor3(fog)
  scene.fogMode = Scene.FOGMODE_EXP2
  scene.fogColor = fog
  scene.fogDensity = 0.018
  const camera = new FreeCamera('flight camera', new Vector3(0, 0.75, -12.4), scene)
  camera.setTarget(new Vector3(0, -0.8, 30))
  camera.fovMode = Camera.FOVMODE_HORIZONTAL_FIXED
  camera.fov = 1.22
  camera.minZ = 0.2
  camera.maxZ = 180

  const light = new HemisphericLight('tunnel light', new Vector3(-0.3, 1, -0.5), scene)
  light.intensity = 0.9
  const glow = new GlowLayer('signal glow', scene, { mainTextureRatio: 0.45, blurKernelSize: 42 })
  glow.intensity = 0.55

  function material(name, color, emission = 0) {
    const result = new StandardMaterial(name, scene)
    result.diffuseColor = Color3.FromHexString(color)
    result.emissiveColor = result.diffuseColor.scale(emission)
    result.specularColor = Color3.Black()
    return result
  }

  const slate = material('shutter face', '#805044', 0.36)
  const deepSlate = material('shutter side', '#96564b', 0.27)
  const playerSurface = material('player surface', '#d3ebd7', 0.46)
  playerSurface.backFaceCulling = false
  const mint = material('signal', '#a8fdd1', 0.78)
  const trim = Color3.FromHexString('#ee7752')
  const teal = Color3.FromHexString('#448384')
  const root = new TransformNode('rotating course', scene)

  function lines(name, segments, color, parent) {
    const mesh = CreateLineSystem(name, { lines: segments }, scene)
    mesh.color = color
    mesh.parent = parent
    return mesh
  }

  const sides = 12
  const radius = 7.35
  const ringSpacing = 8
  const rings = Array.from({ length: 16 }, (_, index) => {
    const points = Array.from({ length: sides + 1 }, (_, side) => polar(side * turn / sides, radius))
    const ring = CreateLines('tunnel frame', { points }, scene)
    ring.color = index % 3 === 0 ? teal : teal.scale(0.57)
    ring.parent = root
    return ring
  })

  const rails = Array.from({ length: sides }, (_, side) => {
    const angle = side * turn / sides
    return [polar(angle, radius, -11), polar(angle, radius, 130)]
  })
  lines('tunnel rails', rails, teal.scale(0.49), root)

  // Keep the speck pattern stable between visits and stream it past the player.
  const particleLength = 104
  let seed = 73
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }

  const particles = Array.from({ length: 155 }, () => {
    const angle = random() * turn
    const distance = 4.4 + random() * 11.5
    const z = random() * particleLength
    return [polar(angle, distance, z), polar(angle, distance, z + 0.2 + random() * 0.9)]
  })
  const specks = [0, 1].map(() => lines('dust', particles, teal.scale(0.67), root))

  function surfaceMesh(name, positions, indices, surface, parent) {
    const shape = new Mesh(name, scene)
    const data = new VertexData()
    data.positions = positions
    data.indices = indices
    data.normals = []
    VertexData.ComputeNormals(positions, indices, data.normals)
    data.applyToMesh(shape)
    shape.material = surface
    shape.parent = parent
    return shape
  }

  const player = surfaceMesh('original PolyVoid player', playerVertices.flat(),
    playerTriangles.flat(), playerSurface, null)
  player.convertToFlatShadedMesh()
  player.position.y = -flightRadius
  glow.addIncludedOnlyMesh(player)

  const effects = createFlightEffects(scene)

  function makeGateVisual(gate) {
    const node = new TransformNode('gate', scene)
    node.parent = root
    const gaps = gate.gaps
    for (let index = 0; index < gaps.length; index++) {
      const gap = gaps[index]
      const next = gaps[(index + 1) % gaps.length]
      const start = gap.angle + gap.halfWidth
      const end = next.angle - next.halfWidth + (index === gaps.length - 1 ? turn : 0)
      addBarrier(node, start, end)
    }

    const core = CreatePolyhedron('signal core', { type: 1, size: 0.27 }, scene)
    core.position.copyFrom(polar(gate.angle, flightRadius))
    core.material = mint
    core.parent = node
    glow.addIncludedOnlyMesh(core)
    node.onDisposeObservable.addOnce(() => glow.removeIncludedOnlyMesh(core))
    return { node, core }
  }

  function addBarrier(parent, start, end) {
    const count = Math.ceil((end - start) / 0.44)
    const outer = 7.38
    const face = { positions: [], indices: [] }
    const edge = { positions: [], indices: [] }
    const seams = []
    const outline = []

    function addQuad(strip, a, b, c, d) {
      const offset = strip.positions.length / 3
      strip.positions.push(...a.asArray(), ...b.asArray(), ...c.asArray(), ...d.asArray())
      strip.indices.push(offset, offset + 1, offset + 2, offset, offset + 2, offset + 3)
    }

    function shutterPoint(segment, radius, z) {
      return polar(start + (end - start) * segment / count, radius, z)
    }

    for (let segment = 0; segment < count; segment++) {
      const next = segment + 1
      // The uneven inner edge stays below the nearest possible player vertex.
      const innerA = 2.55 + Math.sin(segment * 2.1) * 0.26
      const innerB = 2.55 + Math.sin(next * 2.1) * 0.26
      const a = shutterPoint(segment, innerA, -gateHalfDepth)
      const b = shutterPoint(segment, outer, -gateHalfDepth)
      const c = shutterPoint(next, outer, -gateHalfDepth)
      const d = shutterPoint(next, innerB, -gateHalfDepth)
      const back = point => new Vector3(point.x, point.y, gateHalfDepth)

      addQuad(face, a, b, c, d)
      addQuad(face, back(d), back(c), back(b), back(a))
      addQuad(edge, d, a, back(a), back(d))
      addQuad(edge, b, c, back(c), back(b))
      outline.push([a, d], [b, c])

      if (segment === 0) {
        addQuad(edge, a, b, back(b), back(a))
        outline.push([a, b])
      }
      if (next === count) {
        addQuad(edge, c, d, back(d), back(c))
        outline.push([c, d])
      }
      if (segment > 0 && segment % 2 === 0) {
        seams.push([shutterPoint(segment, innerA + 0.40, -gateHalfDepth - 0.01),
          shutterPoint(segment + 0.32, outer - 0.30, -gateHalfDepth - 0.01)])
      }
    }

    surfaceMesh('shutter faces', face.positions, face.indices, slate, parent)
    surfaceMesh('shutter depth', edge.positions, edge.indices, deepSlate, parent)
    for (const line of outline) {
      for (const point of line) point.z -= 0.008
    }
    lines('shutter outline', outline, trim, parent)
    if (seams.length) lines('shutter seams', seams, trim.scale(0.55), parent)
  }
  slate.backFaceCulling = false
  deepSlate.backFaceCulling = false

  const resize = () => {
    camera.fov = canvas.clientWidth < 480 ? 1.36 : 1.22
    engine.resize()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()

  function draw(distance, angle, gates, time, active, animating, damage) {
    root.rotation.z = -angle
    rings.forEach((ring, index) => {
      const period = rings.length * ringSpacing
      ring.position.z = ((index * ringSpacing - distance + 11) % period + period) % period - 11
    })
    specks.forEach((mesh, index) => {
      mesh.position.z = index * particleLength - distance % particleLength - 11
    })
    player.rotation.z = angle
    player.setEnabled(active)
    effects.update(animating, damage)
    for (const gate of gates) {
      gate.visual.node.position.z = gate.z - distance
      gate.visual.core.rotation.y = time * 1.8
      gate.visual.core.rotation.z = Math.PI / 4 + time * 0.6
    }
    scene.render()
  }

  return { engine, makeGateVisual, draw, resetEffects: effects.reset }
}
