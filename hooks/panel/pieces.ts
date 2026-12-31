// The pieces a card is put together from, each a drawing of its own: heads, lines, notes, buttons. Pure functions.
import type { Item, Row } from '../../types'
import { NO_LINK, ROW_H, TILE_Y } from '../agents/figures'
import type { Link } from '../agents/figures'
import { restText } from '../agents/progress'
import { colorOf } from '../agents/roles'
import { isBusy } from '../agents/rows'
import type { Work } from '../agents/rows'
import { AMBER, BAR_H, CLAY, GREEN, HEAD_H, PAD, RED, TEXT_X, cardHead, fit, rail, segments, slab, station, svg, text, ticking, widthOf, wrap } from '../draw'
import type { Pair } from '../draw'
import { tr } from '../lang'

/** Who it is, what it does right now, what is left, what it is all for and how far it is. */
export const rowSvg = (W: number, d: Row): string => {
  const color = colorOf(d)
  const w = W - PAD
  const share = d.rest.share
  const rest =
    { fertig: tr('done', 'erledigt'), fehler: tr('stopped', 'abgebrochen'), fragt: tr('paused until you decide', 'pausiert, bis du entscheidest'), schläft: '' }[d.mood as string] ?? restText(d.rest)
  const bar =
    share === undefined
      ? '<rect class="a pulse" y="47" width="14" height="5" rx="2.500"/>'
      : `<rect class="a" y="47" width="${Math.max(5, w * Math.min(1, share)).toFixed(1)}" height="5" rx="2.500"/>`
  // Semibold runs a little wider than the estimate.
  const room = w - widthOf(rest, 11.5) * 1.08 - 14
  const note = room > 50 ? fit(d.note, 11, room) : ''
  const nameRoom = (w - widthOf(d.clock, 12) - 8) * 0.95
  const name = widthOf(d.name, 13) > nameRoom ? (d.name.split(' · ')[0] ?? d.name) : d.name
  return svg(
    W,
    ROW_H,
    { a: d.mood === 'fertig' ? GREEN : d.mood === 'fehler' ? RED : color },
    `${slab(W, ROW_H, { left: false })}<g transform="translate(0 ${TILE_Y})">${
      d.mood === 'schläft'
        ? `${text(0, 22, fit(d.name, 13, w * 0.95), { size: 13, weight: 600, cls: 'a' })}${text(0, 39, fit([d.doing, d.clock].filter(Boolean).join(' · '), 12, w), { size: 12, cls: 's' })}`
        : `${text(0, 11, fit(name, 13, nameRoom), { size: 13, weight: 600, cls: 'a' })}${d.ticks === undefined ? text(w, 11, d.clock, { size: 12, cls: 'm', end: true }) : ticking(w, 11, d.ticks, { size: 12, cls: 'm', end: true })}
${text(0, 26, fit(d.doing, 12.5, w), { size: 12.5 })}
${text(0, 41, fit(rest, 11.5, w), { size: 11.5, weight: 600, cls: isBusy(d) && d.mood !== 'fragt' ? 's' : 'a' })}${note ? text(w, 41, note, { size: 11, cls: 'm', end: true }) : ''}
<rect class="tr" y="47" width="${w}" height="5" rx="2.500"/>${bar}`
    }</g>`,
  )
}

export const ITEM_H = 26

/** One step as a station: ticked off, crossed out or still open, and at its right how long it took or what a click does. */
export const itemSvg = (W: number, { title, state, right = '' }: { title: string; state: Item['state']; right?: string }, link: Link = NO_LINK): string => {
  const cy = ITEM_H / 2
  return svg(
    W,
    ITEM_H,
    { ok: GREEN, bad: RED },
    `${slab(W, ITEM_H)}${link.up ? rail(0, cy - 9) : ''}${link.down ? rail(cy + 9, ITEM_H) : ''}${station(state === 'fertig' ? 'ok' : state === 'fehler' ? 'bad' : 'to', cy)}
${text(TEXT_X, cy + 4.5, fit(title, 13, W - PAD - TEXT_X - (right ? widthOf(right, 12) + 10 : 0)), { size: 13, cls: 's' })}${right ? text(W - PAD, cy + 4.5, right, { size: 12, cls: 'm', end: true }) : ''}`,
  )
}

/** The top of a card made of pieces: its name, a few words beside it, and a number at its right. With `isOpen` a button's piece follows. */
export const headSvg = (W: number, title: string, right: string, { note = '', isOpen = false, color }: { note?: string; isOpen?: boolean; color?: Pair } = {}): string =>
  svg(W, HEAD_H, { a: GREEN, ...(color && { b: color }) }, `${slab(W, HEAD_H, { top: true, right: !isOpen })}${cardHead(W - (isOpen ? 4 : PAD), title, note, right, 'a', color && 'b')}`)

/** Beneath the top: the bar, and the count in words where the top has no room for it. Nothing at all with neither. */
export const tallyHeight = (bar: Work['bar'], count: string): number => (bar.length ? BAR_H : 0) + (count ? 20 : 0)
/** One segment for each piece of the current task: through, failed, at work or still to come; and the same in words. */
export const tallySvg = (W: number, bar: Work['bar'], count: string, now = CLAY): string => {
  const H = tallyHeight(bar, count)
  return svg(W, H, { ok: GREEN, bad: RED, now }, `${slab(W, H)}${bar.length ? segments(W, 0, bar) : ''}${count ? text(PAD, H - 9, fit(count, 12, W - 2 * PAD), { size: 12, cls: 's' }) : ''}`)
}

export const FOOT_H = 8
/** The lower end of a card made of pieces. */
export const footSvg = (W: number): string => svg(W, FOOT_H, {}, slab(W, FOOT_H, { bottom: true }))

const NOTE_Y = 4
export type Line = { text: string; look?: 'strong' | 'dim' | 'ok' | 'bad' | 'wait' | 'now'; most?: number }
/** What a click on a figure tells, on a tile of its own beside the line. */
export const noteSvg = (W: number, lines: Line[], link: Link = NO_LINK): { source: string; height: number } => {
  const w = W - PAD - TEXT_X
  // A little under the figure it belongs to.
  let y = NOTE_Y
  const body = lines.flatMap(({ text: s, look, most = 1 }) => {
    const size = look === 'dim' ? 11.5 : 12
    return wrap(s, size, w - 20, most).map(l => {
      y += 17
      return text(TEXT_X + 10, y + 5, l, { size, cls: { strong: 't', dim: 'm', ok: 'ok', bad: 'bad', wait: 'wait', now: 'now' }[look ?? 'strong'] })
    })
  })
  const H = y + 22
  return {
    height: H,
    source: svg(W, H, { ok: GREEN, bad: RED, wait: AMBER, now: CLAY }, `${slab(W, H)}${link.down ? rail(0, H) : ''}<rect class="tr" x="${TEXT_X}" y="${NOTE_Y}" width="${w}" height="${H - 8 - NOTE_Y}" rx="8" opacity=".5"/>${body.join('')}`),
  }
}

export const PILL_H = 35
/** A button within a card: a quiet one on grey, or the main one in color, at the left or the right end. */
export const pillSvg = (W: number, label: string, look: { isMain?: boolean; isEnd?: boolean; left?: boolean; right?: boolean; link?: Link } = {}): string => {
  const { isMain = false, isEnd = false, left = true, right = true, link = NO_LINK } = look
  const w = widthOf(label, 12.5) * 1.08 + 28
  // In line with the words, or at the edge where there is no room for that.
  const x = isEnd ? W - PAD - w : !left ? 0 : TEXT_X + w + 6 > W ? PAD : TEXT_X
  return svg(
    W,
    PILL_H,
    { a: CLAY },
    `${slab(W, PILL_H, { left, right })}${link.down ? rail(0, PILL_H) : ''}<rect class="${isMain ? 'a' : 'tr'}" x="${x.toFixed(1)}" y="1" width="${w.toFixed(1)}" height="28" rx="8"/>${text(x + w / 2, 19.5, label, { size: 12.5, weight: 600, cls: isMain ? 'tick-t' : 't', extra: ' text-anchor="middle"' })}`,
  )
}

/** A suggestion as a station that can be ticked. */
export const ideaSvg = (W: number, idea: { text: string; from: string; isPicked: boolean }): { source: string; height: number } => {
  const lines = wrap(idea.text, 13, W - PAD - TEXT_X, 6)
  const H = 4 + lines.length * 17 + 16 + 6
  return {
    height: H,
    source: svg(
      W,
      H,
      { ok: GREEN },
      `${slab(W, H)}${station(idea.isPicked ? 'ok' : 'to', 13)}${lines.map((l, i) => text(TEXT_X, 17.5 + i * 17, l, { size: 13, cls: idea.isPicked ? 't' : 's' })).join('')}${text(TEXT_X, 17.5 + lines.length * 17 - 1, fit(idea.from, 11.5, W - PAD - TEXT_X), { size: 11.5, cls: 'm' })}`,
    ),
  }
}

export const rowAlt = (d: Row): string =>
  [`${d.name}: ${d.doing}`, d.note, isBusy(d) && d.mood !== 'fragt' && restText(d.rest)].filter(Boolean).join('. ')
