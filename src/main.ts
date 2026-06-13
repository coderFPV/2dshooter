import { Engine } from "@babylonjs/core";
import { createMatchScene } from "./game/match_scene";

const canvas = document.getElementById("renderCanvas") as unknown as HTMLCanvasElement;
const engine = new Engine(canvas, true);

console.log("Initializing match scene...");
const scene = createMatchScene(engine);
console.log("Match scene created.");

engine.runRenderLoop(() => {
  scene.render();
});

window.addEventListener("resize", () => {
  engine.resize();
});
