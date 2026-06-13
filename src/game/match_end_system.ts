import { MatchResult, MatchState, Team } from "./match_state";

/**
 * Pure win-condition evaluation (no Babylon, fully unit-testable).
 * Phase 7 will extend this with the apocalypse / final-night world-victory paths.
 */
export function evaluateMatch(state: MatchState): MatchResult {
  const aDead = state.baseHp[Team.A] <= 0;
  const bDead = state.baseHp[Team.B] <= 0;
  if (aDead && bDead) return MatchResult.WorldWins; // zombies overran both bases
  if (state.apocalypse && state.apocalypseTimeRemaining <= 0)
    return MatchResult.WorldWins; // humanity ran out the apocalypse clock
  if (bDead) return MatchResult.TeamAWins;
  if (aDead) return MatchResult.TeamBWins;
  return MatchResult.Ongoing;
}

export type MatchEndListener = (result: MatchResult) => void;

/** Checks the win conditions once per frame and fires `onEnd` exactly once. */
export class MatchEndSystem {
  private ended = false;

  constructor(
    private readonly state: MatchState,
    private readonly onEnd?: MatchEndListener,
  ) {}

  update(): void {
    if (this.ended) return;
    const result = evaluateMatch(this.state);
    if (result === MatchResult.Ongoing) return;
    this.state.result = result;
    this.ended = true;
    this.onEnd?.(result);
  }
}
