import type { Register } from 'claude-code'

import { makeColors } from './make-colors.js'

// Binary Field: a desktop theme whose background is a full screen of 0s and 1s
// that glow and scatter away from the pointer, then settle back.
//
// The Svg under the shader is a plain ground, dark or light with the app's
// mode. The shader reads it to pick the digits' colors, and it is also what
// shows on its own where shaders don't play (Reduce Motion, mobile, a failure).
const GROUND = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice">
<style>
.g { fill: #f2f2f3 }
@media (prefers-color-scheme: dark) { .g { fill: #0d0d0f } }
</style>
<rect class="g" width="160" height="100"/>
</svg>`

// The app's own colors, matched to the ground: near-black at night, soft grey
// by day, with a faint blue to violet accent. Unlike the moving digits, these
// carry over to the new-session screen before the first message.
const { theme: COLORS, problems } = makeColors({
  label: 'Binary Field',
  roles: { accent: '#6b6ff0', danger: '#c2413b', success: '#3f8a55', warning: '#b07a1a', pro: '#7d5bd6' },
  light: {
    gray: {
      anchors: {
        'surface-0': '#f2f2f3',
        'surface-1': '#f6f6f7',
        'surface-2': '#fafafb',
        'text-primary': '#141417',
        'text-secondary': '#3c3c43',
        'text-muted': '#5a5a63',
      },
    },
  },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0d0d0f',
        'surface-1': '#141417',
        'surface-2': '#1a1a1e',
        'surface-3': '#202025',
        'text-primary': '#ededf0',
        'text-secondary': '#c4c4ca',
        'text-muted': '#9a9aa3',
      },
    },
  },
})

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    // Glass: the app frosts its panels over a backdrop (16-point blur, 60% by
    // default), which hid the digits behind the conversation. No blur and a
    // light tint keep them sharp there while the words stay readable.
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))
    if (unpainted !== undefined) $.ui.toast(unpainted)
    const set = await $.theme.set({
      colors: COLORS,
      backdrop: { scene: 'binary-field', glass: { blur: 0, opacity: 0.25 } },
    })
    if (!set.isDrawn) $.ui.status(set.reason)
    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') return next(e)
    const { Shader, Svg } = $.ui.resolve(e)
    return (
      <Shader module="./binary.ts">
        <Svg source={GROUND} alt="A field of binary digits" />
      </Shader>
    )
  })
}
