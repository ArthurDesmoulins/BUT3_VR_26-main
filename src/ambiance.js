// src/ambiance.js — tout le son de la scène, synthétisé avec la Web Audio API (aucun fichier).
//  - musique de fond très légère (nappe grave, accords flous, cloches lointaines, vent, petite mélodie
//    de boîte à musique) qui devient inquiétante quand le squelette nous regarde (inquieter())
//  - gros bruit quand le projecteur s'allume (coup sec + choc grave + résonance métallique)
// Le navigateur bloque le son tant que le visiteur n'a pas fait un vrai geste (clic, touche) :
// l'écran d'entrée (#entree dans index.html) sert à ça, la musique part dès le clic sur « Entrer ».
// Ensuite, au moindre geste (clic, gâchette en VR, entrée en VR), on relance le son s'il a été coupé.

let ctx = null;
let sec = null; // sortie directe
let hall = null; // envoi vers la réverbération
let musique = null; // volume général de la musique

// ---------------------------------------------------------------------------
// Mise en route
// ---------------------------------------------------------------------------
export function demarrer() {
  if (ctx) {
    if (ctx.state !== "running") ctx.resume().catch(() => {});
    return;
  }
  ctx = new AudioContext();
  ctx.resume().catch(() => {});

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
// tous les gestes que le navigateur accepte pour débloquer le son (click et touchend surtout :
// pointerdown / touchstart ne comptent pas sur écran tactile ni au casque)
["click", "pointerup", "touchend", "mousedown", "keydown"].forEach((e) =>
  window.addEventListener(e, demarrer, true),
);
// en VR il n'y a plus d'événements de page : on relance le son à l'entrée en VR
// et à chaque appui sur la gâchette / pincement des doigts
document.addEventListener(
  "enter-vr",
  (e) => {
    demarrer();
    const session = e.target.xrSession || (e.target.renderer && e.target.renderer.xr.getSession());
    if (session && !session.__sonBranche) {
      session.__sonBranche = true;
      session.addEventListener("select", demarrer);
      session.addEventListener("squeeze", demarrer);
    }
  },
  true,
);
// si le casque coupe le son (menu système, mise en veille), on le relance au retour
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && ctx) ctx.resume().catch(() => {});
});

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
  musique.gain.linearRampToValueAtTime(1, t + 2.5); // présente presque tout de suite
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

  // 5) petite mélodie de boîte à musique, douce et un peu mélancolique (gamme pentatonique de La
  //    mineur, notes au hasard mais proches les unes des autres). Quand le squelette nous regarde,
  //    elle se déforme peu à peu : notes fausses, gamme dissonante, tempo qui ralentit, notes graves.
  const calme = [440, 523.3, 587.3, 659.3, 784, 880]; // La Do Ré Mi Sol La
  const tendu = [440, 466.2, 523.3, 622.3, 659.3, 740]; // La Si♭ Do Mi♭ Mi Fa♯ (demi-tons, triton)
  let degre = 2;
  let prochaine = ctx.currentTime + 3;
  const note = (t0, f, volume, desaccord, vibrato) => {
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.value = f;
    o.detune.value = desaccord;
    const o3 = ctx.createOscillator(); // petit partiel aigu : timbre de lame métallique
    o3.type = "sine";
    o3.frequency.value = f * 3;
    o3.detune.value = desaccord;
    if (vibrato > 0) {
      // bande magnétique qui « pleure » : la hauteur ondule
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 3 + Math.random() * 2;
      const amp = ctx.createGain();
      amp.gain.value = vibrato;
      lfo.connect(amp);
      amp.connect(o.detune);
      amp.connect(o3.detune);
      lfo.start(t0);
      lfo.stop(t0 + 3.5);
    }
    const e = ctx.createGain();
    e.gain.setValueAtTime(0, t0);
    e.gain.linearRampToValueAtTime(volume, t0 + 0.008);
    e.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.2);
    const e3 = ctx.createGain();
    e3.gain.value = 0.18;
    o.connect(e);
    o3.connect(e3).connect(e);
    e.connect(musique);
    [o, o3].forEach((x) => {
      x.start(t0);
      x.stop(t0 + 3.5);
    });
  };
  const melodie = () => {
    if (!ctx) return;
    // on programme les notes un peu à l'avance (plus régulier qu'un setTimeout seul)
    while (prochaine < ctx.currentTime + 0.5) {
      const k = tension();
      const pas = [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)];
      degre = Math.max(0, Math.min(5, degre + pas));
      if (Math.random() > 0.15 + 0.15 * k) {
        // silence de temps en temps (de plus en plus souvent)
        const gamme = Math.random() < k ? tendu : calme;
        const desaccord = -k * (10 + Math.random() * 30); // de plus en plus faux, vers le bas
        note(prochaine, gamme[degre], 0.022, desaccord, k * 25);
        // en mode tendu : la même note doublée deux octaves plus bas, sourde
        if (k > 0.3 && Math.random() < k * 0.6) note(prochaine, gamme[degre] / 4, 0.03 * k, desaccord, k * 15);
      }
      prochaine += (0.85 + Math.random() * 0.25) * (1 + 0.7 * tension()); // ralentit
    }
    setTimeout(melodie, 200);
  };
  melodie();
}

// ---------------------------------------------------------------------------
// Inquiétude : appelée quand le squelette se met à nous regarder. La tension monte de 0 à 1
// en 12 s : la mélodie se dérègle, une nappe aiguë dissonante et un battement grave et lent
// apparaissent. Elle reste à 1 ensuite (jusqu'au rechargement de la page).
// ---------------------------------------------------------------------------
let debutTension = null;
const DUREE_TENSION = 12;
function tension() {
  if (debutTension === null || !ctx) return 0;
  return Math.min(Math.max((ctx.currentTime - debutTension) / DUREE_TENSION, 0), 1);
}

export function inquieter() {
  if (!ctx || debutTension !== null) return;
  const t = ctx.currentTime;
  debutTension = t;

  // nappe aiguë : Ré♯ et Mi collés (seconde mineure), qui tremble
  const nappe = ctx.createGain();
  nappe.gain.setValueAtTime(0, t);
  nappe.gain.linearRampToValueAtTime(0.009, t + DUREE_TENSION);
  const trem = ctx.createOscillator();
  trem.frequency.value = 0.4;
  const tremAmp = ctx.createGain();
  tremAmp.gain.value = 0.004;
  trem.connect(tremAmp).connect(nappe.gain);
  trem.start(t);
  nappe.connect(musique);
  [1244.5, 1318.5, 932.3].forEach((f, i) => {
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.value = f;
    o.detune.value = i * 7;
    o.connect(nappe);
    o.start(t);
  });

  // battement grave et lent, comme un cœur très loin (sourd, jamais brusque)
  const battement = () => {
    if (!ctx) return;
    const k = tension();
    const t0 = ctx.currentTime + 0.05;
    [0, 0.32].forEach((dt, i) => {
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(58, t0 + dt);
      o.frequency.exponentialRampToValueAtTime(38, t0 + dt + 0.4);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t0 + dt);
      g.gain.linearRampToValueAtTime(0.12 * k * (i ? 0.6 : 1), t0 + dt + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.6);
      o.connect(g).connect(musique);
      o.start(t0 + dt);
      o.stop(t0 + dt + 0.7);
    });
    setTimeout(battement, 2400);
  };
  battement();
}

// ---------------------------------------------------------------------------
// Bruit fort du projecteur : coup sec d'interrupteur géant + choc grave + résonance métallique,
// la musique se coupe net puis revient lentement. Le bourdonnement de la lampe reste ensuite.
// ---------------------------------------------------------------------------
export function sonProjecteur() {
  if (!ctx) demarrer();
  // si le son est encore bloqué, on attend qu'il reparte avant de jouer (sinon le bruit est perdu)
  if (ctx.state !== "running") {
    ctx.resume().then(jouerProjecteur, () => {});
    return;
  }
  jouerProjecteur();
}

function jouerProjecteur() {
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

// ---------------------------------------------------------------------------
// Écran d'entrée : un clic sur « Entrer » débloque le son à coup sûr et lance la musique,
// puis l'écran s'efface dans la brume.
// ---------------------------------------------------------------------------
const entree = document.querySelector("#entree");
if (entree) {
  entree.querySelector("button").addEventListener("click", () => {
    demarrer();
    entree.classList.add("parti");
    setTimeout(() => entree.remove(), 1600);
  });
}

// pour vérifier dans la console : (await import("/BUT3_VR_26-main/src/ambiance.js")).etatSon()
export const etatSon = () => (ctx ? ctx.state : "pas démarré");
