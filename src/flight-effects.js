import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem'
import { flightRadius } from './course.js'

export function createFlightEffects(scene) {
  const fireTexture = new DynamicTexture('fire glow', 64, scene, false)
  fireTexture.hasAlpha = true
  const context = fireTexture.getContext()
  const glow = context.createRadialGradient(32, 32, 0, 32, 32, 31)
  glow.addColorStop(0, 'rgba(255,255,255,1)')
  glow.addColorStop(0.28, 'rgba(255,255,255,0.9)')
  glow.addColorStop(1, 'rgba(255,255,255,0)')
  context.fillStyle = glow
  context.fillRect(0, 0, 64, 64)
  fireTexture.update()

  const sparkTexture = new DynamicTexture('spark streak', 64, scene, false)
  sparkTexture.hasAlpha = true
  const spark = sparkTexture.getContext()
  const streak = spark.createLinearGradient(0, 3, 0, 62)
  streak.addColorStop(0, 'rgba(255,255,255,0)')
  streak.addColorStop(0.36, 'rgba(255,255,255,0.58)')
  streak.addColorStop(0.68, 'rgba(255,255,255,0.95)')
  streak.addColorStop(1, 'rgba(255,255,255,1)')
  spark.fillStyle = streak
  spark.beginPath()
  spark.moveTo(32, 3)
  spark.lineTo(42, 52)
  spark.lineTo(32, 62)
  spark.lineTo(22, 52)
  spark.closePath()
  spark.fill()
  sparkTexture.update()

  function makeSystem(name, capacity, origin, texture) {
    const particles = new ParticleSystem(name, capacity, scene)
    particles.particleTexture = texture
    particles.emitter = origin
    particles.blendMode = ParticleSystem.BLENDMODE_ADD
    particles.minInitialRotation = -Math.PI
    particles.maxInitialRotation = Math.PI
    particles.start()
    return particles
  }

  const fire = makeSystem('player fire', 48, new Vector3(0, -flightRadius - 0.22, -0.75), fireTexture)
  fire.color1 = new Color4(1, 0.53, 0.12, 0.9)
  fire.color2 = new Color4(1, 0.25, 0.055, 0.85)
  fire.colorDead = new Color4(1, 0.12, 0.025, 0)
  fire.minLifeTime = 0.16
  fire.maxLifeTime = 0.27
  fire.direction1 = new Vector3(-0.30, -0.58, -1.50)
  fire.direction2 = new Vector3(0.30, -0.15, -1.04)
  fire.minEmitPower = 1.45
  fire.maxEmitPower = 2.65
  fire.minEmitBox = new Vector3(-0.09, -0.09, -0.12)
  fire.maxEmitBox = new Vector3(0.09, 0.09, 0.12)

  const sparks = makeSystem('player sparks', 110, new Vector3(0, -flightRadius - 0.15, -0.42), sparkTexture)
  sparks.color1 = new Color4(1, 0.94, 0.66, 1)
  sparks.color2 = new Color4(1, 0.68, 0.22, 0.92)
  sparks.colorDead = new Color4(1, 0.41, 0.14, 0)
  sparks.minLifeTime = 0.28
  sparks.maxLifeTime = 0.78
  sparks.minSize = 0.09
  sparks.maxSize = 0.17
  sparks.minScaleY = 1.45
  sparks.maxScaleY = 2.55
  sparks.minInitialRotation = sparks.maxInitialRotation = 0
  sparks.direction1 = new Vector3(-1.05, -0.60, -1.08)
  sparks.direction2 = new Vector3(1.05, 0.68, -0.72)
  sparks.minEmitPower = 1.25
  sparks.maxEmitPower = 2.8
  sparks.minEmitBox = new Vector3(-0.19, -0.11, -0.13)
  sparks.maxEmitBox = new Vector3(0.19, 0.11, 0.13)
  sparks.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED

  function update(animating, damage) {
    fire.emitRate = animating && damage > 0 ? 12 + damage * 33 : 0
    fire.minSize = 0.12 + damage * 0.07
    fire.maxSize = 0.33 + damage * 0.15
    sparks.emitRate = animating ? 50 : 0
    fire.updateSpeed = sparks.updateSpeed = animating ? 1 / 60 : 0
  }

  function reset() {
    fire.reset()
    sparks.reset()
  }

  return { update, reset }
}
