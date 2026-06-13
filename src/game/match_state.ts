import { CONFIG } from "./config";

/** The two human teams. String values double as clean Record keys. */
export enum Team {
  A = "A",
  B = "B",
}

/** Zombies belong to no team — the 'world' faction, hostile to everyone. */
export type Faction = Team | "world";

export enum GamePhase {
  Day = "DAY",
  Night = "NIGHT",
}

export enum MatchResult {
  Ongoing = "ONGOING",
  TeamAWins = "TEAM_A_WINS",
  TeamBWins = "TEAM_B_WINS",
  WorldWins = "WORLD_WINS",
}

/**
 * Pure, render-free snapshot of the match. This is the single source of truth
 * for the HUD and the win checks, and it deliberately imports NOTHING from
 * Babylon so the game logic stays unit-testable in a headless environment.
 */
export interface MatchState {
  phase: GamePhase;
  phaseTimeRemaining: number; // seconds left in the current phase
  elapsedSec: number; // total match time
  nightCount: number; // how many nights have begun (used by Phase 2/3)
  worldThreat: number; // 0..100 (driven in Phase 2)
  apocalypse: boolean; // Phase 2
  apocalypseTimeRemaining: number; // Phase 2 — countdown once the apocalypse begins
  zombieDifficulty: number; // Phase 2 — wave-strength multiplier (read by Phase 3)
  baseHp: Record<Team, number>;
  towerHp: Record<Team, number>;
  playerHp: number;
  result: MatchResult;
}

export function createMatchState(): MatchState {
  return {
    phase: GamePhase.Day,
    phaseTimeRemaining: CONFIG.dayDurationSec,
    elapsedSec: 0,
    nightCount: 0,
    worldThreat: 0,
    apocalypse: false,
    apocalypseTimeRemaining: 0,
    zombieDifficulty: 1,
    baseHp: { [Team.A]: CONFIG.baseHp, [Team.B]: CONFIG.baseHp },
    towerHp: { [Team.A]: CONFIG.towerHp, [Team.B]: CONFIG.towerHp },
    playerHp: CONFIG.playerHp,
    result: MatchResult.Ongoing,
  };
}

export function enemyTeamOf(team: Team): Team {
  return team === Team.A ? Team.B : Team.A;
}
