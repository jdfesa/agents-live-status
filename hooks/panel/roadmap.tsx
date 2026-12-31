// The drawings of the road map: the call for an approval, the whole way as a card, and the same as text.
import type { ElementTable } from 'claude-code'
import type { Roadmap, Stretch } from '../../types'
import { AMBER, BAR_H, CLAY, GREEN, HEAD_H, PAD, RAIL, TEXT_X, cardHead, check, chip, chipWidth, fit, hasRoom, rail, segments, slab, station, svg, text, widthOf, wrap } from '../draw'
import { hoursLeft, hoursText, percentOf } from '../roadmap'

export const ASK_H = 44
const ASK_W = 84
/** Something waits for the person: what it is, and the button. The whole card is pressed. */
export const askSvg = (W: number, { stretch }: { stretch: Stretch }): string => {
  const [head = '', rest = ''] = stretch.name.includes(': ') ? [stretch.name.slice(0, stretch.name.indexOf(': ')), stretch.name.slice(stretch.name.indexOf(': ') + 2)] : [stretch.name, 'Have a look and say so']
  const room = W - 14 - 14 - ASK_W - 10
  return svg(
    W,
    ASK_H,
    { a: AMBER },
    `<rect class="a" width="${W}" height="${ASK_H}" rx="10" opacity=".12"/><rect class="a-l" x=".75" y=".75" width="${W - 1.5}" height="${ASK_H - 1.5}" rx="9.500" stroke-width="1.500" opacity=".6"/>
${text(14, 18.5, fit(`${head} waits for you`, 13, room), { size: 13, weight: 600, cls: 'a' })}
${text(14, 34.5, fit(rest, 12, room), { size: 12, cls: 's' })}
<rect x="${W - 14 - ASK_W}" y="8" width="${ASK_W}" height="28" rx="8" fill="#f2bc4b"/><text x="${W - 14 - ASK_W / 2}" y="26.500" fill="#1f1e1d" font-size="12.500" font-weight="600" text-anchor="middle">Approve</text>`,
  )
}

/** How much the road map tells: every step, those of the stretch that is next as a list or as running text, none, or not even the goal. */
export type Telling = 'all' | 'list' | 'flow' | 'none' | 'bare'

const NODE = 26
const LINE = 18
const FLOW = 16
type NodeLine = { text: string; mark?: 'ok' | 'now' | 'to' }
type Node = { mark: 'ok' | 'wait' | 'now' | 'to'; title: string; isPlain?: boolean; right?: string; chip?: string; lines: NodeLine[]; flow?: string }

const nodesOf = (r: Roadmap, telling: Telling): Node[] => {
  const done = r.stretches.filter(s => s.state === 'done')
  const ahead = r.stretches.filter(s => s.state !== 'done')
  // The one under way shows its steps, or else the first to come.
  const near = ahead.find(s => s.state === 'running') ?? ahead.find(s => s.state === 'open')
  return [
    ...(done.length ? [{ mark: 'ok' as const, title: `${done.length} ${done.length === 1 ? 'phase done' : 'phases done'}`, isPlain: true, lines: telling === 'all' ? done.map(s => ({ text: s.name })) : [] }] : []),
    ...ahead.map((s): Node => {
      const through = s.steps.filter(x => x.isDone).length
      const hand = s.state === 'running' ? s.steps.findIndex(x => !x.isDone) : -1
      const steps = s.steps.map((x, i): NodeLine => ({ text: x.name, mark: x.isDone ? 'ok' : i === hand ? 'now' : 'to' }))
      const isFlow = telling === 'flow' && s === near
      return {
        mark: s.state === 'review' ? 'wait' : s.state === 'running' ? 'now' : 'to',
        title: s.name,
        ...(s.state === 'review' ? { chip: 'waiting' } : s.state === 'running' ? { chip: s.steps.length ? `${through} of ${s.steps.length}` : 'running' } : { right: s.hours ? hoursText(s.hours) : '' }),
        lines: telling === 'all' || (telling === 'list' && s === near) ? steps : isFlow ? steps.filter(x => x.mark === 'now') : [],
        // What is behind is in the chip's count already.
        ...(isFlow && { flow: steps.filter(x => x.mark === 'to').map(x => x.text).join('\u00a0· ') }),
      }
    }),
  ]
}

/** The road map as one card: how far, how much is left, and the way there as a line of stations. */
export const wayCard = (W: number, r: Roadmap, telling: Telling): { source: string; height: number } => {
  const percent = `${percentOf(r)}%`
  const left = hoursLeft(r)
  const done = r.stretches.filter(s => s.state === 'done').length
  const title = 'Roadmap'
  const ahead = left[1] > 0 ? `${hoursText(left)} left` : done === r.stretches.length ? 'all done' : 'waits for you'
  const note = `${done} of ${r.stretches.length} · ${ahead}`
  const isBeside = hasRoom(W, title, note, percent)

  const from = TEXT_X
  let y = HEAD_H + BAR_H + (isBeside ? 0 : 20)
  let above: number | undefined
  const way: string[] = []
  const nodes = nodesOf(r, telling)
  nodes.forEach((n, i) => {
    const cy = y + NODE / 2
    if (above !== undefined) way.push(rail(above + 9, cy - 9))
    above = cy
    way.push(station(n.mark, cy))
    const right = i === 0 && n.mark === 'ok' ? (telling === 'all' ? 'less' : W < 320 ? 'all ›' : 'show all ›') : (n.right ?? '')
    const chipW = n.chip ? chipWidth(n.chip) : 0
    const room = W - PAD - from - (n.chip ? chipW : widthOf(right, 12)) - 10
    way.push(text(from, cy + 4.5, fit(n.title, 13, room * 0.95), { size: 13, weight: n.isPlain ? 400 : 600, cls: n.isPlain ? 's' : 't' }))
    if (n.chip) way.push(chip(W - PAD, cy - 9, n.chip, n.mark))
    else if (right) way.push(text(W - PAD, cy + 4.5, right, { size: 12, cls: 'm', end: true }))
    y += NODE
    for (const l of n.lines) {
      const at = y + 11
      if (l.mark === 'ok') way.push(check(from + 5, at - 4.5, 'ok', 0.75, 1.6))
      else if (l.mark === 'now') way.push(`<circle class="now pulse" cx="${from + 5}" cy="${at - 4.5}" r="3.500"/>`)
      else if (l.mark === 'to') way.push(`<circle class="hollow" cx="${from + 5}" cy="${at - 4.5}" r="3" fill="none" stroke-width="1.300"/>`)
      const x = l.mark ? from + 17 : from
      way.push(text(x, at, fit(l.text, 12.5, W - PAD - x), { cls: l.mark === 'now' ? 'now' : l.mark === 'ok' ? 's' : 'm', weight: l.mark === 'now' ? 600 : 400 }))
      y += LINE
    }
    if (n.flow) {
      for (const l of wrap(n.flow, 12, W - PAD - from, 4)) {
        // The dot between two steps does not stand at a line's end.
        way.push(text(from, y + 10, l.replace(/\s·$/, ''), { size: 12, cls: 'm' }))
        y += FLOW
      }
    }
    if (n.lines.length || n.flow) y += 3
  })
  // The end of the way. A number keeps its unit beside it.
  const goal = telling === 'bare' ? [] : wrap((r.goal || 'Done').replace(/(\d) (?=k?m[²³]?(?!\w))/g, '$1\u00a0'), 12.5, W - PAD - from, 3)
  const cy = y + NODE / 2
  if (goal.length && above !== undefined) way.push(rail(above + 9, cy - 9))
  if (goal.length) way.push(`<circle class="wait-l" cx="${RAIL}" cy="${cy}" r="8" stroke-width="2"/><path class="wait" d="M${RAIL} ${cy - 4.6}l1.350 2.900 3.150.4-2.300 2.200.6 3.150L${RAIL} ${cy + 2.6}l-2.800 1.450.6-3.150-2.300-2.200 3.150-.4z"/>`)
  goal.forEach((l, i) => way.push(text(from, cy + 4.5 + i * 17, l, { cls: 's' })))
  const H = y + (goal.length ? NODE + (goal.length - 1) * 17 : 0) + 7
  return {
    height: H,
    source: svg(
      W,
      H,
      { ok: GREEN, now: CLAY, wait: AMBER },
      `${slab(W, H, { top: true, bottom: true })}
${cardHead(W - PAD, title, isBeside ? note : '', percent, 'ok')}
${segments(W, HEAD_H, r.stretches.map(s => ({ done: 'ok', running: 'now', review: 'wait', open: 'tr' })[s.state]))}
${isBeside ? '' : text(PAD, HEAD_H + BAR_H + 11, fit(note, 12, W - 2 * PAD), { size: 12, cls: 's' })}
${way.join('')}`,
    ),
  }
}

export const wayAlt = (r: Roadmap): string => {
  const left = hoursLeft(r)
  const next = r.stretches.find(s => s.state !== 'done')?.name
  return `Roadmap: ${percentOf(r)}% done${left[1] > 0 ? `, about ${hoursText(left)} of work left` : ''}. Next: ${next ?? 'nothing more'}`
}

const MARK: Record<Stretch['state'], [string, string]> = {
  done: ['✓', '#5fbf8f'],
  running: ['●', '#D97757'],
  review: ['●', '#e5a50a'],
  open: ['○', '#8a8a8a'],
}

/** What is done as one line, then every stretch to come with its steps, and how much work that is. */
export const roadmapView = ({ Box, Text }: ElementTable, r: Roadmap) => {
  const done = r.stretches.filter(s => s.state === 'done')
  const ahead = r.stretches.filter(s => s.state !== 'done')
  const left = hoursLeft(r)
  return (
    <Box flexDirection="column" gap={1}>
      <Box flexDirection="column">
        <Box flexDirection="row" justifyContent="space-between">
          <Text weight="semibold">Roadmap</Text>
          <Text dimColor>
            {`${done.length} of ${r.stretches.length} done`}
          </Text>
        </Box>
        {left[1] > 0 && <Text wrap="wrap">{`About ${hoursText(left)} of work left, and your approvals`}</Text>}
        {left[1] === 0 && ahead.length === 0 && <Text>All done</Text>}
        {r.goal ? <Text dimColor wrap="wrap">{r.goal}</Text> : null}
      </Box>
      {done.length > 0 && (
        <Box flexDirection="column">
          {done.map((s, i) => (
            <Text key={`done-${i}`} dimColor wrap="truncate-end">
              <Text color={MARK.done[1]}>{MARK.done[0]}</Text> {s.name}
            </Text>
          ))}
        </Box>
      )}
      {ahead.map((s, i) => (
        <Box key={`ahead-${i}`} flexDirection="column">
          <Box flexDirection="row" justifyContent="space-between" gap={1}>
            <Text weight="semibold" wrap="wrap">
              <Text color={MARK[s.state][1]}>{MARK[s.state][0]}</Text> {s.name}
            </Text>
            <Text dimColor>{s.state === 'review' ? 'waits for you' : s.state === 'running' ? 'running' : s.hours ? hoursText(s.hours) : ''}</Text>
          </Box>
          {s.steps.map((x, j) => (
            <Box key={`step-${j}`} paddingLeft={2}>
              <Text dimColor wrap="wrap">
                {x.isDone ? '✓' : '·'} {x.name}
              </Text>
            </Box>
          ))}
        </Box>
      ))}
    </Box>
  )
}
