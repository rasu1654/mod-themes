// Binary Field: the whole background is a grid of 0s and 1s.
// Near the pointer they glow and are pushed away; when the pointer leaves, they
// ease back to their places. Dim on dark, soft grey on light.
import {
  abs,
  buffer,
  clamp,
  dot,
  exp,
  floor,
  fract,
  length,
  max,
  min,
  mix,
  picture,
  pointers,
  px,
  scene,
  shader,
  sin,
  smoothstep,
  step,
  still,
  time,
  dt,
  vec2,
  vec3,
  vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

// One digit's cell, in points.
const CELL_W = 9
const CELL_H = 14
// The digit drawings are sized for an 11 x 17 cell; this scales them down.
const SCALE = 0.8
// How far the pointer reaches, and how hard it pushes, in points.
// Kept small and soft: a gentle drift, not a burst, so the eye isn't pulled.
const REACH = 70
const PUSH = 7
// How fast digits follow the pointer and settle back (per second). Slow, so
// nothing snaps or flashes.
const EASE = 2.5

const hash = (v: number) => fract(sin(dot(vec2(v), vec2(12.9898, 78.233))) * 43758.5453)

// The push field, at a quarter of the screen's sharpness: x, y = the push in
// points, z = the glow (16-bit lanes hold any value). It eases toward what the
// pointers ask for, so digits drift away and drift back.
const field: Buffer = buffer({ scale: 0.25, float: 16, filter: 'linear' }, p => {
  let push = vec2(0)
  let glow = 0
  for (const ptr of pointers) {
    const d = vec2(p.point - ptr.at)
    const dist = max(length(d), 0.001)
    const fall = exp(-(dist * dist) / (REACH * REACH)) * (1 - min(ptr.gone, 1))
    push = vec2(push + (d / dist) * PUSH * fall)
    glow = max(glow, fall)
  }
  const old = field.sample(p.uv)
  const k = 1 - exp(-dt * EASE)
  const target = vec3(push * (1 - still), glow)
  const now = mix(vec3(old.x, old.y, old.z), target, k)
  return vec4(now, 1)
})

const digits = picture(p => {
  const f = field.sample(p.uv)
  const point = vec2(p.point - vec2(f.x, f.y))

  // Which cell and where in it.
  const cellSize = vec2(CELL_W, CELL_H)
  const cell = floor(vec2(point / cellSize))
  const local = vec2((fract(vec2(point / cellSize)) - 0.5) * cellSize)

  // Each cell holds a 0 or a 1 that changes now and then, at its own pace.
  const seed = hash(cell.x * 7.0 + cell.y * 131.0)
  // Rarely: about once a minute or slower, so the field reads as still.
  const tick = floor(time * (0.01 + seed * 0.02) + seed * 10)
  const isOne = step(0.5, hash(cell.x * 3.0 + cell.y * 17.0 + tick * 0.618))

  // The digit's shape in a clean "code font" style, as a distance in points
  // (0 or less inside the stroke). 0: a rounded rectangle outline.
  // 1: a stem with a small flag at the top and a base bar.
  const sl = vec2(local / SCALE)
  const ax = abs(sl.x)
  const ay = abs(sl.y)
  const qx = ax - 2.6 + 1.6
  const qy = ay - 5 + 1.6
  const box = length(vec2(max(qx, 0), max(qy, 0))) + min(max(qx, qy), 0) - 1.6
  const zero = abs(box) - 0.55
  const stem = max(ax - 0.6, ay - 5)
  const flag = max(abs(sl.x + 1.3) - 1.3, abs(sl.y - 4.1) - 0.55)
  const base = max(ax - 2.4, abs(sl.y + 4.45) - 0.55)
  const one = min(min(stem, flag), base)
  const dist = mix(zero, one, isOne) * SCALE
  const ink = 1 - smoothstep(0, px * 1.5, dist)

  // Light or dark: read the plain background drawn under the shader.
  const under = scene.sample(p.uv)
  const lum = dot(vec3(under.x, under.y, under.z), vec3(0.299, 0.587, 0.114))
  const isDark = 1 - step(0.5, lum)

  // Monochrome: soft grey digits at rest (a light grey on light, a dim grey on
  // dark). Near the pointer they turn white on dark, near-black on light, with
  // only a faint touch of blue to violet.
  const rest = mix(vec3(0.6, 0.6, 0.62), vec3(0.36, 0.37, 0.4), isDark)
  // Lit is a soft step up from rest, never pure white or black, and the tint
  // holds still instead of shimmering.
  const lit = mix(vec3(0.3, 0.3, 0.34), vec3(0.72, 0.72, 0.76), isDark)
  const tint = vec3(0.55, 0.55, 0.9)
  const glow = clamp(f.z, 0, 1)
  const color = mix(rest, mix(lit, tint, 0.12), glow)
  // Dim at rest and only a little brighter under the pointer.
  const alpha = ink * mix(mix(0.15, 0.17, isDark), 0.38, glow)
  return vec4(color * alpha, alpha)
})

export default shader({ fps: 60, passes: [field, digits] })
