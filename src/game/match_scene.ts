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
import { Hud } from "./hud";
import { MatchEndSystem } from "./match_end_system";

/**
 * Phase 1 match scene: one lane, two bases, two towers, minion waves, a basic
 * day/night clock, HUD, and a win condition. Reuses the existing FPS player,
 * weapon, and shooting systems. The cave scene (scene.ts) is left intact.
 */
export function createMatchScene(engine: Engine): Scene {
  const scene = new Scene(engine);
  const canvas = engine.getRenderingCanvas()!;
  scene.collisionsEnabled = true;
  scene.clearColor = new Color4(0.5, 0.6, 0.75, 1);

  const sun = new HemisphericLight("sun", new Vector3(0, 1, 0), scene);
  sun.intensity = 1.0;

  // ---- Shared, render-free state + the combatant registry ----
  const state = createMatchState();
  const registry = new CombatRegistry();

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
  const director = new GamePhaseDirector(state);
  director.onPhaseChange((_from, to) => {
    console.log(`[phase] -> ${to} (night #${state.nightCount})`);
  });

  // ---- Player (Team A) + camera + weapon + shooting ----
  const player = new Player(scene);
  player.mesh.position.copyFrom(layout.playerSpawn);
  player.mesh.isPickable = false; // don't let our own shots hit us

  const camera = new FreeCamera(
    "camera",
    layout.playerSpawn.add(new Vector3(0, 1.6, 0)),
    scene,
  );
  camera.attachControl(canvas, true);
  camera.checkCollisions = true;
  camera.minZ = 0.1;
  // Player handles WASD movement; camera only does mouse-look.
  camera.inputs.removeByType("FreeCameraKeyboardMoveInput");

  const weapon = new WeaponSystem(scene, camera);
  // Player is Team A; shots damage any non-Team-A combatant (enemy units + structures).
  new ShootingSystem(scene, camera, weapon, Team.A, CONFIG.playerBulletDamage);
  window.addEventListener("keydown", (e) => {
    if (e.code === "KeyR") weapon.reload();
  });

  // Player as a damageable target (so enemy towers/zombies can hit it).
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

  // Seed the lane immediately so there is action at t=0.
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
      for (const t of towers) t.update(dt, registry);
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
  });

  // Debug hook — handy for smoke-testing now and for later phases' debug tooling.
  (window as unknown as { __match?: unknown }).__match = {
    scene,
    state,
    registry,
    minions: () => registry.all().filter((c) => c.kind === "minion"),
  };

  return scene;
}

/** Swaps lighting/fog so the DAY <-> NIGHT transition is obvious at a glance. */
function applyPhaseVisuals(
  scene: Scene,
  sun: HemisphericLight,
  state: MatchState,
): void {
  scene.fogMode = Scene.FOGMODE_EXP;
  if (state.apocalypse) {
    sun.intensity = 0.18;
    scene.clearColor = new Color4(0.08, 0.0, 0.0, 1);
    scene.fogColor = new Color3(0.1, 0.0, 0.0);
    scene.fogDensity = 0.04;
  } else if (state.phase === GamePhase.Day) {
    sun.intensity = 1.0;
    scene.clearColor = new Color4(0.5, 0.6, 0.75, 1);
    scene.fogColor = new Color3(0.5, 0.6, 0.75);
    scene.fogDensity = 0.005;
  } else {
    sun.intensity = 0.25;
    scene.clearColor = new Color4(0.02, 0.02, 0.05, 1);
    scene.fogColor = new Color3(0, 0, 0);
    scene.fogDensity = 0.03;
  }
}
