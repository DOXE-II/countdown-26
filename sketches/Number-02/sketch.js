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

//GRAVITE -----------
const gravite = 0.3;

//DECALAGE --------
let decalage = 0;

// ─── LAINE (les touffes posées le long du squelette) ───
const espacement = 25;

const laine = [];

function poserLaine(x1, y1, x2, y2) {
  const longueur = math.dist(x1, y1, x2, y2);
  const nbTouffes = Math.round(longueur / espacement);

  for (let i = 0; i < nbTouffes; i++) {
    const t = i / nbTouffes;
    laine.push({
      x: math.lerp(x1, x2, t) + math.map(Math.random(), 0, 1, -25, 25),
      y: math.lerp(y1, y2, t) + math.map(Math.random(), 0, 1, -25, 25),
      vx: 0,
      vy: 0,
      radius: math.map(Math.random(), 0, 1, 30, 50),
      isFixed: true,
    });
  }
}

// Une ligne de laine entre chaque point du squelette et le suivant
for (let i = 0; i < squelette.length - 1; i++) {
  const a = squelette[i];
  const b = squelette[i + 1];
  poserLaine(a.x, a.y, b.x, b.y);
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
    if (distance < touffe.radius + curseur.radius) {
      if (input.isPressed() && touffe.isFixed) {
        touffe.isFixed = false;

        touffe.vx = touffe.vx + (dx / distance) * curseur.forcePush;
        touffe.vy = touffe.vy + (dy / distance) * curseur.forcePush;
      }
    }
    if (!touffe.isFixed) {
      touffe.vy = touffe.vy + gravite;
      touffe.vy = touffe.vy * 0.98;
      touffe.vx = touffe.vx * 0.98;
      touffe.x = touffe.x + touffe.vx;
      touffe.y = touffe.y + touffe.vy;
    }
    if (touffe.isFixed) {
      attachees = attachees + 1;
    }
  }
  if (attachees === 0) {
    decalage = decalage + 5;
  }
  if (-280 + decalage > (x / u)) {
    console.log("fini");
  }

  // ─── SQUELETTE (le mouton tondu) ───
  ctx.save ();
  ctx.translate (decalage * u, 0);
  ctx.beginPath();
  ctx.strokeStyle = "black";
  ctx.lineWidth = 6 * u;
  ctx.moveTo(squelette[0].x * u, squelette[0].y * u);
  for (const point of squelette) {
    ctx.lineTo(point.x * u, point.y * u);
  }
  ctx.stroke();
  ctx.restore ();


  // ─── LAINE : dessin en 2 passes pour l'effet nuage ───
  // Passe 1 : tous les contours, un peu plus grands
  ctx.fillStyle = "black";
  for (const touffe of laine) {
    ctx.beginPath();
    ctx.arc(
      touffe.x * u,
      touffe.y * u,
      (touffe.radius + 3) * u,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  // Passe 2 : tous les intérieurs blancs, par-dessus
  ctx.fillStyle = "white";
  for (const touffe of laine) {
    ctx.beginPath();
    ctx.arc(touffe.x * u, touffe.y * u, touffe.radius * u, 0, Math.PI * 2);
    ctx.fill();
  }

  // ─── CURSEUR : dessin de sa zone ───
  ctx.beginPath();
  ctx.strokeStyle = "black";
  ctx.lineWidth = 1;
  ctx.arc(curseur.x * u, curseur.y * u, curseur.radius * u, 0, Math.PI * 2);
  ctx.stroke();
}
