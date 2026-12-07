// src/enigmes.js — les deux énigmes, au regard (curseur fuse 2 s, à moins de 4,5 m)
//  1. Dinosaure « les os perdus » : 3 os dorés au pied des colonnes reviennent sur le squelette.
//     → le dinosaure tourne la tête vers le fond, des lumières s'allument au sol, la porte s'enfonce.
//  2. Statue « les trois lumières » : 3 sphères dorées sortent des tableaux T2, T4, T6
//     et viennent tourner autour de la statue. → la statue se retourne, le tableau-passage s'ouvre.
//  Fin : en entrant dans le tableau, tout devient blanc.
import AFRAME from "aframe";
import { demarrerAudio, note, nappe, souffle, grondement } from "./son.js";

const THREE = AFRAME.THREE;

// Le curseur doit oublier les objets qui ne sont plus "interactable"
function rafraichirCurseur(scene) {
  scene.querySelectorAll("[raycaster]").forEach((e) => e.components.raycaster.refreshObjects());
}

function devientInerte(el) {
  el.classList.remove("interactable");
  rafraichirCurseur(el.sceneEl);
  const s = el.components["son-3d"];
  if (s) s.eteindre(1.5);
}

// os-perdu="cible: 0 2 -9; rot: 0 0 0; note: 110"
AFRAME.registerComponent("os-perdu", {
  schema: {
    cible: { type: "vec3" },
    rot: { type: "vec3" },
    note: { default: 110 },
  },
  init() {
    this.el.addEventListener("click", () => this.rendre());
  },
  rendre() {
    if (this.fait) return;
    this.fait = true;
    const el = this.el;
    const d = this.data;
    devientInerte(el);
    note(d.note);
    const p = el.object3D.position;
    el.removeAttribute("animation__pulse");
    // il se soulève d'un mètre…
    el.setAttribute("animation__monte", {
      property: "position",
      to: `${p.x} ${p.y + 1} ${p.z}`,
      dur: 1500,
      easing: "easeOutSine",
    });
    // …puis glisse jusqu'à sa place sur le squelette
    el.addEventListener(
      "animationcomplete__monte",
      () => {
        el.setAttribute("animation__retour", {
          property: "position",
          to: `${d.cible.x} ${d.cible.y} ${d.cible.z}`,
          dur: 4000,
          easing: "easeInOutSine",
        });
        el.setAttribute("animation__tourne", {
          property: "rotation",
          to: `${d.rot.x} ${d.rot.y} ${d.rot.z}`,
          dur: 4000,
          easing: "easeInOutSine",
        });
      },
      { once: true },
    );
    el.addEventListener(
      "animationcomplete__retour",
      () => {
        el.setAttribute("material", "emissiveIntensity", 0);
        el.sceneEl.emit("os-place");
      },
      { once: true },
    );
  },
});

// sphere-lumiere="orbite: #orbite; angle: 0; note: 220"
AFRAME.registerComponent("sphere-lumiere", {
  schema: {
    orbite: { type: "selector" },
    angle: { default: 0 },
    note: { default: 220 },
  },
  init() {
    this.el.addEventListener("click", () => this.prendre());
  },
  prendre() {
    if (this.fait) return;
    this.fait = true;
    const el = this.el;
    const scene = el.sceneEl;
    const orbite = this.data.orbite;
    devientInerte(el);
    note(this.data.note);
    const p = el.object3D.position;
    const c = new THREE.Vector3();
    orbite.object3D.getWorldPosition(c);
    const a = (this.data.angle * Math.PI) / 180;
    // elle sort du tableau…
    el.setAttribute("animation__sort", {
      property: "position",
      to: `${p.x * 0.85} ${p.y + 0.3} ${p.z}`,
      dur: 1500,
      easing: "easeOutSine",
    });
    // …vole jusqu'à la statue…
    el.addEventListener(
      "animationcomplete__sort",
      () =>
        el.setAttribute("animation__vole", {
          property: "position",
          to: `${c.x + 0.9 * Math.cos(a)} ${c.y} ${c.z + 0.9 * Math.sin(a)}`,
          dur: 4000,
          easing: "easeInOutSine",
        }),
      { once: true },
    );
    // …et se met à tourner autour d'elle
    el.addEventListener(
      "animationcomplete__vole",
      () => {
        const w = new THREE.Vector3();
        el.object3D.getWorldPosition(w);
        orbite.object3D.worldToLocal(w);
        const s = document.createElement("a-sphere");
        s.setAttribute("radius", 0.12);
        s.setAttribute("material", "shader: flat; color: #F1CF86");
        s.setAttribute("position", `${w.x} ${w.y} ${w.z}`);
        orbite.appendChild(s);
        el.parentNode.removeChild(el);
        scene.emit("sphere-placee");
      },
      { once: true },
    );
  },
});

// Chef d'orchestre (sur <a-scene>) : compte les réussites et déclenche les bascules.
// Les objets qui réagissent portent la classe .reagit-dino ou .reagit-statue
// et des animations avec startEvents: dino-ok / statue-ok.
AFRAME.registerComponent("orchestre", {
  init() {
    this.os = 0;
    this.spheres = 0;
    this.fini = false;
    this.cam = new THREE.Vector3();
    this.blanc = new THREE.Color("#F4EEE0");
    this.el.addEventListener("os-place", () => {
      this.os += 1;
      if (this.os === 3) this.dinoOk();
    });
    this.el.addEventListener("sphere-placee", () => {
      this.spheres += 1;
      if (this.spheres === 3) this.statueOk();
    });
    const bouton = document.getElementById("entrer");
    if (bouton)
      bouton.addEventListener("click", () => {
        demarrerAudio();
        document.getElementById("entree").classList.add("cache");
      });
  },
  emettre(selecteur, evt) {
    this.el.querySelectorAll(selecteur).forEach((e) => e.emit(evt, null, false));
  },
  dinoOk() {
    nappe([110, 164.81, 220], 10, 0.08);
    this.emettre(".reagit-dino", "dino-ok");
    setTimeout(() => souffle(6), 1000);
    setTimeout(() => grondement(6), 2500);
  },
  statueOk() {
    this.emettre(".reagit-statue", "statue-ok");
    setTimeout(() => grondement(8), 1500);
    setTimeout(() => nappe([220, 277.18, 329.63, 440], 16, 0.1), 9000);
  },
  tick(t, dt) {
    if (!dt) return;
    const camera = this.el.camera && this.el.camera.el;
    if (!camera) return;
    camera.object3D.getWorldPosition(this.cam);
    // Fin : le visiteur est entré dans le tableau
    if (!this.fini && this.cam.z < -49.5) {
      this.fini = true;
      document.getElementById("fin").classList.add("visible");
      nappe([220, 277.18, 329.63, 440, 554.37], 18, 0.14);
    }
    if (this.fini) {
      const k = Math.min(1, dt / 4000);
      const brume = this.el.object3D.fog;
      if (brume) {
        brume.color.lerp(this.blanc, k);
        brume.density += (0.4 - brume.density) * k;
      }
      const fond = this.el.object3D.background;
      if (fond && fond.isColor) fond.lerp(this.blanc, k);
    }
  },
});
