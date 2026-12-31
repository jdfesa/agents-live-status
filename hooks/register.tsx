// Where Claude Code starts reading. Each part adds its own hooks: this file only names the parts.
import type { Register } from 'claude-code'

import { register as clawd } from './clawd/register'
import { command } from './command'
import { calls } from './events/calls'
import { session } from './events/session'
import { spawns } from './events/spawns'
import { turns } from './events/turns'
import { band } from './panel/band'
import { panel } from './panel/register'

export const register: Register = (on, options) => {
  clawd(on, options)
  session(on)
  command(on)
  turns(on)
  calls(on)
  spawns(on)
  panel(on)
  band(on)
}
