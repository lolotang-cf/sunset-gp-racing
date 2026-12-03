// Everything the eye sees: a pre-rendered static backdrop (grass, track, kerbs,
// trees, grandstand, gantry) painted once, then cars, skid marks, particles, the
// HUD, the minimap and the screens, painted every frame.
import { BOOST, BOOST_PADS, CAR, FONT, HALF_WIDTH, LAPS, PALETTE, SAMPLES, WORLD } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNT = 'count';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const VIEW_W = 1280;
const VIEW_H = 720;

function fmtTime(ms) {
  if (!ms && ms !== 0) return '--:--.---';
  const total = Math.max(0, ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const tenth = Math.floor((total % 1000) / 100);
  const hund = Math.floor((total % 1000) / 10) % 10;
  return `${m}:${String(s).padStart(2, '0')}.${tenth}${hund}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas, world, seed) {
  const ctx = canvas.getContext('2d');
  const track = world.track;
  const bg = document.createElement('canvas');
  bg.width = WORLD.width;
  bg.height = WORLD.height;
  paintBackdrop(bg.getContext('2d'));

  function paintBackdrop(b) {
    const rnd = createRandom(seed * 7 + 11);
    // Grass with mow stripes.
    b.fillStyle = PALETTE.grassA;
    b.fillRect(0, 0, WORLD.width, WORLD.height);
    b.fillStyle = PALETTE.grassB;
    for (let x = 0; x < WORLD.width; x += 320) b.fillRect(x, 0, 160, WORLD.height);
    // Speckle.
    b.fillStyle = 'rgba(0,0,0,0.05)';
    for (let i = 0; i < 1600; i += 1) {
      b.fillRect(rnd() * WORLD.width, rnd() * WORLD.height, 3, 3);
    }
    const pts = track.samples;
    const path = () => {
      b.beginPath();
      b.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i += 1) b.lineTo(pts[i][0], pts[i][1]);
      b.closePath();
    };
    // Asphalt ribbon.
    path();
    b.strokeStyle = PALETTE.asphalt;
    b.lineWidth = HALF_WIDTH * 2;
    b.lineJoin = 'round';
    b.stroke();
    // Darker inner asphalt for depth.
    path();
    b.strokeStyle = 'rgba(0,0,0,0.10)';
    b.lineWidth = HALF_WIDTH * 2 - 26;
    b.stroke();
    // Boost pads: glowing cyan strips across the ribbon, chevrons pointing the way.
    for (const f of BOOST_PADS) {
      const d = f * track.length;
      const p = track.pointAt(d);
      const t = track.tangentAt(d);
      b.save();
      b.translate(p[0], p[1]);
      b.rotate(Math.atan2(t[1], t[0]));
      b.fillStyle = 'rgba(34,211,238,0.55)';
      b.fillRect(-14, -HALF_WIDTH + 6, 28, HALF_WIDTH * 2 - 12);
      b.fillStyle = 'rgba(255,255,255,0.95)';
      for (const cx of [-6, 2]) {
        b.beginPath();
        b.moveTo(cx, -18);
        b.lineTo(cx + 8, 0);
        b.lineTo(cx, 18);
        b.lineTo(cx + 4, 0);
        b.closePath();
        b.fill();
      }
      b.restore();
    }
    // Kerbs on the corners: red/white blocks along both edges.
    for (let i = 0; i < SAMPLES; i += 3) {
      if (track.curvature[i] < 0.0016) continue;
      const t = track.tangent[i];
      const nx = -t[1];
      const ny = t[0];
      const block = Math.floor(i / 3) % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
      b.strokeStyle = block;
      b.lineWidth = 9;
      for (const side of [-1, 1]) {
        b.beginPath();
        b.moveTo(pts[i][0] + nx * side * (HALF_WIDTH + 2), pts[i][1] + ny * side * (HALF_WIDTH + 2));
        const j = (i + 3) % SAMPLES;
        b.lineTo(pts[j][0] + nx * side * (HALF_WIDTH + 2), pts[j][1] + ny * side * (HALF_WIDTH + 2));
        b.stroke();
      }
    }
    // Edge lines.
    for (const side of [-1, 1]) {
      b.beginPath();
      for (let i = 0; i <= SAMPLES; i += 1) {
        const k = i % SAMPLES;
        const t = track.tangent[k];
        const x = pts[k][0] + -t[1] * side * (HALF_WIDTH - 5);
        const y = pts[k][1] + t[0] * side * (HALF_WIDTH - 5);
        if (i === 0) b.moveTo(x, y);
        else b.lineTo(x, y);
      }
      b.strokeStyle = 'rgba(232,230,218,0.85)';
      b.lineWidth = 3;
      b.stroke();
    }
    // Faint centre dashes.
    b.beginPath();
    b.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i += 1) b.lineTo(pts[i][0], pts[i][1]);
    b.closePath();
    b.setLineDash([30, 34]);
    b.strokeStyle = 'rgba(232,230,218,0.28)';
    b.lineWidth = 3;
    b.stroke();
    b.setLineDash([]);
    // Start/finish chequers, drawn in the start line's own frame.
    const s0 = pts[0];
    const t0 = track.tangent[0];
    const nx0 = -t0[1];
    const ny0 = t0[0];
    b.save();
    b.translate(s0[0], s0[1]);
    b.rotate(Math.atan2(t0[1], t0[0]));
    b.fillStyle = '#f4f2ea';
    b.fillRect(-11, -HALF_WIDTH, 22, HALF_WIDTH * 2);
    const cell = (HALF_WIDTH * 2) / 10;
    for (let r = 0; r < 2; r += 1) {
      for (let c = 0; c < 10; c += 1) {
        if ((r + c) % 2 === 0) continue;
        b.fillStyle = '#111';
        b.fillRect(-11 + r * 11, -HALF_WIDTH + c * cell, 11, cell);
      }
    }
    b.restore();
    // Corner boards T1..T7 on the tightest bends.
    const corners = [];
    for (let i = 0; i < SAMPLES; i += 1) {
      if (track.curvature[i] > 0.0022 && (corners.length === 0 || i - corners[corners.length - 1] > 90)) corners.push(i);
    }
    b.font = `bold 26px ${FONT}`;
    b.textAlign = 'center';
    b.textBaseline = 'middle';
    corners.slice(0, 7).forEach((idx, k) => {
      const t = track.tangent[idx];
      const x = pts[idx][0] + -t[1] * (HALF_WIDTH + 52);
      const y = pts[idx][1] + t[0] * (HALF_WIDTH + 52);
      b.fillStyle = 'rgba(12,16,24,0.8)';
      roundRect(b, x - 30, y - 20, 60, 40, 8);
      b.fill();
      b.fillStyle = PALETTE.accent;
      b.fillText(`T${k + 1}`, x, y + 1);
    });
    // Trees, kept off the ribbon.
    for (let i = 0; i < 110; i += 1) {
      const x = 50 + rnd() * (WORLD.width - 100);
      const y = 50 + rnd() * (WORLD.height - 100);
      const near = track.nearest(x, y);
      if (near.dist < HALF_WIDTH + 95) continue;
      const r = 16 + rnd() * 16;
      b.fillStyle = 'rgba(0,0,0,0.25)';
      b.beginPath(); b.ellipse(x + 6, y + 8, r, r * 0.7, 0, 0, Math.PI * 2); b.fill();
      b.fillStyle = PALETTE.tree;
      b.beginPath(); b.arc(x, y, r, 0, Math.PI * 2); b.fill();
      b.fillStyle = PALETTE.treeLight;
      b.beginPath(); b.arc(x - r * 0.25, y - r * 0.25, r * 0.55, 0, Math.PI * 2); b.fill();
    }
    // Tyre stacks guarding the outside of the tightest corners.
    for (const idx of corners.slice(0, 6)) {
      const t = track.tangent[idx];
      const turn = track.curvature[idx] > 0 ? 1 : 1;
      for (let k = -1; k <= 1; k += 1) {
        const along = idx + k * 14;
        const p = track.samples[((along % SAMPLES) + SAMPLES) % SAMPLES];
        const tt = track.tangent[((along % SAMPLES) + SAMPLES) % SAMPLES];
        const x = p[0] + -tt[1] * turn * (HALF_WIDTH + 26);
        const y = p[1] + tt[0] * turn * (HALF_WIDTH + 26);
        b.fillStyle = PALETTE.tire;
        b.beginPath(); b.arc(x, y, 13, 0, Math.PI * 2); b.fill();
        b.strokeStyle = '#e5484d';
        b.lineWidth = 3;
        b.beginPath(); b.arc(x, y, 8, 0, Math.PI * 2); b.stroke();
      }
    }
    // Grandstand in the infield, overlooking the main straight.
    b.fillStyle = '#20242e';
    roundRect(b, 1000, 1280, 560, 96, 10);
    b.fill();
    for (let i = 0; i < 14; i += 1) {
      b.fillStyle = ['#e5484d', '#f4f2ea', '#3f8cff', '#ffd23f'][i % 4];
      b.fillRect(1016 + i * 38, 1294, 28, 38);
    }
    // Crowd dots packed into the stand.
    for (let i = 0; i < 90; i += 1) {
      b.fillStyle = ['#e5484d', '#f4f2ea', '#3f8cff', '#ffd23f', '#37c978', '#9b6bff'][Math.floor(rnd() * 6)];
      b.fillRect(1014 + rnd() * 532, 1336 + rnd() * 30, 5, 5);
    }
    // Infield lake, kept well clear of the ribbon.
    const pond = { x: 1900, y: 640, rx: 135, ry: 88 };
    if (track.nearest(pond.x, pond.y).dist > HALF_WIDTH + 180) {
      b.fillStyle = PALETTE.water;
      b.beginPath(); b.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2); b.fill();
      b.fillStyle = PALETTE.waterLight;
      b.beginPath(); b.ellipse(pond.x - 28, pond.y - 18, pond.rx * 0.55, pond.ry * 0.5, 0, 0, Math.PI * 2); b.fill();
    }
    b.fillStyle = 'rgba(255,255,255,0.85)';
    b.font = `bold 24px ${FONT}`;
    b.textAlign = 'center';
    b.fillText('AMBER CIRCUIT', 1280, 1360);
    // Start gantry.
    b.fillStyle = '#20242e';
    b.fillRect(s0[0] + nx0 * -HALF_WIDTH - 8, s0[1] + ny0 * -HALF_WIDTH - 8, 10, 26);
    b.fillRect(s0[0] + nx0 * HALF_WIDTH - 2, s0[1] + ny0 * HALF_WIDTH - 8, 10, 26);
    b.fillStyle = '#ffd23f';
    b.fillRect(s0[0] + nx0 * -HALF_WIDTH - 8, s0[1] + ny0 * -HALF_WIDTH - 30, HALF_WIDTH * 2 + 16, 24);
    b.fillStyle = '#15181f';
    b.font = `bold 15px ${FONT}`;
    b.fillText('SUNSET GP', s0[0], s0[1] + ny0 * -HALF_WIDTH - 14);
  }

  function drawCar(c, isPlayer) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    roundRect(ctx, -CAR.length / 2 + 2, -CAR.width / 2 + 3, CAR.length, CAR.width, 7);
    ctx.fill();
    // Wheels.
    ctx.fillStyle = '#14161a';
    for (const [wx, wy] of [[-11, -10], [11, -10], [-11, 10], [11, 10]]) {
      roundRect(ctx, wx - 5, wy - 3, 10, 6, 2);
      ctx.fill();
    }
    // Body: each driver's silhouette reads apart — a dart nose, a rear wing,
    // or a square touring roof — so cars are told apart by shape, not just colour.
    const grad = ctx.createLinearGradient(0, -CAR.width / 2, 0, CAR.width / 2);
    grad.addColorStop(0, c.def.color);
    grad.addColorStop(1, c.def.dark);
    ctx.fillStyle = grad;
    roundRect(ctx, -CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 7);
    ctx.fill();
    if (c.def.shape === 'dart') {
      ctx.fillStyle = c.def.color;
      ctx.beginPath();
      ctx.moveTo(CAR.length / 2 - 2, -6);
      ctx.lineTo(CAR.length / 2 + 7, 0);
      ctx.lineTo(CAR.length / 2 - 2, 6);
      ctx.closePath();
      ctx.fill();
    } else if (c.def.shape === 'wing') {
      ctx.fillStyle = c.def.dark;
      ctx.fillRect(-CAR.length / 2 - 4, -CAR.width / 2 - 2, 5, CAR.width + 4);
    } else {
      ctx.fillStyle = 'rgba(16,20,28,0.85)';
      roundRect(ctx, -8, -6, 12, 12, 3);
      ctx.fill();
    }
    // Nitro flame streaming off the exhaust while boosting.
    if (c.boosting) {
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath();
      ctx.moveTo(-CAR.length / 2 - 2, -7);
      ctx.lineTo(-CAR.length / 2 - 17, 0);
      ctx.lineTo(-CAR.length / 2 - 2, 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.moveTo(-CAR.length / 2 - 2, -4);
      ctx.lineTo(-CAR.length / 2 - 11, 0);
      ctx.lineTo(-CAR.length / 2 - 2, 4);
      ctx.closePath();
      ctx.fill();
    }
    // Nose stripe and windshield.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(-2, -3, CAR.length / 2 - 2, 6);
    ctx.fillStyle = 'rgba(16,20,28,0.85)';
    roundRect(ctx, -2, -7, 10, 14, 3);
    ctx.fill();
    // Number.
    ctx.fillStyle = '#fff';
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(c.def.number), -10, 0.5);
    // Player marker.
    if (isPlayer) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -CAR.width / 2 - 12);
      ctx.lineTo(-6, -CAR.width / 2 - 22);
      ctx.lineTo(6, -CAR.width / 2 - 22);
      ctx.closePath();
      ctx.fillStyle = PALETTE.accent;
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMinimap(x, y, w, h, cars, player) {
    ctx.save();
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
    const pad = 12;
    const sx = (w - pad * 2) / WORLD.width;
    const sy = (h - pad * 2) / WORLD.height;
    const s = Math.min(sx, sy);
    const ox = x + (w - WORLD.width * s) / 2;
    const oy = y + (h - WORLD.height * s) / 2;
    ctx.beginPath();
    track.samples.forEach((p, i) => {
      const px = ox + p[0] * s;
      const py = oy + p[1] * s;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.strokeStyle = '#e8e6da';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    for (const c of cars) {
      ctx.beginPath();
      ctx.arc(ox + c.x * s, oy + c.y * s, c === player ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = c.def.color;
      ctx.fill();
      if (c === player) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawHUD(view) {
    const s = world.state;
    const player = s.cars[0];
    const pos = world.positionOf(player);
    const speedKmh = Math.round(Math.min(Math.abs(player.speed), player.maxSpeed) * 0.36);
    ctx.textBaseline = 'alphabetic';
    // Lap + position, top left.
    panel(18, 16, 238, 86);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText('LAP', 34, 40);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText(`${Math.min(s.lap, LAPS)} / ${LAPS}`, 34, 74);
    ctx.textAlign = 'right';
    ctx.fillStyle = pos === 1 ? PALETTE.accent : PALETTE.text;
    ctx.font = `bold 40px ${FONT}`;
    ctx.fillText(`P${pos}`, 240, 76);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText(`of ${s.cars.length}`, 240, 94);
    // Nitro meter, under the lap panel.
    panel(18, 110, 238, 34);
    ctx.textAlign = 'left';
    ctx.fillStyle = player.boost >= BOOST.max - 1 ? PALETTE.accent : PALETTE.muted;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText('NITRO', 34, 132);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundRect(ctx, 96, 120, 144, 14, 7);
    ctx.fill();
    ctx.fillStyle = player.boosting ? '#ff7a1a' : PALETTE.boost;
    roundRect(ctx, 96, 120, Math.max(4, (144 * player.boost) / BOOST.max), 14, 7);
    ctx.fill();
    // Race time, top centre.
    panel(VIEW_W / 2 - 95, 16, 190, 56);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText('RACE TIME', VIEW_W / 2, 36);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText(fmtTime(s.time * 1000), VIEW_W / 2, 62);
    // Speed, top right.
    panel(VIEW_W - 196, 16, 178, 86);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 44px ${FONT}`;
    ctx.fillText(String(speedKmh), VIEW_W - 66, 70);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText('km/h', VIEW_W - 30, 70);
    ctx.textAlign = 'left';
    ctx.font = `600 12px ${FONT}`;
    const best = view.bestLap;
    ctx.fillText(`BEST ${best ? fmtTime(best) : '--:--.---'}`, VIEW_W - 182, 94);
    if (player.offTrack) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffb020';
      ctx.font = `bold 20px ${FONT}`;
      ctx.fillText('OFF TRACK — SLOWING', VIEW_W / 2, 116);
    }
    // Centre flash message.
    if (view.flash && view.flashUntil > s.time) {
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `bold 46px ${FONT}`;
      ctx.globalAlpha = Math.min(1, (view.flashUntil - s.time) * 2);
      ctx.fillText(view.flash, VIEW_W / 2, 210);
      ctx.globalAlpha = 1;
    }
    // Controls hint, early on.
    if (view.hintUntil > s.time) {
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(245,242,232,0.85)';
      ctx.font = `600 14px ${FONT}`;
      ctx.fillText('↑ / W accelerate    ↓ / S brake    ← → steer    SHIFT nitro    P pause    R restart    M sound', 20, VIEW_H - 18);
    }
    if (!view.close) drawMinimap(VIEW_W - 228, VIEW_H - 168, 210, 140, s.cars, player);
  }

  function drawTitle(view) {
    ctx.fillStyle = 'rgba(8, 10, 16, 0.45)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 92px ${FONT}`;
    ctx.fillText('SUNSET GP', VIEW_W / 2, 250);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 26px ${FONT}`;
    ctx.fillText('AMBER CIRCUIT  •  3 LAPS  •  6 CARS  •  NITRO BOOST', VIEW_W / 2, 296);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 17px ${FONT}`;
    ctx.fillText('Out-drive five rivals around the Amber Circuit. Cross the glowing boost pads,', VIEW_W / 2, 350);
    ctx.fillText('hold SHIFT to burn nitro, and hit every checkpoint — cut a corner and the lap does not count.', VIEW_W / 2, 374);
    const pulse = 0.65 + 0.35 * Math.sin(view.now * 4);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#fff';
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText('PRESS SPACE OR CLICK TO START', VIEW_W / 2, 448);
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 15px ${FONT}`;
    ctx.fillText('Arrows / WASD to drive  •  P pause  •  R restart  •  M sound', VIEW_W / 2, 500);
    if (view.bestLap) {
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `600 17px ${FONT}`;
      ctx.fillText(`BEST LAP  ${fmtTime(view.bestLap)}`, VIEW_W / 2, 536);
    }
  }

  function drawCount(view) {
    drawHUD(view);
    ctx.textAlign = 'center';
    const n = view.countdown;
    ctx.fillStyle = n === 'GO' ? '#37c978' : '#ff534d';
    ctx.font = `bold 150px ${FONT}`;
    ctx.fillText(n, VIEW_W / 2, VIEW_H / 2 + 40);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 24px ${FONT}`;
    ctx.fillText('GET READY', VIEW_W / 2, VIEW_H / 2 + 100);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8, 10, 16, 0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 20px ${FONT}`;
    ctx.fillText('Press P or Space to keep racing  •  R to restart', VIEW_W / 2, VIEW_H / 2 + 48);
  }

  function drawOver(view) {
    const s = world.state;
    const player = s.cars[0];
    const pos = world.positionOf(player);
    const order = world.order();
    ctx.fillStyle = 'rgba(8, 10, 16, 0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 72px ${FONT}`;
    ctx.fillText(pos === 1 ? 'YOU WIN!' : `P${pos} — RACE COMPLETE`, VIEW_W / 2, 150);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 24px ${FONT}`;
    ctx.fillText(`TOTAL  ${fmtTime((player.finishTime || s.time) * 1000)}     BEST LAP  ${fmtTime(view.bestLap)}`, VIEW_W / 2, 205);
    // Standings.
    const rows = order.map((c, i) => {
      const laps = c.laps.map((t) => fmtTime(t * 1000)).join('   ');
      const total = c.finished ? fmtTime(c.finishTime * 1000) : `LAP ${Math.min(c.lap, LAPS)}/${LAPS}`;
      return `${i + 1}.  ${c.def.name.padEnd(7)}  ${total}    ${laps}`;
    });
    ctx.font = `600 21px ${FONT}`;
    ctx.textAlign = 'left';
    const x0 = VIEW_W / 2 - 330;
    rows.forEach((row, i) => {
      ctx.fillStyle = order[i] === player ? PALETTE.accent : PALETTE.text;
      ctx.fillText(row, x0, 262 + i * 33);
    });
    ctx.textAlign = 'center';
    const pulse = 0.65 + 0.35 * Math.sin(view.now * 4);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#fff';
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText('PRESS R TO RACE AGAIN', VIEW_W / 2, 470);
    ctx.globalAlpha = 1;
  }

  function draw(view, screen) {
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;
    const s = world.state;
    const player = s.cars[0];
    ctx.save();
    // Camera: the overview fits the circuit's bounding box; the chase camera
    // follows the player but never shows the void past the world's edge.
    if (view.overview) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const p of track.samples) {
        if (p[0] < minX) minX = p[0];
        if (p[0] > maxX) maxX = p[0];
        if (p[1] < minY) minY = p[1];
        if (p[1] > maxY) maxY = p[1];
      }
      const bw = maxX - minX + 140;
      const bh = maxY - minY + 140;
      const scale = Math.min(VIEW_W / bw, VIEW_H / bh) * 0.98;
      ctx.translate(VIEW_W / 2, VIEW_H / 2);
      ctx.scale(scale, scale);
      ctx.translate(-(minX + maxX) / 2, -(minY + maxY) / 2);
    } else if (view.close) {
      // Close-up chase camera for staged shots: big cars, visible battles.
      const zoom = 1.55;
      const hw = VIEW_W / 2 / zoom;
      const hh = VIEW_H / 2 / zoom;
      const lookX = player.x + Math.cos(player.angle) * 30;
      const lookY = player.y + Math.sin(player.angle) * 30;
      const cx = WORLD.width <= hw * 2 ? WORLD.width / 2 : Math.max(hw, Math.min(WORLD.width - hw, lookX));
      const cy = WORLD.height <= hh * 2 ? WORLD.height / 2 : Math.max(hh, Math.min(WORLD.height - hh, lookY));
      ctx.translate(VIEW_W / 2, VIEW_H / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-cx, -cy);
    } else {
      const speedRatio = Math.min(1, player.speed / player.maxSpeed);
      const zoom = 1.02 - speedRatio * 0.16;
      const hw = VIEW_W / 2 / zoom;
      const hh = VIEW_H / 2 / zoom;
      const cx = WORLD.width <= hw * 2 ? WORLD.width / 2 : Math.max(hw, Math.min(WORLD.width - hw, player.x));
      const cy = WORLD.height <= hh * 2 ? WORLD.height / 2 : Math.max(hh, Math.min(WORLD.height - hh, player.y));
      ctx.translate(VIEW_W / 2, VIEW_H / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-cx, -cy);
    }
    ctx.drawImage(bg, 0, 0);
    // Skid marks.
    ctx.lineCap = 'round';
    for (const m of s.skids) {
      ctx.strokeStyle = `rgba(20,20,24,${m.a})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(m.x1, m.y1);
      ctx.lineTo(m.x2, m.y2);
      ctx.stroke();
    }
    // Particles.
    for (const p of s.particles) {
      const a = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.kind === 'spark' ? `rgba(255,210,63,${a})` : p.kind === 'flame' ? `rgba(255,122,26,${a})` : `rgba(214,196,150,${a * 0.55})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (p.kind === 'spark' ? a : 1.6 - a), 0, Math.PI * 2);
      ctx.fill();
    }
    // Cars, back to front.
    const sorted = [...s.cars].sort((a, b) => a.y - b.y);
    for (const c of sorted) drawCar(c, c === player);
    ctx.restore();

    // Speed you can see: streaks at the frame's edges once the player is really
    // moving, stronger the faster it goes (and while boosting).
    if (screen === SCREEN_PLAY) {
      const ratio = Math.min(1, Math.max(0, (player.speed - 430) / 220));
      if (ratio > 0) {
        ctx.save();
        ctx.globalAlpha = ratio * 0.4;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        const cx = VIEW_W / 2;
        const cy = VIEW_H / 2;
        for (let i = 0; i < 14; i += 1) {
          const a = (i / 14) * Math.PI * 2 + player.angle * 0.05;
          const r0 = 330 + (i % 3) * 45;
          const r1 = r0 + 55 + ratio * 65;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
          ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    if (screen === SCREEN_TITLE) drawTitle(view);
    else if (screen === SCREEN_COUNT) drawCount(view);
    else if (screen === SCREEN_PLAY) drawHUD(view);
    else if (screen === SCREEN_PAUSED) { drawHUD(view); drawPaused(); }
    else if (screen === SCREEN_OVER) drawOver(view);
  }

  return { draw, fmtTime };
}
