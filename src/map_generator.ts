export enum CellType {
    EMPTY = 0,
    WALL = 1,
}

export interface MapData {
    grid: CellType[][];
    width: number;
    height: number;
    cellSize: number;
}

export class MapGenerator {
    private width: number;
    private height: number;
    private cellSize: number;
    private grid: CellType[][];

    constructor(width: number, height: number, cellSize: number = 2) {
        this.width = width; // in cells
        this.height = height; // in cells
        this.cellSize = cellSize;
        this.grid = this.createInitialGrid();
    }

    private createInitialGrid(): CellType[][] {
        const grid: CellType[][] = [];
        for (let y = 0; y < this.height; y++) {
            const row: CellType[] = [];
            for (let x = 0; x < this.width; x++) {
                // Random initial state (45% walls)
                row.push(Math.random() < 0.45 ? CellType.WALL : CellType.EMPTY);
            }
            grid.push(row);
        }
        return grid;
    }

    public generate(iterations: number = 5): MapData {
        for (let i = 0; i < iterations; i++) {
            this.applyCellularAutomata();
        }
        this.ensureConnectivity();
        return {
            grid: this.grid,
            width: this.width,
            height: this.height,
            cellSize: this.cellSize
        };
    }

    private applyCellularAutomata(): void {
        const newGrid: CellType[][] = [];
        for (let y = 0; y < this.height; y++) {
            const row: CellType[] = [];
            for (let x = 0; x < this.width; x++) {
                const neighbors = this.countWallNeighbors(x, y);
                if (neighbors > 4) {
                    row.push(CellType.WALL);
                } else if (neighbors < 4) {
                    row.push(CellType.EMPTY);
                } else {
                    row.push(this.grid[y][x]);
                }
            }
            newGrid.push(row);
        }
        this.grid = newGrid;
    }

    private countWallNeighbors(x: number, y: number): number {
        let wallCount = 0;
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                if (dx === 0 && dy === 0) continue;

                const nx = x + dx;
                const ny = y + dy;

                // Treat out-of-bounds as walls to ensure enclosed map
                if (nx < 0 || nx >= this.width || ny < 0 || ny >= this.height) {
                    wallCount++;
                } else if (this.grid[ny][nx] === CellType.WALL) {
                    wallCount++;
                }
            }
        }
        return wallCount;
    }

    private ensureConnectivity(): void {
        // 1. Find all empty cells
        const emptyCells: [number, number][] = [];
        for (let y = 0; y < this.height; y++) {
            for (let x = 0; x < this.width; x++) {
                if (this.grid[y][x] === CellType.EMPTY) {
                    emptyCells.push([x, y]);
                }
            }
        }

        if (emptyCells.length === 0) return;

        // 2. Flood fill from the first empty cell to find the largest component
        const visited = new Set<string>();
        const queue: [number, number][] = [emptyCells[0]];
        visited.add(`${emptyCells[0][0]},${emptyCells[0][1]}`);

        let head = 0;
        while (head < queue.length) {
            const [cx, cy] = queue[head++];
            const neighbors: [number, number][] = [
                [cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]
            ];

            for (const [nx, ny] of neighbors) {
                if (nx >= 0 && nx < this.width && ny >= 0 && ny < this.height &&
                    this.grid[ny][nx] === CellType.EMPTY && !visited.has(`${nx},${ny}`)) {
                    visited.add(`${nx},${ny}`);
                    queue.push([nx, ny]);
                }
            }
        }

        // 3. Any empty cell not visited is an isolated pocket - turn it into a wall
        for (let y = 0; y < this.height; y++) {
            for (let x = 0; x < this.width; x++) {
                if (this.grid[y][x] === CellType.EMPTY && !visited.has(`${x},${y}`)) {
                    this.grid[y][x] = CellType.WALL;
                }
            }
        }
    }

    public getCell(x: number, y: number): CellType {
        if (x < 0 || x >= this.width || y < 0 || y >= this.height) {
            return CellType.WALL;
        }
        return this.grid[y][x];
    }
}
