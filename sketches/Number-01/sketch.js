// ═══════════════════════════════════════════════════════
//  COUNTDOWN — CHIFFRE 1 : le berger aide la brebis à mettre bas
// ═══════════════════════════════════════════════════════

// ─── MISE EN PLACE (exécuté une seule fois) ─────────────

import { createEngine } from "countdown-engine";
import { Spring } from "countdown-utils";

const { renderer, input, math, run, finish } = createEngine();

const { ctx, canvas } = renderer;

run(update);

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
const resistance = 0.5;

// ─── LA MÈRE : dessin du contour ───
function dessinerUn(u) {   
  ctx.beginPath();
  ctx.strokeStyle = "black";
  ctx.lineWidth = 6 * u;
  ctx.moveTo(forme1[0].x * u, forme1[0].y * u);
  for (const point of forme1) {
    ctx.lineTo(point.x * u, point.y * u);
  }
  ctx.closePath();
  ctx.fillStyle = "white";
  ctx.fill ();
  ctx.stroke();
}

// fICHE BEBE -------
const bebe = {
  x: 60,
  y: 280,
}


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
    entree = -x / u - 150; // la mère est entièrement hors de l'écran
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

  if (
    arrive &&
    input.isDown() &&
    math.dist(forme1[3].x, forme1[3].y, curseur.x, curseur.y) < 60
  ) {
    tire = true;
  }
  if (!input.isPressed()) {
    tire = false;
  }
  if (tire && !ne) {
    ressort.target = math.clamp(103 + (curseur.x - 103) * resistance, 103, 503);
    if (Math.random() < 0.01) {
    ressort.velocity = ressort.velocity - 300;
  }
  }
  else {
    ressort.target = 103;
  }
  
  ressort.step(dt)
  forme1[3].x = ressort.position

  
  // BEBE-------------
  const progression = math.mapClamped(forme1[3].x, 103, 503, 0, 1)
    if (progression > 0.9) {
      ne = true 
    } 
    if (!ne) {
    bebe.x = math.lerp(60, 450, progression);
    bebe.y = math.lerp(280, 180, progression);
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
  if (-250 + decalage > x / u && bebe.x - 75 + decalageBebe > x / u) {
    console.log("fini");
  }

  ctx.save();
  ctx.translate(
    (bebe.x + decalageBebe + entree) * u,
    (bebe.y + sautEntree + sautBebe) * u,
  );
  ctx.scale(0.3, 0.3);
  dessinerUn(u);
  ctx.restore();
  

  
  // MERE
  ctx.save();
  ctx.translate((decalage + entree) * u, (saut + sautEntree) * u);
  dessinerUn(u);
  ctx.restore();
  
  
    // ─── CURSEUR : dessin de sa zone ───
    ctx.beginPath();
    ctx.strokeStyle = "black";
    ctx.lineWidth = 1;
    ctx.arc(curseur.x * u, curseur.y * u, curseur.radius * u, 0, Math.PI * 2);
    ctx.stroke();
}
