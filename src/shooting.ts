import { Scene, Camera } from "@babylonjs/core";
import { WeaponSystem } from "./weapon_system";

export class ShootingSystem {
    constructor(private scene: Scene, private camera: Camera, private weapon: WeaponSystem) {
        // Listen for mouse click (Left Click is button 0), but only shoot when pointer is locked
        // (pointer lock is handled by scene.ts on first click)
        this.scene.onPointerDown = (evt, buttonId) => {
            if (buttonId === 0 && document.pointerLockElement === this.scene.getEngine().getRenderingCanvas()) {
                this.attemptShoot();
            }
        };
    }

    private attemptShoot() {
        const currentTime = performance.now();
        if (this.weapon.canFire(currentTime)) {
            this.weapon.fire();
            this.shoot();
        } else if (this.weapon.getAmmo() === 0) {
            console.log("Out of ammo!");
        }
    }

    private shoot() {
        console.log("BANG!");

        // Cast ray from camera center forward
        const ray = this.camera.getForwardRay(100);
        if (!ray) return;

        const hit = this.scene.pickWithRay(ray);

        if (hit.hit && hit.pickedMesh) {
            const target = hit.pickedMesh;

            // Check if we hit an enemy using metadata
            if (target.metadata?.type === "enemy") {
                console.log("Hit enemy!");

                // If the mesh has a takeDamage method on its owner/instance, call it.
                const targetInstance = target.metadata?.instance;
                if (targetInstance && typeof targetInstance.takeDamage === "function") {
                    targetInstance.takeDamage(1);
                } else {
                    // Fallback for simple meshes without an instance attached
                    console.log("Enemy hit (no instance found, destroying)");
                    target.dispose();
                }
            } else {
                console.log("Hit:", target.name);
            }
        }
    }
}
