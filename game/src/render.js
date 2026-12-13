// Painted floating-market renderer: water, stall awnings, lanterns, boats.
import { W, H } from './config.js';
import { clamp } from './util.js';

export function viewFor(maze) {
  const padX = 24, top = 112, bottom = 58, side = 252;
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
  ctx.fillStyle = deep ? '#0a6274' : '#128794';
  ctx.fillRect(px, py, s, s);
  // large soft light patches (hash) instead of a noisy per-cell grid
  const hh0 = ((x * 73856093) ^ (y * 19349663)) >>> 0;
  if (hh0 % 5 === 0) { ctx.fillStyle = 'rgba(140,230,220,.07)'; ctx.beginPath(); ctx.ellipse(px+s/2, py+s/2, s*.72, s*.42, .5, 0, 7); ctx.fill(); }
  if (hh0 % 7 === 0) { ctx.fillStyle = 'rgba(3,40,54,.16)'; ctx.beginPath(); ctx.ellipse(px+s/2, py+s/2, s*.8, s*.5, -.4, 0, 7); ctx.fill(); }
  // lantern reflections: broken vertical gold streaks + sparkle (hash per cell)
  const hash = ((x * 73856093) ^ (y * 19349663)) >>> 0;
  if (hash % 4 === 0) {
    const rx = px + s * (0.18 + (hash % 60) / 100);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = `rgba(255,${190 + i * 12},95,${0.30 - i * 0.055})`;
      const wob = Math.sin(g.time * 2.2 + hash + i * 1.7) * s * 0.035;
      ctx.fillRect(rx + wob - s * (0.10 - i * 0.016), py + s * (0.14 + i * 0.21), s * (0.20 - i * 0.032), Math.max(1.8, s * 0.045));
    }
  }
  ctx.fillStyle = 'rgba(255,205,110,.16)';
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
  if (c.current.dx && c.tideZone > 0) {
    // animated current: two drifting chevrons + foam streaks, direction = flow
    const d = c.current.dx;
    for (let i = 0; i < 1; i++) {
      const drift = ((g.time * 0.55 + i * 0.5 + (x * 0.13 + y * 0.07)) % 1);
      const cx = px + s * (d > 0 ? 0.16 + drift * 0.68 : 0.84 - drift * 0.68);
      const cy = py + s * 0.5;
      ctx.strokeStyle = `rgba(235,255,240,${0.62 - drift * 0.3})`;
      ctx.lineWidth = Math.max(2, s * 0.055); ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - d * s * 0.13, cy - s * 0.13);
      ctx.lineTo(cx + d * s * 0.10, cy);
      ctx.lineTo(cx - d * s * 0.13, cy + s * 0.13);
      ctx.stroke();
    }
  }
}

// A wall is a moored stall-boat seen from above: a SOLID rectangular pitched
// awning roof (one saturated colour per stall, light slope + dark slope,
// cream ridge), goods baskets at the eaves and a hanging lantern. Solid
// roofs read as a floating market at thumbnail size; thin stripes = plaid.
function drawStallWall(ctx, g, x1, y1, x2, y2, seed) {
  const pal = g.district.palette;
  let col = pal[Math.abs(seed) % pal.length];
  if (col === '#ffd166') col = '#e39a2d';       // pale cream roofs washed out
  if (col === '#4cc9f0') col = '#2a9fd8';
  const s = g.view.cell;
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
  const w = Math.max(14, s * 0.44), hw = w / 2;
  const P = (t, o) => [x1 + dx * t + nx * o, y1 + dy * t + ny * o];
  const poly = (t0, t1, o0, o1, style, dyOff = 0) => {
    ctx.fillStyle = style; ctx.beginPath();
    const pts = [P(t0, o0), P(t1, o0), P(t1, o1), P(t0, o1)];
    pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1] + dyOff) : ctx.moveTo(p[0], p[1] + dyOff));
    ctx.closePath(); ctx.fill();
  };
  poly(-0.03, 1.03, -hw - 2, hw + 2, 'rgba(2,26,34,.50)', 5);  // shadow
  poly(-0.03, 1.03, -hw - 1.8, hw + 1.8, '#33200e');            // timber outline
  poly(-0.02, 1.02, -hw, hw, col);                              // solid awning
  poly(-0.02, 1.02, -hw, 0, 'rgba(255,255,255,.17)');           // sunlit slope
  poly(-0.02, 1.02, 0, hw, 'rgba(0,0,0,.24)');                  // shaded slope
  // cream ridge + eave trim
  ctx.strokeStyle = 'rgba(255,243,214,.92)'; ctx.lineWidth = Math.max(1.8, s * 0.045); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,243,214,.5)'; ctx.lineWidth = 1.4;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(...P(-0.02, side * hw)); ctx.lineTo(...P(1.02, side * hw)); ctx.stroke();
  }
  // sparse tile seams across the roof
  ctx.strokeStyle = 'rgba(40,20,5,.30)'; ctx.lineWidth = 1.6;
  const seams = Math.max(2, Math.round(len / (s * 0.42)));
  ctx.beginPath();
  for (let i = 1; i < seams; i++) {
    const t = i / seams;
    ctx.moveTo(...P(t, -hw * 0.88)); ctx.lineTo(...P(t, hw * 0.88));
  }
  ctx.stroke();
  // corner posts with brass caps
  for (const t of [0.01, 0.99]) {
    const [px, py] = P(t, 0);
    ctx.fillStyle = '#2e1c0a'; ctx.beginPath(); ctx.arc(px, py, Math.max(2.6, s * 0.072), 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(px, py, Math.max(1.2, s * 0.033), 0, 7); ctx.fill();
  }
  // goods baskets: a cluster of bright produce at one eave
  if (Math.abs(seed) % 2 === 0) {
    const goods = ['#ffb703', '#ef476f', '#06d6a0', '#f4a261', '#ffe66e'];
    const t = 0.25 + 0.5 * ((Math.abs(seed * 7) % 10) / 10);
    const side = seed % 2 ? 1 : -1;
    const [bx, by] = P(t, side * (hw + s * 0.10));
    ctx.fillStyle = '#7a4a1e';
    ctx.beginPath(); ctx.ellipse(bx, by, s * 0.17, s * 0.12, Math.atan2(uy, ux), 0, 7); ctx.fill();
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + seed;
      ctx.fillStyle = goods[Math.abs(seed + i) % goods.length];
      ctx.beginPath();
      ctx.arc(bx + Math.cos(a) * s * 0.085, by + Math.sin(a) * s * 0.06, Math.max(2.4, s * 0.062), 0, 7);
      ctx.fill();
    }
  }
  // hanging lantern on some stalls
  if (Math.abs(seed) % 4 === 0) {
    const side = seed % 2 ? 1 : -1;
    const [px, py] = P(0.5, side * (hw + s * 0.20));
    ctx.strokeStyle = 'rgba(40,24,8,.85)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(...P(0.5, side * hw)); ctx.lineTo(px, py); ctx.stroke();
    ctx.fillStyle = 'rgba(255,190,80,.42)';
    ctx.beginPath(); ctx.arc(px, py, Math.max(8, s * 0.27), 0, 7); ctx.fill();
    ctx.fillStyle = ['#ffcf6e', '#ff8fa3', '#7be0c3'][Math.abs(seed) % 3];
    ctx.beginPath(); ctx.ellipse(px, py, Math.max(3.8, s * 0.11), Math.max(5, s * 0.15), 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(120,60,0,.6)'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.ellipse(px, py, Math.max(3.8, s * 0.11), Math.max(5, s * 0.15), 0, 0, 7); ctx.stroke();
  }
}

export function drawMaze(ctx, g) {
  const v = g.view, m = g.maze;
  ctx.fillStyle = 'rgba(4,30,40,.55)';
  rr(ctx, v.ox - 10, v.oy - 10, v.cell * m.cols + 20, v.cell * m.rows + 20, 16); ctx.fill();
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) drawCellWater(ctx, g, v, x, y);
  // ghost route
  if (g.ghost && g.ghost.length > 1) {
    ctx.strokeStyle = 'rgba(255,255,255,.34)'; ctx.lineWidth = 2.2; ctx.setLineDash([3, 6]);
    ctx.beginPath();
    g.ghost.forEach((p, i) => { const [px, py] = cellXY(v, p[0], p[1]); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.stroke(); ctx.setLineDash([]);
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
    ctx.strokeStyle = 'rgba(255,180,60,.30)'; ctx.lineWidth = 8; trace();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.6; trace();
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.5;
    ctx.setLineDash([2, 7]); trace(); ctx.setLineDash([]);
  }
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
    const c = m.cells[y][x], px = v.ox + x * v.cell, py = v.oy + y * v.cell, s = v.cell;
    if (c.walls.N) drawStallWall(ctx, g, px, py, px + s, py, x * 3 + y * 7);
    if (c.walls.W) drawStallWall(ctx, g, px, py, px, py + s, x * 5 + y * 11);
    if (x === m.cols - 1 && c.walls.E) drawStallWall(ctx, g, px + s, py, px + s, py + s, x + y);
    if (y === m.rows - 1 && c.walls.S) drawStallWall(ctx, g, px, py + s, px + s, py + s, x * 2 + y);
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
    ctx.fillStyle = '#ffe9a8'; ctx.font = `bold ${v.cell * 0.3}px sans-serif`; ctx.textAlign = 'center';
    ctx.fillText('🔒', gx, gy + v.cell * 0.12); ctx.textAlign = 'left';
  }
  // shrines, exit, pickups
  for (const s of m.shrines) {
    const [px, py] = cellXY(v, s[0], s[1]);
    ctx.fillStyle = 'rgba(255,210,110,.9)';
    ctx.beginPath(); ctx.moveTo(px, py - v.cell * 0.34); ctx.lineTo(px + v.cell * 0.26, py); ctx.lineTo(px, py + v.cell * 0.34); ctx.lineTo(px - v.cell * 0.26, py); ctx.fill();
  }
  const [ex0, ey0] = cellXY(v, m.exit[0], m.exit[1]);
  const pulse = 1 + Math.sin(g.time * 4) * 0.10;
  const es = v.cell * 1.34;              // gate overflows its cell: the goal must read at a glance
  const ex = ex0, ey = ey0 - v.cell * 0.52; // lifted so the roof/sign never clip the maze edge
  // beacon: light column + double glow ring
  const beam = ctx.createLinearGradient(0, ey - es * 1.5, 0, ey);
  beam.addColorStop(0, 'rgba(255,220,120,0)'); beam.addColorStop(1, 'rgba(255,220,120,.30)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(ex - es * 0.16, ey); ctx.lineTo(ex - es * 0.42, ey - es * 1.5);
  ctx.lineTo(ex + es * 0.42, ey - es * 1.5); ctx.lineTo(ex + es * 0.16, ey);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,215,90,.34)'; ctx.beginPath(); ctx.arc(ex, ey, es * 0.86 * pulse, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,230,150,.85)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(ex, ey, es * 0.72 * pulse, 0, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,190,80,.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ex, ey, es * 0.92 * pulse, 0, 7); ctx.stroke();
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
  ctx.fillStyle = '#ffd75e'; rr(ctx, ex - es * 0.38, ey - es * 0.16, es * 0.76, es * 0.46, 7); ctx.fill();
  ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = 2.6; rr(ctx, ex - es * 0.38, ey - es * 0.16, es * 0.76, es * 0.46, 7); ctx.stroke();
  ctx.fillStyle = '#7a2e00'; ctx.font = `bold ${Math.max(14, es * 0.40)}px sans-serif`; ctx.textAlign = 'center';
  ctx.fillText('EXIT', ex, ey + es * 0.17); ctx.textAlign = 'left';
  for (const side of [-1, 1]) {
    const lx = ex + side * es * 0.58, ly = ey + es * 0.06 + Math.sin(g.time * 3 + side) * 2;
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
    ctx.fillStyle = '#7a4a00'; ctx.font = `bold ${v.cell * 0.34}px sans-serif`; ctx.textAlign = 'center';
    ctx.fillText('🗝', px, py + bob + v.cell * 0.13); ctx.textAlign = 'left';
  }
  for (const p of m.pearls) if (!p.taken) {
    const [px, py] = cellXY(v, p.x, p.y);
    const pyy = py + Math.sin(g.time * 3 + p.bob) * 2;
    ctx.fillStyle = 'rgba(255,220,170,.35)'; ctx.beginPath(); ctx.arc(px, pyy, v.cell * 0.27, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,230,180,.8)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(px, pyy, v.cell * 0.24, 0, 7); ctx.stroke();
    ctx.fillStyle = '#fff6e8'; ctx.beginPath(); ctx.arc(px, pyy, v.cell * 0.16, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,180,200,.8)'; ctx.beginPath(); ctx.arc(px - 2, pyy - 2, v.cell * 0.06, 0, 7); ctx.fill();
  }
  for (const c of m.chilies) if (!c.taken) {
    const [px, py] = cellXY(v, c.x, c.y);
    ctx.font = `${v.cell * 0.55}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('🌶', px, py + v.cell * 0.2); ctx.textAlign = 'left';
  }
  for (const a of m.anchors) if (!a.taken) {
    const [px, py] = cellXY(v, a.x, a.y);
    ctx.font = `${v.cell * 0.5}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('⚓', px, py + v.cell * 0.18); ctx.textAlign = 'left';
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
    ctx.fillStyle = 'rgba(255,205,95,.20)';
    ctx.beginPath(); ctx.arc(0, 0, s * 0.92 * ring, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,224,140,.95)'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.82 * ring, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,190,90,.55)'; ctx.lineWidth = 2;
    ctx.setLineDash([7, 7]); ctx.lineDashOffset = -g.time * 26;
    ctx.beginPath(); ctx.arc(0, 0, s * 1.02 * ring, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
    ctx.rotate(dir);
    for (let i = 0; i < 3; i++) {
      const t = i / 3, spread = s * (0.30 + t * 0.55), back = -s * (0.55 + t * 1.05);
      ctx.strokeStyle = `rgba(225,250,255,${0.75 - t * 0.42})`;
      ctx.lineWidth = 3.4 - t * 1.6; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(back + s * 0.28, -spread * 0.42);
      ctx.quadraticCurveTo(back, 0, back + s * 0.28, spread * 0.42);
      ctx.stroke();
      ctx.fillStyle = `rgba(255,255,255,${0.55 - t * 0.3})`;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(back + Math.sin(g.time * 5 + i * 2 + side) * 3, side * spread * 0.5, s * (0.055 - t * 0.018), 0, 7);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  ctx.save(); ctx.translate(px, py); ctx.rotate(dir); ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(0,0,0,.3)';
  ctx.beginPath(); ctx.ellipse(2, 4, s * 0.42, s * 0.2, 0, 0, 7); ctx.fill();
  ctx.fillStyle = opts.hull || '#8a5a2b';
  ctx.beginPath();
  ctx.moveTo(s * 0.48, 0); ctx.quadraticCurveTo(s * 0.1, s * 0.3, -s * 0.42, s * 0.2);
  ctx.lineTo(-s * 0.42, -s * 0.2); ctx.quadraticCurveTo(s * 0.1, -s * 0.3, s * 0.48, 0); ctx.fill();
  ctx.fillStyle = opts.trim || '#ffd166';
  ctx.fillRect(-s * 0.34, -s * 0.16, s * 0.6, s * 0.32);
  // striped canopy over the cargo + crates of goods
  ctx.save();
  ctx.beginPath(); ctx.ellipse(-s * 0.22, 0, s * 0.24, s * 0.2, 0, 0, 7); ctx.clip();
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#fff3d6' : (opts.trim || '#ffd166');
    ctx.fillRect(-s * 0.46 + i * s * 0.12, -s * 0.22, s * 0.12, s * 0.44);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(74,44,16,.85)'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.ellipse(-s * 0.22, 0, s * 0.24, s * 0.2, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = '#ffb703'; ctx.beginPath(); ctx.arc(s * 0.2, -s * 0.1, s * 0.07, 0, 7); ctx.fill();
  ctx.fillStyle = '#ef476f'; ctx.beginPath(); ctx.arc(s * 0.26, s * 0.06, s * 0.06, 0, 7); ctx.fill();
  // rower
  const row = Math.sin(g.time * 7 + (opts.phase || 0)) * 0.5;
  ctx.strokeStyle = '#5b3a1a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-s * 0.3, s * (0.34 + row * 0.1)); ctx.stroke();
  ctx.fillStyle = opts.shirt || '#e4572e';
  ctx.beginPath(); ctx.arc(-s * 0.05, 0, s * 0.17, 0, 7); ctx.fill();
  ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(s * 0.08, 0, s * 0.12, 0, 7); ctx.fill();
  ctx.fillStyle = '#f4d35e';
  ctx.beginPath(); ctx.ellipse(s * 0.08, 0, s * 0.2, s * 0.2, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#d9a441'; ctx.beginPath(); ctx.arc(s * 0.08, 0, s * 0.09, 0, 7); ctx.fill();
  // mast + pennant: hero flies gold, wardens fly warning red
  ctx.strokeStyle = '#4a2c10'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(s * 0.02, 0); ctx.lineTo(s * 0.02, -s * 0.40); ctx.stroke();
  ctx.fillStyle = opts.hero ? '#ffd166' : '#e63946';
  const flap = Math.sin(g.time * 6 + (opts.phase || 0)) * s * 0.05;
  ctx.beginPath();
  ctx.moveTo(s * 0.02, -s * 0.40);
  ctx.quadraticCurveTo(s * 0.24, -s * 0.39 + flap, s * 0.38, -s * 0.31 + flap);
  ctx.quadraticCurveTo(s * 0.22, -s * 0.26 + flap, s * 0.02, -s * 0.24);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(74,44,16,.7)'; ctx.lineWidth = 1.2; ctx.stroke();
  if (opts.lantern) {
    ctx.fillStyle = '#ffcf6e'; ctx.beginPath(); ctx.arc(s * 0.42, 0, s * 0.13, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,200,90,.35)'; ctx.beginPath(); ctx.arc(s * 0.42, 0, s * 0.3, 0, 7); ctx.fill();
  }
  ctx.restore();
}

export function drawWardens(ctx, g) {
  const v = g.view;
  for (const w of g.wardens) {
    const px = v.ox + w.px * v.cell, py = v.oy + w.py * v.cell;
    const range = w.visionRange * v.cell * g.diff.visionMul;
    const grad = ctx.createRadialGradient(px, py, 4, px, py, range);
    grad.addColorStop(0, w.state === 'chase' ? 'rgba(255,60,60,.42)' : 'rgba(255,220,120,.30)');
    grad.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(px, py);
    ctx.arc(px, py, range, w.dir - w.visionAngle, w.dir + w.visionAngle); ctx.closePath(); ctx.fill();
    drawBoat(ctx, g, px, py, w.dir, { hull: '#33415c', trim: '#e63946', shirt: '#1d3557', phase: w.idx * 2, lantern: true, scale: 1.12 });
    ctx.font = `bold ${Math.max(11, v.cell * 0.36)}px sans-serif`; ctx.textAlign = 'center';
    ctx.fillText(w.state === 'chase' ? '❗' : '👮', px, py - v.cell * 0.42); ctx.textAlign = 'left';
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
