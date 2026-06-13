import { Scene, Vector3 } from "@babylonjs/core";
import { Ghost } from "./ghost";
import { MapData } from "./map_generator";

export class GhostManager {
    private scene: Scene;
    private mapData: MapData;
    private ghosts: Ghost[] = [];
    private lastSpawnTime: number = 0;
    private spawnInterval: number = 5000; // ms (5 seconds)

    constructor(scene: Scene, mapData: MapData) {
        this.scene = scene;
        this.mapData = mapData;
    }

    public update(deltaTime: number, currentTime: number): void {
        // 1. Update existing ghosts
        for (let i = this.ghosts.length - 1; i >= 0; i--) {
            const ghost = this.ghosts[i];
            ghost.update(deltaTime);

            if (ghost.health <= 0) {
                ghost.mesh.dispose();
                this.ghosts.splice(i, 1);
            }
        }

        // 2. Handle Spawning
        if (currentTime - this.lastSpawnTime > this.spawnInterval) {
            this.trySpawnGhost();
            this.lastSpawnTime = currentTime;
        }
    }

    private trySpawnGhost(): void {
        const emptyCells: [number, number][] = [];
        for (let y = 0; y < this.mapData.height; y++) {
            for (let x = 0; x < this.mapData.width; x++) {
                if (this.mapData.grid[y][x] === 0) { // CellType.EMPTY is 0
                    emptyCells.push([x, y]);
                }
            }
        }

        if (emptyCells.length === 0) return;

        // Pick a random empty cell
        const randomIndex = Math.floor(Math.random() * emptyCells.length);
        const [rx, ry] = emptyCells[randomIndex];

        // Convert to world coordinates
        const spawnX = rx * this.mapData.cellSize + this.mapData.cellSize / 2;
        const spawnZ = ry * this.mapData.cellSize + this.mapData.cellSize / 2;
        const spawnPos = new Vector3(spawnX, 1, spawnZ);

        // Create ghost
        const ghost = new Ghost(this.scene);
        ghost.setBasePosition(spawnPos);
        this.ghosts.push(ghost);
    }

    public getGhosts(): Ghost[] {
        return this.ghosts;
    }
}
