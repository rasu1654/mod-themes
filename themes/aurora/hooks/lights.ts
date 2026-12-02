// Aurora: the Svg below is a traced picture of northern lights over a snowy
// valley. Tracing keeps the ribbons' shapes but loses their soft glow and the
// stars, so this shader puts them back: a soft halo around the bright green
// and teal parts that shimmers slowly along the ribbons, small stars that
// twinkle gently, and a little extra glow near the pointer, easing in and out.
import {
  buffer,
  clamp,
  composer,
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

// How far the pointer's warmth reaches, in points, and how fast it eases.
const REACH = 220
const EASE = 1.5
// How much extra glow the pointer brings, and the halo's own strength.
const LIFT = 0.8
const HALO = 0.55
// The star grid, in points.
const STAR_CELL = 26
// A darker panel behind the message box and the rows drawn just above it
// (such as a usage band): how far above the box it reaches, how far past its
// sides, how soft its edge is, all in points, and how dark it gets.
const PANEL_ABOVE = 140
const PANEL_SIDE = 24
const PANEL_SOFT = 90
const PANEL_DARK = 0.3

const hash = (a: number, b: number) => fract(sin(dot(vec2(a, b), vec2(12.9898, 78.233))) * 43758.5453)

// The picture with its blurred copies (mip levels), for the halo.
const view: Buffer = buffer({ scale: 0.5, filter: 'mipmap' }, p => scene.sample(p.uv))

// The pointer's warmth, eased, at a quarter of the sharpness.
const warmth: Buffer = buffer({ scale: 0.25, float: 16, filter: 'linear' }, p => {
  let target = 0
  for (const ptr of pointers) {
    const d = length(vec2(p.point - ptr.at))
    target = max(target, exp(-(d * d) / (REACH * REACH)) * (1 - min(ptr.gone, 1)))
  }
  const old = warmth.sample(p.uv).x
  return vec4(mix(old, target, 1 - exp(-dt * EASE)), 0, 0, 1)
})

const sky = picture(p => {
  // Under Reduce Motion the shimmer and twinkle hold still.
  const t = time * (1 - still)

  const here = scene.sample(p.uv)
  const base = vec3(here.x, here.y, here.z)

  // The halo: the picture blurred wide, kept only where it is aurora-coloured
  // (green or teal well above red).
  const wide = view.sample(p.uv, 5)
  const blur = vec3(wide.x, wide.y, wide.z)
  const auroraness = clamp((blur.y - blur.x - 0.12) * 4, 0, 1)
  const shimmer = 0.8 + 0.2 * sin(p.point.x * 0.008 + p.point.y * 0.004 - t * 0.35)
  const lift = 1 + warmth.sample(p.uv).x * LIFT
  // Less glow low in the middle, behind the message box and whatever sits just
  // above it, so they stay easy to read.
  const calm = 1 - 0.75 * (1 - smoothstep(0.15, 0.5, length(vec2((p.uv.x - 0.5) * 1.2, p.uv.y))))
  const halo = blur * auroraness * HALO * shimmer * lift * calm

  // Stars: only in the sky (upper part), dimmer where the aurora is bright.
  const cell = floor(vec2(p.point / STAR_CELL))
  const h = hash(cell.x, cell.y)
  const at = vec2((cell + vec2(0.15 + 0.7 * hash(cell.y, cell.x + 3), 0.15 + 0.7 * h)) * STAR_CELL)
  const r = 0.6 + 0.9 * hash(cell.x + 7, cell.y)
  const dot_ = 1 - smoothstep(r * 0.3, r, length(vec2(p.point - at)))
  const twinkle = 0.65 + 0.35 * sin(t * (0.5 + h) + h * 30)
  const inSky = smoothstep(0.42, 0.55, p.uv.y)
  const star = dot_ * twinkle * step(0.82, h) * inSky * (1 - auroraness * 0.8)

  // The panel: points measured from the message box's edges, so it follows
  // the box wherever the window puts it.
  const lo = min(composer.y, composer.w) * size.y
  const hi = max(composer.y, composer.w) * size.y + PANEL_ABOVE
  const left = composer.x * size.x - PANEL_SIDE
  const right = composer.z * size.x + PANEL_SIDE
  const outX = max(max(left - p.point.x, p.point.x - right), 0)
  const outY = max(max(lo - PANEL_SOFT - p.point.y, p.point.y - hi), 0)
  const panel = (1 - smoothstep(0, PANEL_SOFT, length(vec2(outX, outY)))) * step(0.01, composer.z - composer.x)

  const color = (base + halo * (1 - panel * 0.8) + vec3(0.85, 0.9, 1) * star * 0.8) * (1 - PANEL_DARK * panel)
  return vec4(clamp(color, 0, 1), 1)
})

export default shader({ fps: 30, passes: [view, warmth, sky] })
