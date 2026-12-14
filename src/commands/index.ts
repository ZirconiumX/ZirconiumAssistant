import type { Command } from './types.js'
import { askCommand } from './ai/ask.js'
import { resetCommand } from './ai/reset.js'
import { summaryCommand } from './ai/summary.js'
import { cancelCommand } from './general/cancel.js'
import { confirmCommand } from './general/confirm.js'
import { helpCommand } from './general/help.js'
import { pingCommand } from './general/ping.js'
import { statusCommand } from './general/status.js'
import { aiCommand } from './owner/ai.js'
import { broadcastCommand } from './owner/broadcast.js'
import { modelCommand } from './owner/model.js'
import { personaCommand } from './owner/persona.js'
import { reloadCommand } from './owner/reload.js'
import { statsCommand } from './owner/stats.js'
import { calcCommand } from './utility/calc.js'
import { remindCommand } from './utility/remind.js'

/** Every command known to the bot. New commands are added here. */
export const commands: Command[] = [
  helpCommand,
  pingCommand,
  statusCommand,
  confirmCommand,
  cancelCommand,
  remindCommand,
  calcCommand,
  askCommand,
  resetCommand,
  summaryCommand,
  aiCommand,
  modelCommand,
  personaCommand,
  statsCommand,
  broadcastCommand,
  reloadCommand,
]
