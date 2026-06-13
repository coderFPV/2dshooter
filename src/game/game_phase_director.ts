import { CONFIG } from "./config";
import { GamePhase, MatchState, Team } from "./match_state";

export type PhaseChangeListener = (
  from: GamePhase,
  to: GamePhase,
  state: MatchState,
) => void;

/**
 * Drives the match clock and the global escalation curve.
 *
 * Phase 1 responsibilities: DAY <-> NIGHT timer + phase-change hooks.
 * Phase 2 responsibilities (this version):
 *   - world_threat rises slowly each night and when a tower falls
 *   - zombie difficulty scales with night_count (read by the Phase 3 spawner)
 *   - at max world_threat the APOCALYPSE begins: night becomes permanent and a
 *     countdown starts; when it finishes the world wins (see match_end_system).
 */
export class GamePhaseDirector {
  private readonly listeners: PhaseChangeListener[] = [];
  private readonly towerDownSeen: Record<Team, boolean> = {
    [Team.A]: false,
    [Team.B]: false,
  };

  constructor(private readonly state: MatchState) {}

  onPhaseChange(fn: PhaseChangeListener): void {
    this.listeners.push(fn);
  }

  get phase(): GamePhase {
    return this.state.phase;
  }

  update(dt: number): void {
    this.state.elapsedSec += dt;

    // A tower can fall mid-phase — accrue its threat the moment it does.
    this.accrueTowerFallThreat();

    if (this.state.apocalypse) {
      // Permanent night: just count down to humanity's end.
      this.state.apocalypseTimeRemaining = Math.max(
        0,
        this.state.apocalypseTimeRemaining - dt,
      );
      return;
    }

    this.state.phaseTimeRemaining -= dt;
    if (this.state.phaseTimeRemaining > 0) return;
    this.advancePhase();
  }

  private advancePhase(): void {
    const from = this.state.phase;
    const to = from === GamePhase.Day ? GamePhase.Night : GamePhase.Day;
    this.state.phase = to;
    this.state.phaseTimeRemaining =
      to === GamePhase.Day ? CONFIG.dayDurationSec : CONFIG.nightDurationSec;

    if (to === GamePhase.Night) {
      this.state.nightCount += 1;
      this.state.zombieDifficulty =
        1 + (this.state.nightCount - 1) * CONFIG.zombieDifficultyPerNight;
      this.addWorldThreat(CONFIG.worldThreatPerNight); // slow nightly climb
    }

    this.emit(from, to);
  }

  /** Add world threat, clamp to [0, max], and begin the apocalypse on reaching max. */
  private addWorldThreat(amount: number): void {
    if (this.state.apocalypse) return;
    this.state.worldThreat = Math.min(
      CONFIG.worldThreatMax,
      this.state.worldThreat + amount,
    );
    if (this.state.worldThreat >= CONFIG.worldThreatMax) this.triggerApocalypse();
  }

  private accrueTowerFallThreat(): void {
    for (const team of [Team.A, Team.B]) {
      const down = this.state.towerHp[team] <= 0;
      if (down && !this.towerDownSeen[team]) {
        this.towerDownSeen[team] = true;
        this.addWorldThreat(CONFIG.worldThreatTowerFall);
      }
    }
  }

  private triggerApocalypse(): void {
    if (this.state.apocalypse) return;
    this.state.apocalypse = true;
    this.state.apocalypseTimeRemaining = CONFIG.apocalypseDurationSec;
    this.state.zombieDifficulty *= CONFIG.apocalypseDifficultyMultiplier;
    const from = this.state.phase;
    this.state.phase = GamePhase.Night; // night is now permanent
    console.log("[apocalypse] world threat maxed — permanent night begins");
    if (from !== GamePhase.Night) this.emit(from, GamePhase.Night);
  }

  private emit(from: GamePhase, to: GamePhase): void {
    for (const fn of this.listeners) fn(from, to, this.state);
  }
}
