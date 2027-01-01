/** A picture of the project: its file, when it was made, and its own size. */
export type Photo = { path: string; at: number; width: number; height: number }

/** One stretch of the project's road map, with the hours of work it is estimated at. */
export type Stretch = {
  name: string
  state: 'done' | 'running' | 'review' | 'open'
  hours?: [number, number]
  steps: { name: string; isDone: boolean }[]
}
export type Roadmap = { goal: string; stretches: Stretch[] }

/** The cards of the panel, by what they show. */
/** A program other than Claude whose agents have a card of their own. */
export type ProgramId = 'codex' | 'hermes' | 'antigravity'

export type CardId = 'limits' | 'ask' | 'agents' | ProgramId | 'ideas' | 'photo' | 'way' | 'quotas'

export type Phase = 'ready' | 'waiting' | 'thinking' | 'writing' | 'tool' | 'approval'

export type Call = {
  id: string
  tool: string
  detail: string
  agentId?: string
  startedAt: number
  endedAt?: number
  state: 'running' | 'ok' | 'failed' | 'denied'
}

export type Step = {
  content: string
  status: 'pending' | 'in_progress' | 'completed'
  startedAt?: number
  endedAt?: number
  // Finished before the person's newest task: no longer listed.
  isPast?: true
}

/** The subject an agent works in, which dresses its figure. */
export type Role =
  | 'lead' | 'research' | 'code' | 'test' | 'plan' | 'design' | 'graphics' | 'sound' | 'text' | 'data' | 'game' | 'tech' | 'general'

// The optional fields are absent in what an earlier version stored.
export type Agent = {
  id: string
  description: string
  model: string
  // How hard it is asked to think, where its program says so.
  effort?: string
  startedAt: number
  endedAt?: number
  state: 'running' | 'done' | 'failed'
  last: string
  type?: string
  // The program it belongs to, where that is not Claude.
  by?: ProgramId
  // The name of the git worktree it works in, where that is not the session's own.
  worktree?: string
  role?: Role
  // Its number among those of the same trade in this task, from 1.
  nr?: number
  // What it says of itself: how far it is, since when, and what it is doing.
  percent?: number
  percentAt?: number
  doing?: string
  // The task as given, and the first line of the report it handed in.
  task?: string
  report?: string
  // Finished before the person's newest task: no longer listed.
  isPast?: true
}

/** The agents of other programs at work in this project, and what they did. */
export type Others = { agents: Agent[]; calls: Call[] }

/** A next step an agent proposed, for the person to pick. */
export type Suggestion = { id: string; text: string; from: string; role: Role; isPicked: boolean }

export type Mood = 'working' | 'thinking' | 'coffee' | 'asking' | 'done' | 'failed' | 'asleep'

/** One line of the panel: somebody at work, with what is drawn of them. */
export type Row = {
  id: string
  role: Role
  by?: ProgramId
  mood: Mood
  // Its trade, what it is doing right now, and what that is for.
  name: string
  doing: string
  note: string
  // The model and the effort it runs on.
  runs?: string
  clock: string
  // How long it has been at it, in milliseconds, while its clock runs.
  ticks?: number
  rest: { ms?: number; share?: number }
}

/** A line beneath those at work: an agent or a step of the plan, through or still to come. */
export type Item = {
  id: string
  title: string
  state: 'done' | 'failed' | 'open'
  clock: string
  // Set where a click has something to show.
  agentId?: string
}

export type Status = {
  phase: Phase
  prompt: string
  turnStartedAt: number
  turnEndedAt?: number
  calls: number
  outcome: string
  // The plan's finished steps as the turn began, and when one was last finished.
  stepsBefore?: number
  stepAt?: number
  // The agent whose call waits for approval; absent for the main conversation's.
  askedBy?: string
}

export type Limit = { kind: string; percentUsed: number; resetsAt?: string }

/** What is used of one plan of another program. A program can have several, for different models. */
export type Quota = { by: ProgramId; name: string; limits: Limit[] }

export type Usage = {
  model: string
  effort?: string
  // Absent in what an earlier version stored.
  limits?: Limit[]
}

// --- Clawd on the message box (hooks/clawd) ----------------------------------

/** The kinds of work he does himself. */
export type OwnWork = 'command' | 'reply' | 'code' | 'read' | 'web'
/** What his screen can show: his own work, how his agents are getting on while he has none, or that he can't get through. */
export type ScreenAct = OwnWork | 'team' | 'stuck'
/** What Clawd is acting out. He ponders on his feet before the work starts, and thinks at his computer after that.
 * Interrupted there, he pauses where he is; `lost` is the same after he never got through. Out of usage, he is `spent`. */
export type Act = 'idle' | 'ponder' | 'think' | 'pause' | 'lost' | 'spent' | 'compact' | 'done' | ScreenAct
/** How an agent ended that didn't finish: something went wrong, or it was stopped. */
export type Cut = 'failed' | 'stopped'
/** The commands he left running in the background, as one: still going, or how the last of them ended. */
export type Shell = 'running' | 'completed' | Cut
/** A message: to the agent of his own that has this number, or else a letter to or from another session. */
export type Mail = { id: number; way: 'out' | 'in'; to?: number }
/**
 * What he is doing, the last work he did himself (which is what he thinks over), which of the five computers he has
 * for this response, and a number for each agent now working for him, oldest first. `born` counts every agent so far,
 * so no two ever share a number. `cut` has the latest agents that didn't finish, and `shell` is there once a command has
 * run in the background. `isCompacted` says whether the last compaction worked, and `mail` has the latest messages,
 * oldest first. An older version may have left them out.
 */
export type Doing = {
  act: Act
  task: OwnWork | null
  computer: number
  helpers: readonly number[]
  born: number
  cut?: readonly { id: number; how: Cut }[]
  shell?: Shell
  isCompacted?: boolean
  mail?: readonly Mail[]
}

/** Which try at drawing him this is, and whether he is away because the last one failed. */
export type Stage = { take: number; isOff: boolean }

declare module 'claude-code' {
  interface PluginState {
    'live-status': {
      status: Status
      calls: Call[]
      plan: Step[]
      agents: Agent[]
      others: Others
      quotas: Quota[]
      suggestions: Suggestion[]
      selected: string
      isWorkWide: boolean
      isNewTask: boolean
      typical: Record<string, number[]>
      usage: Usage
      now: number
      // The newest first; `leafed` names the one shown, and is empty for the newest.
      photos: Photo[]
      leafed: string
      roadmap: Roadmap | null
      isWayWide: boolean
      chimes: boolean
      // The cards from top to bottom, and the one in the person's hand.
      order: CardId[]
      // Clawd's.
      crew: Doing
      stage: Stage
    }
  }
}
