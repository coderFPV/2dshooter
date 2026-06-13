import {
  Scene,
  MeshBuilder,
  StandardMaterial,
  Color3,
  Vector3,
  AbstractMesh,
} from "@babylonjs/core";
import { CONFIG } from "./config";
import { Combatant, CombatantKind } from "./combat";

/**
 * A night zombie. Belongs to the hostile 'world' faction (enemy of both teams).
 * Movement is dead-simple: head to the aggro target chosen by ZombieSystem and
 * bite it when in range. Targeting/threat logic lives in ZombieSystem so this
 * class stays a small, testable "body".
 */
export class Zombie implements Combatant {
  readonly kind: CombatantKind = "zombie";
  readonly faction = "world" as const;
  readonly mesh: AbstractMesh;
  private hp: number;
  private attackCd = 0;
  /** Current aggro target, assigned each frame by ZombieSystem. */
  target: Combatant | null = null;

  constructor(scene: Scene, spawn: Vector3, hp: number) {
    this.hp = hp;
    this.mesh = MeshBuilder.CreateSphere("zombie", { diameter: 1.4, segments: 6 }, scene);
    this.mesh.position.copyFrom(spawn);
    const mat = new StandardMaterial("zombieMat", scene);
    mat.diffuseColor = new Color3(0.45, 0.75, 0.4); // sickly green
    mat.emissiveColor = new Color3(0.08, 0.16, 0.05); // faint glow so it reads at night
    mat.specularColor = new Color3(0, 0, 0);
    this.mesh.material = mat;
    // No team -> resolves to the 'world' faction for the player's shooting check.
    this.mesh.metadata = { type: "zombie", instance: this };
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

  update(dt: number): void {
    if (!this.alive) return;
    const target = this.target && this.target.alive ? this.target : null;
    if (!target) return; // ZombieSystem will assign a fallback structure target

    const dx = target.position.x - this.mesh.position.x;
    const dz = target.position.z - this.mesh.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist <= CONFIG.zombieAttackRange) {
      this.attackCd -= dt;
      if (this.attackCd <= 0) {
        this.attackCd = CONFIG.zombieAttackIntervalSec;
        target.takeDamage(CONFIG.zombieDamage);
      }
      return;
    }
    if (dist > 1e-3) {
      const inv = 1 / dist;
      this.mesh.position.x += dx * inv * CONFIG.zombieSpeed * dt;
      this.mesh.position.z += dz * inv * CONFIG.zombieSpeed * dt;
      this.mesh.position.y = 1.2; // hover a touch above the floor
    }
  }
}
