// src/dino.js — le squelette tiré du musée 3D (public/models/entryway.glb) et le projecteur surprise
import AFRAME from "aframe";
import { sonProjecteur, inquieter } from "./ambiance.js";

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
    // (horizontale) du socle. Départ à 2,60 m → il faut avancer d'environ 90 cm (un vrai pas,
    // les petits mouvements de tête sur place ne suffisent pas). 0 = désactivé.
    approche: { default: 1.7 },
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

// ---------------------------------------------------------------------------
// regard-cou : quand le projecteur s'allume, le squelette tourne lentement la tête vers le
// visiteur, ses yeux s'illuminent, puis il le suit du regard pour toujours (jusqu'au rechargement).
// La tête n'est pas détachée : tout le cou se plie, vertèbre par vertèbre, comme une chaîne
// d'articulations (la rotation est répartie sur le cou, de plus en plus forte vers la tête).
// À poser sur l'entité qui porte projecteur-toucher : <a-entity id="dino" ... regard-cou>
// ---------------------------------------------------------------------------
// Repères dans le repère propre du maillage des os (coordonnées du fichier entryway.glb) :
// ils ne dépendent ni de la position, ni de l'échelle, ni de la rotation de l'entité.
const COU = [
  [-0.0006, -0.9151, 0.2296], // épaule (base du cou, ne bouge pas)
  [0.0701, -0.8294, 0.2788],
  [0.1024, -0.7151, 0.3289],
  [0.144, -0.5722, 0.3682],
  [0.2057, -0.4437, 0.4059],
  [0.2839, -0.3722, 0.4464],
  [0.3674, -0.3722, 0.5026], // nuque (début du crâne)
];
const YEUX = [
  [0.4181, -0.3122, 0.606],
  [0.4849, -0.3122, 0.5278],
];
const FACE = [0.7604, 0, 0.6494]; // direction du regard au repos (horizontale, vers le museau)
const COU_Y_MIN = -0.9437; // sous cette hauteur : corps et pattes, jamais déformés
const COU_RAYON = 0.3; // distance max à l'axe du cou pour qu'un sommet en fasse partie

function halo() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const d = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  d.addColorStop(0, "rgba(255,244,220,1)");
  d.addColorStop(0.25, "rgba(255,226,160,0.55)");
  d.addColorStop(1, "rgba(210,168,90,0)");
  g.fillStyle = d;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

AFRAME.registerComponent("regard-cou", {
  schema: {
    delai: { default: 1.4 }, // secondes après l'allumage avant que la tête ne bouge
    angleMax: { default: 170 }, // rotation maximale de la tête (degrés)
    couleurYeux: { default: "#FFF4DC" },
  },
  init() {
    this.pret = false;
    this.actif = false;
    this.t = 0;
    this.el.addEventListener("squelette-pret", () => this.preparer());
    this.el.addEventListener("projecteur-allume", () => {
      this.actif = true;
      this.t = 0;
    });
  },
  preparer() {
    let os = null;
    this.el.object3D.traverse((o) => {
      if (o.isMesh && o.material.color.getHexString() === "d9d2c4") os = o;
    });
    if (!os) return;
    this.os = os;
    const geo = os.geometry;
    const pos = geo.attributes.position;
    this.J = COU.map((p) => new THREE.Vector3(...p));
    const N = this.J.length - 1;

    // chaque sommet du cou ou de la tête reçoit un paramètre s le long de la chaîne (0 → N)
    const v = new THREE.Vector3();
    const proj = new THREE.Vector3();
    const seg = new THREE.Vector3();
    const indices = [];
    const params = [];
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      if (v.y < COU_Y_MIN) continue;
      let best = Infinity;
      let bestS = 0;
      for (let k = 0; k < N; k++) {
        seg.subVectors(this.J[k + 1], this.J[k]);
        let t = proj.subVectors(v, this.J[k]).dot(seg) / seg.lengthSq();
        if (k > 0) t = Math.max(t, 0);
        if (k < N - 1) t = Math.min(t, 1);
        const d = proj.copy(this.J[k]).addScaledVector(seg, t).distanceTo(v);
        if (d < best) {
          best = d;
          bestS = k + t;
        }
      }
      if (best > COU_RAYON || bestS <= 0) continue; // trop loin du cou, ou avant l'épaule
      indices.push(i);
      params.push(Math.min(bestS, N));
    }
    this.indices = indices;
    this.params = params;
    this.repos = Float32Array.from(indices.flatMap((i) => [pos.getX(i), pos.getY(i), pos.getZ(i)]));
    const nor = geo.attributes.normal;
    this.reposN = nor ? Float32Array.from(indices.flatMap((i) => [nor.getX(i), nor.getY(i), nor.getZ(i)])) : null;
    os.frustumCulled = false; // le cou sort de sa boîte d'origine en bougeant

    // poids des articulations : le bas du cou bouge peu, le haut beaucoup
    const w = this.J.slice(1).map((_, i) => Math.pow(i + 1, 1.5));
    const somme = w.reduce((a, b) => a + b, 0);
    this.poids = w.map((x) => x / somme);
    this.M = this.J.map(() => new THREE.Matrix4());
    this.Q = this.J.map(() => new THREE.Quaternion());

    // orientation de repos : la tête regarde vers FACE
    this.haut = new THREE.Vector3(0, 1, 0);
    this.qRepos = this.orientation(new THREE.Vector3(...FACE)).invert();
    this.qCible = new THREE.Quaternion();
    this.qActuel = new THREE.Quaternion();

    // yeux : un noyau lumineux et un halo, attachés à la tête (même transformation que le crâne).
    // Créés dès le départ mais éteints (noir en mélange additif = invisible) : pas de recompilation.
    const tete = new THREE.Group();
    tete.matrixAutoUpdate = false;
    os.add(tete);
    this.tete = tete;
    const echelle = os.getWorldScale(new THREE.Vector3()).x || 1;
    const texture = halo();
    this.couleur = new THREE.Color(this.data.couleurYeux);
    this.materiaux = [];
    YEUX.forEach((p) => {
      const noyau = new THREE.Mesh(
        new THREE.SphereGeometry(0.045 / echelle, 12, 8),
        new THREE.MeshBasicMaterial({ color: 0x000000, blending: THREE.AdditiveBlending, transparent: true, fog: false, toneMapped: false }),
      );
      noyau.position.set(...p);
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: texture, color: 0x000000, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false }),
      );
      sprite.scale.setScalar(0.32 / echelle);
      sprite.position.set(...p);
      tete.add(noyau, sprite);
      this.materiaux.push(noyau.material, sprite.material);
    });

    this.tmp = {
      cam: new THREE.Vector3(),
      nuque: new THREE.Vector3(),
      dir: new THREE.Vector3(),
      m: new THREE.Matrix4(),
      r: new THREE.Quaternion(),
      id: new THREE.Quaternion(),
      a: new THREE.Vector3(),
      b: new THREE.Vector3(),
    };
    this.pret = true;
  },
  // quaternion qui oriente « l'avant » vers la direction donnée, sans roulis
  orientation(dir, out = new THREE.Quaternion()) {
    const m = this.tmp ? this.tmp.m : new THREE.Matrix4();
    m.lookAt(new THREE.Vector3(), dir, this.haut);
    return out.setFromRotationMatrix(m);
  },
  tick(_, dtMs) {
    if (!this.pret || !this.actif) return;
    const dt = Math.min(dtMs / 1000, 0.1);
    this.t += dt;
    const t = this.t - this.data.delai;
    if (t <= 0) return;
    if (!this.musiqueInquiete) {
      this.musiqueInquiete = true;
      inquieter(); // la tête commence à tourner : la musique se dérègle
    }
    const T = this.tmp;

    // yeux : s'allument progressivement en ~2,5 s, avec un léger vacillement
    const lum = Math.min(t / 2.5, 1) * (0.9 + 0.1 * Math.sin(this.t * 7) * Math.sin(this.t * 2.3));
    this.materiaux.forEach((m) => m.color.copy(this.couleur).multiplyScalar(lum));

    // direction nuque → tête du visiteur, dans le repère du maillage
    const camera = this.el.sceneEl.camera;
    camera.getWorldPosition(T.cam);
    this.os.worldToLocal(T.cam);
    T.nuque.copy(this.J[this.J.length - 1]).applyMatrix4(this.M[this.M.length - 1]);
    T.dir.subVectors(T.cam, T.nuque);
    if (T.dir.lengthSq() < 1e-6) return;
    this.orientation(T.dir.normalize(), this.qCible).multiply(this.qRepos);
    // limite de rotation (le cou ne se tord pas à l'infini quand on passe derrière)
    const angle = 2 * Math.acos(Math.min(Math.abs(this.qCible.w), 1));
    const max = THREE.MathUtils.degToRad(this.data.angleMax);
    if (angle > max) this.qCible.copy(T.id.identity().slerp(this.qCible, max / angle));

    // d'abord un mouvement très lent (la tête « se retourne »), puis un suivi plus vif
    const vitesse = THREE.MathUtils.lerp(0.5, 2.5, Math.min(t / 5, 1));
    this.qActuel.slerp(this.qCible, 1 - Math.exp(-vitesse * dt));
    this.plier();
  },
  // applique la rotation actuelle à la chaîne d'articulations, puis déforme les sommets du cou
  plier() {
    const T = this.tmp;
    const N = this.J.length - 1;
    this.M[0].identity();
    this.Q[0].identity();
    for (let i = 1; i <= N; i++) {
      T.r.identity().slerp(this.qActuel, this.poids[i - 1]);
      const J = this.J[i - 1];
      T.m.makeTranslation(J.x, J.y, J.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(T.r)).multiply(new THREE.Matrix4().makeTranslation(-J.x, -J.y, -J.z));
      this.M[i].multiplyMatrices(this.M[i - 1], T.m);
      this.Q[i].multiplyQuaternions(this.Q[i - 1], T.r);
    }
    const geo = this.os.geometry;
    const pos = geo.attributes.position;
    const nor = geo.attributes.normal;
    for (let j = 0; j < this.indices.length; j++) {
      const s = this.params[j];
      const k = Math.min(Math.floor(s), N - 1);
      const f = s - k;
      const i = this.indices[j];
      T.a.fromArray(this.repos, j * 3).applyMatrix4(this.M[k]);
      T.b.fromArray(this.repos, j * 3).applyMatrix4(this.M[k + 1]);
      T.a.lerp(T.b, f);
      pos.setXYZ(i, T.a.x, T.a.y, T.a.z);
      if (nor) {
        T.a.fromArray(this.reposN, j * 3).applyQuaternion(this.Q[k]);
        T.b.fromArray(this.reposN, j * 3).applyQuaternion(this.Q[k + 1]);
        T.a.lerp(T.b, f).normalize();
        nor.setXYZ(i, T.a.x, T.a.y, T.a.z);
      }
    }
    pos.needsUpdate = true;
    if (nor) nor.needsUpdate = true;
    this.tete.matrix.copy(this.M[N]);
    this.tete.matrixWorldNeedsUpdate = true;
  },
});
