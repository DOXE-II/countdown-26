// ═══════════════════════════════════════════════════════
//  COUNTDOWN — CHIFFRE 1 : le berger aide la brebis à mettre bas
// ═══════════════════════════════════════════════════════

// ─── MISE EN PLACE (exécuté une seule fois) ─────────────

import { createEngine } from "countdown-engine";
import { Spring } from "countdown-utils";

const { renderer, input, math, run, finish, audio } = createEngine();

const { ctx, canvas } = renderer;

run(update);

// ─── SON : la main qui attrape ───
// 2 bruits de tissu. À CHAQUE clic (le gant se ferme) ET à chaque lâcher (il s'ouvre),
// on en joue un : lequel, c'est au hasard.
const sonsGrab = [];
for (let i = 1; i <= 2; i++) {
  audio.load("assets/01_Grab_" + i + ".mp3").then((son) => sonsGrab.push(son));
}
const volumeGrab = 0.75;
let dernierGrab = -1; // pour ne pas rejouer 2 fois de suite le même
let gantFermeAvant = false; // le gant était-il fermé à l'image d'avant ?

// ─── SON : l'étirement élastique (en boucle) et le "splash" de la naissance ───
// L'étirement tourne en boucle en silence : on monte son volume tant qu'on tire les fesses,
// et il s'éteint dès qu'on lâche ou que le bébé est sorti.
let etirementSon = null;
audio.load({ src: "assets/01_Etirement.mp3", loop: true }).then((son) => {
  etirementSon = son.play({ volume: 0 });
});
let sonSortie = null;
// Le premier cri du bébé, juste après sa naissance
let sonBebe = null;
audio.load("assets/00_Beee_1.mp3").then((son) => (sonBebe = son));
const volumeBebe = 0.6;
audio.load("assets/01_Sortie.mp3").then((son) => (sonSortie = son));
const sonEtirement = {
  volume: 0.8, // volume quand on tire à fond
  volumeSortie: 0.9, // volume du splash de la naissance
  volumeActuel: 0,
};

// ─── MÉMOIRE (variables qui gardent leur valeur entre les images) ───

const ressort = new Spring ({ 
  position: 103, 
  frequency: 2,
  halfLife: 0.3,
})

// ─── CURSEUR (la main du berger) ───
const curseur = {
  x: 0,
  y: 0,
  radius: 60,
  forcePush: 2,
};

// ─── LA MÈRE DESSINÉE : 2 PNG de 2000 × 2000 px qui se superposent ───
// Mouton = le corps (devant) ; Fesse = le trait d épaisseur (derrière). Le petit passe entre les deux.
// 1 unité = 1.9 px du dessin, et le pixel (972, 1103) du dessin tombe sur (0, 0).
const imageMouton = new Image();
imageMouton.src = "assets/01_Mouton.png";
const imageMouton2 = new Image();
imageMouton2.src = "assets/01_Mouton-02.png";
const imageMouton3 = new Image();
imageMouton3.src = "assets/01_Mouton-03.png"; // la mère qui crie (seulement quand elle bêle)
// La mère alterne entre ses 2 dessins tout au long, comme une petite animation image par image
const dureeImageMouton = 0.25; // temps d'affichage de chaque dessin, en secondes
let tempsMouton = 0;

// ─── LES CRIS DE LA MÈRE ───
// Quand elle crie : la frame 3 s'affiche ET un bêlement (au hasard parmi 9) se joue, en entier.
// Elle crie de temps en temps toute seule, et SOUVENT quand on tire ses fesses :
// plus on tire, plus elle crie souvent et fort.
const beees = [];
for (let i = 1; i <= 9; i++) {
  audio.load("assets/01_Beee_" + i + ".mp3").then((son) => beees.push(son));
}
const cri = {
  temps: 0, // tant que c'est plus que 0, elle crie (frame 3)
  attente: 3, // temps avant de pouvoir crier à nouveau (le premier cri au plus tôt après 3 s)
  volumeMin: 0.3, // volume d'un cri "tranquille"
  volumeMax: 0.85, // volume quand on tire à fond
  chanceRepos: 0.12, // cris par seconde (en moyenne) quand on ne tire pas
  chanceTire: 1.5, // cris par seconde (en moyenne) quand on tire à fond
  pauseMin: 0.3, // silence minimum entre 2 cris (en plus de la durée du cri)
  pauseMax: 1.2,
};

function crier(force) {
  if (beees.length === 0) {
    return;
  }
  const son = beees[Math.floor(Math.random() * beees.length)];
  const rate = 0.93 + Math.random() * 0.12;
  son.play({ volume: math.lerp(cri.volumeMin, cri.volumeMax, force), rate: rate });
  cri.temps = son.buffer.duration / rate;
  cri.attente = cri.temps + cri.pauseMin + Math.random() * (cri.pauseMax - cri.pauseMin);
}
const imageFesse = new Image();
imageFesse.src = "assets/01_Mouton_Fesse.png";
const dessin = { echelle: 1.9, origineX: 972, origineY: 1103, taille: 2000 };

function collerDessin(image, u) {
  const taille = (dessin.taille / dessin.echelle) * u;
  ctx.drawImage(
    image,
    (-dessin.origineX / dessin.echelle) * u,
    (-dessin.origineY / dessin.echelle) * u,
    taille,
    taille,
  );
}

// Là où le berger attrape la mère pour tirer (sur la fesse), en unités depuis le centre
const prise = { x: 180, y: 290, rayon: 90 };

// ─── L'ÉTIREMENT DES FESSES ───
// Seul le bas-arrière du dessin s'étire (Mouton ET Fesse), le reste ne bouge pas.
// On découpe cette zone en fines bandes horizontales : à gauche du "pivot" rien ne bouge,
// à droite la bande est étirée. Plus on descend, plus la bande s'étire (en haut : 0, dès "plein" : 100 %).
const etirement = {
  force: 0.6, // 1 unité de tirage du ressort = 0.6 unité d'étirement visible
  angle: -35, // direction du tirage en degrés : 0 = vers la droite, -90 = vers le haut
  pivot: 1060, // en pixels du dessin : tout ce qui est à gauche ne s'étire pas (pattes, ventre)
  largeur: 320, // en pixels du dessin : distance du pivot au bout des fesses
  haut: 1350, // en pixels du dessin : début de la zone qui s'étire
  plein: 1600, // en pixels du dessin : à partir d'ici, étirement complet
  bande: 5, // hauteur des bandes (plus petit = plus lisse, plus lourd)
};

// Direction du tirage (vers le haut à droite)
const dirX = Math.cos((etirement.angle * Math.PI) / 180);
const dirY = Math.sin((etirement.angle * Math.PI) / 180); // négatif = vers le haut

// Colle un PNG de la mère avec ses fesses étirées de "etire" unités en diagonale.
// Chaque bande est étirée vers la droite ET penchée vers le haut (plus on va à droite, plus ça monte),
// comme ça le dessin ne se déchire jamais au niveau du pivot.
function collerEtire(image, u, etire) {
  if (Math.abs(etire) < 0.5) {
    collerDessin(image, u);
    return;
  }
  const k = u / dessin.echelle; // taille d'un pixel du dessin à l'écran
  const ox = -dessin.origineX * k;
  const oy = -dessin.origineY * k;
  const p = etirement.pivot;
  const reste = dessin.taille - p;
  // le haut : collé normalement
  ctx.drawImage(image, 0, 0, dessin.taille, etirement.haut, ox, oy, dessin.taille * k, etirement.haut * k);
  // le bas : bande par bande
  for (let sy = etirement.haut; sy < dessin.taille; sy += etirement.bande) {
    let t = math.mapClamped(sy, etirement.haut, etirement.plein, 0, 1);
    t = t * t * (3 - 2 * t); // départ et arrivée en douceur
    const s = Math.max(1 + (etire * dirX * dessin.echelle * t) / etirement.largeur, 0.5); // étirement à droite
    const g = (etire * dirY * dessin.echelle * t) / etirement.largeur; // pente vers le haut
    const h = Math.min(etirement.bande, dessin.taille - sy);
    const dy = oy + sy * k;
    ctx.drawImage(image, 0, sy, p, h, ox, dy, p * k + 0.5, h * k + 1);
    ctx.save();
    ctx.transform(s * k, g * k, 0, k, ox + p * k, dy); // étire en x, penche en y
    ctx.drawImage(image, p, sy, reste, h, 0, 0, reste, h + 1);
    ctx.restore();
  }
}

// ─── LE GANT (remplace le curseur) : ouvert au repos, fermé quand le clic est maintenu ───
// Les 2 PNG font 500 × 500 px. Le point (220, 170) du PNG (le milieu de la paume) tombe sur la souris.
const imageGantOpen = new Image();
imageGantOpen.src = "assets/01_Gant_Open.png";
const imageGantClose = new Image();
imageGantClose.src = "assets/01_Gant_Close.png";
const gant = { taille: 300, pointX: 220, pointY: 170 }; // taille en unités ; point sur la souris en pixels du PNG
canvas.style.cursor = "none";

// Rotation du gant, avec un petit ressort pour qu'elle ait du poids
const gantRotation = {
  angle: 0,
  vitesse: 0,
  raideur: 0.12, // plus grand = il tourne plus vite vers son angle
  amorti: 0.78, // plus petit = il se calme plus vite (moins de balancement)
  penche: 0.015, // combien il penche quand on bouge la souris
  doigts: Math.atan2(80 - 420, 150 - 380), // direction poignet → doigts dans le PNG
};
let ancienX = 0;
let ancienY = 0;

// Ramène un angle entre -PI et PI (pour toujours tourner par le chemin le plus court)
function angleCourt(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

let tire = false;
const resistance = 0.5;

// ─── LE PETIT (PNG 500 × 500 px) ───
// On le place par le milieu du bas de son dessin (pixel 261, 459) : pratique pour le poser au sol.
const imageBebe = new Image();
imageBebe.src = "assets/01_Bebe_Mouton.png";
const imageBebe2 = new Image();
imageBebe2.src = "assets/01_Bebe_Mouton-02.png"; // il alterne entre ses 2 dessins, comme sa mère
// PNG de 2000 × 2000 px ; on le place par le milieu du bas de son dessin (pixel 1050, 1840)
const bebeDessin = { taille: 2000, tailleDebut: 230, tailleFin: 360, pointX: 1050, pointY: 1840 }; // tailles en unités
let tailleBebe = bebeDessin.tailleDebut; // il grandit en sortant

const bebe = {
  x: 60, // caché derrière le corps de la mère au début
  y: 390, // y = le bas du petit
  vx: 0,
  vy: 0,
  auSol: false,
};
const sol = 425; // le sol : le bas des sabots de la mère
const gravite = 0.9;
const elan = { x: 7, y: -12 }; // le "pop" à la naissance

// Étirement du petit pendant qu'on tire : 1 = normal, plus = étiré en largeur
let largeurBebe = 1;

// NE ---------
let ne = false

// ─── SORTIE (après la naissance, la mère et le petit partent à droite) ───
let attente = 0; // temps écoulé depuis la naissance, en secondes
let decalage = 0; // de combien la mère est partie vers la droite
let decalageBebe = 0; // pareil pour le petit, avec un léger retard

// ─── ENTRÉE (au début, la mère arrive par la gauche, le petit encore dedans) ───
let entree = null; // décalage de la mère pendant l'arrivée (calculé à la 1re image)
let arrive = false; // true quand elle est à sa place : on peut commencer à tirer

// ─── MARCHE (les mêmes réglages que le 2 : vitesse et petits sauts) ───
const vitesseMax = 5; // vitesse de marche (entrée et sortie)
const acceleration = 0.08; // sortie : plus petit = départ plus doux
let vitesse = 0; // vitesse actuelle de la mère à la sortie
const rebond = 44; // hauteur des petits sauts de marche
const pas = 200; // distance parcourue pendant un pas
const freinEntree = 0.03; // plus petit = elle ralentit plus tôt avant de s'arrêter



// ─── BOUCLE D'ANIMATION (rejouée à chaque image) ────────
function update(dt) {
  // ─── ÉCRAN : fond blanc, centre, unité, origine au centre ───
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const x = canvas.width / 2;
  const y = canvas.height / 2;

  const u = canvas.height / 1360;

  ctx.translate(x, y);

  // ─── CURSEUR ───
  curseur.x = (input.getX() - x) / u;
  curseur.y = (input.getY() - y) / u;

  // ─── ENTRÉE : la mère avance depuis la gauche, puis ralentit jusqu'à sa place ───
  if (entree === null) {
    entree = -x / u - 240; // la mère est entièrement hors de l'écran
  }
  let sautEntree = 0;
  if (!arrive) {
    const reste = -entree; // distance qu'il lui reste à parcourir
    const vitesseEntree = Math.min(vitesseMax, reste * freinEntree + 0.3);
    entree = entree + vitesseEntree;
    // petits sauts qui s'éteignent quand elle s'arrête
    sautEntree =
      -Math.abs(Math.sin((entree / pas) * Math.PI)) * rebond * (vitesseEntree / vitesseMax);
    if (entree >= 0) {
      entree = 0;
      arrive = true;
    }
  }

  // étirement visible des fesses (le ressort part de 103)
  let etire = (ressort.position - 103) * etirement.force;

  if (
    arrive &&
    input.isDown() &&
    math.dist(prise.x + etire * dirX, prise.y + etire * dirY, curseur.x, curseur.y) < prise.rayon
  ) {
    tire = true;
  }
  if (!input.isPressed()) {
    tire = false;
  }
  if (tire && !ne) {
    // on ne compte que le tirage dans la direction de la diagonale
    const tirage = (curseur.x - prise.x) * dirX + (curseur.y - prise.y) * dirY;
    ressort.target = 103 + math.clamp(tirage * resistance, 0, 400);
    if (Math.random() < 0.01) {
    ressort.velocity = ressort.velocity - 300;
  }
  }
  else {
    ressort.target = 103;
  }
  
  ressort.step(dt);
  // (quand le ressort revient trop loin, on limite : les fesses se tassent juste un peu)
  etire = Math.max((ressort.position - 103) * etirement.force, -20);

  // ─── LE PETIT ───
  const progression = math.mapClamped(ressort.position, 103, 503, 0, 1);
  if (!ne) {
    // il glisse avec les fesses qui s'étirent, et s'étire avec elles
    const sortie = Math.max(etire, 0); // le petit ne recule jamais plus loin que sa place de départ
    bebe.x = 60 + sortie * dirX + progression * 60;
    bebe.y = 390 + sortie * dirY * 0.8;
    tailleBebe = math.lerp(bebeDessin.tailleDebut, bebeDessin.tailleFin, progression);
    largeurBebe = 1 + 0.25 * progression;
    if (progression > 0.9) {
      // NAISSANCE : il est éjecté, les fesses reviennent d'un coup
      ne = true;
      if (sonSortie) {
        sonSortie.play({ volume: sonEtirement.volumeSortie }); // le splash de la fin
      }
      if (sonBebe) {
        sonBebe.play({ volume: volumeBebe }); // le bébé pousse son premier cri
      }
      bebe.vx = elan.x;
      bebe.vy = elan.y;
    }
  } else {
    tailleBebe = bebeDessin.tailleFin;
    largeurBebe = math.lerp(largeurBebe, 1, 0.15); // reprend sa forme, sans rebond
    if (!bebe.auSol) {
      bebe.vy = bebe.vy + gravite;
      bebe.x = bebe.x + bebe.vx;
      bebe.y = bebe.y + bebe.vy;
      bebe.vx = bebe.vx * 0.97;
      if (bebe.y >= sol) {
        // il atterrit
        bebe.y = sol;
        bebe.auSol = true;
      }
    }
  }

  // ─── SORTIE ───
  // Après la naissance : 1 seconde de pause, puis la mère avance vers la droite
  if (ne) {
    attente = attente + dt;
    if (attente > 1) {
      vitesse = Math.min(vitesse + acceleration, vitesseMax);
      decalage = decalage + vitesse;
    }
  }
  // Le petit suit le mouvement de sa mère, avec un léger retard
  decalageBebe = math.lerp(decalageBebe, decalage, 0.08);

  // Petits sauts de marche à la sortie (chacun à son rythme)
  let saut = 0;
  let sautBebe = 0;
  if (decalage > 0) {
    saut = -Math.abs(Math.sin((decalage / pas) * Math.PI)) * rebond;
  }
  if (decalageBebe > 0.5) {
    // le petit fait des pas plus courts et des sauts plus petits
    sautBebe = -Math.abs(Math.sin((decalageBebe / (pas * 0.5)) * Math.PI)) * rebond * 0.5;
  }

  // Fin : le bord gauche de la mère ET celui du petit ont passé le bord droit
  if (-250 + decalage > x / u && bebe.x - 110 + decalageBebe > x / u) {
    console.log("fini");
  }

  // FESSE : tout derrière (le petit passe entre ce trait et le corps)
  ctx.save();
  ctx.translate((decalage + entree) * u, (saut + sautEntree) * u);
  collerEtire(imageFesse, u, etire);
  ctx.restore();

  ctx.save();
  ctx.translate(
    (bebe.x + decalageBebe + entree) * u,
    (bebe.y + sautEntree + sautBebe) * u,
  );
  ctx.scale(largeurBebe, 1 / largeurBebe); // plus large = moins haut (il garde son volume)
  const kb = (tailleBebe / bebeDessin.taille) * u;
  const imageB = Math.floor(tempsMouton / dureeImageMouton) % 2 === 0 ? imageBebe : imageBebe2;
  ctx.drawImage(imageB, -bebeDessin.pointX * kb, -bebeDessin.pointY * kb, bebeDessin.taille * kb, bebeDessin.taille * kb);
  ctx.restore();
  

  
  // MERE (corps : devant le petit)
  ctx.save();
  ctx.translate((decalage + entree) * u, (saut + sautEntree) * u);
  tempsMouton = tempsMouton + dt;
  let imageM = Math.floor(tempsMouton / dureeImageMouton) % 2 === 0 ? imageMouton : imageMouton2;
  if (cri.temps > 0) {
    imageM = imageMouton3; // elle crie : la frame 3 remplace l'alternance 1-2 le temps du cri
  }
  collerEtire(imageM, u, etire);
  ctx.restore();
  
  
  // ─── CRIS DE LA MÈRE ───
  cri.temps = cri.temps - dt;
  cri.attente = cri.attente - dt;
  const forceTire = tire && !ne ? math.mapClamped(ressort.position, 103, 503, 0.3, 1) : 0;
  const chanceCri = forceTire > 0 ? cri.chanceTire * forceTire : cri.chanceRepos;
  if (cri.attente <= 0 && Math.random() < chanceCri * dt) {
    crier(forceTire);
  }

  // ─── SON DE L'ÉTIREMENT ───
  // on tire (et le bébé n'est pas encore né) : le son élastique monte avec la tension,
  // et devient un peu plus aigu plus on tire. Sinon il s'éteint vite.
  const tension = math.mapClamped(ressort.position, 103, 503, 0, 1);
  const volumeEtirement = tire && !ne ? sonEtirement.volume * (0.35 + 0.65 * tension) : 0;
  sonEtirement.volumeActuel = math.lerp(
    sonEtirement.volumeActuel,
    volumeEtirement,
    volumeEtirement > sonEtirement.volumeActuel ? 0.3 : 0.25,
  );
  if (etirementSon) {
    etirementSon.setVolume(sonEtirement.volumeActuel);
    etirementSon.setRate(0.9 + 0.3 * tension);
  }

  // ─── LE GANT ───
  // à chaque clic (le gant se ferme) et à chaque lâcher (il s'ouvre) : bruit de tissu
  const gantFerme = input.isPressed();
  const gantBouge = gantFerme !== gantFermeAvant;
  gantFermeAvant = gantFerme;
  if (gantBouge && sonsGrab.length > 0) {
    let n = Math.floor(Math.random() * sonsGrab.length);
    if (n === dernierGrab && sonsGrab.length > 1) {
      n = (n + 1) % sonsGrab.length; // jamais le même que la dernière fois
    }
    dernierGrab = n;
    sonsGrab[n].play({ volume: volumeGrab * (0.85 + Math.random() * 0.15), rate: 0.95 + Math.random() * 0.1 });
  }
  // Vitesse de la souris (en unités par image)
  const vitesseX = curseur.x - ancienX;
  const vitesseY = curseur.y - ancienY;
  ancienX = curseur.x;
  ancienY = curseur.y;
  // Angle visé : quand il tire, les doigts pointent vers la fesse attrapée ;
  // sinon il penche un peu selon le mouvement, comme s'il avait du poids
  let cible = math.clamp(vitesseX * gantRotation.penche - vitesseY * gantRotation.penche * 0.5, -0.7, 0.7);
  const priseX = prise.x + etire * dirX + decalage + entree;
  const priseY = prise.y + etire * dirY;
  const distancePrise = math.dist(curseur.x, curseur.y, priseX, priseY);
  if (tire && !ne && distancePrise > 30) {
    const versPrise = Math.atan2(priseY - curseur.y, priseX - curseur.x);
    cible = angleCourt(versPrise - gantRotation.doigts);
  }
  // petit ressort angulaire
  gantRotation.vitesse =
    (gantRotation.vitesse + angleCourt(cible - gantRotation.angle) * gantRotation.raideur) *
    gantRotation.amorti;
  gantRotation.angle = gantRotation.angle + gantRotation.vitesse;

  const imageG = input.isPressed() ? imageGantClose : imageGantOpen;
  ctx.save();
  ctx.translate(curseur.x * u, curseur.y * u);
  ctx.rotate(gantRotation.angle);
  const k = (gant.taille / 500) * u;
  ctx.drawImage(imageG, -gant.pointX * k, -gant.pointY * k, 500 * k, 500 * k);
  ctx.restore();
}
