import {
    Scene,
    MeshBuilder,
    StandardMaterial,
    Vector3,
    TransformNode
} from "@babylonjs/core";
import { MapData, CellType } from "./map_generator";

export interface ChunkMaterials {
    wall: StandardMaterial;
    floor: StandardMaterial;
}

class WorldChunk {
    public readonly id: string;
    private readonly chunkX: number;
    private readonly chunkZ: number;
    private readonly meshes: TransformNode[] = [];
    private readonly scene: Scene;
    private readonly materials: ChunkMaterials;

    constructor(
        id: string,
        chunkX: number,
        chunkZ: number,
        scene: Scene,
        mapData: MapData,
        materials: ChunkMaterials
    ) {
        this.id = id;
        this.chunkX = chunkX;
        this.chunkZ = chunkZ;
        this.scene = scene;
        this.materials = materials;

        this.generate(mapData);
    }

    private generate(mapData: MapData): void {
        const startX = this.chunkX * 16; // Assuming 16x16 chunks
        const startZ = this.chunkZ * 16;

        for (let cz = 0; cz < 16; cz++) {
            for (let cx = 0; cx < 16; cx++) {
                const gx = startX + cx;
                const gz = startZ + cz;

                // Check if within map bounds
                if (gx < 0 || gx >= mapData.width || gz < 0 || gz >= mapData.height) {
                    continue;
                }

                const type = mapData.grid[gz][gx];
                const worldX = gx * mapData.cellSize;
                const worldZ = gz * mapData.cellSize;

                if (type === CellType.EMPTY) {
                    // Floor
                    this.createFloor(worldX, worldZ, mapData.cellSize);
                } else if (type === CellType.WALL) {
                    // Wall - for simplicity we use a cube per wall cell
                    // A more optimized version would merge these
                    this.createWall(worldX, worldZ, mapData.cellSize);
                }
            }
        }
    }

    private createFloor(x: number, z: number, size: number): void {
        const floor = MeshBuilder.CreatePlane("floor", { width: size, height: size }, this.scene);
        floor.position.set(x + size / 2, 0, z + size / 2);
        floor.rotation.x = Math.PI / 2;
        floor.material = this.materials.floor;
        floor.checkCollisions = true;
        this.meshes.push(floor);
    }

    private createWall(x: number, z: number, size: number): void {
        // Use a box for walls to make them continuous and "thick"
        const wall = MeshBuilder.CreateBox("wall", { width: size, height: 4, depth: size }, this.scene);
        wall.position.set(x + size / 2, 2, z + size / 2);
        wall.material = this.materials.wall;
        wall.checkCollisions = true;
        this.meshes.push(wall);
    }

    public dispose(): void {
        for (const mesh of this.meshes) {
            mesh.dispose();
        }
        this.meshes.length = 0;
    }
}

export class ChunkManager {
    private readonly scene: Scene;
    private readonly mapData: MapData;
    private readonly materials: ChunkMaterials;
    private readonly chunks: Map<string, WorldChunk> = new Map();
    private readonly chunkSize = 16;
    private readonly renderDistance = 2;

    constructor(scene: Scene, mapData: MapData, materials: ChunkMaterials) {
        this.scene = scene;
        this.mapData = mapData;
        this.materials = materials;
    }

    public update(playerPosition: Vector3): void {
        const playerChunkX = Math.floor((playerPosition.x / this.mapData.cellSize) / this.chunkSize);
        const playerChunkZ = Math.floor((playerPosition.z / this.mapData.cellSize) / this.chunkSize);

        // 1. Spawn new chunks in range
        for (let cz = -this.renderDistance; cz <= this.renderDistance; cz++) {
            for (let cx = -this.renderDistance; cx <= this.renderDistance; cx++) {
                const targetX = playerChunkX + cx;
                const targetZ = playerChunkZ + cz;
                const id = `${targetX}_${targetZ}`;

                if (!this.chunks.has(id)) {
                    // Check if within map bounds before spawning
                    const minX = targetX * this.chunkSize;
                    const minZ = targetZ * this.chunkSize;
                    if (minX >= 0 && minX < this.mapData.width && minZ >= 0 && minZ < this.mapData.height) {
                        this.chunks.set(id, new WorldChunk(id, targetX, targetZ, this.scene, this.mapData, this.materials));
                    }
                }
            }
        }

        // 2. Dispose distant chunks
        for (const [id, chunk] of this.chunks.entries()) {
            const [cx, cz] = id.split('_').map(Number);
            const dist = Math.max(Math.abs(cx - playerChunkX), Math.abs(cz - playerChunkZ));

            if (dist > this.renderDistance + 1) {
                chunk.dispose();
                this.chunks.delete(id);
            }
        }
    }
}
