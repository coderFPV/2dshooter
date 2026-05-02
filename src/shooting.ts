import { Scene, Camera } from "@babylonjs/core";

export class ShootingSystem {
    constructor(private scene: Scene, private camera: Camera) {
        // Listen for mouse click (Left Click is button 0)
        this.scene.onPointerDown = (evt, buttonId) => {
            if (buttonId === 0) {
                this.shoot();
            }
        };
    }

    private shoot() {
        console.log("BANG!");

        // Cast ray from camera center forward
        const ray = this.camera.getForwardRay(100);
        if (!ray) return;

        const hit = this.scene.pickWithRay(ray);

        if (hit.hit && hit.pickedMesh) {
            const target = hit.pickedMesh;

            // Check if we hit the enemy by name
            if (target.name === "enemy") {
                console.log("ENEMY DESTROYED!");
                target.dispose();
            } else {
                console.log("Hit:", target.name);
            }
        }
    }
}
