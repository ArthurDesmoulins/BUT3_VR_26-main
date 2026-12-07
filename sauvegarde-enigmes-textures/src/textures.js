// src/textures.js — textures générées en JS (canvas), aucun fichier image à télécharger.
// Les textures sont en niveaux de gris clairs : la couleur de l'objet (color="#...") les teinte,
// donc le nuancier de la scène reste maîtrisé depuis index.html.
import AFRAME from "aframe";

const THREE = AFRAME.THREE;

// Hasard reproductible : la même scène à chaque chargement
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

// Grain fin commun à toutes les matières
function grain(ctx, l, h, r, force) {
  const img = ctx.getImageData(0, 0, l, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (r() - 0.5) * force;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}

// Dallage de pierre : 4 × 4 dalles de 1 m (le canvas couvre 4 m)
function dalles() {
  const [c, ctx] = toile(512, 512);
  const r = hasard(7);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      ctx.fillStyle = gris(215 + Math.round((r() - 0.5) * 24));
      ctx.fillRect(i * 128, j * 128, 128, 128);
      for (let k = 0; k < 6; k++) {
        ctx.fillStyle = gris(180, 0.08);
        ctx.beginPath();
        ctx.ellipse(i * 128 + r() * 128, j * 128 + r() * 128, 10 + r() * 30, 4 + r() * 12, r() * 3, 0, 7);
        ctx.fill();
      }
    }
  grain(ctx, 512, 512, r, 14);
  ctx.strokeStyle = gris(120);
  ctx.lineWidth = 3;
  for (let k = 0; k <= 4; k++) {
    ctx.beginPath();
    ctx.moveTo(k * 128, 0);
    ctx.lineTo(k * 128, 512);
    ctx.moveTo(0, k * 128);
    ctx.lineTo(512, k * 128);
    ctx.stroke();
  }
  return { canvas: c, taille: 4 };
}

// Béton banché : planches de 0,5 m, trous de banche, taches (le canvas couvre 2 m)
function beton() {
  const [c, ctx] = toile(512, 512);
  const r = hasard(21);
  ctx.fillStyle = gris(205);
  ctx.fillRect(0, 0, 512, 512);
  for (let k = 0; k < 4; k++) {
    ctx.fillStyle = gris(195 + Math.round(r() * 20), 0.6);
    ctx.fillRect(0, k * 128, 512, 128);
  }
  for (let k = 0; k < 60; k++) {
    ctx.fillStyle = gris(r() < 0.5 ? 170 : 235, 0.06);
    ctx.beginPath();
    ctx.arc(r() * 512, r() * 512, 10 + r() * 60, 0, 7);
    ctx.fill();
  }
  grain(ctx, 512, 512, r, 22);
  ctx.strokeStyle = gris(150, 0.7);
  ctx.lineWidth = 2;
  for (let k = 1; k < 4; k++) {
    ctx.beginPath();
    ctx.moveTo(0, k * 128);
    ctx.lineTo(512, k * 128);
    ctx.stroke();
  }
  ctx.fillStyle = gris(110);
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) {
      ctx.beginPath();
      ctx.arc(128 + i * 256, 64 + j * 256, 6, 0, 7);
      ctx.fill();
    }
  return { canvas: c, taille: 2 };
}

// Os / plâtre pour le dinosaure : côtes verticales régulières (le canvas couvre 1 m)
function os() {
  const [c, ctx] = toile(256, 256);
  const r = hasard(5);
  ctx.fillStyle = gris(235);
  ctx.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 8; k++) {
    const g = ctx.createLinearGradient(k * 32, 0, k * 32 + 32, 0);
    g.addColorStop(0, gris(150, 0.5));
    g.addColorStop(0.5, gris(250, 0.2));
    g.addColorStop(1, gris(150, 0.5));
    ctx.fillStyle = g;
    ctx.fillRect(k * 32 + 4, 0, 24, 256);
  }
  grain(ctx, 256, 256, r, 16);
  return { canvas: c, taille: 1 };
}

// Tableau : paysage de brume avec des silhouettes simples. lumiere = petite lueur dorée
function tableau(graine, lumiere) {
  const [c, ctx] = toile(512, 384);
  const r = hasard(graine);
  const ciel = ctx.createLinearGradient(0, 0, 0, 384);
  ciel.addColorStop(0, "#9b958b");
  ciel.addColorStop(0.55, "#d8d2c6");
  ciel.addColorStop(1, "#6f6a61");
  ctx.fillStyle = ciel;
  ctx.fillRect(0, 0, 512, 384);
  // plans successifs : du plus loin (pâle) au plus proche (sombre)
  for (let p = 0; p < 3; p++) {
    const v = 175 - p * 45;
    ctx.fillStyle = gris(v, 0.85);
    const base = 230 + p * 40;
    const forme = Math.floor(r() * 3);
    for (let k = 0; k < 3; k++) {
      const x = r() * 512;
      const l = 40 + r() * 90;
      const h = 40 + r() * 110 - p * 10;
      ctx.beginPath();
      if (forme === 0) {
        // arche
        ctx.moveTo(x, base);
        ctx.lineTo(x, base - h);
        ctx.arc(x + l / 2, base - h, l / 2, Math.PI, 0);
        ctx.lineTo(x + l, base);
      } else if (forme === 1) {
        // bloc
        ctx.rect(x, base - h, l, h);
      } else {
        // colline
        ctx.ellipse(x, base, l, h * 0.6, 0, Math.PI, 0);
      }
      ctx.fill();
    }
    ctx.fillRect(0, base, 512, 384 - base);
  }
  if (lumiere) {
    const x = 140 + r() * 230;
    const y = 120 + r() * 60;
    const g = ctx.createRadialGradient(x, y, 2, x, y, 60);
    g.addColorStop(0, "rgba(255,228,160,1)");
    g.addColorStop(0.15, "rgba(222,178,96,0.9)");
    g.addColorStop(1, "rgba(222,178,96,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 384);
  }
  grain(ctx, 512, 384, r, 18);
  // cadre sombre
  ctx.strokeStyle = "#2e2b27";
  ctx.lineWidth = 22;
  ctx.strokeRect(0, 0, 512, 384);
  return { canvas: c, taille: 0 };
}

// Toile du passage : brume avec une porte de lumière à peine visible au centre
function passage() {
  const [c, ctx] = toile(256, 384);
  const r = hasard(3);
  const g = ctx.createLinearGradient(0, 0, 0, 384);
  g.addColorStop(0, "#a8a296");
  g.addColorStop(1, "#7d776d");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 384);
  const halo = ctx.createRadialGradient(128, 200, 10, 128, 200, 150);
  halo.addColorStop(0, "rgba(244,238,224,0.55)");
  halo.addColorStop(1, "rgba(244,238,224,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 256, 384);
  grain(ctx, 256, 384, r, 16);
  return { canvas: c, taille: 0 };
}

const fabriques = { dalles, beton, os, passage };
const cache = {};
function base(type, graine, lumiere) {
  const cle = `${type}-${graine}-${lumiere}`;
  if (!cache[cle]) {
    const t = type === "tableau" ? tableau(graine, lumiere) : fabriques[type]();
    const tex = new THREE.CanvasTexture(t.canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    cache[cle] = { tex, taille: t.taille };
  }
  return cache[cle];
}

// Répétition selon la taille réelle de l'objet (en mètres)
function repetition(el, taille) {
  if (!taille) return [1, 1];
  const g = el.getAttribute("geometry") || {};
  if (g.primitive === "cylinder") {
    const tour = 2 * Math.PI * (g.radius || 1) * ((g.thetaLength || 360) / 360);
    return [tour / taille, (g.height || 1) / taille];
  }
  const w = g.width || 1;
  const h = g.height || 1;
  const d = g.depth || 1;
  if (h < w && h < d) return [w / taille, d / taille]; // dalle horizontale (sol, plafond)
  return [Math.max(w, d) / taille, h / taille]; // mur, marche, colonne
}

// texture-proc="type: beton" (types : dalles, beton, os, tableau, passage)
AFRAME.registerComponent("texture-proc", {
  schema: {
    type: { default: "beton" },
    graine: { default: 1 },
    lumiere: { default: false },
  },
  init() {
    this.applique = this.applique.bind(this);
    this.el.addEventListener("object3dset", this.applique);
    this.applique();
  },
  applique() {
    const mesh = this.el.getObject3D("mesh");
    if (!mesh || !mesh.material) return;
    const { tex, taille } = base(this.data.type, this.data.graine, this.data.lumiere);
    const [rx, ry] = repetition(this.el, taille);
    const t = tex.clone();
    t.repeat.set(rx, ry);
    t.needsUpdate = true;
    mesh.material.map = t;
    if (this.data.type === "tableau" || this.data.type === "passage") mesh.material.color.set("#ffffff");
    mesh.material.needsUpdate = true;
  },
  remove() {
    this.el.removeEventListener("object3dset", this.applique);
  },
});

// Pose automatiquement les textures selon la couleur des objets :
// #6B665E (sols) → dalles · #4A463F et #5A564F (murs, colonnes, marches) → béton
AFRAME.registerComponent("textures-musee", {
  init() {
    const pose = () => {
      this.el.querySelectorAll("a-box, a-cylinder").forEach((e) => {
        if (e.hasAttribute("texture-proc")) return;
        const coul = (e.getAttribute("material") || {}).color || "";
        const c = String(coul).toUpperCase();
        if (c === "#6B665E") e.setAttribute("texture-proc", "type: dalles");
        else if (c === "#4A463F" || c === "#5A564F") e.setAttribute("texture-proc", "type: beton");
      });
    };
    if (this.el.hasLoaded) pose();
    else this.el.addEventListener("loaded", pose);
    // les marches créées en JS arrivent un peu plus tard
    setTimeout(pose, 800);
  },
});
