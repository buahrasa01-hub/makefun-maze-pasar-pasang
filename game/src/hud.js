// HUD, cloth-chart minimap, menus and end screens.
import { W, H, DISTRICTS, MODES } from './config.js';
import { fmtTime, clamp } from './util.js';
import { rr } from './render.js';

function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.fillStyle = `rgba(8,32,44,${alpha})`; rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,.55)'; ctx.lineWidth = 1.6; rr(ctx, x, y, w, h, 14); ctx.stroke();
}
function text(ctx, s, x, y, size = 16, col = '#fff7e6', bold = true, align = 'left') {
  ctx.fillStyle = col; ctx.font = `${bold ? 'bold ' : ''}${size}px system-ui,sans-serif`;
  ctx.textAlign = align; ctx.fillText(s, x, y); ctx.textAlign = 'left';
}

export function drawHud(ctx, g) {
  // one tidy top bar: title | stats | surge, all inside the panel
  panel(ctx, 14, 8, 1014, 60);
  text(ctx, 'PASAR PASANG', 28, 36, 23, '#ffd166');
  text(ctx, `${g.district.name} · ${g.modeLabel} · ${g.diff.label} · ${g.weather}`, 28, 58, 13.5, '#bfe8ef', false);
  ctx.strokeStyle = 'rgba(255,209,102,.35)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(322, 16); ctx.lineTo(322, 60); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(872, 16); ctx.lineTo(872, 60); ctx.stroke();
  const stats = [
    ['TIME', fmtTime(g.elapsed)], ['STROKES', `${g.strokes}`],
    ['TOKENS', `${g.tokensHeld}/${g.maze.tokens.length}`], ['PEARLS', `${g.pearlsGot}`],
    ['CHART', `${Math.round(g.chartPct * 100)}%`],
    ['HEARTS', '♥'.repeat(Math.max(0, g.hearts)) + '♡'.repeat(Math.max(0, g.maxHearts - g.hearts))],
  ];
  stats.forEach((s, i) => {
    const x = 340 + (i % 3) * 178, y = i < 3 ? 32 : 57;
    text(ctx, s[0], x, y, 11, '#9fc9d4');
    text(ctx, s[1], x + 64, y, 16, '#fff7e6');
  });
  // surge meter inside the bar, label above the fill
  text(ctx, g.boostT > 0 ? 'CHILI BOOST!' : 'SURGE', 888, 30, 12, g.boostT > 0 ? '#ffb3a0' : '#bfe8ef');
  ctx.fillStyle = 'rgba(255,255,255,.18)'; rr(ctx, 888, 38, 124, 13, 6); ctx.fill();
  ctx.fillStyle = g.boostT > 0 ? '#ff8a5c' : '#7be0c3';
  rr(ctx, 888, 38, 124 * clamp(g.stamina, 0, 1), 13, 6); ctx.fill();
  // ticker
  panel(ctx, 14, H - 52, W - 28, 40, 0.78);
  text(ctx, g.ticker, 28, H - 26, 16, '#ffe9b8', false);
  text(ctx, 'WASD paddle · Shift surge · Space anchor · Click waypoint · P pause · R restart · M mute', W - 28, H - 26, 13.5, '#c4e6ee', false, 'right');
  // banner ribbon lives in the gap between HUD and maze — never over the maze
  if (g.bannerT > 0 && g.state === 'play') {
    ctx.font = 'bold 16.5px system-ui,sans-serif';
    const bw = Math.min(980, ctx.measureText(g.banner).width + 44);
    const bx = 14, by = 74;
    ctx.fillStyle = 'rgba(146,52,12,.94)'; rr(ctx, bx, by, bw, 30, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,.8)'; ctx.lineWidth = 1.6; rr(ctx, bx, by, bw, 30, 9); ctx.stroke();
    text(ctx, g.banner, bx + 16, by + 21, 16.5, '#fff3d6');
  }
  g.toasts.forEach((t, i) => {
    panel(ctx, W / 2 - 210, 112 + i * 44, 420, 38, 0.92);
    text(ctx, `★ ${t}`, W / 2, 137 + i * 44, 16, '#ffd166', true, 'center');
  });
}

export function drawSidePanel(ctx, g) {
  const x = g.view.sideX, w = W - x - 12;
  panel(ctx, x, 112, w, H - 112 - 64);
  text(ctx, 'TIDE', x + 14, 140, 17, '#7be0c3');
  // gauge
  const gx = x + 16, gy = 152, gw = w - 32, gh = 22;
  ctx.fillStyle = 'rgba(255,255,255,.15)'; rr(ctx, gx, gy, gw, gh, 8); ctx.fill();
  const grad = ctx.createLinearGradient(gx, 0, gx + gw, 0);
  grad.addColorStop(0, '#8a6a3b'); grad.addColorStop(0.42, '#2a9d8f'); grad.addColorStop(0.72, '#118ab2'); grad.addColorStop(1, '#073b8a');
  ctx.fillStyle = grad; rr(ctx, gx, gy, gw * g.tide.level, gh, 8); ctx.fill();
  [0.42, 0.72].forEach(t => {
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(gx + gw * t, gy - 3); ctx.lineTo(gx + gw * t, gy + gh + 3); ctx.stroke();
  });
  text(ctx, g.tide.level >= 0.72 ? 'DEEP FLOOD — all channels open' : g.tide.level >= 0.42 ? 'Shallow channels flooded' : 'LOW TIDE — mud blocks routes', x + 14, gy + gh + 22, 13, '#ffe9b8');
  // forecast strip: sine of next cycle
  text(ctx, 'Forecast', x + 14, gy + gh + 48, 12, '#9fc9d4');
  ctx.strokeStyle = '#7be0c3'; ctx.lineWidth = 2.4; ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const lvl = 0.5 + 0.5 * Math.sin(g.tide.phase + i / 40 * Math.PI * 2);
    const px = gx + gw * i / 40, py = gy + gh + 86 - lvl * 30;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.setLineDash([3, 4]);
  [0.42, 0.72].forEach(t => { const py = gy + gh + 86 - t * 30; ctx.beginPath(); ctx.moveTo(gx, py); ctx.lineTo(gx + gw, py); ctx.stroke(); });
  ctx.setLineDash([]);
  drawChart(ctx, g, x + 14, gy + gh + 104, w - 28);
}

export function drawChart(ctx, g, x, y, w) {
  text(ctx, `CLOTH CHART ${Math.round(g.chartPct * 100)}%`, x, y + 4, 15, '#ffd166');
  const m = g.maze, cw = w / m.cols, ch = Math.min(cw, 178 / m.rows), ox = x, oy = y + 14;
  const chartH = ch * m.rows;
  // stitched cloth: parchment, weave lines, dashed seam, corner pins
  ctx.fillStyle = 'rgba(0,0,0,.35)'; rr(ctx, ox - 4, oy - 1, w + 10, chartH + 12, 9); ctx.fill();
  const cloth = ctx.createLinearGradient(ox, oy, ox + w, oy + chartH);
  cloth.addColorStop(0, '#f0dfb4'); cloth.addColorStop(0.55, '#e8d8b0'); cloth.addColorStop(1, '#dcc493');
  ctx.fillStyle = cloth; rr(ctx, ox - 6, oy - 6, w + 12, chartH + 12, 9); ctx.fill();
  ctx.save(); rr(ctx, ox - 6, oy - 6, w + 12, chartH + 12, 9); ctx.clip();
  ctx.strokeStyle = 'rgba(160,125,70,.16)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let wx = ox - 6; wx < ox + w + 6; wx += 7) { ctx.moveTo(wx, oy - 6); ctx.lineTo(wx, oy + chartH + 6); }
  for (let wy = oy - 6; wy < oy + chartH + 6; wy += 7) { ctx.moveTo(ox - 6, wy); ctx.lineTo(ox + w + 6, wy); }
  ctx.stroke();
  ctx.restore();
  for (let cy = 0; cy < m.rows; cy++) for (let cx = 0; cx < m.cols; cx++) {
    const seen = g.chart.has(cx + ',' + cy);
    ctx.fillStyle = seen ? (m.cells[cy][cx].tideZone ? '#7fc4bd' : '#2a7f8f') : 'rgba(190,165,115,.55)';
    ctx.fillRect(ox + cx * cw + 0.5, oy + cy * ch + 0.5, cw - 1, ch - 1);
  }
  // inked route stitched in red thread
  if (g.route && g.route.length > 1) {
    ctx.strokeStyle = 'rgba(190,45,45,.85)'; ctx.lineWidth = 1.7;
    ctx.setLineDash([4, 3]); ctx.lineCap = 'round';
    ctx.beginPath();
    g.route.forEach((p, i) => {
      const px = ox + (p[0] + 0.5) * cw, py = oy + (p[1] + 0.5) * ch;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  // dashed seam + corner pins
  ctx.strokeStyle = 'rgba(146,95,40,.9)'; ctx.lineWidth = 1.8;
  ctx.setLineDash([6, 4]); rr(ctx, ox - 2, oy - 2, w + 4, chartH + 4, 7); ctx.stroke(); ctx.setLineDash([]);
  for (const [pinX, pinY] of [[ox - 1, oy - 1], [ox + w + 1, oy - 1], [ox - 1, oy + chartH + 1], [ox + w + 1, oy + chartH + 1]]) {
    ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.arc(pinX, pinY, 4.2, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.arc(pinX - 1.3, pinY - 1.3, 1.5, 0, 7); ctx.fill();
  }
  // compass rose
  const compX = ox + w - 15, compY = oy + 15;
  ctx.fillStyle = 'rgba(90,60,20,.9)';
  ctx.beginPath();
  ctx.moveTo(compX, compY - 11); ctx.lineTo(compX + 3.4, compY); ctx.lineTo(compX, compY + 11); ctx.lineTo(compX - 3.4, compY);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(compX - 11, compY); ctx.lineTo(compX, compY - 3.4); ctx.lineTo(compX + 11, compY); ctx.lineTo(compX, compY + 3.4);
  ctx.closePath(); ctx.fill();
  text(ctx, 'N', compX, compY - 14, 10, '#5a3c14', true, 'center');
  const dot = (cx, cy, col, r = 3.4) => {
    ctx.fillStyle = col; ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cw, oy + (cy + 0.5) * ch, r, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(70,45,10,.7)'; ctx.lineWidth = 1; ctx.stroke();
  };
  if (g.chart.has(m.exit[0] + ',' + m.exit[1])) dot(m.exit[0], m.exit[1], '#e63946', 5);
  m.tokens.forEach(t => { if (!t.taken && g.chart.has(t.x + ',' + t.y)) dot(t.x, t.y, '#ffb703'); });
  g.wardens.forEach(wd => dot(Math.floor(wd.px), Math.floor(wd.py), '#5a189a', 3));
  dot(Math.floor(g.player.px), Math.floor(g.player.py), '#ffffff', 4.6);
  ctx.strokeStyle = '#e4572e'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ox + g.player.px * cw, oy + g.player.py * ch, 7, 0, 7); ctx.stroke();
  const ly = oy + chartH + 26;
  [['#ffffff','you'],['#e63946','exit'],['#ffb703','token'],['#9d4edd','warden']].forEach((d, i) => {
    ctx.fillStyle = d[0]; ctx.beginPath(); ctx.arc(x + 6 + i * 52, ly - 4, 5, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1; ctx.stroke();
    text(ctx, d[1], x + 15 + i * 52, ly, 11.5, '#bfe8ef', false);
  });
  text(ctx, `Par ${fmtTime(g.district.parTime)} · ${g.district.parStrokes} strokes`, x, ly + 22, 13, '#ffe9b8', false);
  if (g.best) text(ctx, `Best ${fmtTime(g.best.time)} · ${g.best.strokes} strokes`, x, ly + 44, 13, '#7be0c3', false);
  const scoreY = ly + (g.best ? 70 : 50);
  text(ctx, `Score ${g.score}`, x, scoreY, 18, '#ffd166');
  // objective card: what to do next, at a glance
  const oy2 = scoreY + 14;
  if ((g.state === 'play' || g.state === 'pause') && oy2 + 58 < H - 64) {
    ctx.fillStyle = 'rgba(255,209,102,.14)'; rr(ctx, x - 4, oy2, w + 8, 58, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,.65)'; ctx.lineWidth = 1.6; rr(ctx, x - 4, oy2, w + 8, 58, 10); ctx.stroke();
    const left = Math.max(0, (g.maze.solutionPath ? g.maze.solutionPath.length : 0) - (g.trail ? g.trail.length : 0));
    text(ctx, 'NEXT → REACH THE EXIT', x + 8, oy2 + 22, 13.5, '#ffd166');
    text(ctx, g.tokensHeld < g.maze.tokens.length ? `Brass key first · ~${left} cells left` : `Gate open · ~${left} cells left`, x + 8, oy2 + 44, 12.5, '#dff6fa', false);
  }
  drawSigns(ctx, x, w);
}

// Pickup legend anchored to the panel foot: explains every icon in the maze
// and fills the dead space under the objective card.
function drawSigns(ctx, x, w) {
  const top = H - 64 - 60;
  ctx.strokeStyle = 'rgba(255,209,102,.35)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + w - 8, top); ctx.stroke();
  text(ctx, 'MARKET SIGNS', x, top + 15, 11, '#9fc9d4');
  const items = [['key', 'key'], ['pearl', 'pearl'], ['chili', 'chili'], ['anchor', 'anchor']];
  items.forEach(([kind, label], i) => {
    const cx = x + 26 + i * ((w - 44) / 4), cy = top + 32;
    if (kind === 'key') {
      ctx.fillStyle = '#ffcf4d'; ctx.beginPath(); ctx.arc(cx, cy, 8, 0, 7); ctx.fill();
      ctx.strokeStyle = '#9a6a00'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(cx - 2.4, cy - 1.6, 3, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 0.2, cy + 0.6); ctx.lineTo(cx + 4.6, cy + 4.6); ctx.stroke();
    } else if (kind === 'pearl') {
      ctx.fillStyle = 'rgba(255,220,170,.25)'; ctx.beginPath(); ctx.arc(cx, cy, 8, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff6e8'; ctx.beginPath(); ctx.arc(cx, cy, 5.4, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,180,200,.85)'; ctx.beginPath(); ctx.arc(cx - 1.8, cy - 1.8, 2.4, 0, 7); ctx.fill();
    } else if (kind === 'chili') {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(0.7);
      ctx.fillStyle = '#e63946'; ctx.beginPath();
      ctx.moveTo(0, -7); ctx.quadraticCurveTo(6, 0, 0, 9); ctx.quadraticCurveTo(-4.4, 0, 0, -7); ctx.fill();
      ctx.strokeStyle = '#2a9d4f'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -7); ctx.quadraticCurveTo(2.4, -10.4, 5, -9.8); ctx.stroke();
      ctx.restore();
    } else {
      ctx.strokeStyle = '#dfe9ee'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(cx, cy - 5.6, 2.8, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy - 2.8); ctx.lineTo(cx, cy + 7);
      ctx.moveTo(cx - 4.6, cy - 0.6); ctx.lineTo(cx + 4.6, cy - 0.6);
      ctx.moveTo(cx - 7, cy + 2.4); ctx.quadraticCurveTo(cx, cy + 9.6, cx + 7, cy + 2.4); ctx.stroke();
    }
    text(ctx, label, cx, top + 48, 10, '#bfe8ef', false, 'center');
  });
}

export function drawMenu(ctx, g) {
  ctx.fillStyle = 'rgba(4,22,34,.72)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 60, 96, 760, 520, 0.96);
  text(ctx, 'PASAR PASANG', 96, 162, 54, '#ffd166');
  text(ctx, 'The Tide-Market Maze — paddle the floating market before the tide rewrites it.', 96, 194, 17, '#dff6fa', false);
  text(ctx, 'Tide floods & drains channels · brass tokens open stall-gates · wardens patrol', 96, 222, 15, '#ffe9b8', false);
  text(ctx, 'Your cloth chart inks in as you explore · every run timed & counted', 96, 246, 15, '#ffe9b8', false);
  { const pills = [['TIDE RISES','#118ab2'],['ROUTES OPEN','#2a9d8f'],['WARDENS HUNT','#c9186b'],['CHART INKS','#b36b00']];
    let px2 = 96;
    for (const [label, col] of pills) { const w2 = label.length * 7.4 + 24;
      ctx.fillStyle = col; rr(ctx, px2, 254, w2, 22, 11); ctx.fill();
      text(ctx, label, px2 + w2 / 2, 269, 12, '#fff7e6', true, 'center'); px2 += w2 + 12; } }
  DISTRICTS.forEach((d, i) => {
    const x = 96 + (i % 4) * 178, y = 286 + Math.floor(i / 4) * 112;
    const sel = g.selDistrict === i;
    if (sel) { ctx.save(); ctx.shadowColor = 'rgba(255,190,60,.9)'; ctx.shadowBlur = 18; }
    ctx.fillStyle = sel ? 'rgba(255,209,102,.96)' : 'rgba(255,255,255,.12)';
    rr(ctx, x, y, 164, 102, 12); ctx.fill();
    if (sel) { ctx.restore(); ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 2.6; rr(ctx, x, y, 164, 102, 12); ctx.stroke();
      ctx.fillStyle = '#7a2e00'; rr(ctx, x + 104, y - 11, 56, 22, 11); ctx.fill();
      text(ctx, '▶ PLAY', x + 132, y + 4, 12, '#ffd75e', true, 'center'); }
    // mini stall awning: striped roof with scalloped valance
    ctx.save();
    ctx.beginPath(); rr(ctx, x + 8, y + 8, 148, 20, 6); ctx.clip();
    ctx.fillStyle = d.palette[0]; ctx.fillRect(x + 8, y + 8, 148, 20);
    ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(x + 8, y + 8, 148, 9);
    ctx.fillStyle = d.palette[1]; ctx.fillRect(x + 8, y + 24, 148, 4);
    ctx.restore();
    ctx.fillStyle = d.palette[0];
    for (let j = 0; j < 9; j++) { ctx.beginPath(); ctx.arc(x + 16 + j * 16.5, y + 28, 5, 0, 7); ctx.fill(); }
    text(ctx, `${i + 1}. ${d.name}`, x + 10, y + 48, 15, sel ? '#3a2400' : '#fff7e6');
    text(ctx, `${d.w}×${d.h} · ${d.tokens}K · ${d.wardens}W`, x + 10, y + 70, 13, sel ? '#5a3d00' : '#bfe8ef', false);
    // mini cloth-chart glyph: teal cells + golden route thread
    const mx = x + 114, my = y + 56, mw = 42, mh = 38;
    ctx.fillStyle = sel ? 'rgba(10,70,84,.92)' : 'rgba(8,50,66,.9)';
    rr(ctx, mx, my, mw, mh, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,.65)'; ctx.lineWidth = 1.2; rr(ctx, mx, my, mw, mh, 5); ctx.stroke();
    ctx.strokeStyle = 'rgba(160,230,220,.35)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = 1; gx < 4; gx++) { ctx.moveTo(mx + gx * mw / 4, my + 3); ctx.lineTo(mx + gx * mw / 4, my + mh - 3); }
    for (let gy = 1; gy < 3; gy++) { ctx.moveTo(mx + 3, my + gy * mh / 3); ctx.lineTo(mx + mw - 3, my + gy * mh / 3); }
    ctx.stroke();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath();
    const rp = [[5,30],[5,18],[15,18],[15,8],[27,8],[27,24],[37,24]];
    rp.forEach((p, j) => { const qx = mx + p[0] * (0.8 + ((i + j) % 3) * 0.08), qy = my + p[1]; j ? ctx.lineTo(qx, qy) : ctx.moveTo(qx, qy); });
    ctx.stroke();
    ctx.fillStyle = '#e63946'; ctx.beginPath(); ctx.arc(mx + mw - 5, my + 24, 3.2, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(mx + 5, my + 30, 2.8, 0, 7); ctx.fill();
    const stars = (g.save.stars || {})[d.id] || 0;
    text(ctx, '★'.repeat(stars) + '☆'.repeat(3 - stars), x + 10, y + 92, 16, sel ? '#b36b00' : '#ffd166');
  });
  { // 8th slot: Daily Seed shortcut card (click handled in main.js)
    const x = 96 + 3 * 178, y = 286 + 112;
    ctx.fillStyle = 'rgba(20,90,110,.92)'; rr(ctx, x, y, 164, 102, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,.75)'; ctx.lineWidth = 1.8; rr(ctx, x, y, 164, 102, 12); ctx.stroke();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(x + 132, y + 30, 17, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,190,80,.35)'; ctx.beginPath(); ctx.arc(x + 132, y + 30, 26, 0, 7); ctx.fill();
    ctx.fillStyle = '#7a2e00'; ctx.font = 'bold 17px system-ui,sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('13', x + 132, y + 36); ctx.textAlign = 'left';
    text(ctx, 'DAILY SEED', x + 12, y + 34, 17, '#ffd166');
    text(ctx, 'A fresh maze every', x + 12, y + 56, 13.5, '#dff6fa', false);
    text(ctx, 'morning. Same tide', x + 12, y + 74, 13.5, '#dff6fa', false);
    text(ctx, 'for every captain.', x + 12, y + 92, 13.5, '#dff6fa', false);
  }
  text(ctx, `Mode: ${MODES.map((m, i) => (g.selMode === i ? '▶' : '') + m.label).join('   ')}   (Tab)`, 96, 536, 16);
  text(ctx, `Difficulty: ${['Calm', 'Brisk', 'Storm'].map(d => (g.selDiff === d ? '▶' : '') + d).join('   ')}   (Q)`, 96, 564, 16);
  text(ctx, 'ENTER / click district to launch · WASD paddle · Shift surge · Space anchor', 96, 596, 15, '#7be0c3');
  { const earned = Object.values(g.save.stars || {}).reduce((a, b) => a + b, 0);
    text(ctx, `★ ${earned} / ${DISTRICTS.length * 3} stars earned`, 784, 536, 15, '#ffd166', true, 'right'); }
  // right hero panel: show the game, don't just describe it
  panel(ctx, 844, 96, 376, 520, 0.96);
  text(ctx, 'HOW TO WIN', 872, 140, 22, '#ffd166');
  // EXIT gate illustration
  const gx = 1032, gy = 212;
  ctx.fillStyle = 'rgba(255,215,90,.28)'; ctx.beginPath(); ctx.arc(gx, gy, 62, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,230,150,.8)'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(gx, gy, 54, 0, 7); ctx.stroke();
  ctx.fillStyle = '#7a2e1d';
  ctx.fillRect(gx - 44, gy - 22, 13, 74); ctx.fillRect(gx + 31, gy - 22, 13, 74);
  ctx.fillStyle = '#b3402a';
  ctx.beginPath();
  ctx.moveTo(gx - 66, gy - 20); ctx.quadraticCurveTo(gx, gy - 72, gx + 66, gy - 20);
  ctx.lineTo(gx + 54, gy - 6); ctx.quadraticCurveTo(gx, gy - 48, gx - 54, gy - 6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,150,.9)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(gx - 66, gy - 20); ctx.quadraticCurveTo(gx, gy - 72, gx + 66, gy - 20); ctx.stroke();
  ctx.fillStyle = '#ffd75e'; rr(ctx, gx - 36, gy - 10, 72, 42, 7); ctx.fill();
  ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = 2.4; rr(ctx, gx - 36, gy - 10, 72, 42, 7); ctx.stroke();
  text(ctx, 'EXIT', gx, gy + 20, 26, '#7a2e00', true, 'center');
  for (const side of [-1, 1]) {
    const lx = gx + side * 58, ly = gy + 16;
    ctx.fillStyle = 'rgba(255,190,80,.5)'; ctx.beginPath(); ctx.arc(lx, ly, 17, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffcf6e'; ctx.beginPath(); ctx.ellipse(lx, ly, 8, 11, 0, 0, 7); ctx.fill();
  }
  text(ctx, 'Paddle to the glowing harbour gate', gx, gy + 86, 16, '#eaf7fa', false, 'center');
  text(ctx, 'THE TIDE REWRITES THE MAZE', 872, 344, 16, '#7be0c3');
  const tx = 872, ty = 356, tw = 320;
  ctx.fillStyle = 'rgba(255,255,255,.15)'; rr(ctx, tx, ty, tw, 20, 8); ctx.fill();
  const tg = ctx.createLinearGradient(tx, 0, tx + tw, 0);
  tg.addColorStop(0, '#8a6a3b'); tg.addColorStop(0.42, '#2a9d8f'); tg.addColorStop(0.72, '#118ab2'); tg.addColorStop(1, '#073b8a');
  ctx.fillStyle = tg; rr(ctx, tx, ty, tw * 0.8, 20, 8); ctx.fill();
  [0.42, 0.72].forEach(t => {
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(tx + tw * t, ty - 3); ctx.lineTo(tx + tw * t, ty + 23); ctx.stroke();
  });
  text(ctx, 'mud', tx + 8, ty + 40, 12.5, '#c9a86a', false);
  text(ctx, 'shallows flood 42%', tx + tw * 0.42, ty + 40, 12.5, '#7be0c3', false, 'center');
  text(ctx, 'deep 72%', tx + tw - 4, ty + 40, 12.5, '#8ecae6', false, 'right');
  // three icon rules
  const rules = [
    ['KEY', 'Brass tokens open chained stall-gates'],
    ['!', 'Wardens see in cones — avoid them!'],
    ['MAP', 'Ink 100% of the cloth chart for glory'],
    ['HOT', 'Chili boosts · anchor brakes the current'],
  ];
  rules.forEach((r, i) => {
    const ry = 438 + i * 42;
    ctx.fillStyle = 'rgba(255,255,255,.09)'; rr(ctx, 866, ry - 24, 332, 36, 9); ctx.fill();
    ctx.fillStyle = 'rgba(255,209,102,.92)'; rr(ctx, 876, ry - 19, 44, 26, 7); ctx.fill();
    text(ctx, r[0], 898, ry, 12.5, '#5a3d00', true, 'center');
    text(ctx, r[1], 930, ry, 14.5, '#eaf7fa', false);
  });
  text(ctx, '7 districts · Daily Seed · Endless Tide', gx, 598, 15, '#ffd166', true, 'center');
}

export function drawEnd(ctx, g) {
  ctx.fillStyle = 'rgba(4,22,34,.45)'; ctx.fillRect(0, 0, W, H);
  // festival lanterns + confetti over the market
  for (let i = 0; i < 46; i++) {
    const cx = (i * 173 + 60) % W, cy = 90 + ((i * 97) % 520);
    ctx.fillStyle = ['#ffcf6e', '#ff8fa3', '#7be0c3', '#ffd166'][i % 4];
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(i * 0.7);
    ctx.globalAlpha = 0.75; ctx.fillRect(-4, -2, 8, 4); ctx.restore(); ctx.globalAlpha = 1;
  }
  for (let i = 0; i < 9; i++) {
    const lx = 348 + i * 73, ly = 132 + Math.sin(i * 1.4) * 6;
    ctx.strokeStyle = 'rgba(255,220,150,.55)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(lx, 112); ctx.lineTo(lx, ly - 12); ctx.stroke();
    ctx.fillStyle = 'rgba(255,190,80,.4)'; ctx.beginPath(); ctx.arc(lx, ly, 20, 0, 7); ctx.fill();
    ctx.fillStyle = ['#ffcf6e', '#ff8fa3', '#7be0c3'][i % 3];
    ctx.beginPath(); ctx.ellipse(lx, ly, 9, 12, 0, 0, 7); ctx.fill();
  }
  panel(ctx, 320, 110, 640, 500, 0.97);
  ctx.strokeStyle = 'rgba(255,220,150,.65)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(336, 122);
  ctx.quadraticCurveTo(W / 2, 138, 944, 122); ctx.stroke();
  for (let i = 0; i < 9; i++) {
    const t = i / 8, lx = 360 + t * 560, ly = 120 + Math.sin(t * Math.PI) * 11;
    ctx.fillStyle = 'rgba(255,190,80,.35)'; ctx.beginPath(); ctx.arc(lx, ly + 7, 11, 0, 7); ctx.fill();
    ctx.fillStyle = ['#ffcf6e', '#ff8fa3', '#7be0c3'][i % 3];
    ctx.beginPath(); ctx.ellipse(lx, ly + 7, 6, 8, 0, 0, 7); ctx.fill();
  }
  const win = g.state === 'win';
  text(ctx, win ? 'GATE REACHED!' : 'THE TIDE TAKES YOU', W / 2, 186, 42, win ? '#ffd166' : '#ff9e9e', true, 'center');
  text(ctx, `${g.district.name} · ${g.modeLabel} · ${g.diff.label}`, W / 2, 222, 17, '#bfe8ef', false, 'center');
  if (win) {
    ctx.save();
    ctx.shadowColor = 'rgba(255,190,60,.95)'; ctx.shadowBlur = 26;
    text(ctx, '★'.repeat(g.stars) + '☆'.repeat(3 - g.stars), W / 2, 282, 58, '#ffd166', true, 'center');
    ctx.restore();
    // harbour stamp
    ctx.save(); ctx.translate(884, 196); ctx.rotate(-0.22);
    ctx.strokeStyle = 'rgba(255,120,90,.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 42, 0, 7); ctx.stroke();
    ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, 35, 0, 7); ctx.stroke();
    text(ctx, 'PASAR', 0, -4, 15, 'rgba(255,150,110,.95)', true, 'center');
    text(ctx, 'PASANG', 0, 14, 15, 'rgba(255,150,110,.95)', true, 'center');
    ctx.restore();
  }
  if (win) { const ry = 302;
    ctx.strokeStyle = 'rgba(255,209,102,.85)'; ctx.lineWidth = 3; ctx.setLineDash([7,6]); ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(430, ry); ctx.quadraticCurveTo(560, ry - 18, 660, ry); ctx.quadraticCurveTo(760, ry + 16, 838, ry - 4); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(430, ry, 6, 0, 7); ctx.fill();
    ctx.strokeStyle = '#e4572e'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(430, ry, 10, 0, 7); ctx.stroke();
    ctx.fillStyle = '#ffd75e'; rr(ctx, 838, ry - 15, 44, 24, 6); ctx.fill();
    text(ctx, 'EXIT', 860, ry + 2, 13, '#7a2e00', true, 'center'); }
  const rows = [
    ['Time', fmtTime(g.elapsed), `par ${fmtTime(g.district.parTime)}`],
    ['Paddle strokes', `${g.strokes}`, `par ${g.district.parStrokes}`],
    ['Pearls', `${g.pearlsGot}`, ''], ['Chart inked', `${Math.round(g.chartPct * 100)}%`, ''],
    ['Tokens', `${g.tokensHeld}/${g.maze.tokens.length}`, ''],
    ['Hearts left', `${Math.max(0, g.hearts)}`, ''], ['Score', `${g.score}`, ''],
  ];
  const frac = [
    clamp(g.district.parTime / Math.max(1, g.elapsed), 0, 1),
    clamp(g.district.parStrokes / Math.max(1, g.strokes), 0, 1),
    clamp(g.pearlsGot / 20, 0, 1), clamp(g.chartPct, 0, 1),
    g.maze.tokens.length ? g.tokensHeld / g.maze.tokens.length : 1,
    clamp(Math.max(0, g.hearts) / Math.max(1, g.maxHearts), 0, 1),
    clamp(g.score / 2500, 0, 1),
  ];
  rows.forEach((r, i) => {
    const y = 330 + i * 34;
    text(ctx, r[0], 420, y, 17, '#dff6fa', false);
    text(ctx, r[1], 762, y, 17, '#ffd166', true, 'right');
    text(ctx, r[2], 862, y, 14, '#9fc9d4', false, 'right');
    ctx.fillStyle = 'rgba(255,255,255,.14)'; rr(ctx, 420, y + 7, 440, 5, 3); ctx.fill();
    ctx.fillStyle = ['#2a9d8f','#2a9d8f','#ffd166','#7be0c3','#ffb703','#ff8fa3','#ffd166'][i]; rr(ctx, 420, y + 7, 440 * frac[i], 5, 3); ctx.fill();
  });
  text(ctx, win ? 'ENTER next district · R replay · ESC menu' : 'R try again · ESC menu', W / 2, 586, 17, '#7be0c3', true, 'center');
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(4,20,30,.62)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 440, 260, 400, 190, 0.95);
  text(ctx, 'PAUSED', W / 2, 330, 36, '#ffd166', true, 'center');
  text(ctx, 'P resume · R restart · ESC menu', W / 2, 380, 16, '#dff6fa', false, 'center');
}
export { panel, text };
