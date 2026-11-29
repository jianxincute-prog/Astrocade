/**
 * Pure helpers for showing leaderboard data (no DOM), so the rules can be unit-tested.
 * Entries come from lib.getTopNEntriesFromLeaderboard / addPlayerScoreToLeaderboard:
 * [{ username, score, profilePicture }], userRank = the current player's 1-based rank or null.
 */

/** Rows to show: first `limit` entries, each with its rank and whether it is the player's own. */
export function prepareRows(entries, userRank, limit) {
  if (!Array.isArray(entries)) return [];
  return entries.slice(0, limit).map((entry, i) => ({
    rank: i + 1,
    name: entry && typeof entry.username === 'string' && entry.username.trim() ? entry.username.trim() : '',
    score: Number.isFinite(entry && entry.score) ? Math.floor(entry.score) : 0,
    me: userRank === i + 1,
  }));
}

/** True when the player is ranked but outside the rows shown, so their rank needs its own line. */
export function rankOutsideList(userRank, limit) {
  return Number.isFinite(userRank) && userRank > limit;
}

/** A usable rank number or null (the API sends null when the player has no score yet). */
export function cleanRank(userRank) {
  return Number.isFinite(userRank) && userRank >= 1 ? Math.floor(userRank) : null;
}
