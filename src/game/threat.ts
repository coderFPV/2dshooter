import { CONFIG } from "./config";
import { Combatant } from "./combat";
import { GamePhase, MatchState } from "./match_state";

/**
 * The aggro threat model. Each potential zombie target radiates a threat value
 * made of two parts:
 *   - PASSIVE threat by kind (bases loud at night, towers, minions low, player baseline)
 *   - DYNAMIC threat that spikes from actions (player shooting / noise / proximity,
 *     tower firing) and then decays over time.
 *
 * Zombies pick the highest-threat target in range (see ZombieSystem). Because
 * dynamic threat decays, a player can deliberately spike their threat to bait a
 * horde, then go quiet to shed it — the core risk/reward of the night phase.
 */
export class ThreatSystem {
  private readonly dynamic = new Map<Combatant, number>();

  addThreat(c: Combatant, amount: number): void {
    this.dynamic.set(c, (this.dynamic.get(c) ?? 0) + amount);
  }

  getDynamic(c: Combatant): number {
    return this.dynamic.get(c) ?? 0;
  }

  /** Fade dynamic threat toward zero each frame; forget dead or zeroed entries. */
  decay(dt: number): void {
    for (const [c, v] of this.dynamic) {
      const next = v - CONFIG.threatDecayPerSec * dt;
      if (next <= 0 || !c.alive) this.dynamic.delete(c);
      else this.dynamic.set(c, next);
    }
  }

  /** Total threat a target radiates right now (passive-by-kind + dynamic). */
  threatOf(c: Combatant, state: MatchState): number {
    const isNight = state.phase === GamePhase.Night || state.apocalypse;
    let base: number;
    switch (c.kind) {
      case "base":
        base = isNight ? CONFIG.threatBaseNight : CONFIG.threatBaseDay;
        break;
      case "tower":
        base = CONFIG.threatTowerPassive;
        break;
      case "minion":
        base = CONFIG.threatMinion;
        break;
      case "player":
        base = CONFIG.threatPlayerBase;
        break;
      default:
        base = 0; // zombies don't threaten zombies
    }
    return base + this.getDynamic(c);
  }
}
