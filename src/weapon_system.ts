import { Scene, MeshBuilder, Vector3, Color3, StandardMaterial, TransformNode, Animation } from "@babylonjs/core";

export class WeaponSystem {
    public root: TransformNode;
    private gunMesh: any; // Using any to avoid complex typing for composite mesh if needed
    private ammo: number = 10;
    private maxAmmo: number = 10;
    private lastFireTime: number = 0;
    private fireCooldown: number = 250; // ms

    constructor(private scene: Scene, private camera: any) {
        // Create a root node attached to the camera for the weapon view model
        this.root = new TransformNode("weaponRoot", this.scene);
        this.root.parent = this.camera;

        // Position the gun in the bottom right of the screen (viewmodel position)
        this.root.position.set(0.4, -0.5, 1.2);
        this.root.rotation.x = 0.1;

        this.createProceduralGun();
    }

    private createProceduralGun() {
        // A simple barrel made of a cylinder
        const barrel = MeshBuilder.CreateCylinder("barrel", { diameter: 0.15, height: 0.8 }, this.scene);
        barrel.rotation.x = Math.PI / 2; // Align with Z axis
        barrel.parent = this.root;

        const barrelMat = new StandardMaterial("barrelMat", this.scene);
        barrelMat.diffuseColor = new Color3(0.1, 0.1, 0.1);
        barrelMat.specularColor = new Color3(0.5, 0.5, 0.5);
        barrel.material = barrelMat;

        // A body for the gun made of a box
        const body = MeshBuilder.CreateBox("body", { width: 0.2, height: 0.3, depth: 0.4 }, this.scene);
        body.position.z = -0.3;
        body.parent = this.root;

        const bodyMat = new StandardMaterial("bodyMat", this.scene);
        bodyMat.diffuseColor = new Color3(0.2, 0.2, 0.2);
        bodyMat.specularColor = new Color3(0.2, 0.2, 0.2);
        body.material = bodyMat;
    }

    public getAmmo(): number {
        return this.ammo;
    }

    public canFire(currentTime: number): boolean {
        if (this.ammo <= 0) return false;
        if (currentTime - this.lastFireTime < this.fireCooldown) return false;
        return true;
    }

    public fire(): void {
        this.ammo--;
        this.lastFireTime = performance.now();
        this.applyRecoil();
    }

    private applyRecoil() {
        // Create a simple recoil animation on the root node
        const recoilAnim = new Animation(
            "recoil",
            "rotation.x",
            30,
            Animation.ANIMATIONTYPE_FLOAT,
            Animation.ANIMATIONLOOPMODE_CONSTANT
        );

        const keys = [
            { frame: 0, value: 0 },
            { frame: 2, value: 0.15 }, // Kick up
            { frame: 6, value: 0 }    // Return
        ];
        recoilAnim.setKeys(keys);

        this.root.animations.push(recoilAnim);
        this.scene.beginAnimation(this.root, 0, keys.length - 1, false);
    }

    public reload() {
        // For now, just refill ammo instantly (could add animation later)
        this.ammo = this.maxAmmo;
    }
}
