import {
    Engine,
    Scene,
    Vector3,
    HemisphericLight,
    MeshBuilder,
    StandardMaterial,
    Color3,
    DynamicTexture,
    ArcRotateCamera,
    FreeCamera
} from "@babylonjs/core";
import { Player } from "./player";
import { ShootingSystem } from "./shooting";
import { MapGenerator } from "./map_generator";
import { ChunkManager } from "./world_generator";

export function createScene(engine: Engine): Scene {
    const scene = new Scene(engine);
    scene.collisionsEnabled = true;

    // Horror Atmosphere
    scene.clearColor = new Color3(0.05, 0.05, 0.05);
    scene.fogMode = 1; // EXP
    scene.fogColor = new Color3(0, 0, 0);
    scene.fogDensity = 0.1;

    // Lighting
    const light = new HemisphericLight("light", new Vector3(0, 1, 0), scene, 0.8);
    const ambientLight = new HemisphericLight("ambient", new Vector3(0, 1, 0), scene, 0.2);

    // --- WORLD BUILDING (Procedural) ---

    // Procedural Sketch Texture
    const sketchTexture = createSketchTexture(scene);
    const wallMat = new StandardMaterial("wallMat", scene);
    wallMat.diffuseTexture = sketchTexture;
    wallMat.specularColor = new Color3(0, 0, 0);

    const floorMat = new StandardMaterial("floorMat", scene);
    floorMat.diffuseTexture = sketchTexture;
    floorMat.specularColor = new Color3(0, 0, 0);

    // Generate Map
    const mapWidth = 200; // in cells
    const mapHeight = 200; // in cells
    const cellSize = 2;
    const mapGenerator = new MapGenerator(mapWidth, mapHeight, cellSize);
    const mapData = mapGenerator.generate();

    // Initialize Chunk Manager
    const chunkManager = new ChunkManager(scene, mapData, {
        wall: wallMat,
        floor: floorMat
    });

    // --- PLAYER & CAMERA ---

    const player = new Player(scene);

    // First-person Camera (FreeCamera)
    const camera = new FreeCamera("camera", Vector3.Zero(), scene);
    camera.attachControl(engine.getRenderingCanvas(), true);

    // Enable collision for the camera to prevent clipping through walls
    camera.checkCollisions = true;

    // --- ENEMY ---

    const enemy = MeshBuilder.CreateBox("enemy", { size: 2 }, scene);
    enemy.position = new Vector3(0, 1, -30); // Down the corridor
    const enemyMat = new StandardMaterial("enemyMat", scene);
    enemyMat.diffuseColor = new Color3(0, 0, 0); // Black silhouette
    enemy.material = enemyMat;

    // --- SYSTEMS ---

    const shooting = new ShootingSystem(scene, camera);

    // Game Loop: Update player and follow with camera
    scene.onBeforeRenderObservable.add(() => {
        player.update(camera);
        // Attach camera to player's head (approx y=1.6)
        camera.position = player.mesh.position.add(new Vector3(0, 1.6, 0));

        // Update chunk manager
        chunkManager.update(player.mesh.position);
    });

    return scene;
}

function addCrossWalls(scene: Scene, material: StandardMaterial, length: number): void {
    const segmentLength = 20;
    for (let z = -length / 2 + segmentLength; z < length / 2; z += segmentLength) {
        const crossWall = MeshBuilder.CreatePlane("crossWall", { width: 10, height: 10 }, scene);
        crossWall.rotation.y = 0;
        crossWall.position.x = 0;
        crossWall.position.y = 5;
        crossWall.position.z = z;
        crossWall.material = material;
        crossWall.checkCollisions = true;
    }
}

function createSketchTexture(scene: Scene): DynamicTexture {
    const width = 512;
    const height = 512;
    const dynamicTexture = new DynamicTexture("sketchTex", { width, height }, scene);
    const ctx = dynamicTexture.getContext();

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = "#111111";
    ctx.lineWidth = 2;

    for (let i = 0; i < 500; i++) {
        ctx.beginPath();
        const x = Math.random() * width;
        const y = Math.random() * height;
        ctx.moveTo(x, y);
        ctx.lineTo(x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 30);
        ctx.stroke();
    }

    for (let i = 0; i < 10; i++) {
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(Math.random() * width, 0);
        ctx.bezierCurveTo(
            Math.random() * width, height / 3,
            Math.random() * width, (height / 3) * 2,
            Math.random() * width, height
        );
        ctx.stroke();
    }

    dynamicTexture.update();
    return dynamicTexture;
}
