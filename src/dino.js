// src/dino.js — le squelette tiré du musée 3D (public/models/entryway.glb) et le projecteur surprise
import AFRAME from "aframe";
import { sonProjecteur } from "./ambiance.js";

const THREE = AFRAME.THREE;

// ---------------------------------------------------------------------------
// garder-squelette : dans entryway.glb, le squelette et son socle forment le groupe
// "group685855318" (avec aussi de l'herbe verte et un rocher). On ne garde que les os
// (blanc) et le socle (bleu-gris), on supprime tout le reste du musée, puis on recentre :
// le dessous du socle est à y = 0 et le socle est centré sur l'entité parente.
// ---------------------------------------------------------------------------
AFRAME.registerComponent("garder-squelette", {
  schema: {
    groupe: { default: "group685855318" },
    couleurOs: { default: "#D9D2C4" }, // teinte du nuancier
    couleurSocle: { default: "#4A463F" },
    socle: { default: true }, // garder le socle du modèle ?
  },
  init() {
    this.el.addEventListener("model-loaded", () => this.filtrer());
  },
  filtrer() {
    const modele = this.el.getObject3D("mesh");
    const garder = [];
    modele.traverse((o) => {
      if (!o.isMesh) return;
      const dansGroupe = o.name.startsWith(this.data.groupe) || (o.parent && o.parent.name === this.data.groupe);
      const hex = o.material && o.material.color ? o.material.color.getHexString() : "";
      if (dansGroupe && hex === "ffffff") garder.push([o, this.data.couleurOs]);
      else if (dansGroupe && hex === "455965") garder.push([o, this.data.couleurSocle]);
    });
    // on supprime tout ce qui n'est pas gardé
    const aJeter = [];
    modele.traverse((o) => {
      if (o.isMesh && !garder.some(([g]) => g === o)) aJeter.push(o);
    });
    aJeter.forEach((o) => {
      o.parent.remove(o);
      o.geometry.dispose();
    });
    garder.forEach(([o, couleur]) => {
      o.material = new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.9, metalness: 0 });
      o.castShadow = true;
      o.receiveShadow = true;
    });

    // recentrage sur le socle, dans le repère de l'entité parente (position/échelle réglées sur le parent)
    const parent = this.el.parentNode.object3D;
    parent.updateMatrixWorld(true);
    const boite = new THREE.Box3();
    garder.forEach(([o, couleur]) => {
      if (couleur === this.data.couleurSocle) boite.expandByObject(o);
    });
    boite.applyMatrix4(new THREE.Matrix4().copy(parent.matrixWorld).invert());
    const centre = boite.getCenter(new THREE.Vector3());
    this.el.object3D.position.set(-centre.x, -boite.min.y, -centre.z);

    // socle: false → on retire le socle du modèle (trop large) : un socle en a-box le remplace
    if (!this.data.socle) {
      garder.forEach(([o, couleur]) => {
        if (couleur === this.data.couleurSocle) o.parent.remove(o);
      });
    }
    this.el.emit("squelette-pret");
  },
});

// ---------------------------------------------------------------------------
// projecteur-toucher : quand le visiteur fait un pas vers le squelette, ou tend la main au-dessus
// du socle (ou un clic de souris dessus, sur ordinateur), le projecteur s'allume d'un coup au-dessus.
// projecteur-toucher="projecteur: #projecteur; lumiere: #lumiere-projecteur; intensite: 6"
// ---------------------------------------------------------------------------
AFRAME.registerComponent("projecteur-toucher", {
  schema: {
    projecteur: { type: "selector" }, // boîtier + cône de lumière (cachés au départ)
    lumiere: { type: "selector" }, // spot à intensité 0 au départ
    intensite: { default: 6 },
    socle: { type: "selector" }, // socle en a-box (sinon : celui du modèle)
    marge: { default: 0.15 }, // débord autour du socle, en mètres
    // le visiteur s'approche : la lumière s'allume quand sa tête passe à moins de cette distance
    // (horizontale) du socle. Départ à 2,30 m → un pas d'environ 70 cm suffit. 0 = désactivé.
    approche: { default: 1.6 },
  },
  init() {
    this.boite = null;
    this.fait = false;
    this.p = new THREE.Vector3();
    // zone de toucher : au-dessus du socle (on ne peut pas monter dessus, il faut tendre la main
    // par-dessus le bord), du haut du socle jusqu'au sommet du squelette
    this.el.addEventListener("squelette-pret", () => {
      const tout = new THREE.Box3().setFromObject(this.el.object3D);
      const socle = new THREE.Box3();
      if (this.data.socle) socle.setFromObject(this.data.socle.object3D);
      else
        this.el.object3D.traverse((o) => {
          if (o.isMesh && o.material.color.getHexString() === "4a463f") socle.expandByObject(o);
        });
      this.socle = socle;
      this.boite = new THREE.Box3(
        new THREE.Vector3(socle.min.x - this.data.marge, socle.max.y, socle.min.z - this.data.marge),
        new THREE.Vector3(socle.max.x + this.data.marge, tout.max.y, socle.max.z + this.data.marge),
      );
    });
    this.el.addEventListener("click", () => this.allumer());
  },
  allumer() {
    if (this.fait) return;
    this.fait = true;
    sonProjecteur();
    const p = this.data.projecteur;
    const lumiere = this.data.lumiere.getObject3D("light");
    // allumage brutal avec un petit clignotement, puis il reste allumé
    // (la lumière existe déjà à intensité 0 : on évite une recompilation des shaders en VR)
    const etat = (v) => {
      p.object3D.visible = v;
      lumiere.intensity = v ? this.data.intensite : 0;
    };
    etat(true);
    setTimeout(() => etat(false), 90);
    setTimeout(() => etat(true), 160);
    this.el.emit("projecteur-allume");
  },
  // position du bout de la main : pour une main suivie (sans manette), l'os du bout de l'index ;
  // pour une manette, la position de la manette
  boutDeMain(main) {
    const suivi = main.components["hand-tracking-controls"];
    if (suivi) {
      if (!main.__indexTip) {
        const mesh = main.getObject3D("mesh");
        if (mesh) mesh.traverse((o) => o.isBone && o.name.endsWith("index-finger-tip") && (main.__indexTip = o));
      }
      if (!main.__indexTip || (suivi.hasPoses === false)) return null;
      return main.__indexTip.getWorldPosition(this.p);
    }
    const manette = main.components["tracked-controls"];
    if (!manette || !manette.controller) return null; // manette absente : on ignore
    return main.object3D.getWorldPosition(this.p);
  },
  tick() {
    if (this.fait || !this.boite) return;
    // 1) le visiteur fait un pas vers le squelette : distance au sol entre sa tête et le socle
    const camera = this.el.sceneEl.camera;
    if (this.data.approche > 0 && camera) {
      camera.getWorldPosition(this.p);
      const s = this.socle;
      const dx = Math.max(s.min.x - this.p.x, 0, this.p.x - s.max.x);
      const dz = Math.max(s.min.z - this.p.z, 0, this.p.z - s.max.z);
      if (Math.hypot(dx, dz) <= this.data.approche) return this.allumer();
    }
    // 2) ou il tend la main au-dessus du socle, vers le squelette
    for (const main of this.el.sceneEl.querySelectorAll("[hand-controls], [hand-tracking-controls]")) {
      const p = this.boutDeMain(main);
      if (p && this.boite.containsPoint(p)) return this.allumer();
    }
  },
});
