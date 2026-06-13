import {
  Scene,
  MeshBuilder,
  StandardMaterial,
  Color3,
  Vector3,
  AbstractMesh,
} from "@babylonjs/core";
import { CONFIG } from "./config";
import { Combatant, CombatantKind, CombatRegistry } from "./combat";
import { ArenaLayout } from "./arena";
import { GamePhase, MatchState, Team } from "./match_state";

const TEAM_COLOR: Record<Team, Color3> = {
  [Team.A]: new Color3(0.4, 0.7, 1.0),
  [Team.B]: new Color3(1.0, 0.55, 0.5),
};

/** A single lane minion: walks the lane toward the enemy base, stops to fight enemies in range. */
class Minion implements Combatant {
  readonly kind: CombatantKind = "minion";
  readonly mesh: AbstractMesh;
  private hp: number = CONFIG.minionHp;
  private attackCd = 0;
  private wpIndex = 0;

  constructor(
    scene: Scene,
    readonly faction: Team,
    spawn: Vector3,
    private readonly path: Vector3[],
  ) {
    this.mesh = MeshBuilder.CreateCapsule(
      `minion_${faction}`,
      { height: 1.6, radius: 0.45 },
      scene,
    );
    this.mesh.position.copyFrom(spawn);
    const mat = new StandardMaterial("minionMat", scene);
    mat.diffuseColor = TEAM_COLOR[faction];
    mat.specularColor = new Color3(0, 0, 0);
    this.mesh.material = mat;
    this.mesh.metadata = { type: "minion", team: faction, instance: this };
  }

  get alive(): boolean {
    return this.hp > 0;
  }
  get position(): Vector3 {
    return this.mesh.position;
  }
  takeDamage(amount: number): void {
    this.hp = Math.max(0, this.hp - amount);
  }
  dispose(): void {
    this.mesh.dispose();
  }

  update(dt: number, registry: CombatRegistry): void {
    if (!this.alive) return;

    // Engage the nearest enemy in aggro range; otherwise advance down the lane.
    const target = registry.nearestEnemy(
      this.faction,
      this.position,
      CONFIG.minionAggroRange,
    );
    if (target) {
      const d = Vector3.Distance(this.position, target.position as Vector3);
      if (d <= CONFIG.minionAttackRange) {
        this.attackCd -= dt;
        if (this.attackCd <= 0) {
          this.attackCd = CONFIG.minionAttackIntervalSec;
          target.takeDamage(CONFIG.minionDamage);
        }
        return; // stand and fight
      }
      this.moveToward(target.position as Vector3, dt);
      return;
    }

    // No enemy nearby: march toward the enemy base via waypoints.
    const wp = this.path[Math.min(this.wpIndex, this.path.length - 1)];
    if (
      Vector3.Distance(this.position, wp) < 1.2 &&
      this.wpIndex < this.path.length - 1
    ) {
      this.wpIndex += 1;
    }
    this.moveToward(wp, dt);
  }

  private moveToward(dest: Vector3, dt: number): void {
    const dir = dest.subtract(this.position);
    dir.y = 0;
    const len = dir.length();
    if (len < 1e-3) return;
    dir.scaleInPlace(1 / len);
    this.mesh.position.addInPlace(dir.scale(CONFIG.minionSpeed * dt));
    this.mesh.position.y = 1;
  }
}

/**
 * LaneSpawner + MinionSystem: spawns minion waves for both teams during the DAY
 * and updates/culls every living minion each frame.
 */
export class MinionSystem {
  private readonly minions: Minion[] = [];
  private spawnCd: number = CONFIG.minionWaveIntervalSec;

  constructor(
    private readonly scene: Scene,
    private readonly layout: ArenaLayout,
    private readonly registry: CombatRegistry,
    private readonly state: MatchState,
  ) {}

  update(dt: number): void {
    // Waves spawn only during the DAY (Phase 1 rule). Existing minions keep
    // fighting into the night.
    if (this.state.phase === GamePhase.Day) {
      this.spawnCd -= dt;
      if (this.spawnCd <= 0) {
        this.spawnCd = CONFIG.minionWaveIntervalSec;
        this.spawnWave(Team.A);
        this.spawnWave(Team.B);
      }
    }

    for (let i = this.minions.length - 1; i >= 0; i--) {
      const m = this.minions[i];
      m.update(dt, this.registry);
      if (!m.alive) {
        this.registry.remove(m);
        m.dispose();
        this.minions.splice(i, 1);
      }
    }
  }

  /** Spawn one wave for `team`. Also used to seed the lane at match start. */
  spawnWave(team: Team): void {
    const base = this.layout.basePos[team];
    const path = this.layout.waypoints[team];
    const forwardZ = team === Team.A ? 4 : -4; // step out of the base toward the lane
    for (let i = 0; i < CONFIG.minionsPerWave; i++) {
      const offsetX = (i - (CONFIG.minionsPerWave - 1) / 2) * 1.2;
      const spawn = new Vector3(base.x + offsetX, 1, base.z + forwardZ);
      const m = new Minion(
        this.scene,
        team,
        spawn,
        path.map((p) => p.clone()),
      );
      this.minions.push(m);
      this.registry.add(m);
    }
  }

  get count(): number {
    return this.minions.length;
  }
}
