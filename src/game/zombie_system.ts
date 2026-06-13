import { Scene, MeshBuilder, Vector3, Color3, LinesMesh } from "@babylonjs/core";
import { CONFIG } from "./config";
import { Combatant, CombatRegistry } from "./combat";
import { GamePhase, MatchState } from "./match_state";
import { ThreatSystem } from "./threat";
import { Zombie } from "./zombie";

/**
 * ZombieSpawner + ZombieAggroSystem.
 *  - Spawns zombie waves at NIGHT (and during the apocalypse), scaled by difficulty.
 *  - Each frame, every zombie picks the highest-threat enemy in scan range; with
 *    nothing nearby it marches on the nearest enemy structure (so a horde whose
 *    bait dies keeps advancing on a base).
 *  - Optional debug lines from each zombie to its target (toggle in match_scene).
 */
export class ZombieSystem {
  private readonly zombies: Zombie[] = [];
  private readonly debugLines = new Map<Zombie, LinesMesh>();
  private spawnCd = CONFIG.zombieWaveIntervalNightSec;
  private debug = false;

  constructor(
    private readonly scene: Scene,
    private readonly registry: CombatRegistry,
    private readonly threat: ThreatSystem,
    private readonly state: MatchState,
  ) {}

  setDebug(on: boolean): void {
    this.debug = on;
    if (!on) {
      for (const line of this.debugLines.values()) line.setEnabled(false);
    }
  }
  get debugOn(): boolean {
    return this.debug;
  }
  get count(): number {
    return this.zombies.length;
  }

  update(dt: number): void {
    const isNight =
      this.state.phase === GamePhase.Night || this.state.apocalypse;

    if (isNight) {
      this.spawnCd -= dt;
      if (this.spawnCd <= 0) {
        this.spawnCd = CONFIG.zombieWaveIntervalNightSec;
        this.spawnWave();
      }
    }

    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];
      this.assignTarget(z);
      z.update(dt);
      this.updateDebugLine(z);
      if (!z.alive) {
        this.registry.remove(z);
        const line = this.debugLines.get(z);
        if (line) {
          line.dispose();
          this.debugLines.delete(z);
        }
        z.dispose();
        this.zombies.splice(i, 1);
      }
    }
  }

  private spawnWave(): void {
    const count = Math.max(
      1,
      Math.round(CONFIG.zombiesPerWaveBase * this.state.zombieDifficulty),
    );
    const L = CONFIG.laneLength;
    for (let i = 0; i < count; i++) {
      // Scatter along the lane (away from the very ends).
      const z = 10 + Math.random() * (L - 20);
      const x = (Math.random() - 0.5) * (CONFIG.laneWidth - 2);
      const zombie = new Zombie(this.scene, new Vector3(x, 1.2, z), CONFIG.zombieHp);
      this.zombies.push(zombie);
      this.registry.add(zombie);
    }
  }

  /** Choose the best aggro target: highest threat (minus a distance penalty) in scan range. */
  private assignTarget(z: Zombie): void {
    let best: Combatant | null = null;
    let bestScore = -Infinity;
    const range = CONFIG.zombieAggroScanRange;

    for (const c of this.registry.all()) {
      if (c === z || !c.alive || c.faction === "world") continue; // ignore self + other zombies
      const dx = c.position.x - z.position.x;
      const dz = c.position.z - z.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > range) continue;
      const score =
        this.threat.threatOf(c, this.state) - dist * CONFIG.threatDistanceWeight;
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }

    // Nothing nearby — advance on the nearest enemy structure.
    if (!best) {
      best = this.registry.nearestEnemy(
        "world",
        z.position,
        Number.POSITIVE_INFINITY,
        ["tower", "base"],
      );
    }

    if (best !== z.target) {
      const prevKind = z.target?.kind ?? "none";
      const nextKind = best?.kind ?? "none";
      if (prevKind !== nextKind) {
        console.log(`[aggro] zombie target ${prevKind} -> ${nextKind}`);
      }
      z.target = best;
    }
  }

  private updateDebugLine(z: Zombie): void {
    if (!this.debug || !z.target) {
      this.debugLines.get(z)?.setEnabled(false);
      return;
    }
    const tp = z.target.position;
    const points = [
      new Vector3(z.position.x, z.position.y, z.position.z),
      new Vector3(tp.x, tp.y, tp.z),
    ];
    const existing = this.debugLines.get(z);
    if (existing) {
      const updated = MeshBuilder.CreateLines(
        "aggro",
        { points, instance: existing },
        this.scene,
      );
      updated.setEnabled(true);
    } else {
      const line = MeshBuilder.CreateLines(
        "aggro",
        { points, updatable: true },
        this.scene,
      );
      line.color = new Color3(1, 0.2, 0.2);
      line.isPickable = false;
      this.debugLines.set(z, line);
    }
  }
}
