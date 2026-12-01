
import { createEngine } from "countdown-engine"

const { renderer, input, math, run, finish, } = createEngine()
const { ctx, canvas } = renderer
run(draw)

function draw() {


  ctx.fillRect(1000, 200, 100, 1000);
  ctx.fillRect(400, 200, 600, 100);
  ctx.fillRect(400, 1100, 600, 100);
  ctx.fillRect(500, 650, 500, 100);



}


