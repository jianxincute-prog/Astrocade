/**
 * Persistence & Leaderboard wrapper around Astrocade lib.
 */

export async function loadPlayerProgress() {
  try {
    const res = await window.lib.getUserGameState();
    if (res && res.state) {
      return {
        bestScore: Number(res.state.bestScore) || 0,
        totalWaves: Number(res.state.totalWaves) || 0,
        selectedMeme: res.state.selectedMeme || 'doge',
      };
    }
  } catch (err) {
    window.lib.log('loadPlayerProgress fallback: ' + err?.message);
  }
  return { bestScore: 0, totalWaves: 0, selectedMeme: 'doge' };
}

export async function savePlayerProgress(progress) {
  try {
    await window.lib.saveUserGameState({
      bestScore: Math.max(0, Math.floor(progress.bestScore || 0)),
      totalWaves: Math.max(0, Math.floor(progress.totalWaves || 0)),
      selectedMeme: String(progress.selectedMeme || 'doge'),
    });
  } catch (err) {
    window.lib.log('savePlayerProgress error: ' + err?.message);
  }
}

export async function submitLeaderboardScore(score) {
  try {
    const res = await window.lib.addPlayerScoreToLeaderboard(Math.floor(score), 10);
    return res || { entries: [], userRank: null };
  } catch (err) {
    window.lib.log('submitLeaderboardScore error: ' + err?.message);
    return { entries: [], userRank: null };
  }
}

export async function fetchLeaderboard() {
  try {
    const res = await window.lib.getTopNEntriesFromLeaderboard(10);
    return res || { entries: [], userRank: null };
  } catch (err) {
    window.lib.log('fetchLeaderboard error: ' + err?.message);
    return { entries: [], userRank: null };
  }
}
