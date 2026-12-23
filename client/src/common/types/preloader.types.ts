export interface IPreloadPlan {
  /** Loaded before the player can enter. */
  required: string[];
  /** Loaded quietly afterwards, first things first. */
  later: string[];
}
