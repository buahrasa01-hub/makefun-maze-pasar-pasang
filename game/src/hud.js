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
  panel(ctx, 14, 10, 860, 64);
  text(ctx, 'PASAR PASANG', 28, 38, 24, '#ffd166');
  text(ctx, `${g.district.name} · ${g.modeLabel} · ${g.diff.label} · ${g.weather}`, 28, 62, 14, '#bfe8ef', false);
  const stats = [
    ['TIME', fmtTime(g.elapsed)], ['STROKES', `${g.strokes}`],
    ['TOKENS', `${g.tokensHeld}/${g.maze.tokens.length}`], ['PEARLS', `${g.pearlsGot}`],
    ['CHART', `${Math.round(g.chartPct * 100)}%`],
    ['HEARTS', '♥'.repeat(Math.max(0, g.hearts)) + '♡'.repeat(Math.max(0, g.maxHearts - g.hearts))],
  ];
  stats.forEach((s, i) => {
    const x = 336 + (i % 3) * 172, y = i < 3 ? 34 : 60;
    text(ctx, s[0], x, y, 11, '#9fc9d4');
    text(ctx, s[1], x + 62, y, 16, '#fff7e6');
  });
  // stamina
  ctx.fillStyle = 'rgba(255,255,255,.18)'; rr(ctx, 888, 18, 120, 12, 6); ctx.fill();
  ctx.fillStyle = '#7be0c3'; rr(ctx, 888, 18, 120 * clamp(g.stamina, 0, 1), 12, 6); ctx.fill();
  text(ctx, 'SURGE', 888, 46, 11, '#bfe8ef');
  if (g.boostT > 0) text(ctx, 'CHILI BOOST!', 888, 66, 14, '#ffb3a0');
  // ticker
  panel(ctx, 14, H - 52, W - 28, 40, 0.78);
  text(ctx, g.ticker, 28, H - 26, 16, '#ffe9b8', false);
  text(ctx, 'WASD paddle · Shift surge · Space anchor · Click waypoint · P pause · R restart · M mute', W - 28, H - 26, 13, '#9fc9d4', false, 'right');
  if (g.bannerT > 0) {
    ctx.fillStyle = 'rgba(120,40,10,.88)'; rr(ctx, W / 2 - 330, 92, 660, 46, 12); ctx.fill();
    text(ctx, g.banner, W / 2, 122, 20, '#fff3d6', true, 'center');
  }
  g.toasts.forEach((t, i) => {
    panel(ctx, W / 2 - 210, 150 + i * 44, 420, 38, 0.9);
    text(ctx, `🏆 ${t}`, W / 2, 175 + i * 44, 16, '#ffd166', true, 'center');
  });
}

export function drawSidePanel(ctx, g) {
  const x = g.view.sideX, w = W - x - 12;
  panel(ctx, x, 86, w, H - 86 - 64);
  text(ctx, '🌊 TIDE', x + 14, 114, 17, '#7be0c3');
  // gauge
  const gx = x + 16, gy = 126, gw = w - 32, gh = 22;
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
  text(ctx, `🗺 CLOTH CHART ${Math.round(g.chartPct * 100)}%`, x, y + 4, 15, '#ffd166');
  const m = g.maze, cw = w / m.cols, ch = Math.min(cw, 190 / m.rows), ox = x, oy = y + 14;
  ctx.fillStyle = '#e8d8b0'; rr(ctx, ox - 5, oy - 5, w + 10, ch * m.rows + 10, 8); ctx.fill();
  for (let cy = 0; cy < m.rows; cy++) for (let cx = 0; cx < m.cols; cx++) {
    const seen = g.chart.has(cx + ',' + cy);
    ctx.fillStyle = seen ? (m.cells[cy][cx].tideZone ? '#7fc4bd' : '#2a7f8f') : '#cbb98d';
    ctx.fillRect(ox + cx * cw + 0.5, oy + cy * ch + 0.5, cw - 1, ch - 1);
  }
  const dot = (cx, cy, col, r = 3.4) => {
    ctx.fillStyle = col; ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cw, oy + (cy + 0.5) * ch, r, 0, 7); ctx.fill();
  };
  if (g.chart.has(m.exit[0] + ',' + m.exit[1])) dot(m.exit[0], m.exit[1], '#e63946', 4.6);
  m.tokens.forEach(t => { if (!t.taken && g.chart.has(t.x + ',' + t.y)) dot(t.x, t.y, '#ffb703'); });
  g.wardens.forEach(wd => dot(Math.floor(wd.px), Math.floor(wd.py), '#5a189a', 3));
  dot(Math.floor(g.player.px), Math.floor(g.player.py), '#ffffff', 4.4);
  ctx.strokeStyle = '#e4572e'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(ox + g.player.px * cw, oy + g.player.py * ch, 6, 0, 7); ctx.stroke();
  const ly = oy + ch * m.rows + 26;
  text(ctx, '⚪ you  🔴 exit  🟡 token  🟣 warden', x, ly, 12, '#bfe8ef', false);
  text(ctx, `Par ${fmtTime(g.district.parTime)} · ${g.district.parStrokes} strokes`, x, ly + 22, 13, '#ffe9b8', false);
  if (g.best) text(ctx, `Best ${fmtTime(g.best.time)} · ${g.best.strokes} strokes`, x, ly + 44, 13, '#7be0c3', false);
  text(ctx, `Score ${g.score}`, x, ly + 70, 17, '#ffd166');
}

export function drawMenu(ctx, g) {
  panel(ctx, 60, 96, 760, 520, 0.88);
  text(ctx, 'PASAR PASANG', 96, 162, 54, '#ffd166');
  text(ctx, 'The Tide-Market Maze — paddle the floating market before the tide rewrites it.', 96, 194, 17, '#dff6fa', false);
  text(ctx, '🌊 Tide floods & drains channels · 🗝 brass tokens open stall-gates · 👮 wardens patrol', 96, 222, 15, '#ffe9b8', false);
  text(ctx, '🗺 your cloth chart inks in as you explore · ⏱ every run timed & counted', 96, 246, 15, '#ffe9b8', false);
  DISTRICTS.forEach((d, i) => {
    const x = 96 + (i % 4) * 178, y = 272 + Math.floor(i / 4) * 118;
    const sel = g.selDistrict === i;
    ctx.fillStyle = sel ? 'rgba(255,209,102,.92)' : 'rgba(255,255,255,.12)';
    rr(ctx, x, y, 164, 102, 12); ctx.fill();
    // mini stall awning: striped roof with scalloped valance
    ctx.save();
    ctx.beginPath(); rr(ctx, x + 8, y + 8, 148, 20, 6); ctx.clip();
    for (let j = 0; j < 8; j++) {
      ctx.fillStyle = j % 2 ? '#fff3d6' : d.palette[j % d.palette.length];
      ctx.fillRect(x + 8 + j * 19, y + 8, 19, 20);
    }
    ctx.restore();
    ctx.fillStyle = d.palette[0];
    for (let j = 0; j < 9; j++) { ctx.beginPath(); ctx.arc(x + 16 + j * 16.5, y + 28, 5, 0, 7); ctx.fill(); }
    text(ctx, `${i + 1}. ${d.name}`, x + 10, y + 48, 15, sel ? '#3a2400' : '#fff7e6');
    text(ctx, `${d.w}×${d.h} · ${d.tokens}🗝 ${d.wardens}👮`, x + 10, y + 70, 13, sel ? '#5a3d00' : '#bfe8ef', false);
    const stars = (g.save.stars || {})[d.id] || 0;
    text(ctx, '★'.repeat(stars) + '☆'.repeat(3 - stars), x + 10, y + 92, 16, sel ? '#b36b00' : '#ffd166');
  });
  text(ctx, `Mode: ${MODES.map((m, i) => (g.selMode === i ? '▶' : '') + m.label).join('   ')}   (Tab)`, 96, 536, 16);
  text(ctx, `Difficulty: ${['Calm', 'Brisk', 'Storm'].map(d => (g.selDiff === d ? '▶' : '') + d).join('   ')}   (Q)`, 96, 564, 16);
  text(ctx, 'ENTER / click district to launch · WASD paddle · Shift surge · Space anchor', 96, 596, 15, '#7be0c3');
  // right hero panel
  panel(ctx, 844, 96, 376, 520, 0.8);
  text(ctx, 'HOW TO WIN', 872, 140, 22, '#ffd166');
  const lines = [
    'Reach the glowing EXIT gate.', 'Collect brass tokens 🗝 to open', 'chained stall-gates 🔒.', '',
    'Watch the TIDE gauge: shallow', 'channels flood at 42%, mudflats', 'at 72% — and drain again.', 'Currents push you in flooded rows.', '',
    'Wardens 👮 see in cones.', 'Caught = lose a lantern-heart 🏮.', 'Shrines ◆ are respawn points.', '',
    'Pearls 🦪 score, chili 🌶 boosts,', 'anchor ⚓ brakes the current.', 'Ink 100% of the chart for glory!', '',
    '7 districts · Daily Seed ·', 'Endless Tide score attack.',
  ];
  lines.forEach((l, i) => text(ctx, l, 872, 176 + i * 24, 16, '#eaf7fa', false));
}

export function drawEnd(ctx, g) {
  panel(ctx, 300, 110, 680, 500, 0.92);
  const win = g.state === 'win';
  text(ctx, win ? '🏮 GATE REACHED!' : '🌊 THE TIDE TAKES YOU', W / 2, 186, 42, win ? '#ffd166' : '#ff9e9e', true, 'center');
  text(ctx, `${g.district.name} · ${g.modeLabel} · ${g.diff.label}`, W / 2, 222, 17, '#bfe8ef', false, 'center');
  if (win) text(ctx, '★'.repeat(g.stars) + '☆'.repeat(3 - g.stars), W / 2, 282, 54, '#ffd166', true, 'center');
  const rows = [
    ['Time', fmtTime(g.elapsed), `par ${fmtTime(g.district.parTime)}`],
    ['Paddle strokes', `${g.strokes}`, `par ${g.district.parStrokes}`],
    ['Pearls', `${g.pearlsGot}`, ''], ['Chart inked', `${Math.round(g.chartPct * 100)}%`, ''],
    ['Tokens', `${g.tokensHeld}/${g.maze.tokens.length}`, ''],
    ['Hearts left', `${Math.max(0, g.hearts)}`, ''], ['Score', `${g.score}`, ''],
  ];
  rows.forEach((r, i) => {
    const y = 330 + i * 34;
    text(ctx, r[0], 420, y, 17, '#dff6fa', false);
    text(ctx, r[1], 700, y, 17, '#ffd166');
    text(ctx, r[2], 800, y, 14, '#9fc9d4', false);
    ctx.fillStyle = 'rgba(255,255,255,.14)'; rr(ctx, 420, y + 7, 440, 5, 3); ctx.fill();
    ctx.fillStyle = '#2a9d8f'; rr(ctx, 420, y + 7, 440 * clamp(1 - i * 0.09, 0.25, 1), 5, 3); ctx.fill();
  });
  text(ctx, win ? 'ENTER next district · R replay · ESC menu' : 'R try again · ESC menu', W / 2, 586, 17, '#7be0c3', true, 'center');
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(4,20,30,.62)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 440, 260, 400, 190, 0.95);
  text(ctx, '⏸ PAUSED', W / 2, 330, 36, '#ffd166', true, 'center');
  text(ctx, 'P resume · R restart · ESC menu', W / 2, 380, 16, '#dff6fa', false, 'center');
}
export { panel, text };
