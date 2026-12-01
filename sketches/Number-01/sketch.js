// ═══════════════════════════════════════════════════════
//  COUNTDOWN — CHIFFRE 1 : le berger fait passer ses moutons
// ═══════════════════════════════════════════════════════

// ─── MISE EN PLACE (exécuté une seule fois) ─────────────

import { createEngine } from "countdown-engine";

const { renderer, input, math, run, finish } = createEngine();

const { ctx, canvas } = renderer;

run(update);

// ─── MÉMOIRE (variables qui gardent leur valeur entre les images) ───

const curseur = {
  x: 0,
  y: 0,
  radius: 60,
  forcePush: 2,
};

const troupeau = [];
for (let i = 0; i < 20; i++) {
  troupeau.push({
    x: math.map(Math.random(), 0, 1, -700, -400),
    y: math.map(Math.random(), 0, 1, -300, -100),
    vx: 0,
    vy: 0,
    radius: 20,
   
  });
}

const nbPiquets = 50;

const murs = [];
for (let i = 0; i < nbPiquets; i++) {
  const t = i / (nbPiquets - 1);
  murs.push({
    x: math.lerp(103, 103, t),
    y: math.lerp(-529, 420, t),
    radius: 10,
    forcePush: 5,
  });
}

let angle = 0;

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

  // ─── CONTOUR DU 1 (avec deux trous pour les portes) ───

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

  // ─── PORTE DU BAS (vert) — fixe pour l'instant ────────
  ctx.beginPath();
  ctx.strokeStyle = "green";
  ctx.moveTo(-25 * u, 420 * u);
  ctx.lineTo(103 * u, 420 * u);
  ctx.stroke();

  // ─── PORTE DU HAUT (violet) — suit la souris ──────────

  if (input.isPressed()) {
    const charniereX = x - 250 * u;
    const charniereY = y - 254 * u;
    const dx = input.getX() - charniereX;
    const dy = input.getY() - charniereY;
    angle = Math.atan2(dy, dx) + Math.PI / 2;
  }

  ctx.save();
  ctx.strokeStyle = "purple";
  ctx.translate(-250 * u, -254 * u);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -94 * u);
  ctx.stroke();
  ctx.restore();

  // PIQUETS ---------------
  for (const piquet of murs) {
    ctx.beginPath();
    ctx.arc(piquet.x * u, piquet.y * u, piquet.radius * u, 0, Math.PI * 2);
    ctx.stroke();
  }

  // ─── TROUPEAU : poussée, frein, mouvement, dessin ───
  for (const mouton of troupeau) {
    const dx = mouton.x - curseur.x;
    const dy = mouton.y - curseur.y;
    const distance = math.dist(mouton.x, mouton.y, curseur.x, curseur.y);

    if (distance < mouton.radius + curseur.radius) {
      mouton.vx = mouton.vx + (dx / distance) * curseur.forcePush;
      mouton.vy = mouton.vy + (dy / distance) * curseur.forcePush;
    }

    for (const piquet of murs) {
      const dx = mouton.x - piquet.x;
      const dy = mouton.y - piquet.y;
      const distance = math.dist(mouton.x, mouton.y, piquet.x, piquet.y);

      if (distance < mouton.radius + piquet.radius) {
        mouton.vx = mouton.vx + (dx / distance) * piquet.forcePush;
        mouton.vy = mouton.vy + (dy / distance) * piquet.forcePush;
      }
    }

    mouton.vx = mouton.vx * 0.96;
    mouton.vy = mouton.vy * 0.96;

    mouton.x = mouton.x + mouton.vx;
    mouton.y = mouton.y + mouton.vy;

    ctx.fillStyle = "black";
    ctx.fillRect(
      (mouton.x - mouton.radius) * u,
      (mouton.y - mouton.radius) * u,
      mouton.radius * 2 * u,
      mouton.radius * 2 * u,
    );
  }
}
