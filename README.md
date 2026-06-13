# 2D Horror Shooter Prototype

A procedurally generated first-person horror shooter built with **TypeScript** and **Babylon.js**. This project focuses on creating an atmospheric, infinite-feeling environment using chunk-based optimization.

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (Latest LTS recommended)
- npm or yarn

### Installation & Running
1. Clone the repository.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
4. Open your browser to the URL provided by Vite (usually `http://localhost:5173`).

## 🛠 Tech Stack
- **Engine**: [Babylon.js](https://www.babylonjs.com/)
- **Language**: TypeScript
- **Bundler**: [Vite](https://vitejs.dev/)
- **Test Runner**: [Vitest](https://vitest.dev/)

## 🏗 Architecture & Core Systems

The game engine uses a tiered architecture to handle procedural generation and performance at scale. This allows for a massive, organic world that is only ever rendered in the immediate vicinity of the player.

### 1. Logical Layer (`src/map_generator.ts`) — "The Brain"
Before anything is drawn, the system generates a mathematical representation of the world.
- **The Grid**: A purely logical 2D array (grid) representing `CellType` (EMPTY or WALL). This layer has no knowledge of rendering, physics, or lighting—it only knows the topology of the world.
- **Algorithm**: Uses **Cellular Automata** (Survival Rule: $\ge$ 5 neighbors) to transform random noise into organic, cave-like tunnel structures.
- **Connectivity Check**: A post-processing step using a **Flood Fill** algorithm ensures that all "empty" space is part of one single traversable area, preventing the player from ever being trapped in isolated pockets.

### 2. Structural Layer (`src/world_generator.ts`) — "The Builder"
This layer translates mathematical logic into physical reality within the Babylon.js engine.
- **Chunking System**: To avoid rendering a massive grid at once, the world is subdivided into $16 \times 16$ cell segments called **Chunks**.
- **Mesh Construction**: Each `WorldChunk` reads its assigned slice of the logical map and generates optimized BabylonJS meshes (planes for floors, boxes for walls). This ensures the environment is continuous and physically present.

### 3. Management Layer (`src/world_generator.ts`) — "The Optimizer"
Managed by the `ChunkManager`, this layer handles the lifecycle of the physical world to ensure high performance.
- **Proximity Spawning**: The manager monitors the player's position in real-time. As the player approaches new areas, it instantiates chunks just ahead of them.
- **Automatic Culling/Cleanup**: To prevent memory bloat and excessive draw calls, any chunk that falls outside a specific radius around the player is automatically `.dispose()`d from the scene and removed from memory.

### 4. Integration Layer (`src/scene.ts`) — "The Orchestrator"
The central engine that ties all systems together.
- **Game Loop**: Uses `scene.onBeforeRenderObservable` to synchronize:
    - Player movement and physics.
    - Camera positioning (following the player).
    - Combat/Shooting mechanics.
    - The continuous update cycle of the `ChunkManager`.

## 📂 Key Files for AI Agents

| File | Purpose |
| :--- | :--- |
| `src/scene.ts` | **Main Entry Point.** Orchestrates lighting, atmosphere, loop, and system integration. |
| `src/map_generator.ts` | **The Brain.** Contains the Cellular Automata logic for terrain generation. |
| `src/world_generator.ts` | **The Builder & Manager.** Handles chunk lifecycle and mesh construction. |
| `src/player.ts` | **The Entity.** Handles player movement, collisions, and state. |
| `src/shooting.ts` | **Combat.** Manages weapon mechanics and projectile logic. |

## 🤖 Notes for Future AI Agents
- **Consistency**: When adding new entities (enemies, items), ensure they are registered in the game loop within `src/scene.ts`.
- **Performance**: Always favor chunk-based or proximity-based spawning for any world-scale objects to maintain frame rates.
- **Collisions**: Ensure all newly created physical meshes have `.checkCollisions = true` enabled if they are intended to be interactable terrain.
