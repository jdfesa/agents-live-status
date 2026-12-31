// The picture at the start of an agent's line: Clawd dressed for the subject, or the logo of another program.
// A figure's markup holds no clock, so it stays the same from second to second and its animation runs on undisturbed.
import type { Mood, ProgramId, Role } from '../../types'
import { GREEN, PAD, RED, rail, slab, svg } from '../draw'
import { PROGRAMS } from '../programs/brands'
import { ROLE } from './roles'

const TILE_W = 74
const TILE_H = 52
export const TILE_Y = 3
/** The piece of the card that holds a figure, and how high a row with one is. */
export const FIGURE_W = PAD + TILE_W + 10
export const ROW_H = TILE_H + 2 * TILE_Y

/** Whether the line runs on above and beneath a piece. */
export type Link = { up: boolean; down: boolean }
export const NO_LINK: Link = { up: false, down: false }

const CLAY = '#d97757'
const HAND = '#bf5f3e'
const INK = '#1f1e1d'
const PAPER = '#f4f1ea'

// One pixel of the art is one and a half on screen.
const r = (x: number, y: number, w: number, h: number, fill: string, cls = ''): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${cls ? ` class="${cls}"` : ''}/>`
// Paper has an edge, or it is lost on a light tile.
const sheet = (x: number, y: number, w: number, h: number): string => r(x - 0.5, y - 0.5, w + 1, h + 1, '#9aa8a0') + r(x, y, w, h, PAPER)
const g = (cls: string, inner: string): string => `<g class="${cls}">${inner}</g>`

const screen = (inner: string): string =>
  `${r(35, 14, 14, 10, '#3a3f4a')}${r(36, 15, 12, 8, '#171a21')}${inner}${r(33, 24, 17, 1, '#8d94a3')}`

// What each wears. The head's top edge is at y 11, its middle at x 22.
const WEARS: Record<Role, string> = {
  lead: `${r(16, 8, 12, 3, '#f2bd4b')}${r(16, 5, 2, 3, '#f2bd4b')}${r(21, 5, 2, 3, '#f2bd4b')}${r(26, 5, 2, 3, '#f2bd4b')}${r(21, 9, 2, 1, '#c8323c')}`,
  research: `${r(15, 8, 14, 3, '#8a6646')}${r(17, 6, 10, 2, '#a9805b')}${r(11, 10, 5, 1, '#6e4f35')}${r(28, 10, 5, 1, '#6e4f35')}${r(21, 5, 2, 1, '#6e4f35')}`,
  code: `${r(13, 9, 18, 2, '#7d8799')}${r(10, 11, 3, 6, '#7d8799')}${r(31, 11, 3, 6, '#7d8799')}${r(10, 13, 1, 2, '#6aabf1', 'blip')}${r(33, 13, 1, 2, '#6aabf1', 'blip')}`,
  test: `${r(12, 15, 2, 2, '#3a3f4a')}${r(30, 15, 2, 2, '#3a3f4a')}${r(20, 15, 4, 1, '#3a3f4a')}${[14, 24].map(x => `<rect x="${x - 0.5}" y="13.500" width="7" height="6" fill="#bfe6ff" fill-opacity=".45" stroke="#3a3f4a" stroke-width="1"/>`).join('')}${r(12, 21, 6, 4, '#ffffff')}${r(26, 21, 6, 4, '#ffffff')}`,
  plan: `${r(14, 8, 16, 3, '#f2bd4b')}${r(17, 6, 10, 2, '#f2bd4b')}${r(21, 5, 2, 6, '#ffd97a')}${r(12, 10, 20, 1, '#d99c22')}`,
  graphics: `${r(13, 8, 17, 3, '#b3364f')}${r(11, 9, 4, 2, '#b3364f')}${r(16, 7, 11, 1, '#b3364f')}${r(21, 5, 1, 2, '#b3364f')}`,
  design: `${r(12, 20, 20, 2, '#d768ab')}${r(12, 21.5, 20, 0.5, '#a8437f')}${r(15, 22, 3, 4, '#d768ab')}${r(15, 25, 3, 1, '#a8437f')}${r(13, 9, 12, 2, '#6e4f35')}${r(15, 8, 13, 1, '#6e4f35')}${r(24, 7, 5, 2, '#6e4f35')}<path d="M31 14l3.500-7" stroke="#f2bd4b" stroke-width="1.600"/><path d="M31 14l-.7 1.500" stroke="#1f1e1d" stroke-width="1.200"/>`,
  sound: `${r(13, 8, 18, 2, '#f2bd4b')}${r(12, 9, 2, 5, '#f2bd4b')}${r(30, 9, 2, 5, '#f2bd4b')}${r(9, 13, 4, 6, '#3a3f4a')}${r(31, 13, 4, 6, '#3a3f4a')}${r(8, 14, 1, 4, '#f2bd4b')}${r(35, 14, 1, 4, '#f2bd4b')}`,
  text: `${r(14, 9, 16, 2, '#4a429e')}${r(11, 8, 22, 1, '#5d54c4')}${r(16, 7, 12, 1, '#5d54c4')}${g('sway', r(31, 9, 1, 4, '#f2bd4b') + r(30.5, 13, 2, 1, '#f2bd4b'))}`,
  data: `${r(12, 10, 20, 2, '#2f8560')}${r(9, 11, 6, 1, '#8fd0b1')}${r(14, 9, 16, 1, '#1f5f44')}`,
  game: `${r(15, 8, 7, 3, '#c8323c')}${r(22, 8, 7, 3, '#6aabf1')}${r(17, 7, 10, 1, '#f2bd4b')}${r(21.5, 5, 1, 2, '#5d6470')}${g('prop', r(16, 4, 12, 1, '#8fd0b1'))}`,
  tech: `${r(14, 8, 16, 3, '#c8323c')}${r(17, 7, 10, 1, '#c8323c')}${r(8, 10, 8, 1, '#8f2028')}${r(20, 8, 4, 2, PAPER)}`,
  general: `${r(21.5, 8, 1, 3, '#2f8560')}${g('sway', r(18, 6, 4, 2, '#5fcb98') + r(22, 5, 4, 2, '#2f8560'))}`,
}

// What stands beside each, its foot at y 25.
const WORKS: Record<Role, string> = {
  lead: `${r(38, 18, 7, 7, '#2472c8')}${r(45, 19, 2, 1, '#2472c8')}${r(46, 20, 1, 2, '#2472c8')}${r(45, 22, 2, 1, '#2472c8')}${r(38, 18, 7, 1, '#6e4f35')}${r(40, 21, 3, 2, '#f2bd4b')}${g('steam', r(39, 14, 1, 2, '#b3b1ab') + r(43, 13, 1, 2, '#b3b1ab'))}${g('steam late', r(41, 14, 1, 2, '#b3b1ab'))}`,
  research: `${sheet(36, 20, 13, 5)}${r(37, 21, 9, 1, '#9aa8a0')}${r(37, 23, 11, 1, '#9aa8a0')}<g class="scan"><circle cx="40" cy="19" r="4" fill="#bfe6ff" fill-opacity=".75" stroke="#3a3f4a" stroke-width="1.500"/>${r(43, 22, 1.5, 3, '#8a6646')}</g>`,
  code: screen(`${r(37, 16, 7, 1, '#74b3f2', 'type')}${r(38, 18, 8, 1, '#8fd0b1', 'type t2')}${r(38, 20, 5, 1, '#f2bd4b', 'type t3')}${r(37, 22, 2, 1, PAPER, 'blip')}`),
  test: `${r(41, 13, 4, 5, '#cfe5ee')}${r(40, 12, 6, 1, '#9fb8c4')}<path d="M41 18h4l4 7H37z" fill="#cfe5ee"/><path d="M39.700 20.500h6.600l2.200 4.500H37.500z" fill="#5fcb98"/>${r(41, 22, 1, 1, '#dff3ea', 'bubble')}${r(44, 22, 1, 1, '#dff3ea', 'bubble late')}${r(42.5, 21, 1.5, 1.5, '#5fcb98', 'bubble t3')}`,
  plan: `${r(34, 13, 15, 12, '#2f6db3')}${r(34, 13, 15, 1, '#5b95d6')}<path class="draw" d="M36.500 23v-5l5-3 5 3v5zM40 23v-3h3v3" fill="none" stroke="#eaf3ff" stroke-width=".9"/>`,
  graphics: `<path d="M37 25l3-14M48 25l-3-14" stroke="#8a6646" stroke-width="1.200"/>${sheet(35, 11, 14, 11)}${r(37, 13, 4, 3, '#ec92c5', 'pop')}${r(42, 14, 5, 3, '#74b3f2', 'pop t2')}${r(38, 17, 6, 3, '#f2bd4b', 'pop t3')}${g('brush', r(33, 15, 5, 1, '#8a6646') + r(37.5, 14.5, 2, 2, '#c8323c'))}`,
  design: screen(`${r(37, 16, 10, 1.5, '#ec92c5', 'pop')}${r(37, 18.5, 4, 4, '#74b3f2', 'pop t2')}${r(42, 18.5, 5, 1.5, '#f2bd4b', 'pop t3')}${r(42, 21, 5, 1.5, '#5fcb98', 'pop')}`),
  sound: `${r(38, 12, 10, 13, '#3a3f4a')}<circle cx="43" cy="20.500" r="3.400" fill="#171a21"/><circle class="blip" cx="43" cy="20.500" r="1.800" fill="#e0a56a"/><circle cx="43" cy="14.800" r="1.700" fill="#171a21"/>${g('steam', r(37, 5, 1, 5, '#e0a56a') + r(35, 9, 2.5, 2, '#e0a56a') + r(38, 5, 2, 1, '#e0a56a'))}${g('steam late', r(45, 4, 1, 5, '#e0a56a') + r(43, 8, 2.5, 2, '#e0a56a'))}`,
  text: `${sheet(35, 14, 13, 11)}${r(37, 16, 9, 1, '#8b8983', 'type')}${r(37, 18, 8, 1, '#8b8983', 'type t2')}${r(37, 20, 9, 1, '#8b8983', 'type t3')}${g('scan', '<path d="M39 21l5-9 2 1-5 9z" fill="#aba4ff"/>' + r(38.5, 21, 1, 1.500, INK))}`,
  data: screen(`${r(37, 17, 2, 6, '#74b3f2', 'bar')}${r(40, 18, 2, 5, '#5fcb98', 'bar t2')}${r(43, 16, 2, 7, '#f2bd4b', 'bar t3')}${r(46, 19, 1, 4, '#ec92c5', 'bar')}`),
  game: screen(`${r(37, 17, 1, 3, PAPER, 'padl')}${r(46, 18, 1, 3, PAPER, 'padl late')}${r(39, 18, 1.5, 1.5, '#f2bd4b', 'ball')}`),
  tech: `<g class="gear"><path d="M41 12h3v2.200l2 .8 1.600-1.500 2 2-1.500 1.600.8 2H51v3h-2.100l-.8 2 1.500 1.600-2 2-1.600-1.500-2 .8V29h-3v-2l-2-.8-1.600 1.500-2-2 1.500-1.600-.8-2H34v-3h2.100l.8-2-1.500-1.600 2-2L39 15l2-.8z" transform="translate(8.500 3.900) scale(.8)" fill="#8d94a3"/><circle cx="42.500" cy="20.300" r="2" fill="#3a3f4a"/></g>`,
  general: screen(`${r(37, 16, 9, 1, '#f0906b', 'type')}${r(37, 18, 7, 1, '#aab2bf', 'type t2')}${r(37, 20, 8, 1, '#aab2bf', 'type t3')}`),
}

const EYES: Record<Mood, string> = {
  working: g('eye', r(16, 15, 2, 3, INK) + r(26, 15, 2, 3, INK)),
  // Looking up at the thought.
  thinking: g('eye', r(15, 13, 2, 3, INK) + r(25, 13, 2, 3, INK)),
  coffee: r(15, 16, 4, 1, INK) + r(25, 16, 4, 1, INK),
  asking: g('eye', r(16, 14, 2, 4, INK) + r(26, 14, 2, 4, INK)),
  done: [15, 25].map(x => r(x, 16, 1, 1.5, INK) + r(x + 1, 15, 2, 1, INK) + r(x + 3, 16, 1, 1.5, INK)).join(''),
  failed: [15.5, 25.5].map(x => `<path d="M${x} 15l3 3M${x + 3} 15l-3 3" stroke="${INK}" stroke-width="1"/>`).join(''),
  asleep: r(15, 17, 4, 1, INK) + r(25, 17, 4, 1, INK),
}

const NIGHTCAP = `${r(14, 8, 16, 3, '#5d54c4')}${r(18, 6, 12, 2, '#5d54c4')}${r(27, 5, 6, 2, '#5d54c4')}${r(32, 6, 3, 3, PAPER)}${r(13, 10, 18, 1, PAPER)}`

const CONFETTI = ([[6, 4, '#f2bd4b'], [12, 2, '#74b3f2'], [31, 3, '#ec92c5'], [37, 5, '#5fcb98'], [45, 3, '#f2bd4b'], [48, 8, '#74b3f2']] as const)
  .map(([x, y, fill], i) => r(x, y, 1.5, 1.5, fill, `fall t${(i % 3) + 1}`))
  .join('')

const MOTION = `
.bob{animation:bob 1.200s steps(1) infinite}.hop{animation:hop .7s ease-in-out infinite}.rest{animation:rest 4s ease-in-out infinite}
.tapa,.tapb{animation:tap .44s steps(1) infinite}.tapb{animation-delay:-.22s}.wave{animation:tap .5s steps(1) infinite}
.eye{transform-box:fill-box;transform-origin:50% 60%;animation:eye 4.300s steps(1) infinite}
.sway{transform-box:fill-box;transform-origin:50% 100%;animation:sway 1.800s ease-in-out infinite}
.blip{animation:blip 1s steps(1) infinite}.steam{animation:steam 2.400s linear infinite}.scan{animation:scan 3s ease-in-out infinite}
.type{transform-box:fill-box;transform-origin:0 50%;animation:type 3s steps(8) infinite}
.bar{transform-box:fill-box;transform-origin:50% 100%;animation:bar 1.800s ease-in-out infinite}
.bubble{animation:bubble 1.800s linear infinite}.draw{stroke-dasharray:40;animation:draw 4s linear infinite}
.pop{transform-box:fill-box;transform-origin:50% 50%;animation:pop 3.600s ease-in-out infinite}.brush{animation:brush 1.800s ease-in-out infinite}
.prop{transform-box:fill-box;transform-origin:50% 50%;animation:prop .3s steps(2) infinite}
.padl{animation:padl 1.200s ease-in-out infinite}.ball{animation:ball 1.200s linear infinite}
.gear{transform-origin:42.500px 20.300px;animation:gear 4s linear infinite}.fall{animation:fall 1.400s linear infinite}.zz{animation:zz 3.600s linear infinite}
.off{opacity:.45}.sip{animation:sip 3.600s ease-in-out infinite}.ask{animation:hop .9s ease-in-out infinite}
.late{animation-delay:-.6s}.t2{animation-delay:-1.100s}.t3{animation-delay:-.5s}
@keyframes bob{50%{transform:translateY(-1px)}}@keyframes hop{50%{transform:translateY(-4px)}}@keyframes rest{50%{transform:translateY(.8px)}}
@keyframes sip{0%,55%,100%{transform:translateY(3px)}70%,85%{transform:none}}@keyframes tap{50%{transform:translateY(-1.500px)}}@keyframes eye{94%{transform:scaleY(.25)}98%{transform:none}}
@keyframes sway{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}@keyframes blip{50%{opacity:.15}}
@keyframes steam{0%{opacity:0;transform:translateY(2px)}40%{opacity:.8}100%{opacity:0;transform:translateY(-4px)}}
@keyframes scan{0%,100%{transform:translateX(-1px)}50%{transform:translateX(5px)}}
@keyframes type{0%{transform:scaleX(0)}55%,100%{transform:none}}@keyframes bar{0%,100%{transform:scaleY(.35)}50%{transform:none}}
@keyframes bubble{0%{opacity:0;transform:translateY(2px)}30%{opacity:1}100%{opacity:0;transform:translateY(-12px)}}
@keyframes draw{0%{stroke-dashoffset:40}70%,100%{stroke-dashoffset:0}}@keyframes pop{0%,100%{transform:scale(.2)}40%,70%{transform:none}}
@keyframes brush{0%,100%{transform:none}50%{transform:translate(6px,3px)}}@keyframes prop{50%{transform:scaleX(.3)}}
@keyframes padl{50%{transform:translateY(2px)}}@keyframes ball{0%,100%{transform:none}50%{transform:translate(5.500px,2px)}}
@keyframes gear{to{transform:rotate(360deg)}}@keyframes fall{0%{transform:translateY(-3px);opacity:1}100%{transform:translateY(22px);opacity:0}}
@keyframes zz{0%{opacity:0;transform:translate(0,3px)}30%{opacity:1}100%{opacity:0;transform:translate(4px,-6px)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`

/** One Clawd, dressed for the subject, as a station on the line. The same for as long as role, mood and place stay. */
export const figureSvg = (role: Role, mood: Mood, link: Link = NO_LINK): string => {
  const isUp = mood === 'done'
  const isTapping = mood === 'working'
  const arm = (x: number, cls: string): string =>
    isUp ? r(x, 10, 3, 5, CLAY, 'wave') : r(x, 17, 3, 4, CLAY, cls)
  const move = { working: 'bob', thinking: 'rest', coffee: 'rest', asking: 'bob', done: 'hop', failed: '', asleep: 'rest' }[mood]
  const extra =
    mood === 'done'
      ? `${CONFETTI}${g('wave', sheet(35, 7, 7, 5) + r(35, 7, 7, 1, '#c8323c') + r(38, 8, 1, 1, '#c8323c'))}`
      : mood === 'thinking'
        ? `${r(3, 4, 9, 6, '#ffffff')}${r(2, 5, 11, 4, '#ffffff')}${r(10, 11, 2, 1.5, '#ffffff')}${[4, 7, 10].map((x, i) => r(x - 0.5, 6.500, 1.500, 1.500, '#6a5fd8', `blip t${i + 1}`)).join('')}`
        : mood === 'coffee'
          ? g('sip', `${r(19, 17, 6, 5, PAPER)}${r(25, 18, 2, 1, PAPER)}${r(26, 19, 1, 1, PAPER)}${r(25, 20, 2, 1, PAPER)}${r(19, 17, 6, 1, '#6e4f35')}${r(17, 19, 2, 3, HAND)}`) + g('steam', r(20, 6, 1, 2, '#b3b1ab') + r(23, 7, 1, 2, '#b3b1ab'))
      : mood === 'asking'
        ? g('ask', r(4, 5, 2, 6, '#f2bd4b') + r(4, 12, 2, 2, '#f2bd4b'))
        : mood === 'failed'
          ? r(31, 12, 1.5, 3, '#6aabf1', 'fall')
          : mood === 'asleep'
            ? `<g fill="#aba4ff" font-family="monospace" font-weight="700"><text class="zz" x="36" y="13" font-size="7">z</text><text class="zz t2" x="40" y="9" font-size="5">z</text></g>`
            : ''
  return svg(
    FIGURE_W,
    ROW_H,
    { a: ROLE[role].color },
    `<style>${MOTION}</style>${slab(FIGURE_W, ROW_H, { right: false })}${link.up ? rail(0, TILE_Y) : ''}${link.down ? rail(TILE_Y + TILE_H, ROW_H) : ''}
<g transform="translate(${PAD} ${TILE_Y})"><rect class="a" width="${TILE_W}" height="${TILE_H}" rx="10" opacity=".14"/>
<g transform="translate(-1.500 0) scale(1.5)"><ellipse cx="24" cy="31" rx="19" ry="1.200" fill="#000" opacity=".12"/>
${[14, 17, 25, 28].map(x => r(x, 25, 2, 6, CLAY)).join('')}
${mood === 'asleep' ? '' : g(mood === 'failed' ? 'off' : '', `<g transform="translate(0 6)">${WORKS[role]}</g>`)}
${g(move, `${r(12, 11, 20, 14, CLAY)}${EYES[mood]}${mood === 'asleep' ? NIGHTCAP : WEARS[role]}${arm(9, isTapping ? 'tapa' : '')}${arm(32, isTapping ? 'tapb' : '')}`)}
${extra}</g></g>`,
  )
}

/** The logo of another program as a station on the line, and in the corner how it goes. */
export const logoSvg = (by: ProgramId, mood: Mood, link: Link = NO_LINK): string => {
  const sign =
    mood === 'done' ? '<path class="b-l" d="M5 7.500l3 3 5.500-6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
    : mood === 'failed' ? '<path class="b-l" d="M6.500 4.500l5 5M11.500 4.500l-5 5" stroke-width="2" stroke-linecap="round"/>'
    : [4, 9, 14].map((x, i) => `<circle class="blip t${i + 1}" cx="${x}" cy="7" r="1.600" fill="${INK}"/>`).join('')
  return svg(
    FIGURE_W,
    ROW_H,
    { a: PROGRAMS[by].color, b: mood === 'failed' ? RED : GREEN },
    `<style>${MOTION}</style>${slab(FIGURE_W, ROW_H, { right: false })}${link.up ? rail(0, TILE_Y) : ''}${link.down ? rail(TILE_Y + TILE_H, ROW_H) : ''}
<g transform="translate(${PAD} ${TILE_Y})"><rect class="a" width="${TILE_W}" height="${TILE_H}" rx="10" opacity=".14"/>
<g transform="translate(12 7) scale(1.600)"${mood === 'failed' ? ' opacity=".45"' : ''}>${PROGRAMS[by].logo}</g>
<g transform="translate(${TILE_W - 22} 4)"><rect width="18" height="14" rx="4" fill="${mood === 'done' || mood === 'failed' ? INK : PAPER}"/>${sign}</g></g>`,
  )
}
