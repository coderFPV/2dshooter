import { Scene, MeshBuilder, Vector3, Color3, StandardMaterial, AbstractMesh, Camera } from "@babylonjs/core";

export class Player {
    public mesh: AbstractMesh;
    private keys: { [key: string]: boolean } = {};

    private verticalVelocity: number = 0;
    private isGrounded: boolean = false;
    private readonly jumpStrength: number = 0.15;
    private readonly gravity: number = 0.008;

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

        // --- Horizontal Movement ---
        let horizontalMovement = Vector3.Zero();

        if (this.keys["KeyW"]) {
            horizontalMovement = horizontalMovement.add(forward.scale(speed));
        }
        if (this.keys["KeyS"]) {
            horizontalMovement = horizontalMovement.add(forward.scale(-speed));
        }
        if (this.keys["KeyA"]) {
            horizontalMovement = horizontalMovement.add(right.scale(-speed));
        }
        if (this.keys["KeyD"]) {
            horizontalMovement = horizontalMovement.add(right.scale(speed));
        }

        // Execute Horizontal Movement with Collisions
        this.mesh.moveWithCollisions(horizontalMovement);

        // --- Vertical Movement (Jumping & Gravity) ---

        // Handle Jump Input
        if (this.keys["Space"] && this.isGrounded) {
            this.verticalVelocity = this.jumpStrength;
            this.isGrounded = false;
        }

        // Apply gravity
        this.verticalVelocity -= this.gravity;

        // Execute Vertical Movement with Collisions
        const verticalMovement = new Vector3(0, this.verticalVelocity, 0);
        const posBeforeVertical = this.mesh.position.clone();
        this.mesh.moveWithCollisions(verticalMovement);

        // --- Grounding & Ceiling Check ---
        if (this.verticalVelocity < 0 && Math.abs(this.mesh.position.y - posBeforeVertical.y) < 0.001) {
            // Hit something while falling -> we are grounded
            this.isGrounded = true;
            this.verticalVelocity = 0;
        } else if (this.verticalVelocity > 0 && Math.abs(this.mesh.position.y - posBeforeVertical.y) < 0.001) {
             // Hit a ceiling while jumping
             this.verticalVelocity = 0;
             this.isGrounded = false;
        } else {
             // Either moving up or falling through air
             this.isGrounded = false;
        }

        // Sync player mesh rotation with camera yaw for visual consistency.
        // (Base `Camera` has no `rotation`; FreeCamera does — read it defensively.)
        const cam = camera as unknown as { rotation?: { y: number } };
        if (cam.rotation) this.mesh.rotation.y = cam.rotation.y;
    }
}
