// src/son.js — sons synthétisés avec la Web Audio API (aucun fichier .mp3 nécessaire).
// Les sources sont spatialisées en 3D (PannerNode HRTF), l'oreille suit la caméra.
import AFRAME from "aframe";

const THREE = AFRAME.THREE;

let ctx = null;
let sortie = null;

// À appeler depuis un clic (le navigateur bloque l'audio sans geste de l'utilisateur)
export function demarrerAudio() {
  if (ctx) return ctx.resume();
  ctx = new AudioContext();
  sortie = ctx.createGain();
  sortie.gain.value = 0.9;
  // petite réverbération : écho diffus d'un grand hall vide
  const reverb = ctx.createConvolver();
  const l = ctx.sampleRate * 3.5;
  const ir = ctx.createBuffer(2, l, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < l; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / l, 3);
  }
  reverb.buffer = ir;
  const humide = ctx.createGain();
  humide.gain.value = 0.35;
  sortie.connect(ctx.destination);
  sortie.connect(reverb);
  reverb.connect(humide);
  humide.connect(ctx.destination);
  sources.forEach((s) => s.lancer());
  return ctx.resume();
}

export const audioPret = () => !!ctx;

// Note courte (énigme réussie) : sinus + triangle, attaque douce, longue queue
export function note(freq, duree = 4, volume = 0.25) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(volume, t + 0.08);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  g.connect(sortie);
  [
    ["sine", 1],
    ["triangle", 2],
  ].forEach(([type, mult]) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq * mult;
    const v = ctx.createGain();
    v.gain.value = mult === 1 ? 1 : 0.25;
    o.connect(v);
    v.connect(g);
    o.start(t);
    o.stop(t + duree);
  });
}

// Nappe longue (fin, mutation) : accord qui monte lentement puis s'éteint
export function nappe(freqs, duree = 14, volume = 0.12) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(volume, t + duree * 0.4);
  g.gain.linearRampToValueAtTime(0, t + duree);
  g.connect(sortie);
  freqs.forEach((f, i) => {
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.value = f;
    o.detune.value = (i % 2 ? 1 : -1) * 6;
    o.connect(g);
    o.start(t);
    o.stop(t + duree);
  });
}

// Souffle grave (le dinosaure qui tourne la tête) : bruit filtré
export function souffle(duree = 6, volume = 0.3) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const l = ctx.sampleRate * duree;
  const b = ctx.createBuffer(1, l, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < l; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = b;
  const f = ctx.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.setValueAtTime(120, t);
  f.frequency.linearRampToValueAtTime(400, t + duree / 2);
  f.frequency.linearRampToValueAtTime(90, t + duree);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(volume, t + duree / 2);
  g.gain.linearRampToValueAtTime(0, t + duree);
  src.connect(f);
  f.connect(g);
  g.connect(sortie);
  src.start(t);
}

// Grondement de pierre (porte qui s'enfonce, statue qui pivote)
export function grondement(duree = 6, volume = 0.35) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const l = ctx.sampleRate * duree;
  const b = ctx.createBuffer(1, l, ctx.sampleRate);
  const d = b.getChannelData(0);
  let v = 0;
  for (let i = 0; i < l; i++) {
    v = v * 0.98 + (Math.random() * 2 - 1) * 0.2;
    d[i] = v;
  }
  const src = ctx.createBufferSource();
  src.buffer = b;
  const f = ctx.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = 180;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(volume, t + 0.5);
  g.gain.setValueAtTime(volume, t + duree - 1);
  g.gain.linearRampToValueAtTime(0, t + duree);
  src.connect(f);
  f.connect(g);
  g.connect(sortie);
  src.start(t);
}

// ---- Sources 3D continues (bourdonnements) ----
const sources = new Set();

// son-3d="freq: 220; type: sine; volume: 0.05; refDistance: 1.5; rolloffFactor: 1.8"
// Un bourdonnement placé sur l'objet ; el.components['son-3d'].eteindre() le coupe en douceur.
AFRAME.registerComponent("son-3d", {
  schema: {
    freq: { default: 220 },
    type: { default: "sine" },
    volume: { default: 0.05 },
    filtre: { default: 0 }, // passe-bas en Hz (0 = aucun)
    refDistance: { default: 1.5 },
    rolloffFactor: { default: 1.8 },
  },
  init() {
    this.pos = new THREE.Vector3();
    this.lancer = this.lancer.bind(this);
    sources.add(this);
    if (ctx) this.lancer();
  },
  lancer() {
    if (this.panner || !ctx) return;
    const d = this.data;
    this.osc = ctx.createOscillator();
    this.osc.type = d.type;
    this.osc.frequency.value = d.freq;
    // léger battement pour que le son "vive"
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.3 + Math.random() * 0.4;
    const lfoG = ctx.createGain();
    lfoG.gain.value = d.volume * 0.35;
    this.gain = ctx.createGain();
    this.gain.gain.value = d.volume;
    lfo.connect(lfoG);
    lfoG.connect(this.gain.gain);
    this.panner = ctx.createPanner();
    this.panner.panningModel = "HRTF";
    this.panner.distanceModel = "inverse";
    this.panner.refDistance = d.refDistance;
    this.panner.rolloffFactor = d.rolloffFactor;
    let noeud = this.osc;
    if (d.filtre) {
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = d.filtre;
      this.osc.connect(f);
      noeud = f;
    }
    noeud.connect(this.gain);
    this.gain.connect(this.panner);
    this.panner.connect(sortie);
    this.osc.start();
    lfo.start();
    this.lfo = lfo;
  },
  tick() {
    if (!this.panner) return;
    this.el.object3D.getWorldPosition(this.pos);
    const t = ctx.currentTime;
    this.panner.positionX.setTargetAtTime(this.pos.x, t, 0.05);
    this.panner.positionY.setTargetAtTime(this.pos.y, t, 0.05);
    this.panner.positionZ.setTargetAtTime(this.pos.z, t, 0.05);
  },
  eteindre(duree = 2) {
    if (!this.panner) return;
    const t = ctx.currentTime;
    this.gain.gain.cancelScheduledValues(t);
    this.gain.gain.setValueAtTime(this.gain.gain.value, t);
    this.gain.gain.linearRampToValueAtTime(0, t + duree);
    this.osc.stop(t + duree + 0.1);
    this.lfo.stop(t + duree + 0.1);
    sources.delete(this);
    this.panner = null;
  },
  remove() {
    this.eteindre(0.2);
  },
});

// L'oreille suit la caméra (position + orientation)
AFRAME.registerComponent("oreille", {
  init() {
    this.pos = new THREE.Vector3();
    this.avant = new THREE.Vector3();
    this.haut = new THREE.Vector3();
  },
  tick() {
    if (!ctx) return;
    const o = this.el.object3D;
    o.getWorldPosition(this.pos);
    o.getWorldDirection(this.avant).negate(); // la caméra regarde vers -z
    this.haut.set(0, 1, 0).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion()));
    const l = ctx.listener;
    const t = ctx.currentTime;
    l.positionX.setTargetAtTime(this.pos.x, t, 0.05);
    l.positionY.setTargetAtTime(this.pos.y, t, 0.05);
    l.positionZ.setTargetAtTime(this.pos.z, t, 0.05);
    l.forwardX.setTargetAtTime(this.avant.x, t, 0.05);
    l.forwardY.setTargetAtTime(this.avant.y, t, 0.05);
    l.forwardZ.setTargetAtTime(this.avant.z, t, 0.05);
    l.upX.setTargetAtTime(this.haut.x, t, 0.05);
    l.upY.setTargetAtTime(this.haut.y, t, 0.05);
    l.upZ.setTargetAtTime(this.haut.z, t, 0.05);
  },
});
