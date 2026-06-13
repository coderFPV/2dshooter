import { Scene, MeshBuilder, Vector3, Color3, StandardMaterial, AbstractMesh } from "@babylonjs/core";

export class Ghost {
    public mesh: AbstractMesh;
    public health: number = 1;
    private basePosition: Vector3 = Vector3.Zero();
    private movementOffset: Vector3 = Vector3.Zero();
    private targetOffset: Vector3 = new Vector3(
        (Math.random() - 0.5) * 4,
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 4
    );

    constructor(scene: Scene) {
        // A translucent sphere for a ghostly appearance
        this.mesh = MeshBuilder.CreateSphere("ghost", { diameter: 1.5 }, scene);

        const mat = new StandardMaterial("ghostMat", scene);
        mat.diffuseColor = new Color3(0.8, 0.9, 1.0); // Pale blue-white
        mat.alpha = 0.4; // Translucent
        mat.specularColor = new Color3(0, 0, 0);
        this.mesh.material = mat;

        // Tag for hit detection and provide instance access
        this.mesh.metadata = { type: "enemy", instance: this };
    }

    public setBasePosition(pos: Vector3) {
        this.basePosition = pos;
        this.mesh.position.copyFrom(pos);
    }

    public update(deltaTime: number) {
        // Erratic floating movement using target offsets
        if (Vector3.Distance(this.movementOffset, this.targetOffset) < 0.1) {
            this.targetOffset = new Vector3(
                (Math.random() - 0.5) * 4,
                (Math.random() - 0.5) * 2,
                (Math.random() - 0.5) * 4
            );
        }

        // Smoothly interpolate toward the target offset
        this.movementOffset = Vector3.Lerp(this.movementOffset, this.targetOffset, deltaTime * 0.5);

        // Update mesh position relative to base position
        this.mesh.position.copyFrom(this.basePosition.add(this.movementOffset));
    }

    public takeDamage(amount: number): void {
        this.health -= amount;
    }
}
