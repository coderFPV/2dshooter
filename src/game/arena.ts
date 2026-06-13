import {
  Scene,
  MeshBuilder,
  StandardMaterial,
  Color3,
  Vector3,
} from "@babylonjs/core";
import { CONFIG } from "./config";
import { Team } from "./match_state";

/**
 * Static geometry + spatial info for the one-lane arena. Builds the ground and
 * the lane side-walls, and returns the positions other systems need (bases,
 * towers, minion paths, player spawn). Structures themselves are built by
 * structures.ts so health/logic stays separate from layout.
 */
export interface ArenaLayout {
  /** Waypoint path each team's minions follow toward the ENEMY base. */
  waypoints: Record<Team, Vector3[]>;
  basePos: Record<Team, Vector3>;
  towerPos: Record<Team, Vector3>;
  playerSpawn: Vector3;
}

export function buildArena(scene: Scene): ArenaLayout {
  const L = CONFIG.laneLength;
  const halfW = CONFIG.laneWidth / 2;

  // ---- Ground ----
  const ground = MeshBuilder.CreateGround(
    "ground",
    { width: CONFIG.laneWidth + 8, height: L + 16 },
    scene,
  );
  ground.position.set(0, 0, L / 2);
  const groundMat = new StandardMaterial("groundMat", scene);
  groundMat.diffuseColor = new Color3(0.18, 0.18, 0.2);
  groundMat.specularColor = new Color3(0, 0, 0);
  ground.material = groundMat;
  ground.checkCollisions = true;

  // ---- Lane side walls (keep the fight in one lane) ----
  const wallMat = new StandardMaterial("laneWallMat", scene);
  wallMat.diffuseColor = new Color3(0.3, 0.3, 0.33);
  wallMat.specularColor = new Color3(0, 0, 0);
  for (const sx of [-1, 1]) {
    const wall = MeshBuilder.CreateBox(
      "laneWall",
      { width: 1, height: 4, depth: L + 16 },
      scene,
    );
    wall.position.set(sx * (halfW + 0.5), 2, L / 2);
    wall.material = wallMat;
    wall.checkCollisions = true;
  }

  // ---- Key positions: bases at each end, towers along each team's side ----
  const basePos: Record<Team, Vector3> = {
    [Team.A]: new Vector3(0, 2.5, 4),
    [Team.B]: new Vector3(0, 2.5, L - 4),
  };
  const towerPos: Record<Team, Vector3> = {
    [Team.A]: new Vector3(0, 0, L * CONFIG.towerLaneFraction),
    [Team.B]: new Vector3(0, 0, L * (1 - CONFIG.towerLaneFraction)),
  };

  // ---- Minion paths (straight down the lane to the enemy base) ----
  const aPath = [new Vector3(0, 1, 10), new Vector3(0, 1, L - 4)];
  const bPath = [new Vector3(0, 1, L - 10), new Vector3(0, 1, 4)];

  return {
    waypoints: { [Team.A]: aPath, [Team.B]: bPath },
    basePos,
    towerPos,
    playerSpawn: new Vector3(0, 1, 8),
  };
}
