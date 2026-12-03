// ═══════════════════════════════════════════════════════
//  COUNTDOWN — CHIFFRE 3 : le berger fait passer ses moutons
// ═══════════════════════════════════════════════════════

// ─── MISE EN PLACE (exécuté une seule fois) ─────────────

import { createEngine } from "countdown-engine";

const { renderer, input, math, run, finish } = createEngine();

const { ctx, canvas } = renderer;

run(update);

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

const troupeau = [];
for (let i = 0; i < 100; i++) {
  troupeau.push({
    x: math.map(Math.random(), 0, 1, -1800, -900),
    y: math.map(Math.random(), 0, 1, -520, -300),
    vx: 0,
    vy: 0,
    radius: 20,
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
    charniereX: -300,
    charniereY: -529,
    longueur: 120,
    angleRepos: Math.PI / 2,
    angle: 0,
    tenue: false,
    couleur: "purple",
    angleMin: math.toRadian(0),
    angleMax: math.toRadian(170),
  },
  {
    nom: "bas",
    charniereX: 200,
    charniereY: 420,
    longueur: 120,
    angleRepos: -Math.PI / 2,
    angle: 0,
    tenue: false,
    couleur: "green",
    angleMin: math.toRadian(0),
    angleMax: math.toRadian(170),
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

  ctx.beginPath();
  ctx.arc(curseur.x * u, curseur.y * u, curseur.peur * u, 0, Math.PI * 2);
  ctx.stroke();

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

    // Le bord droit du 3 (x = 200) a quitté l'écran à gauche → la caméra s'arrête
    if (200 + camera < -x / u - 50) {
      phase = "partir";
    }
  }

  // ─── CONTOUR DU 3 (avec deux trous pour les portes) ───
  ctx.save();
  ctx.translate(camera * u, 0);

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

    // Une porte lâchée après plus de 45° finit de s'ouvrir toute seule (jusqu'à 160°)
    if (!porte.tenue && porte.angle > math.toRadian(45)) {
      porte.angle = math.lerp(porte.angle, math.toRadian(160), 0.08);
      placerBout(porte);
    }

    // Dessin de la porte : de la charnière jusqu'au bout
    ctx.beginPath();
    ctx.strokeStyle = porte.couleur;
    ctx.moveTo(porte.charniereX * u, porte.charniereY * u);
    ctx.lineTo(porte.boutX * u, porte.boutY * u);
    ctx.stroke();

    // Piquets de la porte, de la charnière jusqu'au bout
    planterPorte(porte.charniereX, porte.charniereY, porte.boutX, porte.boutY);
  }

  // Toute la clôture = piquets fixes + piquets des portes
  const clotures = murs.concat(piquetsPortes);

  // PIQUETS ---------------
  for (const piquet of clotures) {
    ctx.beginPath();
    ctx.arc(piquet.x * u, piquet.y * u, piquet.radius * u, 0, Math.PI * 2);
    ctx.stroke();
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

    // Dessin du mouton
    ctx.fillStyle = "black";
    ctx.fillRect(
      (mouton.x - mouton.radius) * u,
      (mouton.y - mouton.radius) * u,
      mouton.radius * 2 * u,
      mouton.radius * 2 * u,
    );

    // Sorti du 3 : le mouton a passé la porte du bas (à droite du 3)
    if (mouton.x - mouton.radius > 200 + camera) {
      sortis = sortis + 1;
    }
    // Sorti de l'écran : le mouton a quitté l'écran à droite
    if (mouton.x - mouton.radius > x / u) {
      horsEcran = horsEcran + 1;
    }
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
}
