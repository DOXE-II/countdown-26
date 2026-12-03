// ═══════════════════════════════════════════════════════
//  COUNTDOWN — CHIFFRE 2 : le berger tond le mouton
// ═══════════════════════════════════════════════════════

// ─── MISE EN PLACE (exécuté une seule fois) ─────────────

import { createEngine } from "countdown-engine";

const { renderer, input, math, run, finish } = createEngine();

const { ctx, canvas } = renderer;

run(update);

// ─── MÉMOIRE (variables qui gardent leur valeur entre les images) ───

// ─── CURSEUR (la tondeuse) ───
const curseur = {
  x: 0,
  y: 0,
  radius: 60,
  forcePush: 8,
};

// ─── SQUELETTE DU 2 (le mouton tondu, sous la laine) ───
// Les points du tracé du 2, dans l'ordre, en unités depuis le centre
const squelette = [
  { x: -280, y: -300 },
  { x: -230, y: -430 },
  { x: -100, y: -500 },
  { x: 60, y: -500 },
  { x: 190, y: -430 },
  { x: 240, y: -300 },
  { x: 190, y: -170 },
  { x: -280, y: 380 },
  { x: 300, y: 380 },
];

// ─── PHYSIQUE DES TOUFFES ───
const gravite = 0.1; // chute lente, comme de la laine
const freinAir = 0.96; // la laine freine beaucoup dans l'air
const balancement = 0.05; // petit flottement gauche-droite pendant la chute

// ─── DÉPART (le mouton tondu s'en va à droite) ───
let decalage = 0; // de combien le 2 s'est déplacé vers la droite
let attente = 0; // temps passé tout nu avant de partir, en secondes
const pause = 1; // durée de la pause avant le départ, en secondes
let vitesse = 0; // vitesse actuelle du 2
const vitesseMax = 5; // vitesse de marche
const acceleration = 0.08; // plus petit = départ plus doux
const rebond = 44; // hauteur des petits sauts de marche
const pas = 200; // distance parcourue pendant un pas
let fini = false;

// ─── LAINE (les touffes posées le long du squelette) ───
// NOMBRE DE TOUFFES = (longueur du 2 / espacement) × densite
const espacement = 18; // distance entre deux pas le long du tracé du 2
const densite = 2; // touffes posées à chaque pas (plus = laine plus remplie)
const epaisseur = 90; // largeur de laine de chaque côté du tracé (plus = mouton plus épais)
const rayonMin = 25; // la plus petite touffe
const rayonMax = 85; // la plus grosse touffe
const rayonCoeur = 45; // taille des touffes posées pile sur le trait (elles cachent le corps)

const laine = [];

function poserLaine(x1, y1, x2, y2) {
  const longueur = math.dist(x1, y1, x2, y2);
  const nbTouffes = Math.round(longueur / espacement) * densite;
  // la direction "sur le côté" du trait (perpendiculaire) : gauche et droite du 2
  const cote = { x: -(y2 - y1) / longueur, y: (x2 - x1) / longueur };

  for (let i = 0; i < nbTouffes; i++) {
    const t = Math.random(); // un endroit au hasard le long du trait
    const decal = math.map(Math.random(), 0, 1, -epaisseur, epaisseur); // à gauche ou à droite
    laine.push({
      x: math.lerp(x1, x2, t) + cote.x * decal,
      y: math.lerp(y1, y2, t) + cote.y * decal,
      vx: 0,
      vy: 0,
      // Math.random() au carré : beaucoup de petites touffes, quelques grosses
      radius: math.map(Math.random() * Math.random(), 0, 1, rayonMin, rayonMax),
      isFixed: true,
      phase: Math.random() * Math.PI * 2, // pour que chaque touffe flotte différemment
    });
  }
}

// Le cœur de la laine : une rangée de touffes posées pile sur le trait,
// serrées, pour qu'on ne voie jamais le corps du mouton avant la tonte
function poserCoeur(x1, y1, x2, y2) {
  const longueur = math.dist(x1, y1, x2, y2);
  const nbTouffes = Math.ceil(longueur / (rayonCoeur * 0.8));
  for (let i = 0; i <= nbTouffes; i++) {
    const t = i / nbTouffes;
    laine.push({
      x: math.lerp(x1, x2, t),
      y: math.lerp(y1, y2, t),
      vx: 0,
      vy: 0,
      radius: rayonCoeur,
      isFixed: true,
      phase: Math.random() * Math.PI * 2,
    });
  }
}

// Une ligne de laine entre chaque point du squelette et le suivant
for (let i = 0; i < squelette.length - 1; i++) {
  const a = squelette[i];
  const b = squelette[i + 1];
  poserCoeur(a.x, a.y, b.x, b.y);
  poserLaine(a.x, a.y, b.x, b.y);
}

// ─── FORME DES TOUFFES ───
const nbFormes = 16; // nombre de formes de touffes différentes
const bossesMin = 5; // nombre de bosses (arcs) autour d'une touffe
const bossesMax = 8;
const tourne = 0.04; // vitesse de rotation max d'une touffe qui tombe

// Une forme = un rond au centre + des petites bosses tout autour.
// Chaque bosse est rangée en fractions du rayon (0.5 = la moitié du rayon).
function creerForme() {
  const forme = [{ angle: 0, loin: 0, taille: 0.6 }]; // le rond du centre
  const nbBosses = Math.round(math.map(Math.random(), 0, 1, bossesMin, bossesMax));
  for (let k = 0; k < nbBosses; k++) {
    forme.push({
      angle: ((k + math.map(Math.random(), 0, 1, -0.3, 0.3)) / nbBosses) * Math.PI * 2,
      loin: math.map(Math.random(), 0, 1, 0.45, 0.65), // distance au centre
      taille: math.map(Math.random(), 0, 1, 0.3, 0.45), // rayon de la bosse
    });
  }
  return forme;
}

// ─── PLANCHE D'IMAGES (pour que ça ne rame pas) ───
// On dessine les 16 formes UNE SEULE FOIS au début, sur une seule grande image :
// une ligne en noir (pour les contours) et une ligne en blanc.
// Ensuite, chaque touffe colle juste "sa" forme, à sa taille. Très rapide.
const rayonPlanche = 100; // rayon d'une forme sur la planche, en pixels
const case_ = Math.ceil(rayonPlanche * 1.1) * 2 + 4; // taille d'une case de la planche
const planche = document.createElement("canvas");
planche.width = case_ * nbFormes;
planche.height = case_ * 2;
const cp = planche.getContext("2d");

for (let f = 0; f < nbFormes; f++) {
  const forme = creerForme();
  for (let ligne = 0; ligne < 2; ligne++) {
    cp.fillStyle = ligne === 0 ? "black" : "white";
    cp.beginPath();
    for (const bosse of forme) {
      const bx = f * case_ + case_ / 2 + Math.cos(bosse.angle) * bosse.loin * rayonPlanche;
      const by = ligne * case_ + case_ / 2 + Math.sin(bosse.angle) * bosse.loin * rayonPlanche;
      const r = bosse.taille * rayonPlanche;
      cp.moveTo(bx + r, by); // évite un trait entre deux bosses
      cp.arc(bx, by, r, 0, Math.PI * 2);
    }
    cp.fill();
  }
}

// Colle une touffe : ligne 0 = noir, ligne 1 = blanc ; "rayon" = sa taille à l'écran (en unités)
function collerTouffe(touffe, ligne, rayon, u) {
  const taille = (case_ * rayon * u) / rayonPlanche;
  const sx = touffe.forme * case_;
  const sy = ligne * case_;
  if (touffe.rotation === 0) {
    ctx.drawImage(planche, sx, sy, case_, case_,
      touffe.x * u - taille / 2, touffe.y * u - taille / 2, taille, taille);
  } else {
    ctx.save();
    ctx.translate(touffe.x * u, touffe.y * u);
    ctx.rotate(touffe.rotation);
    ctx.drawImage(planche, sx, sy, case_, case_, -taille / 2, -taille / 2, taille, taille);
    ctx.restore();
  }
}

// Chaque touffe se souvient de sa place sur le mouton, et reçoit une des 16 formes
for (const touffe of laine) {
  touffe.maisonX = touffe.x;
  touffe.maisonY = touffe.y;
  touffe.forme = Math.floor(Math.random() * nbFormes);
  touffe.rotation = 0;
  touffe.spin = 0; // vitesse de rotation (0 tant qu'elle est attachée)
}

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

  // ─── TONTE ───
  let attachees = 0;
  for (const touffe of laine) {
    const distance = math.dist(touffe.x, touffe.y, curseur.x, curseur.y);
    const dx = touffe.x - curseur.x;
    const dy = touffe.y - curseur.y;

    // 1. COUPER : la touffe se détache
    if (distance < touffe.radius + curseur.radius) {
      if (input.isPressed() && touffe.isFixed) {
        touffe.isFixed = false;
        touffe.spin = math.map(Math.random(), 0, 1, -tourne, tourne); // elle tourne en tombant
        const d0 = Math.max(distance, 1); // évite de diviser par 0 si le curseur est pile au centre
        touffe.vx = touffe.vx + (dx / d0) * curseur.forcePush;
        touffe.vy = touffe.vy + (dy / d0) * curseur.forcePush;

      }
    }

    if (touffe.isFixed) {
      // 2. ATTACHÉE : elle reste à sa place, aucun calcul
      attachees = attachees + 1;
    } else {
      // 3. DANS L'AIR : chute lente qui flotte de gauche à droite
      touffe.phase = touffe.phase + 0.05;
      touffe.vy = touffe.vy + gravite;
      touffe.vx = touffe.vx + Math.sin(touffe.phase) * balancement;
      touffe.vx = touffe.vx * freinAir;
      touffe.vy = touffe.vy * freinAir;
      touffe.x = touffe.x + touffe.vx;
      touffe.y = touffe.y + touffe.vy;
      touffe.rotation = touffe.rotation + touffe.spin;
      // elle continue de tomber et finit par sortir de l'écran
    }
  }
  // ─── DÉPART : une petite pause tout nu, puis il part en marchant ───
  let saut = 0;
  if (attachees === 0) {
    attente = attente + dt;
    if (attente > pause) {
      vitesse = Math.min(vitesse + acceleration, vitesseMax);
      decalage = decalage + vitesse;
      // petit rebond à chaque pas (toujours vers le haut)
      saut = -Math.abs(Math.sin((decalage / pas) * Math.PI)) * rebond;
    }
  }
  // Le 2 a quitté l'écran à droite → écran blanc, fin
  if (!fini && -280 + decalage > x / u) {
    fini = true;
    finish();
  }

  // ─── SQUELETTE (le mouton tondu) ───
  ctx.save();
  ctx.translate(decalage * u, saut * u);
  ctx.beginPath();
  ctx.strokeStyle = "black";
  ctx.lineWidth = 6 * u;
  ctx.moveTo(squelette[0].x * u, squelette[0].y * u);
  for (const point of squelette) {
    ctx.lineTo(point.x * u, point.y * u);
  }
  ctx.stroke();
  ctx.restore();


  // ─── LAINE : on oublie les touffes tombées hors de l'écran (moins de calculs) ───
  for (let i = laine.length - 1; i >= 0; i--) {
    const touffe = laine[i];
    if (!touffe.isFixed && touffe.y - touffe.radius > y / u) {
      laine.splice(i, 1);
    }
  }

  // ─── LAINE : dessin en 2 passes pour l'effet nuage ───
  // Passe 1 : toutes les formes noires, un peu plus grandes (+3) → les contours
  for (const touffe of laine) {
    collerTouffe(touffe, 0, touffe.radius + 3, u);
  }
  // Passe 2 : toutes les formes blanches, par-dessus
  for (const touffe of laine) {
    collerTouffe(touffe, 1, touffe.radius, u);
  }

  // ─── CURSEUR : dessin de sa zone ───
  ctx.beginPath();
  ctx.strokeStyle = "black";
  ctx.lineWidth = 1;
  ctx.arc(curseur.x * u, curseur.y * u, curseur.radius * u, 0, Math.PI * 2);
  ctx.stroke();
}
