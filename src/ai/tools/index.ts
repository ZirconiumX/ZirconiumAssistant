import { calculateTool } from './calculate.js'
import { runCommandTool } from './commands.js'
import {
  chatInfoTool,
  currentTimeTool,
  groupInfoTool,
  personaInfoTool,
  usageTodayTool,
} from './info.js'
import { forgetFactTool, recallFactsTool, rememberFactTool, searchMemoryTool } from './memory.js'
import { cancelReminderTool, listRemindersTool, setReminderTool } from './reminders.js'
import { scheduleMessageTool } from './scheduling.js'
import type { AgentTool, AgentToolDeps } from './types.js'
import { fetchUrlTool, researchWebTool, webSearchTool } from './web.js'

export type { AgentTool, AgentToolContext, AgentToolDeps, ToolOutcome } from './types.js'

/** Builds the tool set available to the agent for this deployment. */
export function createAgentTools(deps: AgentToolDeps): AgentTool[] {
  const tools: AgentTool[] = [
    calculateTool,
    currentTimeTool(deps.clock),
    setReminderTool(deps),
    listRemindersTool(deps),
    cancelReminderTool(deps),
    scheduleMessageTool(deps),
    rememberFactTool(deps),
    recallFactsTool(deps),
    forgetFactTool(deps),
    searchMemoryTool(deps),
    chatInfoTool(deps),
    usageTodayTool(deps),
    groupInfoTool(),
    personaInfoTool(deps),
    runCommandTool(deps),
    fetchUrlTool(),
  ]

  if (deps.config.searchUrl) {
    tools.push(webSearchTool(deps, deps.config.searchUrl))
    tools.push(researchWebTool(deps, deps.config.searchUrl))
  }

  return tools
}
