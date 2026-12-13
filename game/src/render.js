// Painted floating-market renderer: water, stall awnings, lanterns, boats.
import { W, H } from './config.js';
import { clamp } from './util.js';

export function viewFor(maze) {
  const padX = 24, top = 112, bottom = 68, side = 252;
  const aw = W - side - padX * 2, ah = H - top - bottom;
  const cell = Math.min(aw / maze.cols, ah / maze.rows);
  return { cell, ox: padX + (aw - cell * maze.cols) / 2, oy: top + (ah - cell * maze.rows) / 2, sideX: W - side + 8 };
}
export const cellXY = (v, x, y) => [v.ox + (x + 0.5) * v.cell, v.oy + (y + 0.5) * v.cell];

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
}
export function drawBackdrop(ctx, g) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, g.district.sky); grad.addColorStop(0.32, '#2a4a6b');
  grad.addColorStop(0.36, g.district.water); grad.addColorStop(1, '#06222e');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  // dusk sun + skyline silhouettes + distant masts
  ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(1080, 64, 30, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,190,90,.35)'; ctx.beginPath(); ctx.arc(1080, 64, 52, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(16,34,52,.85)';
  for (let i = 0; i < 16; i++) {
    const bw = 46 + ((i * 37) % 40), bh = 26 + ((i * 53) % 44);
    ctx.fillRect(i * 82 - 10, 96 - bh, bw, bh);
    ctx.beginPath(); ctx.moveTo(i * 82 - 14, 96 - bh); ctx.lineTo(i * 82 + bw / 2, 78 - bh); ctx.lineTo(i * 82 + bw + 4, 96 - bh); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,220,150,.5)'; ctx.lineWidth = 1.4;
  for (let s = 0; s < 3; s++) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) ctx.lineTo(x, 18 + s * 22 + Math.sin(x / 90 + s) * 7);
    ctx.stroke();
    for (let x = 30; x < W; x += 64) {
      const y = 18 + s * 22 + Math.sin(x / 90 + s) * 7 + 8;
      ctx.fillStyle = ['#ffcf6e', '#ff8fa3', '#7be0c3'][(x / 64 + s) % 3 | 0];
      ctx.beginPath(); ctx.ellipse(x, y, 5, 7, 0, 0, 7); ctx.fill();
    }
  }
}

function drawCellWater(ctx, g, v, x, y) {
  const c = g.maze.cells[y][x];
  const px = v.ox + x * v.cell, py = v.oy + y * v.cell, s = v.cell;
  const flooded = c.tideZone === 0 || (c.tideZone === 1 && g.tide.level >= 0.42) || (c.tideZone === 2 && g.tide.level >= 0.72);
  if (!flooded) {
    ctx.fillStyle = c.tideZone === 2 ? '#5d4630' : '#6e5638';
    ctx.fillRect(px, py, s, s);
    ctx.fillStyle = 'rgba(255,255,255,.10)';
    for (let i = 0; i < 3; i++) ctx.fillRect(px + ((x * 13 + i * 17) % s), py + ((y * 11 + i * 19) % s), 5, 2);
    ctx.fillStyle = 'rgba(255,235,200,.5)'; ctx.font = `bold ${Math.max(8, s * 0.26)}px sans-serif`;
    if ((x + y) % 3 === 0) ctx.fillText('MUD', px + 3, py + s - 4);
    return;
  }
  const deep = c.tideZone === 0;
  ctx.fillStyle = deep ? '#074a5e' : c.tideZone === 1 ? '#0d7a86' : '#25a094';
  ctx.fillRect(px, py, s, s);
  // large soft light patches (hash) instead of a noisy per-cell grid
  const hh0 = ((x * 73856093) ^ (y * 19349663)) >>> 0;
  if (hh0 % 5 === 0) { ctx.fillStyle = 'rgba(140,230,220,.07)'; ctx.beginPath(); ctx.ellipse(px+s/2, py+s/2, s*.72, s*.42, .5, 0, 7); ctx.fill(); }
  if (hh0 % 7 === 0) { ctx.fillStyle = 'rgba(3,40,54,.16)'; ctx.beginPath(); ctx.ellipse(px+s/2, py+s/2, s*.8, s*.5, -.4, 0, 7); ctx.fill(); }
  // lantern reflections: broken vertical gold streaks + sparkle (hash per cell)
  const hash = ((x * 73856093) ^ (y * 19349663)) >>> 0;
  if (hash % 6 === 0) {
    const rx = px + s * (0.18 + (hash % 60) / 100);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = `rgba(255,${190 + i * 12},95,${0.30 - i * 0.055})`;
      const wob = Math.sin(g.time * 2.2 + hash + i * 1.7) * s * 0.035;
      ctx.fillRect(rx + wob - s * (0.10 - i * 0.016), py + s * (0.14 + i * 0.21), s * (0.20 - i * 0.032), Math.max(1.8, s * 0.045));
    }
  }
  ctx.fillStyle = 'rgba(255,205,110,.06)';
  ctx.fillRect(px + (hash % Math.max(4, s - 8)), py + ((hash >> 5) % Math.max(4, s - 6)), Math.max(5, s * 0.2), 2.2);
  ctx.fillStyle = 'rgba(210,245,255,.38)';
  ctx.fillRect(px + ((hash >> 9) % Math.max(4, s - 10)), py + ((hash >> 13) % Math.max(4, s - 6)), Math.max(4, s * 0.14), 1.8);
  if (hash % 11 === 0) { // lily pad
    ctx.fillStyle = 'rgba(46,160,90,.85)';
    ctx.beginPath(); ctx.arc(px + s * 0.72, py + s * 0.26, Math.max(3.4, s * 0.13), 0.5, 6.6); ctx.fill();
    ctx.fillStyle = '#ff9ebb';
    ctx.beginPath(); ctx.arc(px + s * 0.72, py + s * 0.26, Math.max(1.6, s * 0.05), 0, 7); ctx.fill();
  }
  if (hash % 3) { /* calm water: skip most wave lines */ } else {
  ctx.strokeStyle = 'rgba(190,240,255,.30)'; ctx.lineWidth = 1.3;
  const ph = g.time * 1.6 + x * 0.7 + y * 1.1;
  ctx.beginPath();
  ctx.moveTo(px + 3, py + s * 0.62 + Math.sin(ph) * 1.6);
  ctx.quadraticCurveTo(px + s / 2, py + s * 0.62 + Math.cos(ph) * 2.4, px + s - 3, py + s * 0.62 + Math.sin(ph + 1) * 1.6);
  ctx.stroke(); }
  if (c.current.dx && c.tideZone > 0 && hash % 2 === 0) {
    // animated current: two drifting chevrons + foam streaks, direction = flow
    const d = c.current.dx;
    for (let i = 0; i < 1; i++) {
      const drift = ((g.time * 0.55 + i * 0.5 + (x * 0.13 + y * 0.07)) % 1);
      const cx = px + s * (d > 0 ? 0.16 + drift * 0.68 : 0.84 - drift * 0.68);
      const cy = py + s * 0.5;
      ctx.strokeStyle = `rgba(235,255,240,${0.34 - drift * 0.16})`;
      ctx.lineWidth = Math.max(2, s * 0.055); ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - d * s * 0.13, cy - s * 0.13);
      ctx.lineTo(cx + d * s * 0.10, cy);
      ctx.lineTo(cx - d * s * 0.13, cy + s * 0.13);
      ctx.stroke();
    }
  }
}

// A wall is a moored stall-house in 2.5D: extruded timber shopfront with a
// glowing window, scalloped awning eave, tiled pitched roof, goods crates,
// a vendor in a conical hat and a hanging lantern. Flat bars read as dominoes
// at thumbnail size; a shopfront face + roof depth reads as a floating market.
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) * f) | 0, g = Math.min(255, ((n >> 8) & 255) * f) | 0, b = Math.min(255, (n & 255) * f) | 0;
  return `rgb(${r},${g},${b})`;
}
function drawStallWall(ctx, g, x1, y1, x2, y2, seed) {
  const pal = g.district.palette;
  const pick = Math.abs(seed * 2654435761) % 100;
  let col = pick < 74 ? pal[0] : pick < 92 ? pal[1] : pal[2];
  if (col === '#ffd166') col = '#d98a1f';
  if (col === '#4cc9f0') col = '#2a9fd8';
  if (col === '#f72585') col = '#c9186b';
  const s = g.view.cell;
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
  const horiz = Math.abs(dx) > Math.abs(dy);
  const w = Math.max(14, s * 0.46), hw = w / 2;
  const depth = Math.max(6, s * 0.27);           // shopfront extrusion (south-east)
  const ex = depth * 0.55, ey = depth;
  const P = (t, o) => [x1 + dx * t + nx * o, y1 + dy * t + ny * o];
  const poly = (pts, style) => {
    ctx.fillStyle = style; ctx.beginPath();
    pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]));
    ctx.closePath(); ctx.fill();
  };
  const rect = (t0, t1, o0, o1, style, ox = 0, oy = 0) =>
    poly([P(t0, o0), P(t1, o0), P(t1, o1), P(t0, o1)].map(q => [q[0] + ox, q[1] + oy]), style);
  // water shadow + hull raft under the stall
  rect(-0.08, 1.08, -hw - 2, hw + 2, 'rgba(2,26,34,.50)', ex + 3, ey + 5);
  rect(-0.07, 1.07, -hw - 1.5, hw + 1.5, '#241305', ex, ey);
  // shopfront face: the extruded south/east side, dark timber with planks,
  // a lit window and a hanging sign — this is what makes it a shop, not a bar
  const face = horiz
    ? [P(-0.06, hw), P(1.06, hw), [P(1.06, hw)[0] + ex, P(1.06, hw)[1] + ey], [P(-0.06, hw)[0] + ex, P(-0.06, hw)[1] + ey]]
    : [P(1.06, -hw), P(1.06, hw), [P(1.06, hw)[0] + ex, P(1.06, hw)[1] + ey], [P(1.06, -hw)[0] + ex, P(1.06, -hw)[1] + ey]];
  poly(face, '#4a2c14');
  ctx.save(); ctx.beginPath();
  face.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]));
  ctx.closePath(); ctx.clip();
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 1; i < 5; i++) {
    const a = horiz ? P(i / 5, hw) : P(1.06, -hw + w * i / 5);
    ctx.moveTo(a[0], a[1]); ctx.lineTo(a[0] + ex, a[1] + ey);
  }
  ctx.stroke();
  // glowing shop window on the face
  const fc = horiz ? P(0.5, hw) : P(1.06, 0);
  const wx = fc[0] + ex / 2, wy = fc[1] + ey / 2;
  ctx.fillStyle = 'rgba(255,205,110,.95)';
  const ww = horiz ? s * 0.30 : s * 0.16, wh = Math.max(4, depth * 0.52);
  ctx.fillRect(wx - ww / 2, wy - wh / 2, ww, wh);
  ctx.strokeStyle = 'rgba(90,50,10,.9)'; ctx.lineWidth = 1.2;
  ctx.strokeRect(wx - ww / 2, wy - wh / 2, ww, wh);
  ctx.beginPath(); ctx.moveTo(wx, wy - wh / 2); ctx.lineTo(wx, wy + wh / 2); ctx.stroke();
  ctx.restore();
  // roof: two tiled slopes
  rect(-0.06, 1.06, -hw, hw, col);
  rect(-0.06, 1.06, -hw, 0, shade(col, 0.94));
  rect(-0.06, 1.06, 0, hw, shade(col, 0.56));
  // tile arcs: rows of scallops on each slope (subtle, not stripes)
  ctx.save();
  ctx.beginPath();
  [P(-0.06, -hw), P(1.06, -hw), P(1.06, hw), P(-0.06, hw)].forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]));
  ctx.closePath(); ctx.clip();
  for (const [o0, o1, alpha] of [[-hw, 0, .12], [0, hw, .16]]) {
    ctx.strokeStyle = `rgba(0,0,0,${alpha})`; ctx.lineWidth = 1.3;
    const rows = 2, cols = Math.max(3, Math.round(len / (s * 0.30)));
    for (let r = 0; r < rows; r++) for (let cix = 0; cix < cols; cix++) {
      const t = (cix + (r % 2) * 0.5) / cols, o = o0 + (o1 - o0) * (r + 0.85) / rows;
      const [ax, ay] = P(t, o);
      ctx.beginPath(); ctx.arc(ax, ay, len / cols * 0.52, 0, Math.PI); ctx.stroke();
    }
  }
  ctx.restore();
  // awning valance: small scallops ONLY on the shopfront edge (south for
  // horizontal stalls, east for vertical) — full circles on both edges
  // turned the maze into polka-dot caterpillars in the first v6 render.
  {
    const n = Math.max(3, Math.round(len / (s * 0.30)));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const [ax, ay] = horiz ? P(t, hw) : P(1.06, -hw + w * t);
      ctx.fillStyle = shade(col, 0.92);
      ctx.beginPath(); ctx.arc(ax, ay, len / n * 0.27, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(74,44,16,.5)'; ctx.lineWidth = 1; ctx.stroke();
    }
  }
  // ridge beam + finials
  ctx.strokeStyle = 'rgba(255,243,214,.44)'; ctx.lineWidth = Math.max(1.8, s * 0.04); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  // goods crates + produce piles at the eave
  if (Math.abs(seed) % 11 === 0) {
    const goods = ['#ffb703', '#ef476f', '#06d6a0', '#f4a261', '#ffe66e', '#ff8fa3'];
    const t = 0.22 + 0.56 * ((Math.abs(seed * 7) % 10) / 10);
    const side = seed % 2 ? 1 : -1;
    const [bx, by] = P(t, side * (hw + s * 0.13));
    ctx.fillStyle = 'rgba(2,26,34,.4)';
    ctx.beginPath(); ctx.ellipse(bx + 2, by + 4, s * 0.20, s * 0.10, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath(); ctx.ellipse(bx, by, s * 0.19, s * 0.13, Math.atan2(uy, ux), 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(60,35,10,.8)'; ctx.lineWidth = 1.4; ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = i * 1.15 + seed;
      ctx.fillStyle = goods[Math.abs(seed + i) % goods.length];
      ctx.beginPath();
      ctx.arc(bx + Math.cos(a) * s * 0.10, by + Math.sin(a) * s * 0.07 - s * 0.03, Math.max(2.8, s * 0.072), 0, 7);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.beginPath(); ctx.arc(bx + Math.cos(a) * s * 0.10 - 1.5, by + Math.sin(a) * s * 0.07 - s * 0.03 - 1.5, Math.max(1, s * 0.024), 0, 7); ctx.fill();
    }
  }
  // vendor in a conical hat peeking from behind the awning
  if (Math.abs(seed) % 11 === 3) {
    const side = seed % 2 ? -1 : 1;
    const [vx, vy] = P(0.72, side * (hw + s * 0.10));
    ctx.fillStyle = ['#e4572e', '#2a9d8f', '#4361ee', '#ef476f'][Math.abs(seed) % 4];
    ctx.beginPath(); ctx.arc(vx, vy + s * 0.08, s * 0.13, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(vx, vy, s * 0.095, 0, 7); ctx.fill();
    ctx.fillStyle = '#f4d35e';
    ctx.beginPath(); ctx.moveTo(vx - s * 0.20, vy - s * 0.03); ctx.lineTo(vx, vy - s * 0.24); ctx.lineTo(vx + s * 0.20, vy - s * 0.03); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(150,100,20,.7)'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  // hanging lantern on a bracket
  if (Math.abs(seed) % 9 === 0) {
    const side = seed % 2 ? 1 : -1;
    const [px, py] = P(0.5, side * (hw + s * 0.24));
    const sway = Math.sin(g.time * 2.4 + seed) * 1.6;
    ctx.strokeStyle = 'rgba(40,24,8,.9)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(...P(0.5, side * hw)); ctx.lineTo(px + sway, py - s * 0.12); ctx.stroke();
    ctx.fillStyle = 'rgba(255,190,80,.45)';
    ctx.beginPath(); ctx.arc(px + sway, py, Math.max(9, s * 0.30), 0, 7); ctx.fill();
    ctx.fillStyle = ['#ffcf6e', '#ff8fa3', '#7be0c3'][Math.abs(seed) % 3];
    ctx.beginPath(); ctx.ellipse(px + sway, py, Math.max(4.4, s * 0.125), Math.max(6, s * 0.17), 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(120,60,0,.65)'; ctx.lineWidth = 1.2;
    for (const f of [-0.55, 0, 0.55]) {
      ctx.beginPath(); ctx.ellipse(px + sway, py, Math.max(4.4, s * 0.125) * Math.abs(f || 0.25), Math.max(6, s * 0.17), 0, 0, 7); ctx.stroke();
    }
    ctx.fillStyle = '#7a2e1d'; ctx.fillRect(px + sway - 3, py - s * 0.20, 6, 3.4);
  }
}

export function drawMaze(ctx, g) {
  const v = g.view, m = g.maze;
  ctx.fillStyle = 'rgba(4,30,40,.55)';
  rr(ctx, v.ox - 10, v.oy - 10, v.cell * m.cols + 20, v.cell * m.rows + 20, 16); ctx.fill();
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) drawCellWater(ctx, g, v, x, y);
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
    const c = m.cells[y][x], px = v.ox + x * v.cell, py = v.oy + y * v.cell, s = v.cell;
    if (c.walls.N) drawStallWall(ctx, g, px, py, px + s, py, x * 3 + y * 7);
    if (c.walls.W) drawStallWall(ctx, g, px, py, px, py + s, x * 5 + y * 11);
    if (x === m.cols - 1 && c.walls.E) drawStallWall(ctx, g, px + s, py, px + s, py + s, x + y);
    if (y === m.rows - 1 && c.walls.S) drawStallWall(ctx, g, px, py + s, px + s, py + s, x * 2 + y);
  }
  // ghost route: drawn OVER the stalls so the way onward reads at thumbnail size
  if (g.ghost && g.ghost.length > 1) {
    // objective thread: the way onward reads as a dotted cream route with
    // chevrons pointing to the gate (ghost = your best route, replayed)
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(4,36,44,.72)'; ctx.lineWidth = 7; ctx.setLineDash([1, 10]);
    ctx.beginPath();
    g.ghost.forEach((p, i) => { const [px, py] = cellXY(v, p[0], p[1]); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.stroke();
    ctx.strokeStyle = 'rgba(123,224,195,.96)'; ctx.lineWidth = 4.6;
    ctx.beginPath();
    g.ghost.forEach((p, i) => { const [px, py] = cellXY(v, p[0], p[1]); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255,209,102,.97)'; ctx.lineWidth = 3.2;
    for (let i = 3; i < g.ghost.length - 1; i += 5) {
      const [ax, ay] = cellXY(v, g.ghost[i][0], g.ghost[i][1]);
      const [bx, by] = cellXY(v, g.ghost[i + 1][0], g.ghost[i + 1][1]);
      const a = Math.atan2(by - ay, bx - ax), r = Math.max(8, v.cell * 0.27);
      ctx.beginPath();
      ctx.moveTo(ax - Math.cos(a - 0.65) * r, ay - Math.sin(a - 0.65) * r);
      ctx.lineTo(ax + Math.cos(a) * r * 0.7, ay + Math.sin(a) * r * 0.7);
      ctx.lineTo(ax - Math.cos(a + 0.65) * r, ay - Math.sin(a + 0.65) * r);
      ctx.stroke();
    }
  }
  // visited wake trail
  if (g.trail.length > 1) {
    // the journey so far: a glowing golden wake-thread through the market
    const trace = () => {
      ctx.beginPath();
      g.trail.forEach((p, i) => { const px = v.ox + p[0] * v.cell, py = v.oy + p[1] * v.cell; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
      ctx.stroke();
    };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255,180,60,.30)'; ctx.lineWidth = 6.5; trace();
    ctx.strokeStyle = 'rgba(255,209,102,.94)'; ctx.lineWidth = 3.1; trace();
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.5;
    ctx.setLineDash([2, 7]); trace(); ctx.setLineDash([]);
  }
  // gates
  for (const gt of m.gates) {
    if (gt.open) continue;
    const [cx, cy] = cellXY(v, gt.x, gt.y);
    const horiz = gt.dir === 'N' || gt.dir === 'S';
    const gx = cx + (gt.dir === 'E' ? v.cell / 2 : gt.dir === 'W' ? -v.cell / 2 : 0);
    const gy = cy + (gt.dir === 'S' ? v.cell / 2 : gt.dir === 'N' ? -v.cell / 2 : 0);
    ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    if (horiz) { ctx.moveTo(gx - v.cell / 2, gy); ctx.lineTo(gx + v.cell / 2, gy); }
    else { ctx.moveTo(gx, gy - v.cell / 2); ctx.lineTo(gx, gy + v.cell / 2); }
    ctx.stroke();
    ctx.fillStyle = '#8a5a12'; ctx.beginPath(); ctx.arc(gx, gy, v.cell * 0.2, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(gx, gy - v.cell * 0.05, v.cell * 0.09, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#ffd75e'; rr(ctx, gx - v.cell * 0.13, gy - v.cell * 0.05, v.cell * 0.26, v.cell * 0.22, 3); ctx.fill();
    ctx.fillStyle = '#7a4a00'; ctx.beginPath(); ctx.arc(gx, gy + v.cell * 0.05, v.cell * 0.045, 0, 7); ctx.fill();
  }
  // shrines, exit, pickups
  for (const s of m.shrines) {
    const [px, py] = cellXY(v, s[0], s[1]);
    ctx.fillStyle = 'rgba(255,210,110,.9)';
    ctx.beginPath(); ctx.moveTo(px, py - v.cell * 0.34); ctx.lineTo(px + v.cell * 0.26, py); ctx.lineTo(px, py + v.cell * 0.34); ctx.lineTo(px - v.cell * 0.26, py); ctx.fill();
  }
  const [ex0, ey0] = cellXY(v, m.exit[0], m.exit[1]);
  const pulse = 1 + Math.sin(g.time * 4) * 0.10;
  const es = v.cell * 1.40;              // gate overflows its cell: the goal must read at a glance
  // lifted + clamped so roof, sign and lanterns never clip the maze edge
  const ex = clamp(ex0 - v.cell * 0.28, v.ox + es * 1.0, v.ox + v.cell * m.cols - es * 1.0);
  const ey = clamp(ey0 - v.cell * 1.12, v.oy + es * 0.95, v.oy + v.cell * m.rows - es * 0.78);
  // beacon: light column + double glow ring
  const beam = ctx.createLinearGradient(0, ey - es * 1.5, 0, ey);
  beam.addColorStop(0, 'rgba(255,220,120,0)'); beam.addColorStop(1, 'rgba(255,220,120,.30)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(ex - es * 0.16, ey); ctx.lineTo(ex - es * 0.42, ey - es * 1.5);
  ctx.lineTo(ex + es * 0.42, ey - es * 1.5); ctx.lineTo(ex + es * 0.16, ey);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,215,90,.16)'; ctx.beginPath(); ctx.arc(ex, ey, es * 0.62 * pulse, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,230,150,.85)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(ex, ey, es * 0.56 * pulse, 0, 7); ctx.stroke();
  // harbour gate: two posts, tiled roof, hanging EXIT sign + lanterns
  ctx.fillStyle = 'rgba(2,24,32,.45)';
  ctx.beginPath(); ctx.ellipse(ex, ey + es * 0.52, es * 0.62, es * 0.14, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#7a2e1d';
  ctx.fillRect(ex - es * 0.44, ey - es * 0.30, es * 0.14, es * 0.82);
  ctx.fillRect(ex + es * 0.30, ey - es * 0.30, es * 0.14, es * 0.82);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(ex - es * 0.44, ey - es * 0.30, es * 0.14, es * 0.07);
  ctx.fillRect(ex + es * 0.30, ey - es * 0.30, es * 0.14, es * 0.07);
  ctx.fillStyle = '#b3402a';
  ctx.beginPath();
  ctx.moveTo(ex - es * 0.68, ey - es * 0.28); ctx.quadraticCurveTo(ex, ey - es * 0.80, ex + es * 0.68, ey - es * 0.28);
  ctx.lineTo(ex + es * 0.55, ey - es * 0.14); ctx.quadraticCurveTo(ex, ey - es * 0.56, ex - es * 0.55, ey - es * 0.14);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,150,.9)'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(ex - es * 0.68, ey - es * 0.28); ctx.quadraticCurveTo(ex, ey - es * 0.80, ex + es * 0.68, ey - es * 0.28); ctx.stroke();
  ctx.fillStyle = '#ffd75e'; rr(ctx, ex - es * 0.44, ey - es * 0.16, es * 0.88, es * 0.46, 7); ctx.fill();
  ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = 2.6; rr(ctx, ex - es * 0.44, ey - es * 0.16, es * 0.88, es * 0.46, 7); ctx.stroke();
  ctx.fillStyle = '#7a2e00'; ctx.font = `bold ${Math.max(15, es * 0.42)}px sans-serif`; ctx.textAlign = 'center';
  ctx.fillText('EXIT', ex, ey + es * 0.17); ctx.textAlign = 'left';
  for (const side of [-1, 1]) {
    const lx = ex + side * es * 0.74, ly = ey + es * 0.34 + Math.sin(g.time * 3 + side) * 2; // clear of the EXIT letters
    ctx.strokeStyle = 'rgba(60,30,5,.8)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(ex + side * es * 0.37, ey - es * 0.18); ctx.lineTo(lx, ly - es * 0.12); ctx.stroke();
    ctx.fillStyle = 'rgba(255,190,80,.5)'; ctx.beginPath(); ctx.arc(lx, ly, es * 0.24, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffcf6e'; ctx.beginPath(); ctx.ellipse(lx, ly, es * 0.11, es * 0.15, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(140,70,0,.6)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(lx, ly, es * 0.11, es * 0.15, 0, 0, 7); ctx.stroke();
  }
  const bob = Math.sin(g.time * 3) * 2;
  for (const t of m.tokens) if (!t.taken) {
    const [px, py] = cellXY(v, t.x, t.y);
    ctx.fillStyle = '#ffcf4d'; ctx.beginPath(); ctx.arc(px, py + bob, v.cell * 0.27, 0, 7); ctx.fill();
    ctx.strokeStyle = '#9a6a00'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = Math.max(2.4, v.cell * 0.07); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(px - v.cell * 0.08, py + bob - v.cell * 0.05, v.cell * 0.10, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px - v.cell * 0.01, py + bob + v.cell * 0.02);
    ctx.lineTo(px + v.cell * 0.16, py + bob + v.cell * 0.16);
    ctx.moveTo(px + v.cell * 0.10, py + bob + v.cell * 0.10); ctx.lineTo(px + v.cell * 0.16, py + bob + v.cell * 0.05);
    ctx.stroke();
  }
  for (const p of m.pearls) if (!p.taken) {
    const [px, py] = cellXY(v, p.x, p.y);
    const pyy = py + Math.sin(g.time * 3 + p.bob) * 2;
    ctx.fillStyle = 'rgba(255,220,170,.20)'; ctx.beginPath(); ctx.arc(px, pyy, v.cell * 0.17, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,230,180,.7)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(px, pyy, v.cell * 0.17, 0, 7); ctx.stroke();
    ctx.fillStyle = '#fff6e8'; ctx.beginPath(); ctx.arc(px, pyy, v.cell * 0.115, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,180,200,.8)'; ctx.beginPath(); ctx.arc(px - 2, pyy - 2, v.cell * 0.06, 0, 7); ctx.fill();
  }
  for (const c of m.chilies) if (!c.taken) {
    const [px, py] = cellXY(v, c.x, c.y);
    ctx.save(); ctx.translate(px, py); ctx.rotate(0.7);
    ctx.fillStyle = '#e63946'; ctx.beginPath();
    ctx.moveTo(0, -v.cell * 0.22); ctx.quadraticCurveTo(v.cell * 0.20, 0, 0, v.cell * 0.30);
    ctx.quadraticCurveTo(-v.cell * 0.14, 0, 0, -v.cell * 0.22); ctx.fill();
    ctx.strokeStyle = '#2a9d4f'; ctx.lineWidth = Math.max(2.4, v.cell * 0.07); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -v.cell * 0.22); ctx.quadraticCurveTo(v.cell * 0.08, -v.cell * 0.34, v.cell * 0.16, -v.cell * 0.32); ctx.stroke();
    ctx.restore();
  }
  for (const a of m.anchors) if (!a.taken) {
    const [px, py] = cellXY(v, a.x, a.y);
    ctx.fillStyle = 'rgba(4,40,54,.45)'; ctx.beginPath(); ctx.arc(px, py, v.cell * 0.30, 0, 7); ctx.fill();
    ctx.strokeStyle = '#dfe9ee'; ctx.lineWidth = Math.max(2.4, v.cell * 0.068); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(px, py - v.cell * 0.20, v.cell * 0.09, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px, py - v.cell * 0.11); ctx.lineTo(px, py + v.cell * 0.24);
    ctx.moveTo(px - v.cell * 0.16, py - v.cell * 0.02); ctx.lineTo(px + v.cell * 0.16, py - v.cell * 0.02);
    ctx.moveTo(px - v.cell * 0.24, py + v.cell * 0.08); ctx.quadraticCurveTo(px, py + v.cell * 0.34, px + v.cell * 0.24, py + v.cell * 0.08);
    ctx.stroke();
  }
  if (g.waypoint) {
    const px = v.ox + g.waypoint[0] * v.cell, py = v.oy + g.waypoint[1] * v.cell;
    ctx.strokeStyle = '#ffe66e'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(px, py, 9 + Math.sin(g.time * 6) * 2, 0, 7); ctx.stroke();
  }
}

export function drawBoat(ctx, g, px, py, dir, opts = {}) {
  const s = g.view.cell, scale = opts.scale || 1;
  if (opts.hero) {
    // focal point: pulsing lantern ring + foam wake trailing the hero boat
    const ring = 1 + Math.sin(g.time * 3.4) * 0.07;
    ctx.save(); ctx.translate(px, py);
    ctx.fillStyle = 'rgba(255,205,95,.18)';
    ctx.beginPath(); ctx.arc(0, 0, s * 0.98 * ring, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(4,36,44,.60)'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.88 * ring, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,224,140,.97)'; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.88 * ring, 0, 7); ctx.stroke();
    ctx.rotate(dir);
    for (let i = 0; i < 3; i++) {
      const t = i / 3, spread = s * (0.34 + t * 0.62), back = -s * (0.62 + t * 1.15);
      ctx.strokeStyle = `rgba(225,250,255,${0.80 - t * 0.44})`;
      ctx.lineWidth = 3.8 - t * 1.7; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(back + s * 0.30, -spread * 0.42);
      ctx.quadraticCurveTo(back, 0, back + s * 0.30, spread * 0.42);
      ctx.stroke();
      ctx.fillStyle = `rgba(255,255,255,${0.6 - t * 0.32})`;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(back + Math.sin(g.time * 5 + i * 2 + side) * 3, side * spread * 0.5, s * (0.06 - t * 0.02), 0, 7);
        ctx.fill();
      }
    }
    ctx.restore();
    // YOU pill so the hero reads instantly at thumbnail size
    const pillY = py - Math.max(s * 1.34, 54);
    if (g.state === 'play' || g.state === 'pause') {
    ctx.fillStyle = 'rgba(6,59,74,.96)'; rr(ctx, px - 30, pillY - 14, 60, 27, 13); ctx.fill();
    ctx.strokeStyle = '#7be0c3'; ctx.lineWidth = 2.4; rr(ctx, px - 30, pillY - 14, 60, 27, 13); ctx.stroke();
    ctx.fillStyle = '#eafff7'; ctx.font = 'bold 15.5px system-ui,sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('YOU', px, pillY + 6); ctx.textAlign = 'left';
    ctx.fillStyle = '#7be0c3';
    ctx.beginPath(); ctx.moveTo(px - 7, pillY + 13); ctx.lineTo(px + 7, pillY + 13); ctx.lineTo(px, pillY + 24); ctx.closePath(); ctx.fill();
    }
  }
  // Sampan seen from above-front: long pointed hull with plank deck, arched
  // striped canopy, cargo crates at the bow, standing rower with a conical
  // hat and a long steering oar, mast pennant and a bow lantern.
  ctx.save(); ctx.translate(px, py); ctx.rotate(dir); ctx.scale(scale, scale);
  const bob = Math.sin(g.time * 3.2 + (opts.phase || 0)) * s * 0.02;
  ctx.translate(0, bob);
  ctx.fillStyle = 'rgba(0,0,0,.38)';
  ctx.beginPath(); ctx.ellipse(3, 6, s * 0.58, s * 0.26, 0, 0, 7); ctx.fill();
  // hull
  const hull = opts.hull || '#7a4a1e';
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(s * 0.62, 0);
  ctx.quadraticCurveTo(s * 0.34, s * 0.30, -s * 0.30, s * 0.27);
  ctx.quadraticCurveTo(-s * 0.58, s * 0.20, -s * 0.60, 0);
  ctx.quadraticCurveTo(-s * 0.58, -s * 0.20, -s * 0.30, -s * 0.27);
  ctx.quadraticCurveTo(s * 0.34, -s * 0.30, s * 0.62, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,22,6,.9)'; ctx.lineWidth = 2.2; ctx.stroke();
  // deck planks
  ctx.save(); ctx.clip();
  ctx.fillStyle = shade(hull.startsWith('#') ? hull : '#7a4a1e', 1.45);
  ctx.fillRect(-s * 0.62, -s * 0.30, s * 1.24, s * 0.60);
  ctx.strokeStyle = 'rgba(60,35,10,.55)'; ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = -2; i <= 2; i++) { ctx.moveTo(-s * 0.62, i * s * 0.11); ctx.lineTo(s * 0.62, i * s * 0.11); }
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(-s * 0.62, -s * 0.30, s * 1.24, s * 0.16);
  ctx.restore();
  // gunwale trim
  ctx.strokeStyle = opts.trim || '#ffd166'; ctx.lineWidth = Math.max(2.6, s * 0.06);
  ctx.beginPath();
  ctx.moveTo(s * 0.60, 0);
  ctx.quadraticCurveTo(s * 0.32, s * 0.28, -s * 0.30, s * 0.25);
  ctx.quadraticCurveTo(-s * 0.56, s * 0.18, -s * 0.58, 0);
  ctx.quadraticCurveTo(-s * 0.56, -s * 0.18, -s * 0.30, -s * 0.25);
  ctx.quadraticCurveTo(s * 0.32, -s * 0.28, s * 0.60, 0);
  ctx.stroke();
  // cargo crates + produce at the bow
  for (const [cx, cy, col] of [[0.40, -0.10, '#ffb703'], [0.44, 0.08, '#ef476f'], [0.28, 0.13, '#06d6a0']]) {
    ctx.fillStyle = '#8a5a2b'; ctx.fillRect(s * cx - s * 0.09, s * cy - s * 0.09, s * 0.18, s * 0.18);
    ctx.strokeStyle = 'rgba(60,35,10,.85)'; ctx.lineWidth = 1.4;
    ctx.strokeRect(s * cx - s * 0.09, s * cy - s * 0.09, s * 0.18, s * 0.18);
    ctx.fillStyle = col;
    for (const [ox, oy] of [[-0.04, -0.03], [0.04, -0.04], [0, 0.04]]) {
      ctx.beginPath(); ctx.arc(s * (cx + ox), s * (cy + oy), s * 0.045, 0, 7); ctx.fill();
    }
  }
  // arched canopy amidships: striped roof with scalloped edge + dark opening
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(-s * 0.08, s * 0.05, s * 0.30, s * 0.24, 0, 0, 7); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.ellipse(-s * 0.10, 0, s * 0.30, s * 0.24, 0, 0, 7); ctx.clip();
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#fff3d6' : (opts.trim || '#ffd166');
    ctx.fillRect(-s * 0.40 + i * s * 0.10, -s * 0.26, s * 0.10, s * 0.52);
  }
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(-s * 0.40, s * 0.08, s * 0.60, s * 0.18);
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-s * 0.40, -s * 0.26, s * 0.60, s * 0.10);
  ctx.restore();
  ctx.strokeStyle = 'rgba(74,44,16,.9)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(-s * 0.10, 0, s * 0.30, s * 0.24, 0, 0, 7); ctx.stroke();
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (0.08 + i * 0.14);
    ctx.fillStyle = i % 2 ? '#fff3d6' : (opts.trim || '#ffd166');
    ctx.beginPath();
    ctx.arc(-s * 0.10 + Math.cos(a) * s * 0.30, Math.sin(a) * s * 0.24, s * 0.045, 0, 7);
    ctx.fill();
  }
  // standing rower at the stern: shirt, conical hat, long oar sweeping
  const row = Math.sin(g.time * 5.2 + (opts.phase || 0));
  ctx.strokeStyle = '#5b3a1a'; ctx.lineWidth = Math.max(3, s * 0.07); ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 0.42, s * 0.04);
  ctx.lineTo(-s * (0.78 + row * 0.08), s * (0.42 + row * 0.10));
  ctx.stroke();
  ctx.fillStyle = 'rgba(225,250,255,.8)';
  ctx.beginPath(); ctx.arc(-s * (0.78 + row * 0.08), s * (0.42 + row * 0.10), s * 0.06, 0, 7); ctx.fill();
  ctx.fillStyle = opts.shirt || '#e4572e';
  ctx.beginPath(); ctx.ellipse(-s * 0.44, 0, s * 0.13, s * 0.17, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(60,25,5,.7)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.strokeStyle = '#f2c49b'; ctx.lineWidth = Math.max(2.6, s * 0.06);
  ctx.beginPath(); ctx.moveTo(-s * 0.44, s * 0.08); ctx.lineTo(-s * 0.56, s * 0.22); ctx.stroke();
  ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(-s * 0.42, 0, s * 0.10, 0, 7); ctx.fill();
  ctx.fillStyle = '#f4d35e';
  ctx.beginPath(); ctx.arc(-s * 0.42, 0, s * 0.155, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(150,100,20,.8)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#d9a441'; ctx.beginPath(); ctx.arc(-s * 0.42, 0, s * 0.08, 0, 7); ctx.fill();
  // mast + pennant: hero flies gold, wardens fly warning red
  ctx.strokeStyle = '#4a2c10'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(s * 0.14, 0); ctx.lineTo(s * 0.14, -s * 0.52); ctx.stroke();
  ctx.fillStyle = opts.hero ? '#ffd166' : '#e63946';
  const flap = Math.sin(g.time * 6 + (opts.phase || 0)) * s * 0.06;
  ctx.beginPath();
  ctx.moveTo(s * 0.14, -s * 0.52);
  ctx.quadraticCurveTo(s * 0.38, -s * 0.50 + flap, s * 0.54, -s * 0.40 + flap);
  ctx.quadraticCurveTo(s * 0.36, -s * 0.34 + flap, s * 0.14, -s * 0.32);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(74,44,16,.7)'; ctx.lineWidth = 1.3; ctx.stroke();
  if (opts.lantern) {
    const lx = s * 0.58, ly = -s * 0.10 + Math.sin(g.time * 3.4 + (opts.phase || 0)) * s * 0.03;
    ctx.strokeStyle = '#4a2c10'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(s * 0.46, 0); ctx.lineTo(lx, ly - s * 0.14); ctx.stroke();
    ctx.fillStyle = 'rgba(255,200,90,.36)'; ctx.beginPath(); ctx.arc(lx, ly, s * 0.23, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffcf6e'; ctx.beginPath(); ctx.ellipse(lx, ly, s * 0.12, s * 0.16, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(140,70,0,.7)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(lx, ly, s * 0.12, s * 0.16, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#7a2e1d'; ctx.fillRect(lx - s * 0.07, ly - s * 0.20, s * 0.14, s * 0.05);
  }
  ctx.restore();
}

export function drawWardens(ctx, g) {
  const v = g.view;
  for (const w of g.wardens) {
    const px = v.ox + w.px * v.cell, py = v.oy + w.py * v.cell;
    const range = w.visionRange * v.cell * g.diff.visionMul;
    const grad = ctx.createRadialGradient(px, py, 4, px, py, range);
    grad.addColorStop(0, w.state === 'chase' ? 'rgba(255,60,60,.50)' : 'rgba(255,196,64,.40)');
    grad.addColorStop(1, 'rgba(255,196,64,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(px, py);
    ctx.arc(px, py, range, w.dir - w.visionAngle, w.dir + w.visionAngle); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = w.state === 'chase' ? 'rgba(255,90,90,.95)' : 'rgba(255,214,110,.92)';
    ctx.lineWidth = 3; ctx.setLineDash([8,5]); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(w.dir - w.visionAngle) * range, py + Math.sin(w.dir - w.visionAngle) * range);
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(w.dir + w.visionAngle) * range, py + Math.sin(w.dir + w.visionAngle) * range);
    ctx.stroke(); ctx.setLineDash([]);
    drawBoat(ctx, g, px, py, w.dir, { hull: '#33415c', trim: '#e63946', shirt: '#1d3557', phase: w.idx * 2, lantern: true, scale: 1.30 });
    const badgeY = py - Math.max(v.cell * 0.94, 36) + Math.sin(g.time * 4 + w.idx) * 2; // clear of the hat disc
    ctx.fillStyle = w.state === 'chase' ? '#e63946' : '#ffd166';
    ctx.beginPath(); ctx.arc(px, badgeY, Math.max(11, v.cell * 0.27), 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(60,20,5,.85)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = w.state === 'chase' ? '#fff' : '#7a2e00';
    ctx.font = `bold ${Math.max(12, v.cell * 0.34)}px sans-serif`; ctx.textAlign = 'center';
    ctx.fillText('!', px, badgeY + v.cell * 0.12); ctx.textAlign = 'left';
  }
}

export function drawWeather(ctx, g) {
  if (g.weather === 'drizzle') {
    ctx.strokeStyle = 'rgba(200,230,255,.55)'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const x = (i * 97 + g.time * 260) % W, y = (i * 61 + g.time * 520) % H;
      ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 13);
    }
    ctx.stroke();
  } else if (g.weather === 'fog') {
    const [px, py] = [g.view.ox + g.player.px * g.view.cell, g.view.oy + g.player.py * g.view.cell];
    const grad = ctx.createRadialGradient(px, py, 90, px, py, 430);
    grad.addColorStop(0, 'rgba(220,235,240,0)'); grad.addColorStop(1, 'rgba(205,225,235,.42)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  }
  // vignette
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.38)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}
export { rr, clamp };
