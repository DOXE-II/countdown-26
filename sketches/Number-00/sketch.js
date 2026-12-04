// ═══════════════════════════════════════════════════════
//  COUNTDOWN — CHIFFRE 0 : le berger nourrit l'agneau au biberon
// ═══════════════════════════════════════════════════════

// ─── MISE EN PLACE (exécuté une seule fois) ─────────────

import { createEngine } from "countdown-engine";

// ─── DÉBLOQUER LE SON LE PLUS VITE POSSIBLE ───
// Le navigateur démarre le son "en pause" tant que la page n'a pas reçu un geste (clic, touche…).
// Le moteur ne le relance qu'au "click" : on récupère son contexte audio pour le relancer
// au moindre geste possible (bouton de souris enfoncé, touche, doigt, mouvement).
const ContexteAudioOriginal = window.AudioContext;
let contexteAudio = null;
window.AudioContext = class extends ContexteAudioOriginal {
  constructor(...options) {
    super(...options);
    contexteAudio = this;
  }
};
const { renderer, input, math, run, finish, audio } = createEngine();
window.AudioContext = ContexteAudioOriginal;

function debloquerSon() {
  if (contexteAudio && contexteAudio.state !== "running") {
    contexteAudio.resume();
  }
}
for (const geste of ["pointerdown", "mousedown", "keydown", "touchstart", "pointermove", "mousemove"]) {
  window.addEventListener(geste, debloquerSon);
}
debloquerSon(); // si le navigateur l'autorise déjà, le son part tout de suite

// Le son marche-t-il en ce moment ? (sinon, on ne lance rien : pas d'avalanche de sons en retard)
function sonActif() {
  return contexteAudio === null || contexteAudio.state === "running";
}

const { ctx, canvas } = renderer;

canvas.style.cursor = "none";

run(update);

// ─── SONS ───
// Le temps qui passe (en secondes) : sert à savoir quand un son est fini
let horloge = 0;

// Charge plusieurs petits sons numérotés (ex. 00_Beee_1.mp3 … 00_Beee_8.mp3)
function chargerSons(nom, combien) {
  const liste = [];
  for (let i = 1; i <= combien; i++) {
    audio.load("assets/" + nom + i + ".mp3").then((son) => liste.push(son));
  }
  return liste;
}
// Joue un des sons de la liste au hasard, avec une petite variation de hauteur.
// Renvoie le moment où il sera fini.
function jouerAuHasard(liste, volume) {
  if (!sonActif()) {
    return horloge; // son encore bloqué par le navigateur : on n'empile pas de sons en retard
  }
  const son = liste[Math.floor(Math.random() * liste.length)];
  const rate = 0.95 + Math.random() * 0.1;
  son.play({ volume: volume * (0.85 + Math.random() * 0.15), rate: rate });
  return horloge + son.buffer.duration / rate;
}

// Les bêlements : à CHAQUE fois qu'il ouvre la bouche (le biberon approche),
// puis de temps en temps tant qu'elle reste ouverte. Jamais 2 en même temps, jamais coupés.
const beees = chargerSons("00_Beee_", 8);
const beee = {
  volume: 0.45,
  fin: 0, // moment où le bêlement en cours sera fini
  envie: false, // il vient d'ouvrir la bouche : il bêle dès que le précédent est fini
  prochain: 0, // bouche toujours ouverte : moment du prochain bêlement
  pauseMin: 1.2, // bouche ouverte : il rebêle toutes les 1.2 à 3 s
  pauseMax: 3,
};
let bouchaitOuverte = false; // la bouche était-elle ouverte à l'image d'avant ?

// Les gloups : 8 déglutitions isolées, enchaînées en boucle tant qu'il a le biberon dans la bouche.
// Le premier gloup part tout de suite quand le biberon se colle.
const gloups = chargerSons("00_Gloup_", 8);
const gloup = {
  volume: 0.7,
  prochain: 0, // moment du prochain gloup
  ecartMin: 0.55, // temps entre 2 gloups (début à début), en secondes
  ecartMax: 0.9,
};
let buvaitAvant = false;

// ─── MÉMOIRE (variables qui gardent leur valeur entre les images) ───

// ─── CURSEUR (la souris, cachée : c'est le biberon qui la remplace) ───
const curseur = {
  x: 0,
  y: 0,
};

// ─── LE DESSIN DU BÉBÉ : 5 PNG de 2000 × 2000 px, même échelle ───
// 1 unité = 2.1 px du dessin.
const echelle = 2.1;
function charger(nom) {
  const image = new Image();
  image.src = "assets/" + nom;
  return image;
}
const imageCorps = charger("Bebe_Corps.png"); // le corps entier (laine + ventre en un seul dessin)
const imageCorps2 = charger("Bebe_Corps-02.png");
const imageTeteClose = charger("00_Bebe_Tete_Close.png");
const imageTeteClose2 = charger("00_Bebe_Tete_Close-02.png");
const imageTeteOpen = charger("00_Bebe_Tete_Open.png");
const imageTeteOpen2 = charger("00_Bebe_Tete_Open-02.png");
const imageTeteDrink = charger("00_Bebe_Tete_Drink.png");
const imageTeteDrink2 = charger("00_Bebe_Tete_Drink-02.png"); // même placement que Drink
const dureeImageDrink = 0.25; // quand il boit, la tête alterne entre ses 2 dessins (en secondes)

// Colle un PNG pour que son pixel (px, py) tombe sur le point où on se trouve
function collerPNG(image, px, py, u) {
  const k = u / echelle;
  ctx.drawImage(image, -px * k, -py * k, 2000 * k, 2000 * k);
}

// ─── LE CORPS (le 0) ───
// Quand il boit, tout le bébé grandit (corps ET tête), autour du centre du corps.
const corps = {
  x: 0,
  y: 90,
  centreX: 1046, // centre du corps, en pixels du dessin
  centreY: 1120,
  gonflement: 1, // 1 = taille normale, 2 = deux fois plus gros…
  gonflementMax: 1.4, // taille du bébé quand le biberon est vide
};

// ─── LA TÊTE ───
// Elle tourne autour du cou (posé sur le haut du corps, il monte quand le bébé grandit).
// Les 3 têtes regardent vers la gauche dans le dessin : on les retourne pour qu'elles regardent "devant".
const tete = {
  couX: 0, // le cou : point de rotation de la tête (calculé à chaque image)
  couY: 0,
  couDessin: 455, // hauteur du cou dans le dessin du corps, en pixels
  angle: 0, // direction du regard, en radians (0 = regarde à droite)
  regardeGauche: false,
  pivotX: 1150, // le point de rotation dans le dessin (arrière de la tête, sous l'oreille)
  pivotY: 1050,
  distanceBouche: 540 / echelle, // du cou jusqu'à la bouche (taille normale)
  boit: false, // le bébé boit ou pas
  ouverte: false, // le biberon approche : il ouvre la bouche
  distanceOuvre: 380, // à quelle distance de la bouche le biberon le fait ouvrir la bouche
};
// Les 3 dessins de tête ne sont pas tout à fait au même endroit dans leur PNG :
// ce décalage (en pixels, mesuré sur l'oreille et la laine) les superpose pile sur la tête "drink"
const decalageTete = {
  close: { x: -7, y: -643 }, // le dessin "close" a été déplacé dans son PNG : on le recale
  close2: { x: -9, y: -643 },
  open: { x: -4, y: -642 }, // le dessin "open" a été déplacé dans son PNG : on le recale
  open2: { x: -6, y: -643 },
  drink: { x: -1, y: -641 }, // le dessin "drink" a été déplacé dans son PNG : on le recale
};

// ─── LE BIBERON ───
// Son point de référence (x, y) est LE BAS DE LA TÉTINE (juste au-dessus de la bague) :
// la tétine entière rentre dans la bouche, cachée par la tête.
// angle = la direction dans laquelle pointe la tétine
const imageBiberon = charger("00_Biberon.png");
// Dans le PNG (biberon debout, tétine en haut) :
const dessinBiberon = {
  pointX: 250, // le point de référence (bas de la tétine), en pixels du PNG
  pointY: 150,
  laitHaut: 200, // hauteur du lait quand le biberon est plein (sous la bague)
  laitBas: 431, // fond du biberon
};
// L'intérieur du biberon (en pixels du PNG), pour que le lait ne dépasse pas :
// [y, bord gauche, bord droit], du haut vers le bas
const interieurBiberon = [
  [200, 182, 317], [212, 181, 319], [224, 183, 318], [236, 187, 314], [248, 191, 309],
  [260, 195, 304], [272, 198, 301], [284, 200, 299], [296, 201, 300], [308, 200, 302],
  [320, 198, 305], [332, 194, 309], [344, 189, 314], [356, 183, 318], [368, 179, 322],
  [380, 176, 328], [392, 173, 331], [404, 171, 332], [416, 172, 330], [424, 178, 322],
  [430, 195, 305],
];

const biberon = {
  x: 420,
  y: -320,
  angle: Math.PI * 0.8,
  taille: 450, // taille du PNG (500 × 500 px) en unités
  lait: 1, // 1 = plein, 0 = vide
  colle: false,
  aimant: 120,
  arrachement: 300,
  souplesse: 0.15,
  vitesseBoire: 0.2, //lait bu par seconde
};

let fin = false; // le biberon est vide
// ─── LA FIN : bouche grande ouverte, il part à droite en roulant sur lui-même ───
let attente = 0; // temps écoulé depuis que le biberon est vide
const pause = 0.6; // petite pause (bouche ouverte) avant de partir
let decalage = 0; // de combien il est parti vers la droite
let vitesse = 0; // vitesse actuelle
const acceleration = 0.12; // plus petit = départ plus doux
const vitesseMax = 16; // vitesse de roulade
const rayonRoule = 480; // rayon du "rouleau" : plus petit = il tourne plus vite sur lui-même
let elan = 0; // petit recul avant de partir (prise d'élan)
let fini = false;


// ─── DESSIN : LE CORPS ───
// Il alterne entre ses 2 dessins, au même rythme que la tête
function dessinerCorps(u) {
  const image = Math.floor(horloge / dureeImageDrink) % 2 === 0 ? imageCorps : imageCorps2;
  ctx.save();
  ctx.translate(corps.x * u, corps.y * u);
  ctx.scale(corps.gonflement, corps.gonflement);
  collerPNG(image, corps.centreX, corps.centreY, u);
  ctx.restore();
}

// ─── DESSIN : LA TÊTE ───
// On se place sur le cou, on tourne, puis on dessine la tête "regardant à droite"
function dessinerTete(u) {
  // bouche fermée : alternance entre les 2 dessins "close" (même rythme que les autres)
  const frame1 = Math.floor(horloge / dureeImageDrink) % 2 === 0;
  let image = frame1 ? imageTeteClose : imageTeteClose2;
  let decale = frame1 ? decalageTete.close : decalageTete.close2;
  if (tete.boit) {
    // il boit : alternance entre les 2 dessins "drink"
    image = Math.floor(horloge / dureeImageDrink) % 2 === 0 ? imageTeteDrink : imageTeteDrink2;
    decale = decalageTete.drink;
  } else if (tete.ouverte) {
    // bouche ouverte : alternance entre les 2 dessins "open" (même rythme que "drink")
    if (Math.floor(horloge / dureeImageDrink) % 2 === 0) {
      image = imageTeteOpen;
      decale = decalageTete.open;
    } else {
      image = imageTeteOpen2;
      decale = decalageTete.open2;
    }
  }
  ctx.save();
  ctx.translate(tete.couX * u, tete.couY * u);
  ctx.rotate(tete.angle);
  ctx.scale(corps.gonflement, corps.gonflement); // la tête grandit avec le corps
  if (tete.regardeGauche) {
    ctx.scale(1, -1);
  }
  ctx.scale(-1, 1); // le dessin regarde à gauche : on le retourne
  ctx.rotate(-0.04); // petite correction : la bouche du dessin est un peu plus haute que le pivot
  collerPNG(image, tete.pivotX + decale.x, tete.pivotY + decale.y, u);
  ctx.restore();
}

// ─── DESSIN : LE BIBERON ───
// On se place sur le point de référence, on tourne pour que la tétine pointe dans "biberon.angle",
// puis on travaille directement en pixels du PNG (biberon debout, tétine en haut).
function dessinerBiberon(u) {
  const k = (biberon.taille / 500) * u;
  ctx.save();
  ctx.translate(biberon.x * u, biberon.y * u);
  ctx.rotate(biberon.angle + Math.PI / 2); // dans le PNG la tétine pointe vers le haut
  ctx.scale(k, k);
  ctx.translate(-dessinBiberon.pointX, -dessinBiberon.pointY);

  // 1. LE LAIT : on découpe la forme de l'intérieur, puis on remplit depuis le fond
  ctx.save();
  ctx.beginPath();
  for (const [py, gauche] of interieurBiberon) {
    ctx.lineTo(gauche, py); // le bord gauche, de haut en bas
  }
  for (let i = interieurBiberon.length - 1; i >= 0; i--) {
    const [py, , droite] = interieurBiberon[i];
    ctx.lineTo(droite, py); // le bord droit, de bas en haut
  }
  ctx.closePath();
  ctx.clip(); // tout ce qu'on dessine ensuite reste dans le biberon

  const niveau = math.lerp(dessinBiberon.laitBas, dessinBiberon.laitHaut, biberon.lait);
  ctx.fillStyle = "lightgray";
  ctx.fillRect(0, niveau, 500, 500 - niveau);
  // la surface du lait : un trait noir pour bien voir le niveau
  ctx.beginPath();
  ctx.moveTo(0, niveau);
  ctx.lineTo(500, niveau);
  ctx.strokeStyle = "black";
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.restore(); // fin de la découpe

  // 2. LE DESSIN du biberon par-dessus
  ctx.drawImage(imageBiberon, 0, 0, 500, 500);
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
  // pendant qu'il boit, le bébé grandit doucement jusqu'à sa taille visée
  const gonflementVise = math.map(biberon.lait, 1, 0, 1, corps.gonflementMax);
  corps.gonflement = math.lerp(corps.gonflement, gonflementVise, 0.1);
  // ─── LA FIN : il roule hors de l'écran vers la droite ───
  if (fin) {
    attente = attente + dt;
    if (attente < pause) {
      // prise d'élan : il recule un tout petit peu (en douceur)
      elan = math.lerp(elan, -25, 0.08);
    } else {
      // départ en douceur, puis de plus en plus vite
      vitesse = Math.min(vitesse + acceleration, vitesseMax);
      decalage = decalage + vitesse;
      elan = math.lerp(elan, 0, 0.1);
    }
    // fini quand tout le bébé (laine + tête) a passé le bord droit
    if (decalage + elan - 700 > x / u && !fini) {
      fini = true;
      finish();
    }
  }
  const avance = decalage + elan; // de combien il s'est déplacé vers la droite
  const roulade = avance / rayonRoule; // il tourne autant qu'il avance (comme une roue)

  // le cou suit le haut du corps qui grandit
  tete.couX = corps.x;
  tete.couY = corps.y + ((tete.couDessin - corps.centreY) / echelle) * corps.gonflement;

  //TÊTE ---------
  const dx = curseur.x - tete.couX;
  const dy = curseur.y - tete.couY;
  if (!fin) {
    // à la fin, la tête ne suit plus la souris : elle roule avec le corps
    tete.angle = Math.atan2(dy, dx);
    tete.regardeGauche = false;
    if (dx < 0) {
      tete.regardeGauche = true;
    }
  }

  const bouche = tete.distanceBouche * corps.gonflement;
  const boucheX = tete.couX + Math.cos(tete.angle) * bouche;
  const boucheY = tete.couY + Math.sin(tete.angle) * bouche;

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

  // BOUCHE ---------
  // loin : bouche fermée, il tire la langue ; le biberon approche : il ouvre la bouche ;
  // biberon collé : il boit (tete.boit, plus haut)
  tete.ouverte = !biberon.colle && distance < tete.distanceOuvre;
  if (fin) {
    tete.ouverte = true; // grande bouche ouverte pour la fin
  }

  // ─── SONS ───
  horloge = horloge + dt;
  // Bêlement : il ouvre la bouche → il a "envie" de bêler, et bêle dès que possible
  if (tete.ouverte && !bouchaitOuverte) {
    beee.envie = true;
  }
  if (!tete.ouverte) {
    beee.envie = false; // bouche refermée avant d'avoir pu bêler : tant pis
  }
  bouchaitOuverte = tete.ouverte;
  const beeeFini = horloge >= beee.fin;
  const rebeee = tete.ouverte && horloge >= beee.prochain;
  if (beees.length > 0 && beeeFini && (beee.envie || rebeee)) {
    beee.fin = jouerAuHasard(beees, beee.volume);
    beee.envie = false;
    beee.prochain = beee.fin + beee.pauseMin + Math.random() * (beee.pauseMax - beee.pauseMin);
  }

  // Gloups : biberon dans la bouche → un gloup tout de suite, puis un régulièrement
  if (tete.boit && !buvaitAvant) {
    gloup.prochain = horloge; // il vient de prendre le biberon : premier gloup immédiat
  }
  buvaitAvant = tete.boit;
  if (gloups.length > 0 && tete.boit && horloge >= gloup.prochain) {
    jouerAuHasard(gloups, gloup.volume);
    gloup.prochain = horloge + gloup.ecartMin + Math.random() * (gloup.ecartMax - gloup.ecartMin);
  }

  // ─── DESSIN (de l'arrière vers l'avant) ───
  // corps → biberon → tête : la tête recouvre la tétine, elle a l'air d'être dans la bouche
  // À la fin, tout le bébé avance vers la droite et tourne autour du centre de son corps
  ctx.save();
  ctx.translate((corps.x + avance) * u, corps.y * u);
  ctx.rotate(roulade);
  ctx.translate(-corps.x * u, -corps.y * u);
  dessinerCorps(u);
  if (!fin) {
    dessinerBiberon(u); // le biberon vide disparaît à la fin
  }
  dessinerTete(u);
  ctx.restore();
}
