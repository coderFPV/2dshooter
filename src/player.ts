import { Scene, MeshBuilder, Vector3, Color3, StandardMaterial, AbstractMesh, Camera } from "@babylonjs/core";

export class Player {
    public mesh: AbstractMesh;
    private keys: { [key: string]: boolean } = {};

    constructor(scene: Scene) {
        // Represent player as a dark silhouette capsule
        this.mesh = MeshBuilder.CreateCapsule("player", { height: 2, radius: 0.5 }, scene);
        this.mesh.position.y = 1;
        this.mesh.checkCollisions = true;

        const mat = new StandardMaterial("playerMat", scene);
        mat.diffuseColor = new Color3(0, 0, 0); // Pitch black
        this.mesh.material = mat;

        // Input Listeners
        window.addEventListener("keydown", (e) => this.keys[e.code] = true);
        window.addEventListener("keyup", (e) => this.keys[e.code] = false);
    }

    public update(camera: Camera) {
        const speed = 0.15;

        // Get movement direction relative to camera orientation
        const forward = camera.getDirection(Vector3.Forward());
        const right = camera.getDirection(Vector3.Right());

        // Keep Y-axis constant so player doesn't fly or sink
        forward.y = 0;
        right.y = 0;
        forward.normalize();
        right.normalize();

        // WASD: Standard FPS Movement (Strafing)
        if (this.keys["KeyW"]) {
            this.mesh.moveWithCollisions(forward.scale(speed));
        }
        if (this.keys["KeyS"]) {
            this.mesh.moveWithCollisions(forward.scale(-speed));
        }
        if (this.keys["KeyA"]) {
            this.mesh.moveWithCollisions(right.scale(-speed));
        }
        if (this.keys["KeyD"]) {
            this.mesh.moveWithCollisions(right.scale(speed));
        }

        // Sync player mesh rotation with camera yaw for visual consistency
        this.mesh.rotation.y = camera.rotation.y;
    }
}
