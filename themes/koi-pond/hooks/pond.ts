// Koi Pond: the Svg below is the pond (smooth water, lily pads, lotus flowers,
// stones). The picture pass makes the water live: slow swells that make the
// pads and lotus flowers bob and sway, small waves on the open water, faint
// bands of light through the waves, soft shadows under the pads and stones,
// and the pointer's ripples. The koi are drawn as small shapes, one patch of
// screen around each fish, so the full screen isn't worked out four times a
// frame (a version that did that ran too slowly and the app stopped it).
// Each koi swims a long figure-of-eight loop, bends as it swims, and has a
// forked tail, swaying side fins, soft patches, eyes and a soft shadow. They
// pass under the pads and stones.
import {
  abs,
  buffer,
  clamp,
  cos,
  dot,
  dt,
  exp,
  floor,
  length,
  max,
  min,
  mix,
  mod,
  normalize,
  picture,
  pointers,
  scene,
  shader,
  shapes,
  sign,
  sin,
  size,
  smoothstep,
  sqrt,
  step,
  still,
  table,
  time,
  vec2,
  vec3,
  vec4,
} from 'claude-code/shader'
import type { Buffer, vec3 as Vec3 } from 'claude-code/shader'

// A koi's half length and half width, in points.
const LONG = 54
const WIDE = 15
// The patch of screen drawn around each koi: half its length and half its width.
const PATCH_LONG = LONG * 1.75
const PATCH_WIDE = WIDE * 2.2 + 44
// Where each shadow falls, in points.
const SHADOW_X = 10
const SHADOW_Y = -14
// The ripple trail: how wide, how fast it settles (per second), how far it bends the view.
const STIR = 26
const SETTLE = 1.1
const BEND = 10

// Each koi: its loop's centre and reach (0 to 1 of the screen), then its
// speed, phase and a number that varies its patches; then its skin and patch colours.
const LOOP = table([
  [0.5, 0.55, 0.3, 0.18],
  [0.45, 0.45, 0.26, 0.22],
  [0.55, 0.5, 0.33, 0.16],
  [0.5, 0.42, 0.24, 0.2],
])
const PACE = table([
  [0.09, 0, 1],
  [-0.075, 2, 2],
  [0.065, 4, 3],
  [-0.085, 1, 4],
])
const SKIN = table([
  [0.96, 0.94, 0.9],
  [0.98, 0.78, 0.34],
  [0.13, 0.13, 0.15],
  [0.96, 0.52, 0.14],
])
const SPOTS = table([
  [0.86, 0.22, 0.08],
  [1, 0.88, 0.55],
  [0.94, 0.45, 0.12],
  [0.98, 0.96, 0.92],
])

// Is this colour open water (not a pad, flower or stone)?
const isWater = (c: Vec3) => step(c.x, 0.2) * step(c.y * 0.7, c.z)

// The tightest curve a body follows (1 / radius in points), so a sharp turn
// can't fold the fish.
const MAX_CURVE = 0.012

// The koi at time t: its place in points, the way it faces, how much its path
// curves (the body follows that curve, as a real fish's spine does in a
// turn), and how hard it is swimming right now, 0 gliding to 1 pushing.
// Koi swim in bursts: a few strong tail beats, then a long glide. So each
// koi's speed rises and falls slowly along its loop.
const koiAt = (i: number, t: number) => {
  const loop = LOOP.at(i)
  const pace = PACE.at(i)
  const surge = sin(t * 0.5 + pace.z * 1.7)
  const a = pace.x * (t + 1.2 * surge) + pace.y
  const push = clamp((1 + 0.6 * cos(t * 0.5 + pace.z * 1.7) - 0.4) / 1.2, 0, 1)
  const at = vec2(vec2(loop.x + loop.z * sin(a), loop.y + loop.w * sin(a * 2 + pace.y)) * size)
  const d1 = vec2(vec2(loop.z * cos(a), loop.w * 2 * cos(a * 2 + pace.y)) * size)
  const d2 = vec2(vec2(-loop.z * sin(a), -loop.w * 4 * sin(a * 2 + pace.y)) * size)
  const speed = max(length(d1), 0.001)
  const way = sign(pace.x)
  const ahead = normalize(vec2(d1 * way + vec2(0.0001, 0)))
  const side = vec2(-ahead.y, ahead.x)
  const curve = clamp(((d1.x * d2.y - d1.y * d2.x) / (speed * speed * speed)) * way, -MAX_CURVE, MAX_CURVE)
  return { at, ahead, side, curve, push }
}

// How far the body sits to the side at u (along the fish, head ahead): the
// curve of its path, plus the swimming wave. The wave runs from head to tail;
// the head barely turns, the tail swings most, and the beat is strong while
// the koi pushes and fades to a small drift while it glides.
const bendAt = (u: number, t: number, salt: number, curve: number, push: number) => {
  const sway = (LONG * 0.03 + max(LONG * 0.2 - u, 0) * 0.08) * (0.2 + 0.8 * push)
  return curve * u * u * 0.5 + sin(u * 0.055 - t * 4.5 + salt) * sway
}

// Where the pads and stones are, kept with blurred copies for their shadows.
const solid: Buffer = buffer({ scale: 0.25, filter: 'mipmap' }, p => {
  const c = scene.sample(p.uv)
  return vec4(1 - isWater(vec3(c.x, c.y, c.z)), 0, 0, 1)
})

// Where the pointer has stirred the water, 0 to 1, at half the sharpness.
const stir: Buffer = buffer({ scale: 0.25, float: 16, filter: 'linear' }, p => {
  let v = stir.sample(p.uv).x * exp(-dt * SETTLE)
  for (const ptr of pointers) {
    const ab = vec2(ptr.at - ptr.was)
    const len2 = max(dot(ab, ab), 0.0001)
    const along = clamp(dot(vec2(p.point - ptr.was), ab) / len2, 0, 1)
    const d = length(vec2(p.point - ptr.was - ab * along))
    const isMoving = min(length(ab) / 4, 1)
    v = max(v, (1 - smoothstep(0, STIR, d)) * isMoving * (1 - min(ptr.gone, 1)) * (1 - still) * 0.8)
  }
  return vec4(v, 0, 0, 1)
})

// The stir's slope, worked out once at quarter sharpness, so the full-size
// picture reads it with one look-up instead of four.
const wave: Buffer = buffer({ scale: 0.25, float: 16, filter: 'linear' }, p => {
  const e = vec2(vec2(4, 4) / size)
  const sx = stir.sample(vec2(p.uv + vec2(e.x, 0))).x - stir.sample(vec2(p.uv - vec2(e.x, 0))).x
  const sy = stir.sample(vec2(p.uv + vec2(0, e.y))).x - stir.sample(vec2(p.uv - vec2(0, e.y))).x
  return vec4(sx, sy, 0, 1)
})

const pond = picture(p => {
  const t = time * (1 - still)

  // The whole surface drifts very slowly, a couple of points at most, in long
  // gentle swells. Across a lily pad the swell is nearly the same, so each pad
  // and lotus bobs and sways as one piece instead of bending.
  const swell = vec2(
    sin(p.point.y * 0.009 + t * 0.45) + 0.6 * sin(p.point.x * 0.006 - t * 0.3),
    cos(p.point.x * 0.008 + t * 0.4) + 0.6 * cos(p.point.y * 0.007 + t * 0.35),
  )
  const drift = vec2(swell * 2.2)

  // The pointer's stir bends the view along the slope of the stir.
  const w = wave.sample(p.uv)
  const slope = vec2(w.x, w.y)

  // Small waves on open water only: a finer, faster ripple that bends what
  // is seen through it by about a point.
  const openWater = 1 - solid.sample(p.uv).x
  const fine = vec2(
    sin(p.point.x * 0.045 + p.point.y * 0.02 + t * 1.1),
    sin(p.point.y * 0.05 - p.point.x * 0.015 - t * 0.9),
  )
  const shift = vec2(drift + fine * 1.2 * openWater + slope * BEND)
  const seen = scene.sample(vec2(p.uv - shift / size))
  let color = vec3(seen.x, seen.y, seen.z)
  const water = isWater(color)

  // Soft shadows of the pads and stones on the water, cast down and right.
  const cast = solid.sample(vec2(p.uv - vec2(vec2(6, -9) / size) - drift / size), 2.5).x
  color = vec3(color * (1 - cast * 0.45 * water))

  // Light through the waves: faint, slowly shifting bright bands on the water,
  // brightest near the top where the light comes from.
  const bandA = sin(p.point.x * 0.018 + sin(p.point.y * 0.013 + t * 0.3) * 2.2 + t * 0.22)
  const bandB = sin(p.point.y * 0.021 + sin(p.point.x * 0.015 - t * 0.25) * 2.2 - t * 0.18)
  const light = bandA * bandB
  const caustic = smoothstep(0.55, 1, light) * (0.35 + 0.65 * p.uv.y)
  color = vec3(color + vec3(0.25, 0.42, 0.4) * caustic * 0.09 * water)

  // A faint glint where the water was stirred.
  const glint = max(dot(slope, vec2(-0.7, 0.7)), 0) * 0.35
  color = vec3(color + vec3(0.55, 0.75, 0.75) * glint * water)
  return vec4(clamp(color, 0, 1), 1)
})

// The corner of the patch a vertex sits at, -1 or 1 each way (a strip of four).
const cornerX = (vertex: number) => mod(vertex, 2) * 2 - 1
const cornerY = (vertex: number) => floor(vertex / 2) * 2 - 1

// The koi's shadows on the pond floor, soft and dark.
const shadows = shapes(
  { count: 4, instances: 4, cover: 0.25, draw: 'strip', blend: 'over' },
  (vertex, instance) => {
    const k = koiAt(instance, time * (1 - still))
    const local = vec2(cornerX(vertex) * PATCH_LONG, cornerY(vertex) * PATCH_WIDE)
    const pt = vec2(k.at + k.ahead * local.x + k.side * local.y + vec2(SHADOW_X, SHADOW_Y))
    return { at: vec2((pt / size) * 2 - 1), a: vec4(local.x, local.y, instance, 0), b: vec4(k.curve, k.push, 0, 0) }
  },
  spot => {
    const t = time * (1 - still)
    const salt = PACE.at(spot.a.z).z
    const u = spot.a.x
    const v = spot.a.y - bendAt(u, t, salt, spot.b.x, spot.b.y)
    const dark = (1 - smoothstep(0.4, 1.6, length(vec2(u / (LONG * 1.1), v / (WIDE * 1.5))))) * 0.28
    const under = scene.sample(spot.uv)
    const alpha = dark * isWater(vec3(under.x, under.y, under.z))
    return vec4(0, 0, 0, alpha)
  },
)

// The koi themselves.
const fish = shapes(
  { count: 4, instances: 4, cover: 0.25, draw: 'strip', blend: 'over' },
  (vertex, instance) => {
    const k = koiAt(instance, time * (1 - still))
    const local = vec2(cornerX(vertex) * PATCH_LONG, cornerY(vertex) * PATCH_WIDE)
    const pt = vec2(k.at + k.ahead * local.x + k.side * local.y)
    return { at: vec2((pt / size) * 2 - 1), a: vec4(local.x, local.y, instance, 0), b: vec4(k.curve, k.push, 0, 0) }
  },
  spot => {
    const t = time * (1 - still)
    const i = spot.a.z
    const salt = PACE.at(i).z
    const skin = SKIN.at(i)
    const patch = SPOTS.at(i)
    // Seen through moving water, the fish's outline wobbles very slightly.
    const ripple = sin(spot.point.y * 0.09 + t * 1.6) * 1.2 + sin(spot.point.x * 0.07 - t * 1.3) * 0.9
    const u = spot.a.x + ripple
    const v = spot.a.y - bendAt(u, t, salt, spot.b.x, spot.b.y) + ripple * 0.7

    // Body: a rounded head, widest a third of the way back, tapering to the tail.
    const x = clamp(u / LONG, -1, 1)
    const round = sqrt(max(1 - x * x, 0))
    const halfWidth = WIDE * round * (0.45 + 0.55 * smoothstep(-0.95, 0.15, x))
    const inLength = (1 - smoothstep(LONG * 0.97, LONG, u)) * smoothstep(-LONG, -LONG * 0.94, u)
    const body = (1 - smoothstep(-2.5, 2.5, abs(v) - halfWidth)) * inLength

    // Forked tail fin, see-through, with faint rays.
    const tu = -u - LONG * 0.9
    const spread = tu * 1.15
    const notch = max(tu - LONG * 0.28, 0) * 0.8
    const fan = step(0, tu) * (1 - smoothstep(LONG * 0.46, LONG * 0.5, tu))
    const tail = fan * (1 - smoothstep(spread - 1, spread + 1, abs(v))) * smoothstep(notch - 1, notch + 1, abs(v))
    const rays = 0.75 + 0.25 * sin((v / (tu + 2)) * 14)
    const tailCover = tail * 0.5 * rays

    // Side fins that sway slowly.
    const flap = 0.8 + 0.2 * sin(t * 2.2 + salt) * (1 - spot.b.y * 0.5)
    const fu = (u - LONG * 0.32) / (LONG * 0.2 * flap)
    const fv = (abs(v) - WIDE * 0.95) / (WIDE * 0.45)
    const finCover = (1 - smoothstep(0.7, 1.2, length(vec2(fu, fv)))) * 0.3

    // Soft patches, a light stripe along the back, darker edges, and eyes.
    const n = sin(u * 0.07 + salt) * 0.6 + sin(u * 0.12 + v * 0.1 + salt * 2.1) * 0.45 + sin(v * 0.22 + salt * 3.3) * 0.3
    const spots = smoothstep(0.05, 0.3, n)
    const across = clamp(abs(v) / max(halfWidth, 0.5), 0, 1)
    const shade = (1 + 0.08 * (1 - across * across)) * (1 - 0.3 * across * across * across)
    const eye = (1 - smoothstep(1.2, 3, length(vec2(u - LONG * 0.72, abs(v) - halfWidth * 0.55)))) * 0.5
    const skinHere = vec3(mix(skin, patch, spots) * shade)
    const fins = vec3(mix(skin, vec3(0.9, 0.92, 0.9), 0.4))
    let color = vec3(mix(fins, skinHere, body))
    color = vec3(mix(color, vec3(0.05, 0.05, 0.06), eye * body))
    // Seen through water: duller, a little darker, and tinted by the pond
    // around it, as if a hand's depth below the surface.
    const under = scene.sample(spot.uv)
    const pondHere = vec3(under.x, under.y, under.z)
    const grey = dot(color, vec3(0.3, 0.55, 0.15))
    color = vec3(mix(color, vec3(grey), 0.2))
    color = vec3(mix(color * 0.85, pondHere + vec3(0.03, 0.08, 0.08), 0.35))

    const alpha = max(body * 0.8, max(tailCover, finCover)) * isWater(pondHere)
    return vec4(clamp(color, 0, 1) * alpha, alpha)
  },
)

export default shader({ fps: 30, passes: [solid, stir, wave, pond, shadows, fish] })
