import mongoose from 'mongoose'

/*
  Anti-cheat (M12): one suspicious event by a player during a live battle.
  The player's browser reports it over Socket.io (anticheat:event); the server checks that the player
  is really in that running battle and saves it with the server's own time.
    tab_switch   the battle tab was hidden (another tab, minimised window)
    window_blur  the browser window lost focus while the tab stayed visible (another app, a second screen)
    paste        text pasted into the editor that was not copied from the editor itself
*/
export const ACTIVITY_TYPES = ['tab_switch', 'window_blur', 'paste']

const activityLogSchema = new mongoose.Schema(
  {
    battle: { type: mongoose.Schema.Types.ObjectId, ref: 'Battle', required: true },
    code: { type: String, required: true }, // the room code, for links and logs
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ACTIVITY_TYPES, required: true },
    at: { type: Date, required: true }, // server time
    // paste only: how much was pasted (never the text itself)
    chars: { type: Number, default: null },
    lines: { type: Number, default: null },
  },
  { timestamps: false }
)

activityLogSchema.index({ battle: 1, user: 1, at: 1 })
activityLogSchema.index({ at: -1 })

export default mongoose.model('ActivityLog', activityLogSchema)
