import type { Command } from './types.js'
import { askCommand } from './ai/ask.js'
import { resetCommand } from './ai/reset.js'
import { summaryCommand } from './ai/summary.js'
import { cancelCommand } from './general/cancel.js'
import { clearPendingCommand } from './general/clearpending.js'
import { confirmCommand } from './general/confirm.js'
import { helpCommand } from './general/help.js'
import { pendingCommand } from './general/pending.js'
import { pingCommand } from './general/ping.js'
import { statusCommand } from './general/status.js'
import { aboutCommand } from './general/about.js'
import { idCommand } from './general/id.js'
import { pluginsCommand } from './general/plugins.js'
import { uptimeCommand } from './general/uptime.js'
import { eightBallCommand } from './fun/eightball.js'
import { jokeCommand } from './fun/joke.js'
import { leaderboardCommand } from './fun/leaderboard.js'
import { quoteCommand } from './fun/quote.js'
import { rankCommand } from './fun/rank.js'
import { rateCommand } from './fun/rate.js'
import { shipCommand } from './fun/ship.js'
import { triviaCommand } from './fun/trivia.js'
import { addmemberCommand } from './group/addmember.js'
import { adminsCommand } from './group/admins.js'
import { demoteCommand } from './group/demote.js'
import { groupdescCommand } from './group/groupdesc.js'
import { groupinfoCommand } from './group/groupinfo.js'
import { groupnameCommand } from './group/groupname.js'
import { grouplinkCommand } from './group/grouplink.js'
import { kickCommand } from './group/kick.js'
import { muteCommand } from './group/mute.js'
import { participantsCommand } from './group/participants.js'
import { promoteCommand } from './group/promote.js'
import { resetwarnCommand } from './group/resetwarn.js'
import { revokeCommand } from './group/revoke.js'
import { tagallCommand } from './group/tagall.js'
import { unmuteCommand } from './group/unmute.js'
import { warnCommand } from './group/warn.js'
import { warningsCommand } from './group/warnings.js'
import { aiCommand } from './owner/ai.js'
import { backupCommand } from './owner/backup.js'
import { blockCommand } from './owner/block.js'
import { broadcastCommand } from './owner/broadcast.js'
import { chatsCommand } from './owner/chats.js'
import { disableCommand } from './owner/disable.js'
import { enableCommand } from './owner/enable.js'
import { exportCommand } from './owner/export.js'
import { joinCommand } from './owner/join.js'
import { leaveCommand } from './owner/leave.js'
import { logsCommand } from './owner/logs.js'
import { modelCommand } from './owner/model.js'
import { personaCommand } from './owner/persona.js'
import { reloadCommand } from './owner/reload.js'
import { restartCommand } from './owner/restart.js'
import { statsCommand } from './owner/stats.js'
import { unblockCommand } from './owner/unblock.js'
import { usersCommand } from './owner/users.js'
import { settingsCommand } from './owner/settings.js'
import { usageCommand } from './owner/usage.js'
import { calcCommand } from './utility/calc.js'
import { ageCommand } from './utility/age.js'
import { bookmarkCommand } from './utility/bookmark.js'
import { countdownCommand } from './utility/countdown.js'
import { currencyCommand } from './utility/currency.js'
import { defineCommand } from './utility/define.js'
import { githubCommand } from './utility/github.js'
import { lyricsCommand } from './utility/lyrics.js'
import { noteCommand } from './utility/note.js'
import { npmCommand } from './utility/npm.js'
import { pollCommand } from './utility/poll.js'
import { remindCommand } from './utility/remind.js'
import { todoCommand } from './utility/todo.js'
import { weatherCommand } from './utility/weather.js'
import { wikiCommand } from './utility/wiki.js'
import { base64Command } from './utility/base64.js'
import { cancelReminderCommand } from './utility/cancelreminder.js'
import { cancelScheduleCommand } from './utility/cancelschedule.js'
import { coinflipCommand } from './utility/coinflip.js'
import { diceCommand } from './utility/dice.js'
import { epochCommand } from './utility/epoch.js'
import { hashCommand } from './utility/hash.js'
import { passwordCommand } from './utility/password.js'
import { randomCommand } from './utility/random.js'
import { remindersCommand } from './utility/reminders.js'
import { schedulesCommand } from './utility/schedules.js'
import { timeCommand } from './utility/time.js'
import { unitCommand } from './utility/unit.js'
import { uuidCommand } from './utility/uuid.js'
import { audioCommand } from './media/audio.js'
import { qrCommand } from './media/qr.js'
import { stickerCommand } from './media/sticker.js'
import { toimgCommand } from './media/toimg.js'
import { tovnCommand } from './media/tovn.js'

/** Every command known to the bot. New commands are added here. */
export const commands: Command[] = [
  helpCommand,
  pingCommand,
  statusCommand,
  confirmCommand,
  cancelCommand,
  pendingCommand,
  clearPendingCommand,
  aboutCommand,
  uptimeCommand,
  idCommand,
  pluginsCommand,
  remindCommand,
  calcCommand,
  defineCommand,
  githubCommand,
  npmCommand,
  wikiCommand,
  weatherCommand,
  currencyCommand,
  lyricsCommand,
  todoCommand,
  noteCommand,
  bookmarkCommand,
  pollCommand,
  countdownCommand,
  ageCommand,
  stickerCommand,
  toimgCommand,
  qrCommand,
  audioCommand,
  tovnCommand,
  randomCommand,
  diceCommand,
  coinflipCommand,
  uuidCommand,
  passwordCommand,
  base64Command,
  hashCommand,
  timeCommand,
  epochCommand,
  unitCommand,
  remindersCommand,
  cancelReminderCommand,
  schedulesCommand,
  cancelScheduleCommand,
  eightBallCommand,
  quoteCommand,
  jokeCommand,
  triviaCommand,
  shipCommand,
  rateCommand,
  rankCommand,
  leaderboardCommand,
  groupinfoCommand,
  adminsCommand,
  participantsCommand,
  tagallCommand,
  kickCommand,
  addmemberCommand,
  promoteCommand,
  demoteCommand,
  muteCommand,
  unmuteCommand,
  groupnameCommand,
  groupdescCommand,
  grouplinkCommand,
  revokeCommand,
  warnCommand,
  warningsCommand,
  resetwarnCommand,
  askCommand,
  resetCommand,
  summaryCommand,
  aiCommand,
  modelCommand,
  personaCommand,
  statsCommand,
  broadcastCommand,
  reloadCommand,
  chatsCommand,
  usersCommand,
  backupCommand,
  exportCommand,
  enableCommand,
  disableCommand,
  restartCommand,
  blockCommand,
  unblockCommand,
  joinCommand,
  leaveCommand,
  logsCommand,
  usageCommand,
  settingsCommand,
]
