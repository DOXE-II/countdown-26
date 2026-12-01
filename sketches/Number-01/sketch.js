// ═══════════════════════════════════════════════════════
//  COUNTDOWN — CHIFFRE 1 : le berger fait passer ses moutons
// ═══════════════════════════════════════════════════════


// ─── MISE EN PLACE (exécuté une seule fois) ─────────────

// Le moteur du countdown
import { createEngine } from "countdown-engine"

// createEngine() démarre le moteur et nous donne des outils :
//   renderer → le canvas sur lequel on dessine
//   input    → la souris (position, clic)
//   math     → petites fonctions de maths (map, toRadian…)
//   run      → lance la boucle d'animation
//   finish   → « mon chiffre est terminé, passe au suivant »
const { renderer, input, math, run, finish } = createEngine()

// ctx = le pinceau, canvas = la feuille
const { ctx, canvas } = renderer

// Le moteur appelle update() à chaque image (~60 fois par seconde)
run(update)


// ─── MÉMOIRE (variables qui gardent leur valeur entre les images) ───

const curseur = {
  x: 0, 
  y: 0, 
  radius: 60,
  forcePush: 2,
}

const mouton = {
  x: -500,  
  y: -300, 
  vx: 0, 
  vy: 0, 
  radius : 20

}

// Angle de la porte du haut, en radians (0 = fermée)
let angle = 0




// ─── BOUCLE D'ANIMATION (rejouée à chaque image) ────────
// dt = temps écoulé depuis l'image précédente, en secondes
function update(dt) {






  // Centre de l'écran
  const x = canvas.width / 2
  const y = canvas.height / 2

  // Unité « élastique » : vaut 1 sur mon écran (hauteur 1360 px),
  // et grandit / rétrécit sur les autres écrans
  const u = canvas.height / 1360

  // Rappel : (0, 0) = coin en HAUT À GAUCHE
  // x compte vers la DROITE, y compte vers le BAS

  // On déplace l'origine (0, 0) au centre de l'écran :
  // tous les points du 1 sont mesurés depuis le centre
  ctx.translate(x, y)

  curseur.x =  (input.getX() - x) / u
  curseur.y = (input.getY() - y) / u

  ctx.beginPath()
  ctx.arc(curseur.x * u, curseur.y * u, curseur.radius * u, 0, Math.PI * 2)
  ctx.stroke()


  // ─── CONTOUR DU 1 (avec deux trous pour les portes) ───

  // Trait A (bleu) : du haut de la porte du haut → drapeau → sommet → côté droit
  ctx.beginPath()
  ctx.strokeStyle = "blue"
  ctx.moveTo(-250 * u, -348 * u)   // départ : haut de la porte du haut
  ctx.lineTo(10 * u, -529 * u)     // diagonale du drapeau jusqu'au sommet
  ctx.lineTo(103 * u, -529 * u)    // haut du 1, vers la droite
  ctx.lineTo(103 * u, 420 * u)     // côté droit de la tige, jusqu'en bas
  ctx.stroke()

  // Trait B (rouge) : charnière du bas → côté gauche de la tige → charnière du haut
  ctx.beginPath()
  ctx.strokeStyle = "red"
  ctx.moveTo(-25 * u, 420 * u)     // départ : charnière de la porte du bas
  ctx.lineTo(-25 * u, -254 * u)    // côté gauche de la tige, vers le haut
  ctx.lineTo(-250 * u, -254 * u)   // dessous du drapeau, vers la gauche (= charnière du haut)
  ctx.stroke()


  // ─── PORTE DU BAS (vert) — fixe pour l'instant ────────
  ctx.beginPath()
  ctx.strokeStyle = "green"
  ctx.moveTo(-25 * u, 420 * u)     // charnière
  ctx.lineTo(103 * u, 420 * u)     // bout libre
  ctx.stroke()


  // ─── PORTE DU HAUT (violet) — suit la souris ──────────

  // Quand on tient le clic, la porte pointe vers la souris
  if (input.isPressed()) {
    // 1. Position de la charnière SUR L'ÉCRAN (centre + décalage)
    const charniereX = x - 250 * u
    const charniereY = y - 254 * u
    // 2. Écart (d = différence) entre la charnière et la souris
    const dx = input.getX() - charniereX
    const dy = input.getY() - charniereY
    // 3. Direction de la souris vue depuis la charnière (dy d'abord !)
    //    + un quart de tour, car la porte pointe vers le haut à l'angle 0
    angle = Math.atan2(dy, dx) + Math.PI / 2
  }

  // Dessin de la porte, tournée autour de sa charnière
  ctx.save()                    // mémorise l'état du pinceau
  ctx.strokeStyle = "purple"
  ctx.translate(-250 * u, -254 * u)     // la punaise : (0, 0) devient la charnière
  ctx.rotate(angle)             // on tourne autour de la punaise
  ctx.beginPath()
  ctx.moveTo(0, 0)              // la porte part de la charnière…
  ctx.lineTo(0, -94 * u)            // …jusqu'à son bout libre (94 unités vers le haut)
  ctx.stroke()
  ctx.restore()                 // annule translate + rotate pour la suite


  const dx = mouton.x - curseur.x
  const dy = mouton.y - curseur.y
  const distance = math.dist(mouton.x, mouton.y, curseur.x, curseur.y)

  if (
    distance < mouton.radius + curseur.radius) {
    mouton.vx = mouton.vx + dx / distance * curseur.forcePush
    mouton.vy = mouton.vy + dy / distance * curseur.forcePush 
  }

  mouton.vx = mouton.vx * 0.97
  mouton.vy = mouton.vy * 0.97

  mouton.x = mouton.x + mouton.vx
  mouton.y = mouton.y + mouton.vy

  ctx.fillStyle = "black"
  ctx.fillRect (

    (mouton.x - mouton.radius) * u,
    (mouton.y - mouton.radius) * u,
    (mouton.radius * 2) * u,
    (mouton.radius * 2) * u,
  )

  
}
