// src/main.js
import AFRAME from "aframe";
import "./style.css";
import "./textures.js"; // textures générées (dalles, béton, os, tableaux)
import "./son.js"; // sons synthétisés et spatialisés
import "./enigmes.js"; // énigmes du dinosaure et de la statue, fin

const THREE = AFRAME.THREE; // à utiliser dans vos composants

// Collision + marche sur le sol (à mettre sur la caméra)
// - les déplacements (wasd-controls) sont bloqués par les murs, colonnes, garde-corps…
// - le #rig suit la hauteur du sol : on monte les marches, on retombe dans le vide
// Tous les <a-box> et <a-cylinder> de la scène sont solides, sauf ceux qui ont la classe "traversable".
AFRAME.registerComponent("collision-sol", {
  schema: {
    rig: { type: "selector", default: "#rig" },
    marche: { default: 0.45 }, // hauteur maxi d'une marche qu'on peut enjamber
    rayon: { default: 0.3 }, // distance gardée avec les murs
  },
  init() {
    this.ray = new THREE.Raycaster();
    this.meshes = [];
    this.dernier = null;
    this.vy = 0;
    this.collecteA = -Infinity;
    this.origine = new THREE.Vector3();
    this.dir = new THREE.Vector3();
    this.bas = new THREE.Vector3(0, -1, 0);
  },
  collecte() {
    this.meshes = [];
    this.el.sceneEl.querySelectorAll("a-box, a-cylinder").forEach((e) => {
      if (e.classList.contains("traversable")) return;
      const m = e.getObject3D("mesh");
      if (m) this.meshes.push(m);
    });
  },
  // vrai si un obstacle coupe le trajet (x,z) -> (x+dx, z+dz) à hauteur de genou
  bloque(x, z, dx, dz, genou) {
    const dist = Math.hypot(dx, dz);
    if (dist < 1e-5) return false;
    this.origine.set(x, genou, z);
    this.dir.set(dx / dist, 0, dz / dist);
    this.ray.set(this.origine, this.dir);
    this.ray.far = dist + this.data.rayon;
    return this.ray.intersectObjects(this.meshes, false).length > 0;
  },
  tick(time, delta) {
    if (!delta) return;
    const dt = Math.min(delta, 50) / 1000;
    if (time - this.collecteA > 2000) {
      this.collecte();
      this.collecteA = time;
    }
    const cam = this.el.object3D.position;
    const rig = this.data.rig.object3D.position;
    if (!this.dernier) {
      this.dernier = cam.clone();
      return;
    }
    const genou = rig.y + this.data.marche;

    // 1. Murs : on annule le déplacement bloqué, en glissant le long du mur si possible
    const x0 = rig.x + this.dernier.x;
    const z0 = rig.z + this.dernier.z;
    const dx = cam.x - this.dernier.x;
    const dz = cam.z - this.dernier.z;
    if (this.bloque(x0, z0, dx, dz, genou)) {
      const okX = !this.bloque(x0, z0, dx, 0, genou);
      const okZ = !this.bloque(x0, z0, 0, dz, genou);
      cam.x = okX ? this.dernier.x + dx : this.dernier.x;
      cam.z = okZ && !okX ? this.dernier.z + dz : this.dernier.z;
    }

    // 2. Sol : rayon vers le bas depuis le genou
    this.origine.set(rig.x + cam.x, genou, rig.z + cam.z);
    this.ray.set(this.origine, this.bas);
    this.ray.far = 60;
    const hit = this.ray.intersectObjects(this.meshes, false)[0];
    const sol = hit ? hit.point.y : 0;
    if (sol >= rig.y) {
      rig.y = sol; // on monte la marche (0,16 m : assez petit pour rester fluide)
      this.vy = 0;
    } else {
      this.vy += 9.8 * dt; // chute
      rig.y = Math.max(sol, rig.y - this.vy * dt);
      if (rig.y === sol) this.vy = 0;
    }

    this.dernier.copy(cam);
  },
});

// Escaliers décoratifs : 2 volées de 19 marches pleines (hauteur 0,16, profondeur 0,30),
// le long des murs (x = ±8), du sol (z -19.3) jusqu'au palier +3,20 (z -25)
AFRAME.registerComponent("escalier", {
  schema: { couleur: { default: "#5A564F" } },
  init() {
    const marche = (x, largeur, h, z) => {
      const m = document.createElement("a-box");
      m.setAttribute("width", largeur);
      m.setAttribute("height", h);
      m.setAttribute("depth", 0.3);
      m.setAttribute("position", `${x} ${h / 2} ${z}`);
      m.setAttribute("color", this.data.couleur);
      this.el.appendChild(m);
    };
    for (let n = 1; n <= 19; n++) {
      marche(-8, 2.0, 0.16 * n, -19.15 - 0.3 * n); // escalier ouest
      marche(8, 2.0, 0.16 * n, -19.15 - 0.3 * n); // escalier est
    }
  },
});
