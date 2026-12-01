// What, if anything, to ask after a completed session. Pure, so the schedule can be tested alone.
export const FIRST_PROMPT_SESSION = 2;
export const SESSIONS_BETWEEN_PROMPTS = 3;

export type SessionPrompt = 'rating' | 'upgrade' | null;

/**
 * Asks after completed sessions 2, 5, 8, 11 and so on, taking turns so the two never arrive
 * together: rating at 2, upgrade at 5, rating at 8. Pro users are never asked to upgrade.
 */
export function promptAfterSession(completedSessions: number, isPaidUser: boolean): SessionPrompt {
  const since = completedSessions - FIRST_PROMPT_SESSION;
  if (since < 0 || since % SESSIONS_BETWEEN_PROMPTS !== 0) return null;
  const turn = (since / SESSIONS_BETWEEN_PROMPTS) % 2 === 0 ? 'rating' : 'upgrade';
  return turn === 'upgrade' && isPaidUser ? null : turn;
}
