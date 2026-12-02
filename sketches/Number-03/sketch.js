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
const marche = 0.05;

const errance = 1;

const curseur = {
  x: 0,
  y: 0,
  radius: 60,
  forcePush: 2,
};

const troupeau = [];
for (let i = 0; i < 20; i++) {
  troupeau.push({
    x: math.map(Math.random(), 0, 1, -1500, -1000),
    y: math.map(Math.random(), 0, 1, -300, -100),
    vx: 0,
    vy: 0,
    radius: 20,
    forcePush: 0.5,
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
      forcePush: 3,
    });
  }
}

// Clôture : une ligne par segment du contour (pas les portes)
planterLigne(-250, -348, 10, -529); // diagonale du drapeau
planterLigne(10, -529, 103, -529); // haut du 1
planterLigne(103, -529, 103, 420); // côté droit de la tige
planterLigne(-25, 420, -25, -254); // côté gauche de la tige
planterLigne(-25, -254, -250, -254); // dessous du drapeau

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
    charniereX: -250,
    charniereY: -254,
    longueur: 94,
    angleRepos: -Math.PI / 2,
    angle: 0,
    tenue: false,
    couleur: "purple",
    angleMin: math.toRadian(-170),
    angleMax: math.toRadian(0),
  },
  {
    nom: "bas",
    charniereX: -25,
    charniereY: 420,
    longueur: 128,
    angleRepos: 0,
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
  ctx.arc(curseur.x * u, curseur.y * u, curseur.radius * u, 0, Math.PI * 2);
  ctx.stroke();

  temps = temps + dt;
  if (temps > 1.5) {
    camera = math.lerp(camera, 0, 0.002);
  }

  // ─── CONTOUR DU 1 (avec deux trous pour les portes) ───
  ctx.save();
  ctx.translate(camera * u, 0);
  ctx.beginPath();
  ctx.strokeStyle = "blue";
  ctx.moveTo(-250 * u, -348 * u);
  ctx.lineTo(10 * u, -529 * u);
  ctx.lineTo(103 * u, -529 * u);
  ctx.lineTo(103 * u, 420 * u);
  ctx.stroke();

  ctx.beginPath();
  ctx.strokeStyle = "red";
  ctx.moveTo(-25 * u, 420 * u);
  ctx.lineTo(-25 * u, -254 * u);
  ctx.lineTo(-250 * u, -254 * u);
  ctx.stroke();

  // ─── PORTES : attraper, suivre la souris, dessiner, planter les piquets ───
  piquetsPortes = [];

  for (const porte of portes) {
    // Où est la poignée en ce moment ?
    placerBout(porte);
    if (
      input.isDown() &&
      math.dist(porte.boutX, porte.boutY, curseur.x, curseur.y) < 50
    ) {
      porte.tenue = true;
    }
    if (!input.isPressed()) {
      porte.tenue = false;
    }

    // MOMENT 2 — SUIVRE : tant que la porte est tenue, elle pointe vers la souris
    if (porte.tenue) {
      const dx = curseur.x - porte.charniereX;
      const dy = curseur.y - porte.charniereY;
      porte.angle = Math.atan2(dy, dx) - porte.angleRepos;

      const milieu = (porte.angleMin + porte.angleMax) / 2;
      porte.angle = math.wrap(porte.angle - milieu, Math.PI * 2) + milieu;
      porte.angle = math.clamp(porte.angle, porte.angleMin, porte.angleMax);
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
  let sortis = 0;

  for (const mouton of troupeau) {
    const dx = mouton.x - curseur.x;
    const dy = mouton.y - curseur.y;
    const distance = math.dist(mouton.x, mouton.y, curseur.x, curseur.y);

    if (distance < mouton.radius + curseur.radius) {
      mouton.vx = mouton.vx + (dx / distance) * curseur.forcePush;
      mouton.vy = mouton.vy + (dy / distance) * curseur.forcePush;
    }

    for (const piquet of clotures) {
      const dx = mouton.x - piquet.x;
      const dy = mouton.y - piquet.y;
      const distance = math.dist(mouton.x, mouton.y, piquet.x, piquet.y);

      if (distance < mouton.radius + piquet.radius) {
        mouton.vx = mouton.vx + (dx / distance) * piquet.forcePush;
        mouton.vy = mouton.vy + (dy / distance) * piquet.forcePush;
      }
    }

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
    if (temps < 3) {
      mouton.vx = mouton.vx + marche;
    }

    // ANCIEN COURANT -------------
    /*     if (mouton.y > 420){
      mouton.vx = mouton.vx + courant;
    } else if (mouton.x > -25) {
      mouton.vy = mouton.vy + courant; 
    } else {
      mouton.vx = mouton.vx + courant; 
    } */

    if (Math.random() < 0.02) {
      const direction = Math.random() * Math.PI * 2;
      mouton.vx = mouton.vx + Math.cos(direction) * errance;
      mouton.vy = mouton.vy + Math.sin(direction) * errance;
    }

    mouton.vx = mouton.vx * 0.96;
    mouton.vy = mouton.vy * 0.96;

    mouton.x = mouton.x + mouton.vx;
    mouton.y = mouton.y + mouton.vy;

    mouton.y = math.clamp(
      mouton.y,
      -y / u + mouton.radius,
      y / u - mouton.radius,
    );

    ctx.fillStyle = "black";
    ctx.fillRect(
      (mouton.x - mouton.radius) * u,
      (mouton.y - mouton.radius) * u,
      mouton.radius * 2 * u,
      mouton.radius * 2 * u,
    );

    if (mouton.x - mouton.radius > x / u) {
      sortis = sortis + 1;
    }
  }

  if (sortis === troupeau.length) {
    console.log("fini");
  }
}
