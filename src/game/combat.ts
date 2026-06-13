import { Faction } from "./match_state";

export type CombatantKind = "base" | "tower" | "minion" | "zombie" | "player";

/**
 * Anything that can be targeted and damaged. Position is duck-typed to {x,y,z}
 * (Babylon's Vector3 satisfies it) so the targeting math stays Babylon-free.
 */
export interface Combatant {
  readonly kind: CombatantKind;
  readonly faction: Faction;
  readonly alive: boolean;
  readonly position: { x: number; y: number; z: number };
  takeDamage(amount: number): void;
}

/** Two factions are hostile unless identical (so 'world' zombies ignore each other). */
export function areEnemies(a: Faction, b: Faction): boolean {
  return a !== b;
}

/**
 * Flat registry of every combatant in the match. Systems (towers, minions,
 * zombies) query it for the nearest enemy instead of knowing about each other.
 */
export class CombatRegistry {
  private readonly items = new Set<Combatant>();

  add(c: Combatant): void {
    this.items.add(c);
  }

  remove(c: Combatant): void {
    this.items.delete(c);
  }

  all(): Combatant[] {
    return [...this.items];
  }

  /** Nearest LIVING enemy of `faction` within `range` (planar XZ), optionally limited to `kinds`. */
  nearestEnemy(
    faction: Faction,
    pos: { x: number; z: number },
    range: number,
    kinds?: CombatantKind[],
  ): Combatant | null {
    let best: Combatant | null = null;
    let bestSq = range * range;
    for (const c of this.items) {
      if (!c.alive) continue;
      if (!areEnemies(faction, c.faction)) continue;
      if (kinds && !kinds.includes(c.kind)) continue;
      const dx = c.position.x - pos.x;
      const dz = c.position.z - pos.z;
      const dsq = dx * dx + dz * dz;
      if (dsq <= bestSq) {
        bestSq = dsq;
        best = c;
      }
    }
    return best;
  }
}
