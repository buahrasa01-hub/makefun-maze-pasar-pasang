// Painted floating-market renderer: water, stall awnings, lanterns, boats.
import { W, H } from './config.js';
import { clamp } from './util.js';

export function viewFor(maze) {
  const padX = 24, top = 86, bottom = 64, side = 252;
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
  ctx.fillStyle = deep ? 'rgba(18,110,124,.92)' : 'rgba(32,150,160,.92)';
  ctx.fillRect(px, py, s, s);
  ctx.strokeStyle = 'rgba(190,240,255,.28)'; ctx.lineWidth = 1.2;
  const ph = g.time * 1.6 + x * 0.7 + y * 1.1;
  ctx.beginPath();
  ctx.moveTo(px + 3, py + s * 0.35 + Math.sin(ph) * 1.6);
  ctx.quadraticCurveTo(px + s / 2, py + s * 0.35 + Math.cos(ph) * 2.4, px + s - 3, py + s * 0.35 + Math.sin(ph + 1) * 1.6);
  ctx.stroke();
  if (c.current.dx && c.tideZone > 0 && (x + y) % 2 === 0) {
    ctx.fillStyle = 'rgba(255,255,220,.85)';
    const cx = px + s / 2, cy = py + s * 0.72, d = c.current.dx;
    ctx.beginPath(); ctx.moveTo(cx + d * s * 0.22, cy); ctx.lineTo(cx - d * s * 0.1, cy - s * 0.13); ctx.lineTo(cx - d * s * 0.1, cy + s * 0.13); ctx.fill();
  }
}

function drawStallWall(ctx, g, x1, y1, x2, y2, seed) {
  const pal = g.district.palette;
  const col = pal[Math.abs(seed) % pal.length];
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = Math.max(5, g.view.cell * 0.24);
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1 + 3); ctx.lineTo(x2, y2 + 3); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = Math.max(4, g.view.cell * 0.19);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = Math.max(1.4, g.view.cell * 0.055);
  ctx.setLineDash([g.view.cell * 0.16, g.view.cell * 0.16]);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
}

export function drawMaze(ctx, g) {
  const v = g.view, m = g.maze;
  ctx.fillStyle = 'rgba(4,30,40,.55)';
  rr(ctx, v.ox - 10, v.oy - 10, v.cell * m.cols + 20, v.cell * m.rows + 20, 16); ctx.fill();
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) drawCellWater(ctx, g, v, x, y);
  // ghost route
  if (g.ghost && g.ghost.length > 1) {
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2.4; ctx.setLineDash([3, 6]);
    ctx.beginPath();
    g.ghost.forEach((p, i) => { const [px, py] = cellXY(v, p[0], p[1]); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.stroke(); ctx.setLineDash([]);
  }
  // visited wake trail
  if (g.trail.length > 1) {
    ctx.strokeStyle = 'rgba(255,225,150,.7)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    g.trail.forEach((p, i) => { const px = v.ox + p[0] * v.cell, py = v.oy + p[1] * v.cell; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.stroke();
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
  const [ex, ey] = cellXY(v, m.exit[0], m.exit[1]);
  const pulse = 1 + Math.sin(g.time * 4) * 0.12;
  ctx.fillStyle = 'rgba(255,215,90,.35)'; ctx.beginPath(); ctx.arc(ex, ey, v.cell * 0.62 * pulse, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd75e'; rr(ctx, ex - v.cell * 0.3, ey - v.cell * 0.42, v.cell * 0.6, v.cell * 0.84, 6); ctx.fill();
  ctx.fillStyle = '#7a4a00'; ctx.font = `bold ${Math.max(10, v.cell * 0.34)}px sans-serif`; ctx.textAlign = 'center';
  ctx.fillText('EXIT', ex, ey + 4); ctx.textAlign = 'left';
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
    ctx.fillStyle = '#fff6e8'; ctx.beginPath(); ctx.arc(px, py + Math.sin(g.time * 3 + p.bob) * 2, v.cell * 0.16, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,180,200,.8)'; ctx.beginPath(); ctx.arc(px - 2, py - 2, v.cell * 0.06, 0, 7); ctx.fill();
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
  ctx.save(); ctx.translate(px, py); ctx.rotate(dir); ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(0,0,0,.3)';
  ctx.beginPath(); ctx.ellipse(2, 4, s * 0.42, s * 0.2, 0, 0, 7); ctx.fill();
  ctx.fillStyle = opts.hull || '#8a5a2b';
  ctx.beginPath();
  ctx.moveTo(s * 0.48, 0); ctx.quadraticCurveTo(s * 0.1, s * 0.3, -s * 0.42, s * 0.2);
  ctx.lineTo(-s * 0.42, -s * 0.2); ctx.quadraticCurveTo(s * 0.1, -s * 0.3, s * 0.48, 0); ctx.fill();
  ctx.fillStyle = opts.trim || '#ffd166';
  ctx.fillRect(-s * 0.34, -s * 0.16, s * 0.6, s * 0.32);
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
    drawBoat(ctx, g, px, py, w.dir, { hull: '#33415c', trim: '#e63946', shirt: '#1d3557', phase: w.idx * 2, lantern: true });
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
    grad.addColorStop(0, 'rgba(220,235,240,0)'); grad.addColorStop(1, 'rgba(205,225,235,.78)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  }
  // vignette
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.38)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}
export { rr, clamp };
