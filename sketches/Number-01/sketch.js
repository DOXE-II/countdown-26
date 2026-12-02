// ═══════════════════════════════════════════════════════
//  COUNTDOWN — CHIFFRE 1 : le berger aide la brebis à mettre bas
// ═══════════════════════════════════════════════════════

// ─── MISE EN PLACE (exécuté une seule fois) ─────────────

import { createEngine } from "countdown-engine";

const { renderer, input, math, run, finish } = createEngine();

const { ctx, canvas } = renderer;

run(update);

// ─── MÉMOIRE (variables qui gardent leur valeur entre les images) ───

// ─── CURSEUR (la main du berger) ───
const curseur = {
  x: 0,
  y: 0,
  radius: 60,
  forcePush: 2,
};

// ─── FORME DU 1 (la mère) ───
// Le contour du 1, point par point, dans l'ordre, en unités depuis le centre
const forme1 = [
  { x: -250, y: -348 }, // haut du drapeau (bout gauche)
  { x: 10, y: -529 }, // sommet
  { x: 103, y: -529 }, // haut, coin droit
  { x: 103, y: 420 }, // bas, coin droit → LES FESSES
  { x: -25, y: 420 }, // bas, coin gauche
  { x: -25, y: -254 }, // côté gauche de la tige, en haut
  { x: -250, y: -254 }, // dessous du drapeau (bout gauche)
];

let tire = false;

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

  if (
    input.isDown() &&
    math.dist(forme1[3].x, forme1[3].y, curseur.x, curseur.y) < 60
  ) {
    tire = true;
  }
  if (!input.isPressed()) {
    tire = false;
  }
  if (tire) {
    forme1[3].x = math.clamp(curseur.x, 103, 503);
  }
  else {
    forme1[3].x = 103;
  }

  // ─── LA MÈRE : dessin du contour ───
  ctx.beginPath();
  ctx.strokeStyle = "black";
  ctx.lineWidth = 6 * u;
  ctx.moveTo(forme1[0].x * u, forme1[0].y * u);
  for (const point of forme1) {
    ctx.lineTo(point.x * u, point.y * u);
  }
  ctx.closePath();
  ctx.stroke();

  // ─── CURSEUR : dessin de sa zone ───
  ctx.beginPath();
  ctx.strokeStyle = "black";
  ctx.lineWidth = 1;
  ctx.arc(curseur.x * u, curseur.y * u, curseur.radius * u, 0, Math.PI * 2);
  ctx.stroke();
}
