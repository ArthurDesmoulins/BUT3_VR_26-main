// src/brume.js — voile de brume du fond de la salle (cache le mur du fond)
import AFRAME from "aframe";

const THREE = AFRAME.THREE;

// lueur-brume : dernière couche du voile de brume, couleur exacte de la brume (#B9B3A8) avec
// trois lueurs douces là où sont les lumières cachées. Elle n'est pas affectée par le brouillard
// (fog: false) : vue de près comme de loin, elle se confond avec la brume, le mur reste invisible.
AFRAME.registerComponent("lueur-brume", {
  init() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext("2d");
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
