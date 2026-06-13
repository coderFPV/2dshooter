import { Scene, Camera } from "@babylonjs/core";
import { WeaponSystem } from "./weapon_system";

/** Shape of the metadata we attach to damageable meshes (structures, minions, zombies, ghosts). */
interface HitMetadata {
  type?: string;
  team?: string;
  instance?: {
    takeDamage?: (amount: number) => void;
    alive?: boolean;
  };
}

export class ShootingSystem {
  constructor(
    private scene: Scene,
    private camera: Camera,
    private weapon: WeaponSystem,
    /** The shooter's team — anything NOT on this team is a valid target. */
    private friendlyTeam: string = "A",
    private bulletDamage: number = 50,
    /** Optional: called on each successful shot (used to add aggro threat). */
    private onFire?: () => void,
  ) {
    // Left-click (button 0) fires, but only while the pointer is locked.
    this.scene.onPointerDown = (evt) => {
      if (
        evt.button === 0 &&
        document.pointerLockElement === this.scene.getEngine().getRenderingCanvas()
      ) {
        this.attemptShoot();
      }
    };
  }

  private attemptShoot() {
    const currentTime = performance.now();
    if (this.weapon.canFire(currentTime)) {
      this.weapon.fire();
      this.shoot();
      this.onFire?.();
    } else if (this.weapon.getAmmo() === 0) {
      console.log("Out of ammo! (press R to reload)");
    }
  }

  private shoot() {
    // Hitscan: cast a ray from the camera center forward.
    const ray = this.camera.getForwardRay(100);
    if (!ray) return;

    const hit = this.scene.pickWithRay(ray);
    if (!hit || !hit.hit || !hit.pickedMesh) return;

    const meta = hit.pickedMesh.metadata as HitMetadata | undefined;
    const inst = meta?.instance;
    if (!inst?.takeDamage) {
      // Hit static geometry (wall/ground) — nothing to damage.
      return;
    }

    // Ghosts/zombies carry no team — treat them as the hostile 'world' faction.
    const targetTeam = meta?.team ?? "world";
    if (targetTeam !== this.friendlyTeam && inst.alive !== false) {
      inst.takeDamage(this.bulletDamage);
    }
  }
}
