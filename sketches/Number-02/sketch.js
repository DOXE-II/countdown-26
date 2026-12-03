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
const rayonVoisines = 110; // quand on coupe une touffe, ses voisines jusqu'à cette distance bougent
const secousse = 1; // force de la secousse des voisines
const ressortLaine = 0.08; // force qui ramène une touffe secouée à sa place
const freinLaine = 0.8; // calme la secousse (plus petit = s'arrête plus vite)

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
      auSol: false, // posée par terre (ou sur le tas)
      phase: Math.random() * Math.PI * 2, // pour que chaque touffe flotte différemment
    });
  }
}

// Une ligne de laine entre chaque point du squelette et le suivant
for (let i = 0; i < squelette.length - 1; i++) {
  const a = squelette[i];
  const b = squelette[i + 1];
  poserLaine(a.x, a.y, b.x, b.y);
}

// Chaque touffe se souvient de sa place sur le mouton
for (const touffe of laine) {
  touffe.maisonX = touffe.x;
  touffe.maisonY = touffe.y;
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
  const sol = y / u; // le bas de l'écran, en unités
  let attachees = 0;
  for (const touffe of laine) {
    const distance = math.dist(touffe.x, touffe.y, curseur.x, curseur.y);
    const dx = touffe.x - curseur.x;
    const dy = touffe.y - curseur.y;

    // 1. COUPER : la touffe se détache et ses voisines sont secouées
    if (distance < touffe.radius + curseur.radius) {
      if (input.isPressed() && touffe.isFixed) {
        touffe.isFixed = false;
        const d0 = Math.max(distance, 1); // évite de diviser par 0 si le curseur est pile au centre
        touffe.vx = touffe.vx + (dx / d0) * curseur.forcePush;
        touffe.vy = touffe.vy + (dy / d0) * curseur.forcePush;

        for (const voisine of laine) {
          if (!voisine.isFixed) {
            continue;
          }
          const dv = math.dist(voisine.x, voisine.y, touffe.x, touffe.y);
          if (dv < rayonVoisines && dv > 0) {
            const force = secousse * (1 - dv / rayonVoisines);
            voisine.vx = voisine.vx + ((voisine.x - touffe.x) / dv) * force;
            voisine.vy = voisine.vy + ((voisine.y - touffe.y) / dv) * force;
          }
        }
      }
    }

    if (touffe.isFixed) {
      // 2. ATTACHÉE : elle revient doucement à sa place (effet élastique)
      touffe.vx = touffe.vx + (touffe.maisonX - touffe.x) * ressortLaine;
      touffe.vy = touffe.vy + (touffe.maisonY - touffe.y) * ressortLaine;
      touffe.vx = touffe.vx * freinLaine;
      touffe.vy = touffe.vy * freinLaine;
      touffe.x = touffe.x + touffe.vx;
      touffe.y = touffe.y + touffe.vy;
      attachees = attachees + 1;
    } else if (!touffe.auSol) {
      // 3. DANS L'AIR : chute lente qui flotte de gauche à droite
      touffe.phase = touffe.phase + 0.05;
      touffe.vy = touffe.vy + gravite;
      touffe.vx = touffe.vx + Math.sin(touffe.phase) * balancement;
      touffe.vx = touffe.vx * freinAir;
      touffe.vy = touffe.vy * freinAir;
      touffe.x = touffe.x + touffe.vx;
      touffe.y = touffe.y + touffe.vy;

      // 4. ATTERRIR : sur le sol, ou sur une touffe déjà posée (ça fait un tas)
      if (touffe.y > sol - touffe.radius * 0.6) {
        touffe.y = sol - touffe.radius * 0.6;
        touffe.auSol = true;
      }
      for (const autre of laine) {
        if (autre === touffe || !autre.auSol) {
          continue;
        }
        const d = math.dist(touffe.x, touffe.y, autre.x, autre.y);
        if (d < (touffe.radius + autre.radius) * 0.7 && touffe.y < autre.y) {
          const ecart = touffe.x - autre.x;
          touffe.glisse = (touffe.glisse || 0) + 1; // depuis combien d'images elle glisse
          if (Math.abs(ecart) < autre.radius * 0.3 || touffe.glisse > 30) {
            // bien posée dessus : elle reste sur le tas
            touffe.auSol = true;
          } else {
            // posée sur le bord : elle glisse sur le côté (le tas s'étale)
            touffe.vx = touffe.vx + Math.sign(ecart) * 0.6;
            touffe.vy = touffe.vy * 0.5;
          }
        }
      }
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
