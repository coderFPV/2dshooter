import {
  Engine,
  Scene,
  Vector3,
  Color3,
  Color4,
  HemisphericLight,
  FreeCamera,
} from "@babylonjs/core";
import { Player } from "../player";
import { WeaponSystem } from "../weapon_system";
import { ShootingSystem } from "../shooting";
import { CONFIG } from "./config";
import {
  GamePhase,
  MatchResult,
  Team,
  createMatchState,
  MatchState,
} from "./match_state";
import { Combatant, CombatRegistry } from "./combat";
import { buildArena } from "./arena";
import { Base, Tower } from "./structures";
import { MinionSystem } from "./minion_system";
import { GamePhaseDirector } from "./game_phase_director";
import { ThreatSystem } from "./threat";
import { ZombieSystem } from "./zombie_system";
import { Hud } from "./hud";
import { MatchEndSystem } from "./match_end_system";

/**
 * The match scene: one lane, two bases + towers, minion waves by day, zombie
 * hordes with threat-based aggro by night, a day/night/apocalypse director, HUD,
 * and win conditions. Reuses the existing FPS Player/Weapon/Shooting systems.
 * The original cave scene (scene.ts) is left untouched.
 */
export function createMatchScene(engine: Engine): Scene {
  const scene = new Scene(engine);
  const canvas = engine.getRenderingCanvas()!;
  scene.collisionsEnabled = true;
  scene.clearColor = new Color4(0.5, 0.6, 0.75, 1);

  const sun = new HemisphericLight("sun", new Vector3(0, 1, 0), scene);
  sun.intensity = 1.0;

  // ---- Shared state + services ----
  const state = createMatchState();
  const registry = new CombatRegistry();
  const threat = new ThreatSystem();

  // ---- Arena geometry ----
  const layout = buildArena(scene);

  // ---- Structures (HP stored in `state`) ----
  const bases: Record<Team, Base> = {
    [Team.A]: new Base(scene, Team.A, layout.basePos[Team.A], state),
    [Team.B]: new Base(scene, Team.B, layout.basePos[Team.B], state),
  };
  registry.add(bases[Team.A]);
  registry.add(bases[Team.B]);

  const towers: Tower[] = [
    new Tower(scene, Team.A, layout.towerPos[Team.A], state),
    new Tower(scene, Team.B, layout.towerPos[Team.B], state),
  ];
  towers.forEach((t) => registry.add(t));

  // ---- Systems ----
  const minionSystem = new MinionSystem(scene, layout, registry, state);
  const zombieSystem = new ZombieSystem(scene, registry, threat, state);
  const director = new GamePhaseDirector(state);
  director.onPhaseChange((_from, to) => {
    console.log(
      `[phase] -> ${to} (night #${state.nightCount}, threat ${Math.round(state.worldThreat)})`,
    );
  });

  // ---- Player (Team A) ----
  const player = new Player(scene);
  player.mesh.position.copyFrom(layout.playerSpawn);
  player.mesh.isPickable = false;

  const playerCombatant: Combatant = {
    kind: "player",
    faction: Team.A,
    get alive() {
      return state.playerHp > 0;
    },
    get position() {
      return player.mesh.position;
    },
    takeDamage(amount: number) {
      state.playerHp = Math.max(0, state.playerHp - amount);
    },
  };
  registry.add(playerCombatant);

  const camera = new FreeCamera(
    "camera",
    layout.playerSpawn.add(new Vector3(0, 1.6, 0)),
    scene,
  );
  camera.attachControl(canvas, true);
  camera.checkCollisions = true;
  camera.minZ = 0.1;
  camera.inputs.removeByType("FreeCameraKeyboardMoveInput");

  const weapon = new WeaponSystem(scene, camera);
  // Shots damage non-Team-A combatants AND spike the player's aggro threat.
  new ShootingSystem(scene, camera, weapon, Team.A, CONFIG.playerBulletDamage, () => {
    threat.addThreat(playerCombatant, CONFIG.threatPerShot);
  });

  // Input: R reload · G toggle aggro debug · Shift = make noise (bait the horde).
  let noiseHeld = false;
  let debugOn = false;
  window.addEventListener("keydown", (e) => {
    if (e.code === "KeyR") weapon.reload();
    else if (e.code === "KeyG") {
      debugOn = !debugOn;
      zombieSystem.setDebug(debugOn);
    } else if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
      noiseHeld = true;
    }
  });
  window.addEventListener("keyup", (e) => {
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") noiseHeld = false;
  });

  // ---- HUD + pointer lock ----
  const hud = new Hud();
  const overlay = document.getElementById("overlay");
  const canvasEl = canvas as unknown as Element;
  canvas.onclick = () => {
    if (document.pointerLockElement !== canvasEl) canvas.requestPointerLock();
  };
  document.addEventListener("pointerlockchange", () => {
    if (document.pointerLockElement === canvasEl) overlay?.classList.add("hidden");
    else overlay?.classList.remove("hidden");
  });

  // ---- Win condition ----
  const matchEnd = new MatchEndSystem(state, (result) => {
    console.log(`[match] result: ${result}`);
    hud.showResult(result);
    if (document.exitPointerLock) document.exitPointerLock();
  });

  // Seed the lane so there's action at t=0.
  minionSystem.spawnWave(Team.A);
  minionSystem.spawnWave(Team.B);
  applyPhaseVisuals(scene, sun, state);

  // ---- Game loop ----
  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(scene.getEngine().getDeltaTime() / 1000, 0.1); // clamp hitches

    if (state.result === MatchResult.Ongoing) {
      const prevPhase = state.phase;
      const prevApoc = state.apocalypse;
      director.update(dt);
      if (state.phase !== prevPhase || state.apocalypse !== prevApoc) {
        applyPhaseVisuals(scene, sun, state);
      }

      minionSystem.update(dt);
      for (const t of towers) {
        const shot = t.update(dt, registry);
        if (shot) threat.addThreat(t, CONFIG.threatTowerFire); // firing draws aggro
      }
      zombieSystem.update(dt);

      // Player threat: noise (held key) + standing near zombies.
      if (noiseHeld) {
        threat.addThreat(playerCombatant, CONFIG.threatNoisePerSec * dt);
      }
      const nearZombie = registry.nearestEnemy(
        Team.A,
        player.mesh.position,
        CONFIG.threatProximityRange,
        ["zombie"],
      );
      if (nearZombie) {
        threat.addThreat(playerCombatant, CONFIG.threatProximityPerSec * dt);
      }
      threat.decay(dt);

      player.update(camera);
      matchEnd.update();
    }

    // Camera rides on the player's head.
    camera.position.set(
      player.mesh.position.x,
      player.mesh.position.y + 1.6,
      player.mesh.position.z,
    );
    hud.update(state);
    if (debugOn) {
      hud.updateDebug(
        true,
        `player threat ${threat.threatOf(playerCombatant, state).toFixed(1)} · ` +
          `zombies ${zombieSystem.count} · aggro-lines ON (G to toggle) · noise:${noiseHeld ? "Shift" : "-"}`,
      );
    } else {
      hud.updateDebug(false, "");
    }
  });

  // Debug hook — useful for smoke-testing and tuning.
  (window as unknown as { __match?: unknown }).__match = {
    scene,
    state,
    registry,
    threat,
    minions: () => registry.all().filter((c) => c.kind === "minion"),
    zombies: () => registry.all().filter((c) => c.kind === "zombie"),
    setDebug: (on: boolean) => zombieSystem.setDebug(on),
  };

  return scene;
}

/** Swaps lighting/fog for DAY / NIGHT / APOCALYPSE so the phase is obvious. */
function applyPhaseVisuals(
  scene: Scene,
  sun: HemisphericLight,
  state: MatchState,
): void {
  scene.fogMode = Scene.FOGMODE_EXP;
  if (state.apocalypse) {
    sun.intensity = 0.35;
    scene.clearColor = new Color4(0.12, 0.01, 0.01, 1);
    scene.fogColor = new Color3(0.14, 0.0, 0.0);
    scene.fogDensity = 0.02;
  } else if (state.phase === GamePhase.Day) {
    sun.intensity = 1.0;
    scene.clearColor = new Color4(0.5, 0.6, 0.75, 1);
    scene.fogColor = new Color3(0.5, 0.6, 0.75);
    scene.fogDensity = 0.005;
  } else {
    sun.intensity = 0.4;
    scene.clearColor = new Color4(0.03, 0.03, 0.06, 1);
    scene.fogColor = new Color3(0.02, 0.02, 0.04);
    scene.fogDensity = 0.018;
  }
}
