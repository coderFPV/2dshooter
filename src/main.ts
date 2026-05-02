import { Engine } from "@babylonjs/core";
import { createScene } from "./scene";

const canvas = document.getElementById("renderCanvas") as HTMLCanvasElement;
const engine = new Engine(canvas, true);

console.log("Initializing scene...");
const scene = createScene(engine);
console.log("Scene created successfully.");

engine.runRenderLoop(() => {
    scene.render();
});

window.addEventListener("resize", () => {
    engine.resize();
});
