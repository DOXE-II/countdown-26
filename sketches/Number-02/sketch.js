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

// ─── ENTRÉE (au début, le mouton arrive par la gauche en marchant) ───
let entree = null; // décalage du mouton pendant l'arrivée (calculé à la 1re image)
let arrive = false; // true quand il est à sa place : on peut commencer à tondre
const freinEntree = 0.02; // plus petit = il ralentit plus tôt avant de s'arrêter

// ─── LAINE : une grosse boule de laine qui cache le 2 ───
// On tond la boule, et c'est en la tondant qu'on découvre le 2 caché dessous
const boule = { x: 10, y: -60, rayon: 500 }; // centre et taille de la boule (le 2 est dedans)
const espacement = 45; // distance entre les touffes (plus petit = plus de touffes)
const dispersion = 15; // chaque touffe est un peu décalée au hasard (moins "rangé")
const rayonMin = 25; // la plus petite touffe
const rayonMax = 85; // la plus grosse touffe
const rayonCoeur = 45; // taille des touffes posées pile sur le trait (elles cachent le corps)

const laine = [];

function poserTouffe(px, py, rayon, coeur) {
  laine.push({
    coeur: coeur, // true = posée sur le trait du 2 (elle tient toute seule)
    x: px,
    y: py,
    vx: 0,
    vy: 0,
    radius: rayon,
    isFixed: true,
    phase: Math.random() * Math.PI * 2, // pour que chaque touffe flotte différemment
  });
}

// 1. LA BOULE : on remplit un grand rond, comme une grille un peu dérangée
for (let gx = -boule.rayon; gx <= boule.rayon; gx = gx + espacement) {
  for (let gy = -boule.rayon; gy <= boule.rayon; gy = gy + espacement) {
    // on ne garde que les points DANS le rond
    if (math.dist(0, 0, gx, gy) <= boule.rayon) {
      const px = boule.x + gx + math.map(Math.random(), 0, 1, -dispersion, dispersion);
      const py = boule.y + gy + math.map(Math.random(), 0, 1, -dispersion, dispersion);
      // Math.random() au carré : beaucoup de petites touffes, quelques grosses
      poserTouffe(px, py, math.map(Math.random() * Math.random(), 0, 1, rayonMin, rayonMax), false);
    }
  }
}

// 2. LE CŒUR : des touffes posées pile sur le trait du 2, serrées,
// pour être sûr qu'on ne voie jamais le corps avant de le tondre
for (let i = 0; i < squelette.length - 1; i++) {
  const a = squelette[i];
  const b = squelette[i + 1];
  const longueur = math.dist(a.x, a.y, b.x, b.y);
  const nbTouffes = Math.ceil(longueur / (rayonCoeur * 0.8));
  for (let k = 0; k <= nbTouffes; k++) {
    const t = k / nbTouffes;
    poserTouffe(math.lerp(a.x, b.x, t), math.lerp(a.y, b.y, t), rayonCoeur, true);
  }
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

// ─── ACCROCHE : la laine doit tenir au 2 ───
// Une touffe tient si elle touche (par une chaîne de touffes) une touffe du cœur,
// posée sur le trait du 2. Si on coupe ce qui la reliait au 2, elle tombe.
const collage = 0.6; // deux touffes se tiennent si elles se chevauchent assez (plus petit = moins collant)

// On cherche une fois pour toutes quelles touffes se touchent (leurs "voisines")
for (const touffe of laine) {
  touffe.voisines = [];
}
for (let i = 0; i < laine.length; i++) {
  for (let j = i + 1; j < laine.length; j++) {
    const a = laine[i];
    const b = laine[j];
    if (math.dist(a.x, a.y, b.x, b.y) < (a.radius + b.radius) * collage) {
      a.voisines.push(b);
      b.voisines.push(a);
    }
  }
}

// On part des touffes du cœur et on suit les voisines encore attachées :
// chaque touffe atteinte "tient" (touffe.tient = true)
function marquerCeQuiTient() {
  const aVisiter = [];
  for (const touffe of laine) {
    touffe.tient = false;
    if (touffe.isFixed && touffe.coeur) {
      touffe.tient = true;
      aVisiter.push(touffe);
    }
  }
  while (aVisiter.length > 0) {
    const touffe = aVisiter.pop();
    for (const voisine of touffe.voisines) {
      if (voisine.isFixed && !voisine.tient) {
        voisine.tient = true;
        aVisiter.push(voisine);
      }
    }
  }
}

// Au départ, certaines petites touffes ne touchent personne (assez pour "tenir").
// On les relie chacune à la touffe qui tient la plus proche : comme ça,
// au début, TOUTE la laine est bien accrochée au 2.
marquerCeQuiTient();
for (const touffe of laine) {
  if (touffe.tient) {
    continue;
  }
  let plusProche = null;
  let distanceMin = Infinity;
  for (const autre of laine) {
    if (!autre.tient) {
      continue;
    }
    const d = math.dist(touffe.x, touffe.y, autre.x, autre.y);
    if (d < distanceMin) {
      distanceMin = d;
      plusProche = autre;
    }
  }
  touffe.voisines.push(plusProche);
  plusProche.voisines.push(touffe);
}

// Après une coupe : tout ce qui n'est plus relié au 2 tombe
function verifierAccroche() {
  marquerCeQuiTient();
  for (const touffe of laine) {
    if (touffe.isFixed && !touffe.tient) {
      touffe.isFixed = false; // décrochée : elle tombe, avec un petit élan au hasard
      touffe.vx = math.map(Math.random(), 0, 1, -1, 1);
      touffe.spin = math.map(Math.random(), 0, 1, -tourne, tourne) * 0.5;
    }
  }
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

  // ─── ENTRÉE : il marche depuis la gauche, puis ralentit jusqu'à sa place ───
  if (entree === null) {
    entree = -x / u - 650; // toute la boule de laine est hors de l'écran
  }
  let sautEntree = 0;
  if (!arrive) {
    const reste = -entree; // distance qu'il lui reste à parcourir
    const vitesseEntree = Math.min(vitesseMax, reste * freinEntree + 0.3);
    entree = entree + vitesseEntree;
    // les mêmes petits sauts qu'à la sortie, qui s'éteignent quand il s'arrête
    sautEntree =
      -Math.abs(Math.sin((entree / pas) * Math.PI)) * rebond * (vitesseEntree / vitesseMax);
    if (entree >= 0) {
      entree = 0;
      arrive = true;
    }
  }

  // ─── TONTE ───
  let attachees = 0;
  let coupe = false; // est-ce qu'on a coupé quelque chose à cette image ?
  for (const touffe of laine) {
    const distance = math.dist(touffe.x, touffe.y, curseur.x, curseur.y);
    const dx = touffe.x - curseur.x;
    const dy = touffe.y - curseur.y;

    // 1. COUPER : la touffe se détache
    if (distance < touffe.radius + curseur.radius) {
      if (arrive && input.isPressed() && touffe.isFixed) {
        touffe.isFixed = false;
        coupe = true;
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
  // ─── ACCROCHE : la laine qui ne tient plus au 2 tombe ───
  if (coupe) {
    verifierAccroche();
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

  // Tout le mouton (corps + laine) est décalé pendant l'entrée
  ctx.save();
  ctx.translate(entree * u, sautEntree * u);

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
  ctx.restore(); // fin du décalage de l'entrée

  // ─── CURSEUR : dessin de sa zone ───
  ctx.beginPath();
  ctx.strokeStyle = "black";
  ctx.lineWidth = 1;
  ctx.arc(curseur.x * u, curseur.y * u, curseur.radius * u, 0, Math.PI * 2);
  ctx.stroke();
}
