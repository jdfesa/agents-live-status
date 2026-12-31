// The row above the prompt while a turn runs: the state, what is being done, the clock.
import type { On } from 'claude-code'
import type { Call, Phase, Status, Step } from '../../types'
import { clockNow, drewText } from '../clock'
import { othersNow } from '../codex'
import { PHASE_COLOR, fit, isBookkeeping, labelOf, nameOf, spinner, svg, text, ticking, time, widthOf } from '../draw'
import { tr } from '../lang'
import { noteRoom, showPane } from '../pane'
import { agentsNow, callsNow, planNow, statusNow } from '../state'

export const BAND_H = 26

/** The row above the prompt: state, what is being done, the clock. */
export const bandSvg = (W: number, s: Status, call: Call | undefined, steps: Step[], at: number, crew: string): string => {
  const label = labelOf(s.phase)
  const step = steps.length ? `${steps.filter(x => x.status === 'completed').length}/${steps.length}` : ''
  const ms = at - s.turnStartedAt
  const say = (clock: string): string => [crew, step && `Plan ${step}`, clock].filter(Boolean).join('  ·  ')
  const right = say(time(ms))
  const from = 27 + widthOf(label, 12.5) * 1.05 + 8
  const doing = call ? `${nameOf(call.tool)}${call.detail ? ` · ${call.detail}` : ''}` : ''
  const mark = s.phase === 'freigabe' ? '<circle class="a pulse" cx="13" cy="13" r="4.500"/>' : spinner(13, 13, 5.5, 'a', 2)
  return svg(
    W,
    BAND_H,
    { a: PHASE_COLOR[s.phase] },
    `<rect class="a" width="${W}" height="${BAND_H}" rx="13" opacity=".1"/>${mark}
${text(27, 17.5, label, { weight: 600, cls: 'a' })}
${text(from, 17.5, fit(doing, 12, W - from - widthOf(right, 11.5) - 24), { size: 12, cls: 's' })}
${ticking(W - 12, 17.5, ms, { size: 11.5, cls: 's', end: true }, say)}`,
  )
}

const COLOR: Record<Phase, string> = {
  bereit: '#5fbf8f',
  wartet: '#8f8cf4',
  denkt: '#8f8cf4',
  schreibt: '#378ADD',
  tool: '#D97757',
  freigabe: '#e5a50a',
}

export const band = (on: On): void => {
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    noteRoom(e.surface === 'terminal' && e.viewport?.isFullscreen === true && e.viewport.columns >= 110)
    const s = await statusNow($)
    if (e.props.hasSurvey || s.phase === 'bereit') return next(e)
    // Other mods' bands stay beneath this row; the engine's own placeholder is never nested.
    const drawn = await Promise.resolve(next(e)).catch(() => null)
    const below = drawn && typeof drawn === 'object' && (drawn as { type?: string }).type !== 'engine' ? drawn : null

    const ui = $.ui.resolve(e)
    const { Box, Text, Button } = ui
    const all = await callsNow($)
    const current = all.filter(c => c.state === 'läuft' && !isBookkeeping(c.tool) && c.agentId === undefined).at(-1)
    const steps = await planNow($)
    const at = Math.max(await clockNow($), s.turnStartedAt)
    if (e.surface !== 'desktop') drewText(at)
    const helpers = [...(await agentsNow($)), ...(await othersNow($)).agents].filter(a => a.state === 'läuft').length
    const crew = helpers ? `${helpers} ${helpers === 1 ? 'Agent' : tr('agents', 'Agenten')}` : ''
    const doing = current ? [nameOf(current.tool), current.detail].filter(Boolean).join(' · ') : ''
    const details = (
      <Button key="live-status-open" label="Details" plain onPress={() => void showPane($)} />
    )

    if (e.surface === 'desktop' && 'Svg' in ui) {
      const { Svg } = ui
      // Leaves room for the button beside it: a wider row would wrap.
      const W = Math.max(200, Math.min(1600, (e.props.bodyColumns || 100) * 8 - 110))
      return (
        <Box flexDirection="column">
          <Box flexDirection="row" alignItems="center" gap={1}>
            <Svg source={bandSvg(W, s, current, steps, at, crew)} alt={`${labelOf(s.phase)}. ${doing}`} width={W} height={BAND_H} />
            {details}
          </Box>
          {below}
        </Box>
      )
    }
    return (
      <Box flexDirection="column">
        <Box flexDirection="row" gap={1}>
          <Text weight="semibold" color={COLOR[s.phase]}>
            ● {labelOf(s.phase)}
          </Text>
          <Text dimColor wrap="truncate-end">
            {doing ? `${doing} · ` : ''}
            {time(at - s.turnStartedAt)}
          </Text>
          {details}
        </Box>
        {below}
      </Box>
    )
  })
}
