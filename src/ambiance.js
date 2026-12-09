// src/ambiance.js — tout le son de la scène, synthétisé avec la Web Audio API (aucun fichier).
//  - musique de fond très légère et un peu inquiétante (nappe grave, accords flous, cloches lointaines, vent)
//  - gros bruit quand le projecteur s'allume (coup sec + choc grave + résonance métallique)
// Le navigateur bloque le son tant que le visiteur n'a pas cliqué / touché / appuyé sur une touche :
// la musique démarre donc au premier geste (le clic sur « VR » suffit).

let ctx = null;
let sec = null; // sortie directe
let hall = null; // envoi vers la réverbération
let musique = null; // volume général de la musique

// ---------------------------------------------------------------------------
// Mise en route
// ---------------------------------------------------------------------------
function demarrer() {
  if (ctx) {
    if (ctx.state === "suspended") ctx.resume();
    return;
  }
  ctx = new AudioContext();

  // limiteur final : le bruit du projecteur est fort mais ne sature pas
  const limiteur = ctx.createDynamicsCompressor();
  limiteur.threshold.value = -6;
  limiteur.ratio.value = 12;
  limiteur.connect(ctx.destination);

  sec = ctx.createGain();
  sec.connect(limiteur);

  // réverbération d'un grand hall vide (4,5 s)
  const reverb = ctx.createConvolver();
  const l = Math.floor(ctx.sampleRate * 4.5);
  const ir = ctx.createBuffer(2, l, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < l; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / l, 2.5);
  }
  reverb.buffer = ir;
  hall = ctx.createGain();
  hall.gain.value = 0.6;
  hall.connect(reverb).connect(limiteur);

  lancerMusique();
}
["pointerdown", "keydown", "touchstart"].forEach((e) => window.addEventListener(e, demarrer));
document.addEventListener("enter-vr", demarrer, true);

// petite aide : brancher un nœud en sec + réverbération
function sortie(noeud, humide = 0.5) {
  noeud.connect(sec);
  const g = ctx.createGain();
  g.gain.value = humide;
  noeud.connect(g).connect(hall);
}

function bruitBlanc(secondes) {
  const l = Math.floor(ctx.sampleRate * secondes);
  const b = ctx.createBuffer(1, l, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < l; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

// ---------------------------------------------------------------------------
// Musique de fond
// ---------------------------------------------------------------------------
function lancerMusique() {
  const t = ctx.currentTime;
  musique = ctx.createGain();
  musique.gain.setValueAtTime(0, t);
  musique.gain.linearRampToValueAtTime(1, t + 8); // arrive doucement
  sortie(musique, 0.7);

  // 1) nappe grave : La et Si bémol presque collés (demi-ton = malaise), qui « respire » lentement
  const filtre = ctx.createBiquadFilter();
  filtre.type = "lowpass";
  filtre.frequency.value = 260;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.05; // une respiration toutes les 20 s
  const lfoAmp = ctx.createGain();
  lfoAmp.gain.value = 120;
  lfo.connect(lfoAmp).connect(filtre.frequency);
  lfo.start();
  const grave = ctx.createGain();
  grave.gain.value = 0.05;
  filtre.connect(grave).connect(musique);
  [
    [55, "triangle"],
    [58.27, "sine"],
    [110.4, "sine"],
  ].forEach(([f, type]) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.connect(filtre);
    o.start();
  });

  // 2) vent dans le hall : bruit filtré très bas
  const vent = ctx.createBufferSource();
  vent.buffer = bruitBlanc(6);
  vent.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 400;
  bp.Q.value = 0.8;
  const lfo2 = ctx.createOscillator();
  lfo2.frequency.value = 0.07;
  const lfo2Amp = ctx.createGain();
  lfo2Amp.gain.value = 250;
  lfo2.connect(lfo2Amp).connect(bp.frequency);
  lfo2.start();
  const gv = ctx.createGain();
  gv.gain.value = 0.012;
  vent.connect(bp).connect(gv).connect(musique);
  vent.start();

  // 3) accords flous qui changent lentement (diminués, jamais résolus)
  const accords = [
    [220, 261.6, 311.1],
    [207.7, 246.9, 293.7],
    [233.1, 277.2, 329.6],
    [220, 261.6, 370],
  ];
  let n = 0;
  const accord = () => {
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const duree = 14;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(0.012, t0 + 5);
    g.gain.linearRampToValueAtTime(0, t0 + duree);
    g.connect(musique);
    accords[n++ % accords.length].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = f;
      o.detune.value = (i % 2 ? 1 : -1) * 9; // légèrement faux
      o.connect(g);
      o.start(t0);
      o.stop(t0 + duree);
    });
  };
  accord();
  setInterval(accord, 11000);

  // 4) cloche lointaine, à intervalles irréguliers (partiels non harmoniques)
  const cloche = () => {
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const base = [392, 349.2, 466.2, 311.1][Math.floor(Math.random() * 4)];
    // passe-bas = son étouffé, comme venu du fond de la brume ; suit le volume de la musique
    const g = ctx.createBiquadFilter();
    g.type = "lowpass";
    g.frequency.value = 1400;
    g.connect(musique);
    [
      [1, 0.02],
      [2.76, 0.008],
      [5.4, 0.004],
    ].forEach(([m, v]) => {
      const o = ctx.createOscillator();
      o.frequency.value = base * m;
      const e = ctx.createGain();
      e.gain.setValueAtTime(0, t0);
      e.gain.linearRampToValueAtTime(v, t0 + 0.01);
      e.gain.exponentialRampToValueAtTime(0.0001, t0 + 6);
      o.connect(e).connect(g);
      o.start(t0);
      o.stop(t0 + 6);
    });
    setTimeout(cloche, 14000 + Math.random() * 14000);
  };
  setTimeout(cloche, 9000);
}

// ---------------------------------------------------------------------------
// Bruit fort du projecteur : coup sec d'interrupteur géant + choc grave + résonance métallique,
// la musique se coupe net puis revient lentement. Le bourdonnement de la lampe reste ensuite.
// ---------------------------------------------------------------------------
export function sonProjecteur() {
  if (!ctx) return;
  const t = ctx.currentTime;

  // silence brutal de la musique, retour en 10 s
  if (musique) {
    musique.gain.cancelScheduledValues(t);
    musique.gain.setValueAtTime(0, t);
    musique.gain.setValueAtTime(0, t + 2.5);
    musique.gain.linearRampToValueAtTime(1, t + 12);
  }

  // coup sec
  const coup = ctx.createBufferSource();
  coup.buffer = bruitBlanc(0.4);
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 800;
  const gcoup = ctx.createGain();
  gcoup.gain.setValueAtTime(1.6, t);
  gcoup.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
  coup.connect(hp).connect(gcoup);
  sortie(gcoup, 0.9);
  coup.start(t);

  // choc grave (comme un énorme disjoncteur)
  const choc = ctx.createOscillator();
  choc.frequency.setValueAtTime(110, t);
  choc.frequency.exponentialRampToValueAtTime(28, t + 1.2);
  const gchoc = ctx.createGain();
  gchoc.gain.setValueAtTime(1.4, t);
  gchoc.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
  choc.connect(gchoc);
  sortie(gchoc, 0.6);
  choc.start(t);
  choc.stop(t + 1.6);

  // résonance métallique de la structure
  [180, 466, 731, 1123].forEach((f, i) => {
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.25 / (i + 1), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3);
    o.connect(g);
    sortie(g, 1);
    o.start(t);
    o.stop(t + 3);
  });

  // bourdonnement électrique de la lampe, qui reste
  const hum = ctx.createOscillator();
  hum.type = "sawtooth";
  hum.frequency.value = 100;
  const f = ctx.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = 280;
  const gh = ctx.createGain();
  gh.gain.setValueAtTime(0, t);
  gh.gain.linearRampToValueAtTime(0.035, t + 0.3);
  hum.connect(f).connect(gh);
  sortie(gh, 0.3);
  hum.start(t);
}
