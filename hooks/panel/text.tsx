// The panel as text, for VS Code, phones, and terminals that show no pictures: the same content as the cards.
import type { ElementTable, EngineInterface } from 'claude-code'
import type { Item, Row } from '../../types'
import { restText } from '../agents/progress'
import { colorOf } from '../agents/roles'
import { isBusy } from '../agents/rows'
import { toggleChimes } from '../chime'
import { nameOf, time } from '../draw'
import { LIMIT_COLOR } from '../limits'
import { acceptText } from '../roadmap'
import { putInPrompt } from '../suggestions'
import { choose, viewAgent } from './choices'
import { ideasText } from './ideas'
import { quotaText } from './quota-card'
import { roadmapView } from './roadmap'
import { CALL_MARK, aboutOf } from './view'
import type { View } from './view'

const ITEM_MARK: Record<Item['state'], string> = { done: '✓', failed: '✗', open: '○' }

function drawDetails($: EngineInterface, { Box, Text, Button }: ElementTable, view: View, id: string) {
  if (id !== view.chosen) return null
  const { canView, task, model, count, report, last } = aboutOf(view, id)
  return (
    <Box flexDirection="column" paddingLeft={1}>
      <Text wrap="wrap">{task}</Text>
      <Text dimColor>
        {model} · {count}
      </Text>
      {report ? <Text wrap="wrap">{report}</Text> : null}
      {last.map(c => (
        <Text key={c.id} wrap="truncate-end">
          <Text color={CALL_MARK[c.state][1]}>{CALL_MARK[c.state][0]}</Text> <Text weight="semibold">{nameOf(c.tool)}</Text>{' '}
          <Text dimColor>
            {c.detail} · {time((c.endedAt ?? Math.max(view.at, c.startedAt)) - c.startedAt)}
          </Text>
        </Text>
      ))}
      {canView && <Button key={`view-${id}`} label="View conversation" onPress={() => viewAgent($, id)} />}
    </Box>
  )
}

function drawCrew($: EngineInterface, ui: ElementTable, view: View, crew: Row[]) {
  const { Box, Text, Button } = ui
  return crew.map(d => (
    <Box key={`row-${d.id}`} flexDirection="column">
      <Text wrap="truncate-end">
        <Text weight="semibold" color={colorOf(d)[1]}>
          {d.mood === 'done' ? '✓' : d.mood === 'failed' ? '✗' : '●'} {d.name}
        </Text>{' '}
        <Text dimColor>{[d.runs, d.clock].filter(Boolean).join(' · ')}</Text>
      </Text>
      <Text wrap="truncate-end">{d.doing}</Text>
      <Text dimColor wrap="truncate-end">
        {d.note}
        {isBusy(d) && d.mood !== 'asking' ? ` · ${restText(d.rest)}` : ''}
      </Text>
      <Button key={`look-${d.id}`} label={d.id === view.chosen ? 'Less' : 'Details'} plain dimColor onPress={() => choose($, d.id)} />
      {drawDetails($, ui, view, d.id)}
    </Box>
  ))
}

function drawItems($: EngineInterface, ui: ElementTable, view: View, items: Item[]) {
  const { Box, Text, Button } = ui
  return items.map(x => {
    const line = [`${ITEM_MARK[x.state]} ${x.title}`, x.clock].filter(Boolean).join(' · ')
    const { agentId } = x
    if (agentId === undefined)
      return (
        <Text key={`item-${x.id}`} dimColor={x.state !== 'open'} wrap="truncate-end">
          {line}
        </Text>
      )
    return (
      <Box key={`item-${x.id}`} flexDirection="column">
        <Button key={`look-${agentId}`} label={line} plain dimColor onPress={() => choose($, agentId)} />
        {drawDetails($, ui, view, agentId)}
      </Box>
    )
  })
}

const drawLimits = ({ Box, Text }: ElementTable, { limits, using, forecast }: View) => (
  <Box flexDirection="column">
    <Text weight="semibold" color={using ? '#378ADD' : undefined}>
      Usage limits{using ? ` ● in use` : ''}
    </Text>
    {limits.map(l => (
      <Text key={`limit-${l.name}`}>
        {l.name}{' '}
        <Text weight="semibold" color={LIMIT_COLOR[l.level][1]}>
          {`${l.percent}%`}
        </Text>{' '}
        <Text dimColor>{l.note}</Text>
      </Text>
    ))}
    {limits.length === 0 && <Text dimColor>Comes with the next answer.</Text>}
    {forecast && <Text color={LIMIT_COLOR[forecast.level][1]}>{forecast.text}</Text>}
  </Box>
)

export function drawText($: EngineInterface, ui: ElementTable, view: View) {
  const { Box, Text, Button } = ui
  const { crew, work, teams, title, count, isLoud, way, asks, ideas } = view
  const done = work.done.slice(-10)
  const next = work.next.slice(0, 10)
  return (
    <Box flexDirection="column" gap={1}>
      {drawLimits(ui, view)}
      <Box flexDirection="column">
        <Box flexDirection="row" justifyContent="space-between" gap={1}>
          <Text weight="semibold">{title} · {count}</Text>
          <Button key="chimes" label={isLoud ? 'Tone on' : 'Tone off'} plain dimColor onPress={() => toggleChimes($)} />
        </Box>
        {drawCrew($, ui, view, crew)}
        {work.done.length > done.length && <Text dimColor>+ {work.done.length - done.length} done earlier</Text>}
        {drawItems($, ui, view, [...done, ...next])}
        {work.next.length > next.length && <Text dimColor>+ {work.next.length - next.length} more open</Text>}
      </Box>
      {teams.map(({ by, name, color, crew, work, count }) => (
        <Box key={`team-${by}`} flexDirection="column">
          <Text weight="semibold" color={color[1]}>{name} · {count}</Text>
          {drawCrew($, ui, view, crew)}
          {drawItems($, ui, view, work.done.slice(-5))}
        </Box>
      ))}
      {ideasText($, ui, ideas)}
      {asks && <Button key="accept" label={`${asks.stretch.name}: approve`} variant="primary" onPress={() => putInPrompt($, acceptText(asks))} />}
      {way && roadmapView(ui, way)}
      {quotaText(ui, view)}
    </Box>
  )
}
