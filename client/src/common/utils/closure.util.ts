import axios from 'axios';

/** The server says so to players during technical works: see closure.guard.ts. */
const GAME_CLOSED = 'GAME_CLOSED';

export const CLOSED_PATH = '/maintenance';

export const isGameClosedError = (error: unknown): boolean =>
  axios.isAxiosError<{ message?: string }>(error) &&
  error.response?.status === 503 &&
  error.response.data?.message === GAME_CLOSED;

/**
 * Loads the page anew: that stops the lake and the online server, and after
 * the works the player starts with the new version of the game.
 */
export const leaveClosedGame = () => {
  if (window.location.pathname !== CLOSED_PATH) {
    window.location.replace(CLOSED_PATH);
  }
};
