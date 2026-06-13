import {
    Engine,
    Scene,
    Vector3,
    HemisphericLight,
    MeshBuilder,
    StandardMaterial,
    Color3,
    Color4,
    DynamicTexture,
    ArcRotateCamera,
    FreeCamera
} from "@babylonjs/core";
import { Player } from "./player";
import { ShootingSystem } from "./shooting";
import { MapGenerator } from "./map_generator";
import { ChunkManager } from "./world_generator";
import { GhostManager } from "./ghost_manager";
import { WeaponSystem } from "./weapon_system";

export function createScene(engine: Engine): Scene {
    const scene = new Scene(engine);
    const canvas = engine.getRenderingCanvas()!;
    scene.collisionsEnabled = true;

    // Horror Atmosphere
    scene.clearColor = new Color4(0.05, 0.05, 0.05, 1);
    scene.fogMode = 1; // EXP
    scene.fogColor = new Color3(0, 0, 0);
    scene.fogDensity = 0.1;

    // Lighting
    const light = new HemisphericLight("light", new Vector3(0, 1, 0), scene);
    light.intensity = 0.8;
    const ambientLight = new HemisphericLight("ambient", new Vector3(0, 1, 0), scene);
    ambientLight.intensity = 0.2;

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

    // Initialize Ghost Manager
    const ghostManager = new GhostManager(scene, mapData);

    // --- PLAYER & CAMERA ---

    // Find a random valid position
    let spawnX = 0;
    let spawnZ = 0;
    for (let i = 0; i < 100; i++) { // Try 100 times to find an empty cell
        const rx = Math.floor(Math.random() * mapData.width);
        const rz = Math.floor(Math.random() * mapData.height);
        if (mapData.grid[rz][rx] === 0) { // CellType.EMPTY is 0
            spawnX = rx * cellSize + cellSize / 2;
            spawnZ = rz * cellSize + cellSize / 2;
            break;
        }
    }

    const player = new Player(scene);
    player.mesh.position.set(spawnX, 1, spawnZ);

    // First-person Camera (FreeCamera)
    const camera = new FreeCamera("camera", new Vector3(spawnX, 1.6, spawnZ), scene);
    camera.attachControl(canvas, true);

    // Enable collision for the camera to prevent clipping through walls
    camera.checkCollisions = true;

    // Pointer Lock Handling
    const overlay = (document.getElementById("overlay") as HTMLDivElement | null);

    canvas.onclick = () => {
        if (document.pointerLockElement !== (canvas as unknown as Element)) {
            canvas.requestPointerLock();
        }
    };

    canvas.addEventListener("pointerlockchange", () => {
        if (document.pointerLockElement === (canvas as unknown as Element)) {
            console.log("Pointer locked.");
            overlay?.classList.add("hidden");
        } else {
            console.log("Pointer unlocked.");
            overlay?.classList.remove("hidden");
        }
    });

    // --- WEAPON & COMBAT ---

    const weaponSystem = new WeaponSystem(scene, camera);
    const shooting = new ShootingSystem(scene, camera, weaponSystem);

    // --- SYSTEMS ---

    // Game Loop: Update player and follow with camera
    scene.onBeforeRenderObservable.add(() => {
        const deltaTime = scene.getEngine().getDeltaTime() / 1000; // convert ms to s
        const currentTime = performance.now();

        player.update(camera);
        // Attach camera to player's head (approx y=1.6)
        camera.position = player.mesh.position.add(new Vector3(0, 1.6, 0));

        // Update chunk manager
        chunkManager.update(player.mesh.position);

        // Update ghost manager
        ghostManager.update(deltaTime, currentTime);
    });

    return scene;
}

function createSketchTexture(scene: Scene): DynamicTexture {
    const width = 512;
    const height = 512;
    const dynamicTexture = new DynamicTexture("sketchTex", { width, height }, scene);
    const ctx = dynamicTexture.getContext() as any;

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
