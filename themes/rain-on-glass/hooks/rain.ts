// Rain on Glass: the Svg under the shader is the view outside. The shader
// fogs it over, wipes it clear where the pointer passes (it mists back over
// about 15 seconds), and slides a few drops down the glass, each leaving a
// short clear streak. Everything moves slowly, so nothing flashes.
import {
  abs,
  buffer,
  clamp,
  dot,
  dt,
  exp,
  floor,
  fract,
  length,
  max,
  min,
  mix,
  picture,
  pointers,
  scene,
  shader,
  sin,
  size,
  smoothstep,
  step,
  still,
  time,
  vec2,
  vec3,
  vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

// The pointer's wipe: its radius in points, how fast it clears, and how clear
// it gets (1 is fully clear glass).
const BRUSH = 75
const WIPE = 5
const WIPED = 1
// How fast the mist comes back (per second).
const FOG_BACK = 0.07
// Lanes the sliding drops run in, in points, and the grid of resting beads.
const LANE = 70
const BEAD = 24
// How long the clear streak behind a drop lasts, in points.
const STREAK = 110

const hash = (a: number, b: number) => fract(sin(dot(vec2(a, b), vec2(12.9898, 78.233))) * 43758.5453)

// The Svg already carries a veil of vapour (VEIL_COLOR at VEIL_ALPHA, in
// register.tsx), so the window looks misted from its very first frame, before
// this shader starts. Keep these two in step with that veil.
const VEIL_COLOR = vec3(0.149, 0.169, 0.208)
const VEIL_ALPHA = 0.5

// The view outside with the veil taken back off, kept with its blurred copies
// (mip levels) for the mist.
const outside: Buffer = buffer({ scale: 1, filter: 'mipmap' }, p => {
  const veiled = scene.sample(p.uv)
  const clean = (vec3(veiled.x, veiled.y, veiled.z) - VEIL_COLOR * VEIL_ALPHA) / (1 - VEIL_ALPHA)
  return vec4(clamp(clean, 0, 1), 1)
})

// How clear the glass is, 0 misted to 1 wiped, at a quarter of the sharpness.
const wipe: Buffer = buffer({ scale: 0.25, float: 16, filter: 'linear' }, p => {
  let clear = wipe.sample(p.uv).x * exp(-dt * FOG_BACK)
  for (const ptr of pointers) {
    const d = length(vec2(p.point - ptr.at))
    const near = (1 - smoothstep(BRUSH * 0.35, BRUSH, d)) * (1 - min(ptr.gone, 1))
    clear = mix(clear, WIPED, near * min(dt * WIPE, 1))
  }
  return vec4(clear, 0, 0, 1)
})

const glass = picture(p => {
  // Under Reduce Motion the drops hold still where they are.
  const t = time * (1 - still)

  const under = scene.sample(p.uv)
  const lum = dot(vec3(under.x, under.y, under.z), vec3(0.299, 0.587, 0.114))
  const isDark = 1 - step(0.5, lum)
  const mistTint = mix(vec3(0.86, 0.89, 0.93), vec3(0.15, 0.17, 0.21), isDark)

  // One sliding drop per lane, in about half the lanes, each at its own pace.
  // Points run up the screen, so a falling drop's y goes down.
  const lane = floor(p.point.x / LANE)
  const seed = hash(lane, 3.1)
  const isActive = step(0.45, hash(lane, 5.5))
  const period = 16 + seed * 20
  const phase = fract(t / period + seed * 7.3)
  const dropY = size.y + 60 - phase * (size.y + 120)
  const wobble = sin(dropY * 0.025 + seed * 10) * 2.5
  const dropX = lane * LANE + LANE * (0.25 + 0.5 * hash(lane, 9.7)) + wobble
  const r = (3 + 2.5 * hash(lane, 1.7)) * isActive
  const toDrop = vec2(p.point - vec2(dropX, dropY))
  const dist = length(vec2(toDrop.x, toDrop.y * 0.85))
  const drop = (1 - smoothstep(max(r - 1.2, 0), r, dist)) * isActive
  const above = p.point.y - dropY
  const streak =
    (1 - smoothstep(r * 0.3, r * 0.75, abs(p.point.x - dropX))) *
    step(0, above) *
    exp(-above / STREAK) *
    isActive

  // Small beads resting on the glass; a wipe takes them, the mist brings them back.
  const cell = floor(vec2(p.point / BEAD))
  const beadSeed = hash(cell.x, cell.y)
  const beadAt = vec2((cell + vec2(0.2 + 0.6 * hash(cell.y, cell.x), 0.2 + 0.6 * beadSeed)) * BEAD)
  const beadR = 0.8 + 1.4 * hash(cell.x + 7, cell.y)
  const bead = (1 - smoothstep(max(beadR - 0.9, 0), beadR, length(vec2(p.point - beadAt)))) * step(0.7, beadSeed)

  const clear = clamp(max(wipe.sample(p.uv).x, streak * 0.75), 0, 1)
  const misty = outside.sample(p.uv, 4.5)
  const sharp = outside.sample(p.uv, 0)
  const mist = mix(vec3(misty.x, misty.y, misty.z), mistTint, 0.45)
  let color = mix(mist, vec3(sharp.x, sharp.y, sharp.z), clear)

  // Through a drop the view is flipped a little, with a soft rim and a glint.
  const bent = outside.sample(vec2(p.uv - (toDrop / size) * 2.5), 0.5)
  const glint = 1 - smoothstep(0, r * 0.35, length(vec2(toDrop - vec2(-r * 0.3, r * 0.35))))
  const rim = smoothstep(r * 0.55, r, dist)
  const inDrop = mix(vec3(bent.x, bent.y, bent.z) * 1.04, mist * 0.85, rim * 0.35) + glint * 0.1
  color = mix(color, inDrop, drop)
  color = mix(color, vec3(sharp.x, sharp.y, sharp.z) * 1.03, bead * 0.6 * (1 - clear))

  return vec4(color, 1)
})

export default shader({ fps: 30, passes: [outside, wipe, glass] })
