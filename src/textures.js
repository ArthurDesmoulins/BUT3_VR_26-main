// src/textures.js — textures "musée" générées en JS (canvas), aucun fichier image à télécharger.
// Les textures sont en gris clair : la couleur de l'objet (color="#...") les teinte,
// donc le nuancier de la scène reste réglé depuis index.html.
import AFRAME from "aframe";

const THREE = AFRAME.THREE;

// Hasard reproductible : la même texture à chaque chargement
function hasard(graine) {
  let s = graine >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function toile(l, h) {
  const c = document.createElement("canvas");
  c.width = l;
  c.height = h;
  return [c, c.getContext("2d")];
}

const gris = (v, a = 1) => `rgba(${v},${v},${v},${a})`;

// Grain fin + taches douces : aspect pierre calcaire
function matiere(ctx, l, h, r, taches, force) {
  for (let k = 0; k < taches; k++) {
    ctx.fillStyle = gris(r() < 0.5 ? 165 : 250, 0.07);
    ctx.beginPath();
    ctx.arc(r() * l, r() * h, 6 + r() * 40, 0, 7);
    ctx.fill();
  }
  const img = ctx.getImageData(0, 0, l, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (r() - 0.5) * force;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}

// Pierre de taille : assises de 0,60 m, blocs de 1,20 m décalés d'une rangée à l'autre,
// joints creux. Le canvas couvre 2,40 × 2,40 m.
function pierre() {
  const [c, ctx] = toile(512, 512);
  const r = hasard(11);
  const bl = 256; // 1,20 m
  const bh = 128; // 0,60 m
  for (let j = 0; j < 4; j++) {
    const dec = j % 2 ? bl / 2 : 0;
    for (let i = -1; i < 3; i++) {
      ctx.fillStyle = gris(208 + Math.round((r() - 0.5) * 26));
      ctx.fillRect(i * bl + dec, j * bh, bl, bh);
      // léger dégradé sur chaque bloc (taille à la main)
      const g = ctx.createLinearGradient(0, j * bh, 0, j * bh + bh);
      g.addColorStop(0, gris(255, 0.1));
      g.addColorStop(1, gris(120, 0.1));
      ctx.fillStyle = g;
      ctx.fillRect(i * bl + dec, j * bh, bl, bh);
    }
  }
  matiere(ctx, 512, 512, r, 70, 20);
  // joints : trait sombre + liseré clair (effet de creux)
  for (let j = 0; j < 4; j++) {
    const dec = j % 2 ? bl / 2 : 0;
    ctx.fillStyle = gris(105);
    ctx.fillRect(0, j * bh, 512, 3);
    ctx.fillStyle = gris(240, 0.5);
    ctx.fillRect(0, j * bh + 3, 512, 2);
    for (let i = 0; i <= 2; i++) {
      const x = (i * bl + dec) % 512;
      ctx.fillStyle = gris(105);
      ctx.fillRect(x, j * bh, 3, bh);
      ctx.fillStyle = gris(240, 0.5);
      ctx.fillRect(x + 3, j * bh, 2, bh);
    }
  }
  return { canvas: c, taille: 2.4 };
}

// Colonne cannelée : 16 cannelures verticales sur le tour, tambours de pierre tous les 1,75 m.
// Le canvas couvre le tour complet en largeur et 1,75 m en hauteur.
function cannelures() {
  const [c, ctx] = toile(512, 256);
  const r = hasard(23);
  ctx.fillStyle = gris(215);
  ctx.fillRect(0, 0, 512, 256);
  matiere(ctx, 512, 256, r, 30, 14);
  const n = 16;
  const w = 512 / n;
  for (let k = 0; k < n; k++) {
    // creux arrondi : sombre sur les bords, clair au centre
    const g = ctx.createLinearGradient(k * w, 0, k * w + w, 0);
    g.addColorStop(0, gris(250, 0.35));
    g.addColorStop(0.12, gris(110, 0.55));
    g.addColorStop(0.5, gris(200, 0.15));
    g.addColorStop(0.88, gris(110, 0.55));
    g.addColorStop(1, gris(250, 0.35));
    ctx.fillStyle = g;
    ctx.fillRect(k * w + 2, 0, w - 4, 256);
  }
  // joint entre deux tambours
  ctx.fillStyle = gris(100);
  ctx.fillRect(0, 0, 512, 3);
  ctx.fillStyle = gris(240, 0.5);
  ctx.fillRect(0, 3, 512, 2);
  return { canvas: c, taille: 1.75, tourComplet: true };
}

const fabriques = { pierre, cannelures };
const cache = {};
function base(type) {
  if (!cache[type]) {
    const t = fabriques[type]();
    const tex = new THREE.CanvasTexture(t.canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    cache[type] = { tex, ...t };
  }
  return cache[type];
}

// Répétition selon la taille réelle de l'objet (en mètres)
function repetition(el, t) {
  const g = el.getAttribute("geometry") || {};
  if (g.primitive === "cylinder") {
    const h = (g.height || 1) / t.taille;
    if (t.tourComplet) return [1, h];
    const tour = 2 * Math.PI * (g.radius || 1) * ((g.thetaLength || 360) / 360);
    return [tour / t.taille, h];
  }
  const w = g.width || 1;
  const d = g.depth || 1;
  return [Math.max(w, d) / t.taille, (g.height || 1) / t.taille];
}

// texture-musee="type: pierre" (types : pierre, cannelures)
AFRAME.registerComponent("texture-musee", {
  schema: { type: { default: "pierre" } },
  init() {
    this.applique = this.applique.bind(this);
    this.el.addEventListener("object3dset", this.applique);
    this.applique();
  },
  applique() {
    const mesh = this.el.getObject3D("mesh");
    if (!mesh || !mesh.material) return;
    const t = base(this.data.type);
    const [rx, ry] = repetition(this.el, t);
    const tex = t.tex.clone();
    tex.repeat.set(rx, ry);
    tex.needsUpdate = true;
    mesh.material.map = tex;
    mesh.material.roughness = 0.95;
    mesh.material.needsUpdate = true;
  },
  remove() {
    this.el.removeEventListener("object3dset", this.applique);
  },
});

// textures-murs (sur a-scene) : pose les textures sur tout ce qui est couleur mur (#4A463F)
//  - murs droits et angles arrondis → pierre de taille
//  - colonnes (cylindres fins)     → cannelures
// Les plafonds (boîtes plates) et les éléments avec la classe "sans-texture" sont ignorés.
AFRAME.registerComponent("textures-murs", {
  init() {
    const pose = () => {
      this.el.querySelectorAll("a-box, a-cylinder").forEach((e) => {
        if (e.hasAttribute("texture-musee") || e.classList.contains("sans-texture")) return;
        const coul = String((e.getAttribute("material") || {}).color || "").toUpperCase();
        if (coul !== "#4A463F") return;
        const g = e.getAttribute("geometry") || {};
        if (g.primitive === "cylinder") {
          e.setAttribute("texture-musee", (g.radius || 1) < 1 ? "type: cannelures" : "type: pierre");
        } else if (!((g.height || 1) < (g.width || 1) && (g.height || 1) < (g.depth || 1))) {
          e.setAttribute("texture-musee", "type: pierre");
        }
      });
    };
    if (this.el.hasLoaded) pose();
    else this.el.addEventListener("loaded", pose);
  },
});

// lueur-brume : dernière couche du voile de brume, couleur exacte de la brume (#B9B3A8) avec
// trois lueurs douces là où sont les lumières cachées. Elle n'est pas affectée par le brouillard
// (fog: false) : vue de près comme de loin, elle se confond avec la brume, le mur reste invisible.
AFRAME.registerComponent("lueur-brume", {
  init() {
    const [c, ctx] = toile(512, 256);
    ctx.fillStyle = "#B9B3A8";
    ctx.fillRect(0, 0, 512, 256);
    [
      [0.19, 0.55, 0.38],
      [0.81, 0.55, 0.38],
      [0.5, 0.15, 0.3],
    ].forEach(([x, y, a]) => {
      const g = ctx.createRadialGradient(x * 512, y * 256, 4, x * 512, y * 256, 150);
      g.addColorStop(0, `rgba(240,234,220,${a})`);
      g.addColorStop(1, "rgba(240,234,220,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 256);
    });
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: tex, fog: false });
    const pose = () => {
      const mesh = this.el.getObject3D("mesh");
      if (mesh) mesh.material = mat;
    };
    this.el.addEventListener("object3dset", pose);
    pose();
  },
});
