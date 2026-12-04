// ═══════════════════════════════════════════════════════
//  COUNTDOWN — CHIFFRE 3 : le berger fait passer ses moutons
// ═══════════════════════════════════════════════════════

// ─── MISE EN PLACE (exécuté une seule fois) ─────────────

import { createEngine } from "countdown-engine";

const { renderer, input, math, run, finish, audio } = createEngine();

const { ctx, canvas } = renderer;

canvas.style.cursor = "none"; // on cache la flèche : c'est le chien qui la remplace

run(update);

// ─── SONS D'AMBIANCE (en boucle, en arrière-plan, du début à la fin) ───
// Les 2 fichiers ont été mis au même niveau sonore : on règle juste le dosage ici (0 à 1).
const volumeForet = 0.45; // la forêt : le fond continu
const volumeMoutons = 0.5; // les bêlements : par-dessus, plus discrets
audio.load({ src: "assets/03_Ambiance_Foret.mp3", loop: true }).then((son) => {
  son.play({ volume: volumeForet });
});
audio.load({ src: "assets/03_Ambiance_Moutons.mp3", loop: true }).then((son) => {
  son.play({ volume: volumeMoutons });
});

// ─── BRUITAGES ───
// Les aboiements : 3 vrais aboiements isolés, joués au hasard quand le chien s'approche des moutons.
// Un aboiement est toujours joué en entier (jamais coupé).
const aboiements = [];
for (let i = 1; i <= 3; i++) {
  audio.load("assets/03_Aboiement_" + i + ".mp3").then((son) => aboiements.push(son));
}
const aboiement = {
  volume: 0.35,
  distance: 260, // le chien aboie quand un mouton est plus près que ça
  chance: 0.04, // chance d'aboyer à chaque image (quand il s'approche)
  pauseMin: 0.5, // silence minimum entre 2 aboiements, en secondes (en plus de la durée de l'aboiement)
  pauseMax: 1.6,
  attente: 0, // temps avant de pouvoir aboyer à nouveau
};
let ancienneDistanceChien = 9999;

// Le grincement du portail : il grince tant qu'une porte bouge, plus fort si elle bouge vite
let grincement = null;
audio.load("assets/03_Portail_Grince.mp3").then((son) => (grincement = son));
const grince = {
  volume: 0.5, // volume maximum
  vitesseMin: 0.4, // vitesse de la porte (radians par seconde) à partir de laquelle elle grince
  vitessePleine: 3, // à cette vitesse, le grincement est à fond
};

// ─── MÉMOIRE (variables qui gardent leur valeur entre les images) ───

let camera = 1800;

let temps = 0;
const marche = 0.04; // force de marche du troupeau pendant l'intro
const dureeIntro = 1; // durée de l'arrivée du troupeau, en secondes

const errance = 0.6;

const curseur = {
  x: 0,
  y: 0,
  radius: 60,
  forcePush: 1,
  peur: 200, // distance à partir de laquelle les moutons fuient le berger
};

// ─── COMPORTEMENT DU TROUPEAU ───
const instinct = 0.001; // attirance de chaque mouton (dehors) vers le centre du troupeau (dehors)
const paturage = { x: -600, y: -430, rayon: 240 }; // zone invisible devant l'entrée
const rappel = 0.04; // force (douce) qui ramène un mouton trop loin dans la zone de pâturage
const cachette = 0.3; // force qui empêche un mouton dehors d'aller sous ou au-dessus du 3
const recoin = 0.3; // force qui chasse les moutons du recoin derrière la porte du haut ouverte
const entree = { x: -230, y: -469, rayon: 380 }; // juste derrière la porte du haut
const attirance = 0.1; // porte du haut ouverte : un mouton guidé (ou tout près) est attiré vers l'entrée
const avance = 0.06; // dedans : force qui mène chaque mouton vers sa place dans le 3
const tolerancePlace = 50; // dedans : à cette distance de sa place, le mouton arrête d'avancer
const chanceBras = 0.15; // part des moutons qui vont se mettre dans le bras du milieu du 3
const appel = 0.08; // force qui attire les moutons vers la porte du bas, puis vers la droite

// ─── DÉROULEMENT ───
// "pature" : le troupeau est dehors, on le fait entrer dans le 3
// "enclos" : tous les moutons sont entrés, on attend que la porte du bas s'ouvre
// "sortie" : la porte du bas est ouverte, les moutons sortent d'eux-mêmes vers la droite
// "depart" : tous sont sortis du 3, la caméra suit le troupeau et le 3 part vers la gauche
// "partir" : le 3 a disparu, les moutons finissent de quitter l'écran à droite
// "fini"   : l'écran est blanc, on passe au chiffre suivant
let phase = "pature";
let vitesseCamera = 0; // vitesse de la caméra qui suit le troupeau
const vitesseCameraMax = 1.8; // à peu près la vitesse de marche des moutons

// ─── DESSINS DE L'ENCLOS ET DES PORTES ───
// Les 3 PNG font 2000 × 2000 px et se superposent exactement (même cadrage).
// Mesuré sur l'image d'exemple : 1 unité = 1.568 px du dessin,
// et le centre de l'écran (0, 0) tombe sur le pixel (1085.4, 1069.5) du dessin.
const imageEnclos = new Image();
imageEnclos.src = "assets/03_Enclos.png";
const imagePorteHaut = new Image();
imagePorteHaut.src = "assets/03_Portail_Haut.png";
const imagePorteBas = new Image();
imagePorteBas.src = "assets/03_Portail_Bas.png";
const dessin = { echelle: 1.568, origineX: 1085.4, origineY: 1069.5, taille: 2000 };

// Affiche le gabarit (traits de couleur et piquets invisibles) pour vérifier les collisions
const afficherGabarit = false;

// ─── LE CHIEN (remplace le curseur, vu de dessus, tête vers la droite) ───
const imageChien = new Image();
imageChien.src = "assets/03_Dog.png";
const tailleChien = 140; // taille du dessin du chien, en unités
const chien = { x: 0, y: 0, angle: 0 }; // il suit la souris avec un peu de retard
const suiviChien = 0.25; // à quelle vitesse il rattrape la souris (0 à 1)

// ─── IMAGE DU MOUTON (vu de dessus, tête vers la droite) ───
const imageMouton = new Image();
imageMouton.src = "assets/03_Sheep_TopView.png";
const tailleMouton = 4; // taille du dessin par rapport au radius du mouton (plus grand = plus gros)
const virage = 0.04; // vitesse à laquelle un mouton se tourne vers où il va (0 à 1)
const virageMax = 0.035; // il ne tourne jamais plus vite que ça par image (en radians) : rotation calme
const lissage = 0.06; // sa direction suit sa marche "en moyenne" : les petites bousculades ne le font pas tourner
const vitesseMinTourne = 0.35; // en dessous de cette vitesse (moyenne), il ne tourne pas

const troupeau = [];
for (let i = 0; i < 100; i++) {
  troupeau.push({
    x: math.map(Math.random(), 0, 1, -1800, -900),
    y: math.map(Math.random(), 0, 1, -520, -300),
    vx: 0,
    vy: 0,
    radius: 20,
    angle: 0, // direction dans laquelle le mouton regarde (0 = vers la droite)
    marcheX: 0, // sa marche "moyenne" (lissée), qui décide où il regarde
    marcheY: 0,
    forcePush: 0.2,
  });
}

const espacement = 30;

const murs = [];

function planterLigne(x1, y1, x2, y2) {
  const longueur = math.dist(x1, y1, x2, y2);
  const nbPiquets = Math.round(longueur / espacement);

  for (let i = 0; i < nbPiquets; i++) {
    const t = i / (nbPiquets - 1);
    murs.push({
      x: math.lerp(x1, x2, t),
      y: math.lerp(y1, y2, t),
      radius: 10,
      forcePush: 1.5,
    });
  }
}

// Clôture : une ligne par segment du contour du 3 (pas les portes)
// Trait A : haut du 3, puis côté droit jusqu'à la porte du bas
planterLigne(-300, -529, 200, -529); // haut du 3
planterLigne(200, -529, 200, 300); // côté droit (jusqu'à la porte du bas)
// Trait B : de la charnière du bas, tout l'intérieur, jusqu'à la charnière du haut
planterLigne(200, 420, -300, 420); // dessous du 3
planterLigne(-300, 420, -300, 300); // bout gauche de la barre du bas
planterLigne(-300, 300, 80, 300); // dessus de la barre du bas
planterLigne(80, 300, 80, 5); // intérieur, partie basse
planterLigne(80, 5, -150, 5); // dessous du bras du milieu
planterLigne(-150, 5, -150, -115); // bout gauche du bras du milieu
planterLigne(-150, -115, 80, -115); // dessus du bras du milieu
planterLigne(80, -115, 80, -409); // intérieur, partie haute
planterLigne(80, -409, -300, -409); // dessous de la barre du haut

// ─── PIQUETS DES PORTES ───
// Comme planterLigne, mais dans un enclos à part (piquetsPortes),
// parce qu'il est vidé et replanté à chaque image (les portes tournent)
let piquetsPortes = [];

function planterPorte(x1, y1, x2, y2) {
  const longueur = math.dist(x1, y1, x2, y2);
  const nb = Math.max(2, Math.round(longueur / espacement));
  for (let i = 0; i < nb; i++) {
    const t = i / (nb - 1);
    piquetsPortes.push({
      x: math.lerp(x1, x2, t),
      y: math.lerp(y1, y2, t),
      radius: 10,
      forcePush: 3,
    });
  }
}

// ─── LES DEUX PORTES (une fiche par porte) ───
// charniere : le point fixe autour duquel la porte tourne
// longueur  : la taille de la porte
// angleRepos: la direction de la porte FERMÉE (-PI/2 = vers le haut, 0 = vers la droite)
// angle     : de combien elle est ouverte (0 = fermée)
// tenue     : est-ce que la souris la tient en ce moment ?
const portes = [
  {
    nom: "haut",
    // charnière EN HAUT : ouverte, la porte se couche au-dessus de l'entrée
    // et guide le troupeau vers l'intérieur comme un entonnoir
    charniereX: -331, // le rond du haut de la porte dessinée
    charniereY: -533,
    longueur: 124,
    image: imagePorteHaut,
    angleRepos: Math.PI / 2,
    angle: 0,
    tenue: false,
    couleur: "purple",
    ancienAngle: 0, // pour mesurer à quelle vitesse elle bouge (le grincement)
    son: null, // le grincement en cours
    finSon: 0, // quand le grincement en cours sera fini (en secondes)
    volumeSon: 0,
    angleMin: math.toRadian(0),
    angleMax: math.toRadian(140), // pas plus : sinon la porte passe sur le poteau dessiné
  },
  {
    nom: "bas",
    charniereX: 231, // le rond du bas de la porte dessinée
    charniereY: 424,
    longueur: 138,
    image: imagePorteBas,
    angleRepos: -Math.PI / 2,
    angle: 0,
    tenue: false,
    couleur: "green",
    ancienAngle: 0,
    son: null,
    finSon: 0,
    volumeSon: 0,
    angleMin: math.toRadian(0),
    angleMax: math.toRadian(140), // pas plus : sinon la porte passe sur le poteau dessiné
  },
];

// Calcule où est le bout libre (la poignée) d'une porte, selon son angle
function placerBout(porte) {
  const direction = porte.angleRepos + porte.angle;
  porte.boutX = porte.charniereX + porte.longueur * Math.cos(direction);
  porte.boutY = porte.charniereY + porte.longueur * Math.sin(direction);
}

const courant = 0.05;

// Est-ce que ce point est à l'intérieur du couloir du 3 ?
// Le couloir = 4 rectangles : barre du haut, colonne de droite, bras du milieu, barre du bas
// ─── REMPLIR LE 3 ───
// Le couloir du 3 (positions relatives au 3, sans la caméra) :
// haut (y < -409), colonne de droite, bras du milieu (à gauche de la colonne), bas (y > 300)
function zoneDe(px, py) {
  if (py >= 300) return "bas";
  if (py <= -409) return "haut";
  if (px <= 80) return "bras";
  return "colonne";
}

// Un point de passage pour aller de (px,py) à (cx,cy) sans traverser les murs
function prochainPoint(px, py, cx, cy) {
  const zm = zoneDe(px, py);
  const zt = zoneDe(cx, cy);
  if (zm === zt) return { x: cx, y: cy };

  if (zm === "haut") {
    return px < 120 ? { x: 140, y: -455 } : { x: 140, y: -300 };
  }
  if (zm === "bas") {
    if (px < 120) return { x: 140, y: 330 };
    return zt === "haut" ? { x: 140, y: -300 } : { x: 100, y: -55 };
  }
  if (zm === "bras") {
    return { x: 100, y: -55 };
  }
  // colonne
  if (zt === "haut") return { x: 140, y: -440 };
  if (zt === "bas") return { x: 140, y: 330 };
  return { x: 100, y: -55 };
}

// Chaque mouton qui entre reçoit une place : le premier entré va tout au fond,
// les suivants se placent de plus en plus près de l'entrée, un peu au hasard
function choisirPlace(rang) {
  const decalage = math.map(Math.random(), 0, 1, -35, 35);
  if (Math.random() < chanceBras) {
    return { x: math.map(Math.random(), 0, 1, -110, 40), y: -55 + decalage };
  }
  const total = 1569; // longueur du couloir : haut 370 + colonne 829 + bas 370
  const rangMax = troupeau.length;
  const s = math.map((rang + Math.random()) / rangMax, 0, 1, total, 100);
  if (s < 370) return { x: -230 + s, y: -469 + decalage };
  if (s < 1199) return { x: 140 + decalage, y: -469 + (s - 370) };
  return { x: 140 - (s - 1199), y: 360 + decalage };
}

let nbEntres = 0; // combien de moutons ont déjà reçu leur place

function dansRect(px, py, x1, y1, x2, y2) {
  return px > x1 && px < x2 && py > y1 && py < y2;
}
function estDansLe3(px, py) {
  return (
    dansRect(px, py, -300, -529, 200, -409) || // barre du haut
    dansRect(px, py, 80, -529, 200, 420) || // colonne de droite
    dansRect(px, py, -150, -115, 200, 5) || // bras du milieu
    dansRect(px, py, -300, 300, 200, 420) // barre du bas
  );
}

// ─── BOUCLE D'ANIMATION (rejouée à chaque image) ────────
function update(dt) {
  // ─── ÉCRAN : centre, unité, origine au centre ───
  const x = canvas.width / 2;
  const y = canvas.height / 2;

  const u = canvas.height / 1360;

  ctx.translate(x, y);

  // ─── CURSEUR ───
  curseur.x = (input.getX() - x) / u;
  curseur.y = (input.getY() - y) / u;

  if (afficherGabarit) {
    // la zone de peur des moutons
    ctx.beginPath();
    ctx.arc(curseur.x * u, curseur.y * u, curseur.peur * u, 0, Math.PI * 2);
    ctx.stroke();
  }

  temps = temps + dt;

  // Intro : le 3 arrive depuis la droite et ralentit
  if (temps > 3 && phase !== "depart" && phase !== "partir" && phase !== "fini") {
    camera = math.lerp(camera, 0, 0.002);
  }

  // Départ : la caméra suit le troupeau qui marche vers la droite.
  // Elle démarre doucement, le 3 glisse vers la gauche, et les moutons
  // (déplacés du même pas que la caméra) restent à l'écran en marchant.
  if (phase === "depart") {
    vitesseCamera = Math.min(vitesseCamera + 0.02, vitesseCameraMax);
    camera = camera - vitesseCamera;
    for (const mouton of troupeau) {
      mouton.x = mouton.x - vitesseCamera;
    }

    // Le bord droit du dessin de l'enclos (x ≈ 345) a quitté l'écran à gauche → la caméra s'arrête
    if (345 + camera < -x / u - 20) {
      phase = "partir";
    }
  }

  // ─── CONTOUR DU 3 (avec deux trous pour les portes) ───
  ctx.save();
  ctx.translate(camera * u, 0);

  // Le dessin de l'enclos, placé pour que son pixel "origine" tombe sur (0, 0)
  const tailleDessin = (dessin.taille / dessin.echelle) * u;
  ctx.drawImage(
    imageEnclos,
    (-dessin.origineX / dessin.echelle) * u,
    (-dessin.origineY / dessin.echelle) * u,
    tailleDessin,
    tailleDessin,
  );

  if (afficherGabarit) {
  // Trait A (bleu) : haut du 3, puis côté droit jusqu'à la porte du bas
  ctx.beginPath();
  ctx.strokeStyle = "blue";
  ctx.moveTo(-300 * u, -529 * u);
  ctx.lineTo(200 * u, -529 * u);
  ctx.lineTo(200 * u, 300 * u);
  ctx.stroke();

  // Trait B (rouge) : de la charnière du bas, tout l'intérieur, jusqu'à la charnière du haut
  ctx.beginPath();
  ctx.strokeStyle = "red";
  ctx.moveTo(200 * u, 420 * u);
  ctx.lineTo(-300 * u, 420 * u);
  ctx.lineTo(-300 * u, 300 * u);
  ctx.lineTo(80 * u, 300 * u);
  ctx.lineTo(80 * u, 5 * u);
  ctx.lineTo(-150 * u, 5 * u);
  ctx.lineTo(-150 * u, -115 * u);
  ctx.lineTo(80 * u, -115 * u);
  ctx.lineTo(80 * u, -409 * u);
  ctx.lineTo(-300 * u, -409 * u);
  ctx.stroke();
  }

  // ─── PORTES : attraper, suivre la souris, dessiner, planter les piquets ───
  piquetsPortes = [];

  for (const porte of portes) {
    // Où est la poignée en ce moment ?
    placerBout(porte);
    if (
      input.isDown() &&
      math.dist(porte.boutX + camera, porte.boutY, curseur.x, curseur.y) < 50
    ) {
      porte.tenue = true;
    }
    if (!input.isPressed()) {
      porte.tenue = false;
    }

    // MOMENT 2 — SUIVRE : tant que la porte est tenue, elle pointe vers la souris
    if (porte.tenue) {
      const dx = curseur.x - (porte.charniereX + camera);
      const dy = curseur.y - porte.charniereY;
      porte.angle = Math.atan2(dy, dx) - porte.angleRepos;

      const milieu = (porte.angleMin + porte.angleMax) / 2;
      porte.angle = math.wrap(porte.angle - milieu, Math.PI * 2) + milieu;
      porte.angle = math.clamp(porte.angle, porte.angleMin, porte.angleMax);
      placerBout(porte);
    }

    // Une porte lâchée après plus de 45° finit de s'ouvrir toute seule (jusqu'à 138°, presque à fond)
    if (!porte.tenue && porte.angle > math.toRadian(45)) {
      porte.angle = math.lerp(porte.angle, math.toRadian(138), 0.08);
      placerBout(porte);
    }

    // GRINCEMENT : plus la porte tourne vite, plus elle grince fort.
    // On relance le grincement seulement quand le précédent est fini (jamais coupé),
    // et on baisse doucement son volume quand la porte s'arrête.
    const vitessePorte = Math.abs(porte.angle - porte.ancienAngle) / Math.max(dt, 0.001);
    porte.ancienAngle = porte.angle;
    if (grincement && vitessePorte > grince.vitesseMin && temps > porte.finSon) {
      const rate = 0.9 + Math.random() * 0.2; // jamais 2 fois exactement le même
      porte.son = grincement.play({ volume: porte.volumeSon, rate: rate });
      porte.finSon = temps + grincement.buffer.duration / rate;
    }
    const volumeVise = math.mapClamped(vitessePorte, grince.vitesseMin, grince.vitessePleine, 0, grince.volume);
    porte.volumeSon = math.lerp(porte.volumeSon, volumeVise, volumeVise > porte.volumeSon ? 0.4 : 0.08);
    if (porte.son) {
      porte.son.setVolume(porte.volumeSon);
    }

    // Dessin de la porte : on se place sur la charnière, on tourne de l'angle d'ouverture,
    // puis on colle le PNG décalé pour que sa charnière dessinée tombe sur (0, 0)
    ctx.save();
    ctx.translate(porte.charniereX * u, porte.charniereY * u);
    ctx.rotate(porte.angle);
    ctx.drawImage(
      porte.image,
      (-dessin.origineX / dessin.echelle - porte.charniereX) * u,
      (-dessin.origineY / dessin.echelle - porte.charniereY) * u,
      tailleDessin,
      tailleDessin,
    );
    ctx.restore();

    if (afficherGabarit) {
      ctx.beginPath();
      ctx.strokeStyle = porte.couleur;
      ctx.moveTo(porte.charniereX * u, porte.charniereY * u);
      ctx.lineTo(porte.boutX * u, porte.boutY * u);
      ctx.stroke();
    }

    // Piquets de la porte, de la charnière jusqu'au bout
    planterPorte(porte.charniereX, porte.charniereY, porte.boutX, porte.boutY);
  }

  // Toute la clôture = piquets fixes + piquets des portes
  const clotures = murs.concat(piquetsPortes);

  // PIQUETS ---------------
  if (afficherGabarit) {
    for (const piquet of clotures) {
      ctx.beginPath();
      ctx.arc(piquet.x * u, piquet.y * u, piquet.radius * u, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
      ctx.restore();


  // ─── TROUPEAU : poussée, frein, mouvement, dessin ───

  // Le centre du troupeau = la moyenne des positions des moutons encore DEHORS
  // (ceux qui sont entrés ne doivent pas rappeler les autres vers l'extérieur)
  let centreX = 0;
  let centreY = 0;
  let nbDehors = 0;
  for (const mouton of troupeau) {
    if (!estDansLe3(mouton.x - camera, mouton.y)) {
      centreX = centreX + mouton.x;
      centreY = centreY + mouton.y;
      nbDehors = nbDehors + 1;
    }
  }
  if (nbDehors > 0) {
    centreX = centreX / nbDehors;
    centreY = centreY / nbDehors;
  }

  // La porte du haut est-elle ouverte ? (plus de 45° vers l'extérieur)
  const entreeOuverte = portes[0].angle > math.toRadian(45);

  let dedans = 0; // combien de moutons sont dans le 3
  let sortis = 0; // combien de moutons sont sortis du 3 par la porte du bas
  let horsEcran = 0; // combien de moutons ont quitté l'écran à droite

  for (const mouton of troupeau) {
    // 1. LA PEUR : plus le berger est proche, plus le mouton fuit fort
    const dx = mouton.x - curseur.x;
    const dy = mouton.y - curseur.y;
    const distance = math.dist(mouton.x, mouton.y, curseur.x, curseur.y);

    if (distance < curseur.peur) {
      const force = curseur.forcePush * (1 - distance / curseur.peur);
      mouton.vx = mouton.vx + (dx / distance) * force;
      mouton.vy = mouton.vy + (dy / distance) * force;
    }

    // 2. LA CLÔTURE : les piquets repoussent le mouton
    for (const piquet of clotures) {
      // la clôture est décalée par la caméra, comme son dessin
      const px = piquet.x + camera;
      const dx = mouton.x - px;
      const dy = mouton.y - piquet.y;
      const distance = math.dist(mouton.x, mouton.y, px, piquet.y);

      if (distance < mouton.radius + piquet.radius) {
        mouton.vx = mouton.vx + (dx / distance) * piquet.forcePush;
        mouton.vy = mouton.vy + (dy / distance) * piquet.forcePush;
      }
    }

    // 3. LES AUTRES MOUTONS : ils se bousculent
    for (const autre of troupeau) {
      if (autre === mouton) {
        continue;
      }
      const dx = mouton.x - autre.x;
      const dy = mouton.y - autre.y;
      const distance = math.dist(mouton.x, mouton.y, autre.x, autre.y);
      if (distance < mouton.radius + autre.radius) {
        mouton.vx = mouton.vx + (dx / distance) * autre.forcePush;
        mouton.vy = mouton.vy + (dy / distance) * autre.forcePush;
      }
    }

    // 4. L'INTRO : au début, le troupeau entre en marchant
    // (chacun s'arrête de marcher en arrivant dans la zone de pâturage)
    if (temps < dureeIntro && mouton.x < paturage.x) {
      mouton.vx = mouton.vx + marche;
    }

    const estDedans = estDansLe3(mouton.x - camera, mouton.y);
    if (estDedans) {
      dedans = dedans + 1;
    }

    if (phase === "sortie" || phase === "depart" || phase === "partir") {
      // 5. LA SORTIE : attirés vers la porte du bas, puis ils marchent vers la droite
      if (mouton.x < 200 + camera) {
        // il suit le couloir jusqu'à la porte du bas (sans traverser les murs)
        const pt = prochainPoint(mouton.x - camera, mouton.y, 260, 360);
        const vx = pt.x + camera - mouton.x;
        const vy = pt.y - mouton.y;
        const d = Math.max(math.dist(mouton.x, mouton.y, pt.x + camera, pt.y), 1);
        mouton.vx = mouton.vx + (vx / d) * appel;
        mouton.vy = mouton.vy + (vy / d) * appel;
      } else if (phase !== "sortie" || mouton.x < 200 + camera + 300) {
        // dehors : il marche vers la droite…
        // …mais pendant la sortie, les premiers attendent un peu plus loin
        // que tout le troupeau soit sorti, pour partir ensemble
        mouton.vx = mouton.vx + appel;
      }
    } else {
      if (!estDedans) {
        // 6. L'INSTINCT DE TROUPEAU : attiré vers le centre du groupe (dehors)
        const vx = centreX - mouton.x;
        const vy = centreY - mouton.y;
        const d = math.dist(mouton.x, mouton.y, centreX, centreY);
        if (d > 80) {
          mouton.vx = mouton.vx + (vx / d) * instinct;
          mouton.vy = mouton.vy + (vy / d) * instinct;
        }

        // 7. LE PÂTURAGE : un mouton trop loin est ramené dans la zone
        const px = paturage.x - mouton.x;
        const py = paturage.y - mouton.y;
        const dp = math.dist(mouton.x, mouton.y, paturage.x, paturage.y);
        if (dp > paturage.rayon && temps > dureeIntro) {
          mouton.vx = mouton.vx + (px / dp) * rappel;
          mouton.vy = mouton.vy + (py / dp) * rappel;
        }

        // 7b. L'ENTRÉE : porte du haut ouverte → les moutons proches veulent entrer
        // (comme de vrais moutons qui suivent les premiers dans l'enclos)
        const ex = entree.x + camera - mouton.x;
        const ey = entree.y - mouton.y;
        const de = math.dist(mouton.x, mouton.y, entree.x + camera, entree.y);
        // seulement pour les moutons DEVANT la porte (à sa gauche),
        // sinon ceux qui sont sous ou au-dessus du 3 seraient tirés contre le mur
        const devantLaPorte = mouton.x < -300 + camera;
        // L'envie d'entrer ne vient que si le berger est derrière lui (il le guide),
        // ou si le mouton est déjà tout près de la porte (il suit les premiers)
        const guide = distance < curseur.peur * 1.4;
        const toutPres = de < 100;
        if (entreeOuverte && devantLaPorte && de < entree.rayon && (guide || toutPres)) {
          mouton.vx = mouton.vx + (ex / de) * attirance;
          mouton.vy = mouton.vy + (ey / de) * attirance;
        }

        // 7e. LE RECOIN : porte du haut ouverte, la zone derrière elle (au-dessus de la porte,
        // contre le haut du 3) est interdite : on chasse le mouton vers la gauche, hors du recoin
        const rx = mouton.x - camera;
        const dansLeRecoin = rx > portes[0].boutX - 40 && rx < -290 && mouton.y < -540;
        if (entreeOuverte && dansLeRecoin) {
          mouton.vx = mouton.vx - recoin;
        }

        // 7d. PAS DE CACHETTE : dehors, un mouton ne passe pas sous ni au-dessus du 3
        // (seule la hauteur de la porte reste libre, pour pouvoir entrer)
        const aHauteurDePorte = mouton.y > -529 && mouton.y < -409;
        if (mouton.x > -330 + camera && !aHauteurDePorte) {
          mouton.vx = mouton.vx - cachette;
        }
      } else {
        // 7c. DEDANS : chaque mouton rejoint sa place dans le 3, puis reste là (avec l'errance)
        if (!mouton.place) {
          mouton.place = choisirPlace(nbEntres);
          nbEntres = nbEntres + 1;
        }
        const reste = math.dist(
          mouton.x - camera,
          mouton.y,
          mouton.place.x,
          mouton.place.y,
        );
        if (reste > tolerancePlace) {
          const pt = prochainPoint(
            mouton.x - camera,
            mouton.y,
            mouton.place.x,
            mouton.place.y,
          );
          const fx = pt.x + camera - mouton.x;
          const fy = pt.y - mouton.y;
          const df = Math.max(math.dist(mouton.x, mouton.y, pt.x + camera, pt.y), 1);
          mouton.vx = mouton.vx + (fx / df) * avance;
          mouton.vy = mouton.vy + (fy / df) * avance;
        }
      }

    }

    // 8. L'ERRANCE : de temps en temps, un petit pas au hasard (jusqu'à la fin)
    if (Math.random() < 0.02) {
      const direction = Math.random() * Math.PI * 2;
      mouton.vx = mouton.vx + Math.cos(direction) * errance;
      mouton.vy = mouton.vy + Math.sin(direction) * errance;
    }

    // Frein et mouvement
    mouton.vx = mouton.vx * 0.96;
    mouton.vy = mouton.vy * 0.96;

    mouton.x = mouton.x + mouton.vx;
    mouton.y = mouton.y + mouton.vy;

    // Bords de l'écran : personne ne sort par le haut ou le bas
    mouton.y = math.clamp(
      mouton.y,
      -y / u + mouton.radius,
      y / u - mouton.radius,
    );

    // Le mouton se tourne vers où il marche (seulement s'il avance vraiment,
    // sinon il garde sa direction : il ne tourne pas sur lui-même à l'arrêt)
    // On regarde sa marche "moyenne" (lissée) et pas sa vitesse de l'instant,
    // sinon chaque petite bousculade le ferait tourner nerveusement
    mouton.marcheX = math.lerp(mouton.marcheX, mouton.vx, lissage);
    mouton.marcheY = math.lerp(mouton.marcheY, mouton.vy, lissage);
    const vitesseMouton = math.dist(0, 0, mouton.marcheX, mouton.marcheY);
    if (vitesseMouton > vitesseMinTourne) {
      const cible = Math.atan2(mouton.marcheY, mouton.marcheX);
      // écart entre l'angle actuel et la cible, ramené entre -PI et PI
      // (pour tourner par le plus court chemin, jamais faire un tour complet)
      const ecart = Math.atan2(Math.sin(cible - mouton.angle), Math.cos(cible - mouton.angle));
      mouton.angle = mouton.angle + math.clamp(ecart * virage, -virageMax, virageMax);
    }

    // Dessin du mouton : l'image, centrée sur le mouton et tournée
    const taille = mouton.radius * tailleMouton * u;
    ctx.save();
    ctx.translate(mouton.x * u, mouton.y * u);
    ctx.rotate(mouton.angle);
    ctx.drawImage(imageMouton, -taille / 2, -taille / 2, taille, taille);
    ctx.restore();

    // Sorti du 3 : le mouton a passé la porte du bas (à droite du 3)
    if (mouton.x - mouton.radius > 200 + camera) {
      sortis = sortis + 1;
    }
    // Sorti de l'écran : le mouton a quitté l'écran à droite
    if (mouton.x - mouton.radius > x / u) {
      horsEcran = horsEcran + 1;
    }
  }

  // ─── ABOIEMENTS : le chien aboie quand il s'approche des moutons ───
  let plusProche = 9999;
  for (const mouton of troupeau) {
    plusProche = Math.min(plusProche, math.dist(mouton.x, mouton.y, curseur.x, curseur.y));
  }
  const sApproche = plusProche < ancienneDistanceChien - 0.5; // il se rapproche du troupeau
  ancienneDistanceChien = plusProche;
  aboiement.attente = aboiement.attente - dt;
  if (
    phase !== "fini" &&
    aboiements.length > 0 &&
    plusProche < aboiement.distance &&
    sApproche &&
    aboiement.attente <= 0 &&
    Math.random() < aboiement.chance
  ) {
    const son = aboiements[Math.floor(Math.random() * aboiements.length)];
    const rate = 0.92 + Math.random() * 0.16;
    son.play({ volume: aboiement.volume * (0.8 + Math.random() * 0.2), rate: rate });
    // on attend la fin de l'aboiement + un petit silence au hasard avant le suivant
    aboiement.attente =
      son.buffer.duration / rate + aboiement.pauseMin + Math.random() * (aboiement.pauseMax - aboiement.pauseMin);
  }

  // ─── DÉROULEMENT : passer d'une phase à la suivante ───

  // Tous les moutons sont dans le 3 → on attend l'ouverture de la porte du bas
  if (phase === "pature" && dedans === troupeau.length) {
    phase = "enclos";
  }

  // La porte du bas est ouverte (plus de 45°) → les moutons sortent d'eux-mêmes
  if (phase === "enclos" && portes[1].angle > math.toRadian(45)) {
    phase = "sortie";
  }

  // Tous les moutons sont sortis du 3 → la caméra suit le troupeau, le 3 part à gauche
  if (phase === "sortie" && sortis === troupeau.length) {
    phase = "depart";
  }

  // Le 3 a disparu et tous les moutons ont quitté l'écran → écran blanc, fin
  if (phase === "partir" && horsEcran === troupeau.length) {
    phase = "fini";
    finish();
  }

  // ─── LE CHIEN : dessiné en dernier, par-dessus tout ───
  // Il court vers la souris, et se tourne dans la direction où il court
  const cdx = curseur.x - chien.x;
  const cdy = curseur.y - chien.y;
  if (math.dist(0, 0, cdx, cdy) > 3) {
    const cible = Math.atan2(cdy, cdx);
    const ecart = Math.atan2(Math.sin(cible - chien.angle), Math.cos(cible - chien.angle));
    chien.angle = chien.angle + ecart * 0.15;
  }
  chien.x = math.lerp(chien.x, curseur.x, suiviChien);
  chien.y = math.lerp(chien.y, curseur.y, suiviChien);

  if (phase !== "fini") {
    ctx.save();
    ctx.translate(chien.x * u, chien.y * u);
    ctx.rotate(chien.angle);
    ctx.drawImage(
      imageChien,
      (-tailleChien / 2) * u,
      (-tailleChien / 2) * u,
      tailleChien * u,
      tailleChien * u,
    );
    ctx.restore();
  }
}
