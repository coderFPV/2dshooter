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
import { MatchState, Team } from "./match_state";

const TEAM_COLOR: Record<Team, Color3> = {
  [Team.A]: new Color3(0.2, 0.5, 1.0), // blue
  [Team.B]: new Color3(1.0, 0.35, 0.3), // red
};

/** A team base. HP lives in MatchState (single source of truth for HUD + win check). */
export class Base implements Combatant {
  readonly kind: CombatantKind = "base";
  readonly mesh: AbstractMesh;

  constructor(
    scene: Scene,
    readonly faction: Team,
    pos: Vector3,
    private readonly state: MatchState,
  ) {
    this.mesh = MeshBuilder.CreateBox(
      `base_${faction}`,
      { width: 6, height: 5, depth: 6 },
      scene,
    );
    this.mesh.position.copyFrom(pos);
    const mat = new StandardMaterial(`baseMat_${faction}`, scene);
    mat.diffuseColor = TEAM_COLOR[faction];
    mat.specularColor = new Color3(0, 0, 0);
    this.mesh.material = mat;
    this.mesh.checkCollisions = true;
    this.mesh.metadata = { type: "base", team: faction, instance: this };
  }

  get alive(): boolean {
    return this.state.baseHp[this.faction] > 0;
  }
  get position(): Vector3 {
    return this.mesh.position;
  }
  takeDamage(amount: number): void {
    this.state.baseHp[this.faction] = Math.max(
      0,
      this.state.baseHp[this.faction] - amount,
    );
  }
}

/** A team tower: auto-fires at the nearest enemy in range. HP lives in MatchState. */
export class Tower implements Combatant {
  readonly kind: CombatantKind = "tower";
  readonly mesh: AbstractMesh;
  private cooldown = 0;
  private disabledVisual = false;

  constructor(
    scene: Scene,
    readonly faction: Team,
    pos: Vector3,
    private readonly state: MatchState,
  ) {
    this.mesh = MeshBuilder.CreateCylinder(
      `tower_${faction}`,
      { diameter: 2.4, height: 8 },
      scene,
    );
    this.mesh.position.set(pos.x, 4, pos.z);
    const mat = new StandardMaterial(`towerMat_${faction}`, scene);
    mat.diffuseColor = TEAM_COLOR[faction].scale(0.8);
    mat.specularColor = new Color3(0, 0, 0);
    this.mesh.material = mat;
    this.mesh.checkCollisions = true;
    this.mesh.metadata = { type: "tower", team: faction, instance: this };
  }

  get alive(): boolean {
    return this.state.towerHp[this.faction] > 0;
  }
  get position(): Vector3 {
    return this.mesh.position;
  }
  takeDamage(amount: number): void {
    this.state.towerHp[this.faction] = Math.max(
      0,
      this.state.towerHp[this.faction] - amount,
    );
  }

  /** Fire at the nearest enemy unit in range. Returns the target shot (for FX/debug), else null. */
  update(dt: number, registry: CombatRegistry): Combatant | null {
    if (!this.alive) {
      if (!this.disabledVisual) {
        this.disabledVisual = true;
        this.mesh.setEnabled(false); // visually destroyed
      }
      return null;
    }
    this.cooldown -= dt;
    if (this.cooldown > 0) return null;

    const target = registry.nearestEnemy(
      this.faction,
      this.position,
      CONFIG.towerRange,
      ["minion", "zombie", "player"],
    );
    if (!target) return null;

    this.cooldown = CONFIG.towerAttackIntervalSec;
    target.takeDamage(CONFIG.towerDamage);
    return target;
  }
}
