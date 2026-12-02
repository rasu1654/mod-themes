// Stardust: three layers of stars drift slowly at different speeds, so the
// sky has depth, and each star twinkles gently at its own pace. Moving the
// pointer leaves a narrow trail of sparkles that fades out over about two
// seconds. Everything is slow, so nothing flashes.
import {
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
  smoothstep,
  step,
  still,
  time,
  vec2,
  vec3,
  vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

// The sparkle trail: how wide it is in points, and how fast it fades (per second).
const WIDTH = 14
const FADE = 1.4
// The grid the sparkles sit on, in points.
const GLITTER = 7

const hash = (a: number, b: number) => fract(sin(dot(vec2(a, b), vec2(12.9898, 78.233))) * 43758.5453)

// One layer of stars: one star in some cells of a grid, drifting with the
// layer. Answers how bright the layer is at this point.
const starLayer = (pt: vec2, t: number, cellSize: number, speed: number, chance: number, maxR: number, salt: number) => {
  const q = vec2(pt + vec2(t * speed, t * speed * 0.3))
  const cell = floor(vec2(q / cellSize))
  const h = hash(cell.x + salt, cell.y)
  const at = vec2((cell + vec2(0.15 + 0.7 * hash(cell.y, cell.x + salt), 0.15 + 0.7 * hash(cell.x * 1.7, cell.y + salt))) * cellSize)
  const d = length(vec2(q - at))
  const r = maxR * (0.4 + 0.6 * hash(cell.x + 3, cell.y + salt))
  const core = 1 - smoothstep(r * 0.4, r, d)
  const halo = exp(-(d * d) / (r * r * 6)) * 0.35
  const twinkle = 0.75 + 0.25 * sin(t * (0.4 + 0.8 * h) + h * 40)
  return (core + halo) * twinkle * step(1 - chance, h)
}

// Where the pointer has passed lately, 0 to 1, at half the sharpness.
const trail: Buffer = buffer({ scale: 0.5, float: 16, filter: 'linear' }, p => {
  let v = trail.sample(p.uv).x * exp(-dt * FADE)
  for (const ptr of pointers) {
    const ab = vec2(ptr.at - ptr.was)
    const len2 = max(dot(ab, ab), 0.0001)
    const along = clamp(dot(vec2(p.point - ptr.was), ab) / len2, 0, 1)
    const d = length(vec2(p.point - ptr.was - ab * along))
    const isMoving = min(length(ab) / 4, 1)
    const fresh = (1 - smoothstep(0, WIDTH, d)) * isMoving * (1 - min(ptr.gone, 1)) * (1 - still)
    v = max(v, fresh)
  }
  return vec4(v, 0, 0, 1)
})

const sky = picture(p => {
  // Under Reduce Motion the stars hold still and stop twinkling.
  const t = time * (1 - still)

  const under = scene.sample(p.uv)
  const base = vec3(under.x, under.y, under.z)
  const lum = dot(base, vec3(0.299, 0.587, 0.114))
  const isDark = 1 - step(0.5, lum)

  const stars =
    starLayer(p.point, t, 90, 1.2, 0.5, 1.7, 0) +
    starLayer(p.point, t, 60, 2.4, 0.45, 1.25, 17) +
    starLayer(p.point, t, 42, 4, 0.4, 0.95, 31) * 0.8
  const starColor = mix(vec3(0.36, 0.4, 0.58), vec3(0.93, 0.95, 1), isDark)

  // Sparkles: glints scattered over a tilted, staggered grid, so a curving
  // trail shows them in a loose spray, never in rows that step like stairs.
  const tilted = vec2(p.point.x * 0.866 - p.point.y * 0.5, p.point.x * 0.5 + p.point.y * 0.866)
  const row = floor(tilted.y / GLITTER)
  const g = floor(vec2(vec2(tilted.x + row * GLITTER * 0.5, tilted.y) / GLITTER))
  const gh = hash(g.x + 91, g.y)
  const gAt = vec2((g + vec2(0.1 + 0.8 * hash(g.y, g.x + 5), 0.1 + 0.8 * gh)) * GLITTER)
  const fromGlint = vec2(vec2(tilted.x + row * GLITTER * 0.5, tilted.y) - gAt)
  const glint = (1 - smoothstep(0.3, 1.7, length(fromGlint))) * step(0.78, gh) * (0.65 + 0.35 * sin(t * 1.6 + gh * 30))
  const sparkColor = mix(vec3(0.78, 0.55, 0.2), vec3(1, 0.9, 0.72), isDark)
  const left = trail.sample(p.uv).x

  let color = mix(base, starColor, clamp(stars, 0, 1) * 0.9)
  // The trail's own soft glow, eased so its edge fades smoothly.
  const glow = left * left * (3 - 2 * left)
  color = mix(color, sparkColor, clamp(glow * 0.12 + glint * glow * 1.3, 0, 1))
  return vec4(color, 1)
})

export default shader({ fps: 60, passes: [trail, sky] })
