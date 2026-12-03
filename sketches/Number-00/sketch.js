// ═══════════════════════════════════════════════════════
//  COUNTDOWN — CHIFFRE 0 : le berger nourrit l'agneau au biberon
// ═══════════════════════════════════════════════════════

// ─── MISE EN PLACE (exécuté une seule fois) ─────────────

import { createEngine } from "countdown-engine";

const { renderer, input, math, run, finish } = createEngine();

const { ctx, canvas } = renderer;

canvas.style.cursor = "none";

run(update);

// ─── MÉMOIRE (variables qui gardent leur valeur entre les images) ───

// ─── CURSEUR (la souris, cachée : c'est le biberon qui la remplace) ───
const curseur = {
  x: 0,
  y: 0,
};

// ─── LE CORPS (le 0 en laine) ───
const corps = {
  x: 0,
  y: 80,
  rayonX: 300, // demi-largeur de l'ovale
  rayonY: 380, // demi-hauteur de l'ovale
  gonflement: 1, // 1 = taille normale, 2 = deux fois plus gros…
  gonflementMax: 2, // taille du corps quand le biberon est vide
};

// ─── LA TÊTE ───
// Elle tourne autour du cou (posé sur le haut du corps).
// Tout ce qui est dans la tête se mesure DEPUIS le cou, le long de la direction du regard.
const tete = {
  couX: 0, // le cou : point de rotation de la tête
  couY: -300,
  angle: 0, // direction du regard, en radians (0 = regarde à droite)
  regardeGauche: false,
  distance: 110, // du cou au centre de la tête
  rayon: 100,
  distanceBouche: 230, // du cou jusqu'à la bouche
  boit: false, //le bébé boit ou pas
};

// ─── LE BIBERON ───
// Son point de référence (x, y) est LE BOUT DE LA TÉTINE.
// angle = la direction dans laquelle pointe la tétine
const biberon = {
  x: 420,
  y: -320,
  angle: Math.PI * 0.8,
  longueur: 260, // longueur du corps du biberon
  largeur: 110,
  lait: 1, // 1 = plein, 0 = vide
  colle: false,
  aimant: 120,
  arrachement: 300,
  souplesse: 0.15,
  vitesseBoire: 0.2, //lait bu par seconde
};

 let fin = false; // le biberon est vide
 const vitesseFin = 30; // à quel vitesse le bébé gonfle à la fin 


// ─── DESSIN : LE CORPS ───
function dessinerCorps(u) {
  ctx.save();
  ctx.translate(corps.x * u, corps.y * u);
  ctx.scale(corps.gonflement, corps.gonflement);
  ctx.beginPath();
  ctx.ellipse(0, 0, corps.rayonX * u, corps.rayonY * u, 0, 0, Math.PI * 2);
  ctx.fillStyle = "white";
  ctx.fill();
  ctx.strokeStyle = "black";
  ctx.lineWidth = 6 * u;
  ctx.stroke();
  // le ventre (le trou du 0) : blanc avec un contour noir
  ctx.beginPath();
  ctx.ellipse(
    0,
    0,
    corps.rayonX * 0.45 * u,
    corps.rayonY * 0.55 * u,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fillStyle = "white";
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// ─── DESSIN : LA TÊTE ───
// On se place sur le cou, on tourne, puis on dessine la tête "regardant à droite"
function dessinerTete(u) {
  ctx.save();
  ctx.translate(tete.couX * u, tete.couY * u);
  ctx.rotate(tete.angle);
  if (tete.regardeGauche) {
    ctx.scale(1, -1);
  }

  ctx.fillStyle = "white";
  ctx.strokeStyle = "black";
  ctx.lineWidth = 6 * u;

  // la tête
  ctx.beginPath();
  ctx.arc(tete.distance * u, 0, tete.rayon * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // l'oreille (en haut de la tête : elle sert à voir si la tête est à l'envers)
  ctx.beginPath();
  ctx.arc((tete.distance - 40) * u, -95 * u, 35 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // l'œil
  ctx.beginPath();
  ctx.arc((tete.distance + 40) * u, -35 * u, 12 * u, 0, Math.PI * 2);
  ctx.fillStyle = "black";
  ctx.fill();

  // la bouche : un petit point rouge pour la repérer
  let rayonBouche = 10;
  if (tete.boit) {
    rayonBouche = 25;
  }
  ctx.beginPath();
  ctx.arc(tete.distanceBouche * u, 0, rayonBouche * u, 0, Math.PI * 2);
  ctx.fillStyle = "red";
  ctx.fill();

  ctx.restore();
}

// ─── DESSIN : LE BIBERON ───
// On se place sur le bout de la tétine, on tourne, puis on dessine le biberon
// "couché" vers la gauche : la tétine en (0, 0), le corps derrière elle.
function dessinerBiberon(u) {
  ctx.save();
  ctx.translate(biberon.x * u, biberon.y * u);
  ctx.rotate(biberon.angle);

  const L = biberon.longueur * u;
  const l = biberon.largeur * u;
  const t = 60 * u; // longueur de la tétine

  ctx.strokeStyle = "black";
  ctx.lineWidth = 6 * u;

  // la tétine
  ctx.fillStyle = "white";
  ctx.fillRect(-t, -l * 0.2, t, l * 0.4);
  ctx.strokeRect(-t, -l * 0.2, t, l * 0.4);

  // le corps du biberon
  ctx.fillRect(-t - L, -l / 2, L, l);
  // le lait : remplit le biberon depuis le fond, selon biberon.lait
  ctx.fillStyle = "lightgray";
  ctx.fillRect(-t - L, -l / 2, L * biberon.lait, l);
  ctx.strokeRect(-t - L, -l / 2, L, l);

  // le bout de la tétine : un petit point rouge pour le repérer
  ctx.beginPath();
  ctx.arc(0, 0, 10 * u, 0, Math.PI * 2);
  ctx.fillStyle = "red";
  ctx.fill();

  ctx.restore();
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

  // LAINE GONFLE -----------
  if (fin) {
    corps.gonflement = corps.gonflement + dt * vitesseFin;
  }
  else {
    corps.gonflement = math.map(biberon.lait, 1, 0, 1, corps.gonflementMax);
  }
  //tete.couY = corps.y - corps.rayonY * corps.gonflement;


  //TÊTE ---------
  const dx = curseur.x - tete.couX;
  const dy = curseur.y - tete.couY;
  tete.angle = Math.atan2(dy, dx);

  tete.regardeGauche = false;
  if (dx < 0) {
    tete.regardeGauche = true;
  }

  const boucheX = tete.couX + Math.cos(tete.angle) * tete.distanceBouche;
  const boucheY = tete.couY + Math.sin(tete.angle) * tete.distanceBouche;

  //BIBERON -----------
  const distance = math.dist(curseur.x, curseur.y, boucheX, boucheY);
  if (distance < biberon.aimant) {
    biberon.colle = true;
  }
  if (biberon.colle) {
    biberon.x = math.lerp(boucheX, curseur.x, biberon.souplesse);
    biberon.y = math.lerp(boucheY, curseur.y, biberon.souplesse);
  } else {
    biberon.x = curseur.x;
    biberon.y = curseur.y;
  }
  if (distance > biberon.arrachement) {
    biberon.colle = false;
  }

  // ORIENTATION BIBERON ---------
  biberon.angle = tete.angle + Math.PI;

  // FAIRE BOIRE ---------
  tete.boit = false;
  if (biberon.colle && biberon.lait > 0) {
    tete.boit = true;
  }
  if (tete.boit) {
    biberon.lait = Math.max(biberon.lait - dt * biberon.vitesseBoire, 0);
  }
  if (biberon.lait === 0) {
    fin = true;
  }

  // ─── DESSIN (de l'arrière vers l'avant) ───
  // le biberon AVANT la tête : la tête le recouvre → la tétine a l'air d'être dans la bouche
  dessinerCorps(u);
  dessinerBiberon(u);
  dessinerTete(u);
  if (fin) {
    dessinerCorps(u);
  }
}
