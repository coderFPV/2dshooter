import { CONFIG } from "./config";
import { GamePhase, MatchState } from "./match_state";

export type PhaseChangeListener = (
  from: GamePhase,
  to: GamePhase,
  state: MatchState,
) => void;

/**
 * Phase 1: drives the DAY <-> NIGHT clock, advances match time, and exposes the
 * current phase. Other systems subscribe via onPhaseChange().
 *
 * Phase 2 will extend this same class with world_threat progression, per-night
 * difficulty scaling, and the apocalypse state — keeping one director, no rewrite.
 */
export class GamePhaseDirector {
  private readonly listeners: PhaseChangeListener[] = [];

  constructor(private readonly state: MatchState) {}

  onPhaseChange(fn: PhaseChangeListener): void {
    this.listeners.push(fn);
  }

  get phase(): GamePhase {
    return this.state.phase;
  }

  update(dt: number): void {
    this.state.elapsedSec += dt;
    this.state.phaseTimeRemaining -= dt;
    if (this.state.phaseTimeRemaining > 0) return;

    const from = this.state.phase;
    const to = from === GamePhase.Day ? GamePhase.Night : GamePhase.Day;
    this.state.phase = to;
    this.state.phaseTimeRemaining =
      to === GamePhase.Day ? CONFIG.dayDurationSec : CONFIG.nightDurationSec;

    // A "night" begins each time we transition into Night.
    if (to === GamePhase.Night) this.state.nightCount += 1;

    for (const fn of this.listeners) fn(from, to, this.state);
  }
}
