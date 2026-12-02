import type { Register } from 'claude-code'

import { makeColors } from './make-colors.js'

// Stardust: a deep night sky with faint nebula clouds, drawn as a still Svg.
// The shader (stars.ts) adds drifting, twinkling stars and the pointer's
// sparkle trail. By day the sky is a pale lavender dawn with slate stars.
// Where shaders don't play (Reduce Motion, mobile, a failure) this sky shows
// alone, with a few still stars of its own.
const SKY = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
<style>
.sky { fill: url(#day) }
.neb { opacity: 0.5 }
.star { fill: #6a7090; opacity: 0.6 }
@media (prefers-color-scheme: dark) {
  .sky { fill: url(#night) }
  .neb { opacity: 1 }
  .star { fill: #eef1ff; opacity: 0.8 }
}
</style>
<defs>
<linearGradient id="day" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e4e3f2"/><stop offset="1" stop-color="#f1eef4"/></linearGradient>
<linearGradient id="night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05060d"/><stop offset="1" stop-color="#0d1024"/></linearGradient>
<radialGradient id="violet"><stop offset="0" stop-color="#5b3f9a" stop-opacity="0.28"/><stop offset="1" stop-color="#5b3f9a" stop-opacity="0"/></radialGradient>
<radialGradient id="teal"><stop offset="0" stop-color="#2a6f86" stop-opacity="0.22"/><stop offset="1" stop-color="#2a6f86" stop-opacity="0"/></radialGradient>
</defs>
<rect class="sky" width="1600" height="1000"/>
<g class="neb">
<ellipse cx="1250" cy="230" rx="520" ry="260" fill="url(#violet)"/>
<ellipse cx="300" cy="780" rx="560" ry="280" fill="url(#teal)"/>
<ellipse cx="820" cy="520" rx="380" ry="200" fill="url(#violet)"/>
</g>
<circle class="star" cx="140" cy="120" r="1.4"/><circle class="star" cx="420" cy="260" r="1"/>
<circle class="star" cx="760" cy="90" r="1.6"/><circle class="star" cx="1080" cy="340" r="1.1"/>
<circle class="star" cx="1420" cy="160" r="1.5"/><circle class="star" cx="1520" cy="620" r="1"/>
<circle class="star" cx="1180" cy="820" r="1.3"/><circle class="star" cx="640" cy="700" r="1"/>
<circle class="star" cx="260" cy="520" r="1.2"/><circle class="star" cx="900" cy="930" r="1.4"/>
</svg>`

// Deep navy at night, pale lavender by day, with a soft violet accent.
const { theme: COLORS, problems } = makeColors({
  label: 'Stardust',
  roles: { accent: '#7b7ff0', danger: '#c2413b', success: '#3f8a60', warning: '#b07a1a', pro: '#8a63d6' },
  light: {
    gray: {
      anchors: {
        'surface-0': '#eceef6',
        'surface-1': '#f2f3f9',
        'surface-2': '#f8f9fc',
        'text-primary': '#161827',
        'text-secondary': '#3d4058',
        'text-muted': '#5a5e78',
      },
    },
  },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0b0d18',
        'surface-1': '#121526',
        'surface-2': '#181b2e',
        'surface-3': '#1e2236',
        'text-primary': '#eceef8',
        'text-secondary': '#c3c7da',
        'text-muted': '#9aa0b8',
      },
    },
  },
})

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))
    if (unpainted !== undefined) $.ui.toast(unpainted)
    const set = await $.theme.set({
      colors: COLORS,
      backdrop: { scene: 'stardust', glass: { blur: 0, opacity: 0.3 } },
    })
    if (!set.isDrawn) $.ui.status(set.reason)
    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') return next(e)
    const { Shader, Svg } = $.ui.resolve(e)
    return (
      <Shader module="./stars.ts">
        <Svg source={SKY} alt="A starry night sky" />
      </Shader>
    )
  })
}
