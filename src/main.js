import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/space-mono/latin-400.css'
import '@fontsource/space-mono/latin-700.css'
import './style.css'
import { createFlightScene } from './scene.js'
import { advancePassage, flightSpeed, gateSpacing, makeGate, turn } from './course.js'

const byId = id => document.getElementById(id)
const viewport = byId('viewport')
const action = byId('action')
const pause = byId('pause')
const left = byId('left')
const right = byId('right')
const sound = byId('sound')
const restart = byId('restart')
const home = byId('home')
const runOptions = byId('run-options')
const flash = viewport.querySelector('.flash')
const shieldIcons = [...byId('shields').children]
const maxShields = shieldIcons.length
const scoreLabel = byId('score')
const bestLabel = byId('best')
const speedLabel = byId('speed')
const announcement = byId('announcement')
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)')
const recordKey = 'polyvoid.best'
const formatScore = value => String(value).padStart(3, '0')

let best = 0
try {
  best = Math.max(0, Number(localStorage.getItem(recordKey)) || 0)
} catch {
  // The run still works when storage is blocked.
}

let flight
let state = 'ready'
let run
let previewTime = 0
let audio
let soundOn = false
const held = new Map()

const screens = {
  ready: ['', 'LAUNCH', 'SPACE TO LAUNCH'],
  paused: ['FLIGHT PAUSED', 'RESUME', 'SPACE OR ESC TO RESUME'],
  over: ['SIGNAL LOST', 'FLY AGAIN', 'SPACE TO RESTART'],
  unavailable: ['3D FLIGHT UNAVAILABLE', 'LAUNCH', 'WebGL is required to play.'],
}

function setState(next) {
  state = next
  viewport.dataset.state = state
  const running = state === 'running'
  byId('overlay').hidden = running
  left.disabled = right.disabled = pause.disabled = !running
  held.clear()
  runOptions.hidden = state !== 'paused' && state !== 'over'
  restart.hidden = state !== 'paused'

  if (running) return

  const [message, label, shortcut] = screens[state]
  byId('message').textContent = state === 'over' ? `${message} · ${run.score}` : message
  action.firstChild.textContent = `${label} `
  action.hidden = state === 'unavailable'
  byId('shortcut').textContent = shortcut
  if (state === 'over') flight.resetEffects()
  if (state !== 'unavailable') action.focus({ preventScroll: true })
}

function updateHud() {
  scoreLabel.textContent = formatScore(run.score)
  bestLabel.textContent = formatScore(best)
  speedLabel.textContent = `${run.speed.toFixed(2)}×`
  byId('shields').setAttribute('aria-label', `${run.shields} of ${maxShields} shields`)
  shieldIcons.forEach((icon, index) => icon.classList.toggle('lost', index >= run.shields))
}

function addGate() {
  const gate = makeGate(run.nextGate, run.lastAngle)
  gate.z = 24 + run.nextGate * gateSpacing
  gate.visual = flight.makeGateVisual(gate)
  run.lastAngle = gate.angle
  run.gates.push(gate)
  run.nextGate++
}

function resetRun() {
  run?.gates.forEach(gate => gate.visual.node.dispose())
  flight.resetEffects()
  previewTime = 0
  run = {
    distance: 0, angle: 0, time: 0, score: 0, shields: maxShields, speed: 1,
    nextGate: 0, lastAngle: 0, gates: [], pendingTurn: 0,
  }
  for (let index = 0; index < 5; index++) addGate()
  announcement.textContent = ''
  flash.classList.remove('hit')
  updateHud()
}

function beginOrResume() {
  if (state === 'running' || state === 'unavailable') return
  if (state !== 'paused') resetRun()
  setState('running')
  tone(340, 0.15)
}

function tone(frequency, duration, end = frequency * 1.45) {
  if (!soundOn || !audio || audio.state !== 'running') return
  const oscillator = audio.createOscillator()
  const gain = audio.createGain()
  const now = audio.currentTime
  oscillator.frequency.setValueAtTime(frequency, now)
  oscillator.frequency.exponentialRampToValueAtTime(end, now + duration)
  gain.gain.setValueAtTime(0.09, now)
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration)
  oscillator.connect(gain).connect(audio.destination)
  oscillator.start(now)
  oscillator.stop(now + duration)
}

function handleGate(gate, result) {
  gate.crossed = true
  gate.visual.core.setEnabled(false)
  if (result === 'hit') {
    run.shields--
    flash.classList.remove('hit')
    void flash.offsetWidth
    flash.classList.add('hit')
    tone(155, 0.26, 66)
    announcement.textContent = `${run.shields} shields remaining`
  } else {
    run.score += result === 'core' ? 6 : 1
    if (result === 'core') tone(505, 0.20)
    if (run.score > best) {
      best = run.score
      try {
        localStorage.setItem(recordKey, String(best))
      } catch {
        // Retain the record for the current visit.
      }
    }
  }

  run.speed = Math.min(2.1, 1 + (run.distance - 24) / gateSpacing * 0.036)
  updateHud()
  if (run.shields === 0) setState('over')
}

function simulate(delta, steering) {
  const steps = Math.max(1, Math.ceil(delta * 120))
  const stepTime = delta / steps
  const stepTurn = steering * stepTime * 2.8 + run.pendingTurn / steps
  run.pendingTurn = 0

  for (let step = 0; step < steps && state === 'running'; step++) {
    run.angle = (run.angle + stepTurn) % turn
    run.distance += flightSpeed * run.speed * stepTime
    run.time += stepTime

    const gate = run.gates.find(gate => !gate.crossed)
    if (gate) {
      const result = advancePassage(gate, run.angle, gate.z - run.distance)
      if (result) handleGate(gate, result)
    }
  }

  const nearest = run.gates[0]
  if (run.distance > nearest.z + 13) {
    nearest.visual.node.dispose()
    run.gates.shift()
    addGate()
  }
}

function startSteering(key, direction) {
  if (state !== 'running' || held.has(key)) return
  held.set(key, direction)
  run.pendingTurn += direction * 0.11
}

for (const [direction, button] of [[-1, left], [1, right]]) {
  button.addEventListener('pointerdown', event => {
    if (event.button !== 0 || state !== 'running') return
    button.setPointerCapture(event.pointerId)
    startSteering(event.pointerId, direction)
  })
  for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(eventName, event => held.delete(event.pointerId))
  }
  button.addEventListener('click', event => {
    if (event.detail === 0 && state === 'running') run.pendingTurn += direction * 0.18
  })
}

const directionFor = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }
document.addEventListener('keydown', event => {
  if (Object.hasOwn(directionFor, event.code) && state === 'running') {
    event.preventDefault()
    startSteering(event.code, directionFor[event.code])
  }
  if (event.code === 'Escape' && !event.repeat) {
    if (state === 'running') setState('paused')
    else if (state === 'paused') beginOrResume()
  }
  if (event.code === 'Space' && (event.target === action || !(event.target instanceof HTMLButtonElement))) {
    event.preventDefault()
    if (!event.repeat) beginOrResume()
  }
})
document.addEventListener('keyup', event => held.delete(event.code))
window.addEventListener('blur', () => {
  if (state === 'running') setState('paused')
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'running') setState('paused')
})

action.addEventListener('click', beginOrResume)
restart.addEventListener('click', () => {
  resetRun()
  setState('running')
  tone(340, 0.15)
})
home.addEventListener('click', () => {
  resetRun()
  setState('ready')
})
pause.addEventListener('click', () => setState('paused'))
sound.addEventListener('click', async () => {
  soundOn = !soundOn
  sound.setAttribute('aria-pressed', String(soundOn))
  byId('sound-value').textContent = soundOn ? 'on' : 'off'
  if (!soundOn) return
  try {
    audio ??= new AudioContext()
    await audio.resume()
    tone(410, 0.13)
  } catch {
    soundOn = false
    sound.setAttribute('aria-pressed', 'false')
    sound.disabled = true
    byId('sound-value').textContent = 'unavailable'
  }
})

bestLabel.textContent = formatScore(best)
try {
  flight = createFlightScene(byId('flight'))
  resetRun()
  flight.engine.runRenderLoop(() => {
    const delta = Math.min(flight.engine.getDeltaTime() / 1000, 0.1)
    const steering = Math.sign([...held.values()].reduce((sum, direction) => sum + direction, 0))
    if (state === 'running') simulate(delta, steering)
    if (state === 'ready' && !motionPreference.matches) previewTime += delta
    const time = state === 'ready' ? previewTime : run.time
    const animating = state === 'running' || (state === 'ready' && !motionPreference.matches)
    flight.draw(run.distance, run.angle, run.gates, time, state !== 'over', animating, maxShields - run.shields)
  })
} catch (error) {
  console.error(error)
  flight?.engine.dispose()
  setState('unavailable')
}
