// PASAR PASANG — game loop, districts, tide, wardens, chart, scoring.
import { W, H, DISTRICTS, DIFFICULTIES, MODES, WEATHERS, SAVE_KEY, ACHIEVEMENTS } from './config.js';
import { generateMaze } from './maze.js';
import { Tide } from './tide.js';
import { makeWardens } from './wardens.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { viewFor, drawBackdrop, drawMaze, drawBoat, drawWardens, drawWeather } from './render.js';
import { drawHud, drawSidePanel, drawMenu, drawEnd, drawPause } from './hud.js';
import { applyShot } from './shots.js';
import { clamp, fmtTime } from './util.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;
// Canvas draws every screen (menu, HUD, chart, end); hide the static DOM shells.
for (const id of ['menu', 'mapPanel', 'pausePanel', 'winPanel', 'losePanel', 'touchPad']) {
  const el = document.getElementById(id);
  if (el) el.style.display = 'none';
}
const sound = new SoundBank();
const input = new Input();

const g = {
  state: 'menu', time: 0, selDistrict: 0, selMode: 0, selDiff: 'Brisk',
  district: DISTRICTS[0], diff: DIFFICULTIES.Brisk, modeLabel: 'Campaign',
  weather: 'clear', ticker: 'Welcome to the floating market, captain.',
  banner: '', bannerT: 0, toasts: [], save: loadSave(),
};
function loadSave() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; }
}
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(g.save)); } catch (e) {} }
function toast(id) {
  const a = ACHIEVEMENTS.find(x => x.id === id);
  if (!a || (g.save.ach || []).includes(id)) return;
  g.save.ach = [...(g.save.ach || []), id]; persist();
  g.toasts.push(`${a.label} — ${a.desc}`);
  setTimeout(() => { g.toasts.shift(); }, 3400);
}
function say(msg, banner = false) {
  g.ticker = msg;
  if (banner) { g.banner = msg; g.bannerT = 3.2; }
}

export function startRun(districtIdx, modeIdx, diffName, seedOverride = null) {
  g.district = DISTRICTS[districtIdx];
  g.diff = DIFFICULTIES[diffName];
  g.modeLabel = MODES[modeIdx].label;
  const today = new Date();
  const seed = seedOverride ?? (modeIdx === 1
    ? today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate()
    : g.district.seed + districtIdx * 17);
  g.maze = generateMaze(g.district.w, g.district.h, seed, { tokens: g.district.tokens, wardens: g.district.wardens });
  g.view = viewFor(g.maze);
  g.tide = new Tide(g.diff.tideMul * (modeIdx === 2 ? 1.5 : 1));
  g.wardens = makeWardens(g.maze, g.district.wardens);
  g.player = { px: 0.5, py: 0.5, dir: 0, vx: 0, vy: 0 };
  g.respawn = [0, 0];
  g.elapsed = 0; g.strokes = 0; g.strokeAcc = 0;
  g.tokensHeld = 0; g.pearlsGot = 0; g.score = 0;
  g.maxHearts = g.diff.hearts; g.hearts = g.maxHearts;
  g.stamina = 1; g.boostT = 0; g.anchorT = 0; g.hurtT = 0;
  g.chart = new Set(['0,0']); g.chartPct = 1 / (g.maze.cols * g.maze.rows);
  g.trail = [[0.5, 0.5]]; g.route = [[0, 0]];
  g.weather = WEATHERS[districtIdx % 3];
  g.waypoint = null; input.waypoint = null;
  g.best = (g.save.best || {})[g.district.id] || null;
  g.ghost = g.best && g.best.route ? g.best.route : null;
  g.state = 'play';
  say(`🛶 ${g.district.name}: ${g.district.desc}. Find the EXIT gate!`, true);
}

function gateOnEdge(x, y, dir) {
  return g.maze.gates.find(gt => !gt.open && gt.x === x && gt.y === y && gt.dir === dir)
    || g.maze.gates.find(gt => !gt.open && gt.x === x + (dir === 'E' ? 1 : dir === 'W' ? -1 : 0)
      && gt.y === y + (dir === 'S' ? 1 : dir === 'N' ? -1 : 0)
      && gt.dir === ({ E: 'W', W: 'E', S: 'N', N: 'S' })[dir]);
}
function canEnter(fromX, fromY, toX, toY) {
  const m = g.maze;
  if (toX < 0 || toY < 0 || toX >= m.cols || toY >= m.rows) return false;
  if (!g.tide.isPassable(m.cells[toY][toX].tideZone)) return false;
  if (toX === fromX && toY === fromY) return true;
  const dir = toX > fromX ? 'E' : toX < fromX ? 'W' : toY > fromY ? 'S' : 'N';
  if (m.cells[fromY][fromX].walls[dir]) return false;
  const gate = gateOnEdge(fromX, fromY, dir);
  if (gate) {
    if (g.tokensHeld > 0) {
      g.tokensHeld--; gate.open = true; sound.gate();
      say('🔓 Brass token spent — stall-gate swings open!', true);
      if (g.maze.gates.every(x => x.open)) toast('token-hoarder');
      return true;
    }
    if (!g.gateWarnT || g.time - g.gateWarnT > 2) {
      g.gateWarnT = g.time; say('🔒 Chained stall-gate — you need a brass token 🗝', true); sound.alarm();
    }
    return false;
  }
  return true;
}

function movePlayer(dt) {
  const p = g.player;
  let ax = input.axis();
  if (ax.x || ax.y) input.waypoint = null;
  if (input.waypoint) {
    const dx = input.waypoint[0] - p.px, dy = input.waypoint[1] - p.py;
    const d = Math.hypot(dx, dy);
    if (d < 0.18) input.waypoint = null; else ax = { x: dx / d, y: dy / d };
  }
  g.waypoint = input.waypoint;
  const surge = (input.down('ShiftLeft') || input.down('ShiftRight')) && g.stamina > 0.02;
  if (surge && (ax.x || ax.y)) g.stamina = clamp(g.stamina - dt * 0.45, 0, 1);
  else g.stamina = clamp(g.stamina + dt * 0.3, 0, 1);
  const anchored = input.down('Space') || g.anchorT > 0;
  let speed = 3.1 * (surge ? 1.65 : 1) * (g.boostT > 0 ? 1.45 : 1) * (anchored ? 0.25 : 1);
  if (g.weather === 'drizzle') speed *= 1.08;
  let vx = ax.x * speed, vy = ax.y * speed;
  const cell = g.maze.cells[clamp(Math.floor(p.py), 0, g.maze.rows - 1)][clamp(Math.floor(p.px), 0, g.maze.cols - 1)];
  if (!anchored && cell.current.dx && g.tide.isPassable(cell.tideZone) && cell.tideZone > 0) {
    vx += cell.current.dx * 1.15;
    if (!g.rodeCurrent) { g.rodeCurrent = true; toast('tide-rider'); say('🌊 The flooded channel current carries you!'); }
  }
  const step = (dx, dy) => {
    const nx = p.px + dx, ny = p.py + dy;
    const fromX = Math.floor(p.px), fromY = Math.floor(p.py);
    const toX = Math.floor(nx), toY = Math.floor(ny);
    // keep boat inside cell until crossing is legal
    if ((toX !== fromX || toY !== fromY) && !canEnter(fromX, fromY, toX, toY)) return false;
    p.px = clamp(nx, 0.22, g.maze.cols - 0.22);
    p.py = clamp(ny, 0.22, g.maze.rows - 0.22);
    return true;
  };
  const movedX = step(vx * dt, 0), movedY = step(0, vy * dt);
  if ((ax.x || ax.y) && (movedX || movedY)) {
    p.dir = Math.atan2(vy || ax.y, vx || ax.x);
    g.strokeAcc += dt * speed;
    if (g.strokeAcc > 1) { g.strokeAcc = 0; g.strokes++; if (g.strokes % 3 === 0) sound.paddle(); }
    const last = g.trail[g.trail.length - 1];
    if (Math.hypot(p.px - last[0], p.py - last[1]) > 0.22) {
      g.trail.push([p.px, p.py]); if (g.trail.length > 420) g.trail.shift();
    }
  }
  const cx = Math.floor(p.px), cy = Math.floor(p.py);
  const key = cx + ',' + cy;
  if (!g.chart.has(key)) {
    g.chart.add(key); g.route.push([cx, cy]);
    g.chartPct = g.chart.size / (g.maze.cols * g.maze.rows);
    if (g.chartPct >= 0.999) { toast('chart-master'); g.score += 300; }
  }
  pickups(cx, cy);
  if (cx === g.maze.exit[0] && cy === g.maze.exit[1]) finishRun(true);
}

function pickups(cx, cy) {
  const near = o => Math.hypot(g.player.px - (o.x + 0.5), g.player.py - (o.y + 0.5)) < 0.55;
  for (const t of g.maze.tokens) if (!t.taken && near(t)) {
    t.taken = true; g.tokensHeld++; g.score += 120; sound.token();
    say(`🗝 Brass token! (${g.tokensHeld} held) Find a chained gate 🔒`, true);
  }
  for (const p of g.maze.pearls) if (!p.taken && near(p)) {
    p.taken = true; g.pearlsGot++; g.score += 25; sound.pearl();
    if (g.pearlsGot === 15) toast('pearl-diver');
  }
  for (const c of g.maze.chilies) if (!c.taken && near(c)) {
    c.taken = true; g.boostT = 6; sound.boost(); say('🌶 Chili boost — paddle like fire!');
  }
  for (const a of g.maze.anchors) if (!a.taken && near(a)) {
    a.taken = true; g.anchorT = 8; g.score += 40; sound.shrine(); say('⚓ Anchor charm — currents cannot push you for 8s.');
  }
  for (const s of g.maze.shrines) {
    if (cx === s[0] && cy === s[1] && (g.respawn[0] !== cx || g.respawn[1] !== cy)) {
      g.respawn = [cx, cy]; sound.shrine(); say('◆ Shrine lit — respawn point set.');
    }
  }
}

function finishRun(win) {
  if (g.state !== 'play') return;
  g.state = win ? 'win' : 'lose';
  if (win) {
    sound.win(); toast('first-gate');
    if (g.hearts === g.maxHearts) toast('untouched');
    g.score += Math.max(0, 600 - g.elapsed * 2) + g.hearts * 100 + Math.round(g.chartPct * 300);
    g.stars = 1 + (g.elapsed <= g.district.parTime ? 1 : 0) + (g.strokes <= g.district.parStrokes ? 1 : 0);
    g.save.stars = g.save.stars || {};
    g.save.stars[g.district.id] = Math.max(g.save.stars[g.district.id] || 0, g.stars);
    g.save.best = g.save.best || {};
    const prev = g.save.best[g.district.id];
    if (prev && g.elapsed < prev.time) toast('ghost-beater');
    if (!prev || g.elapsed < prev.time) {
      g.save.best[g.district.id] = { time: Math.round(g.elapsed), strokes: g.strokes, route: g.route.slice(0, 300) };
    }
    persist();
  } else sound.lose();
}

function update(dt) {
  g.time += dt;
  if (g.bannerT > 0) g.bannerT -= dt;
  if (g.state !== 'play') return;
  g.elapsed += dt;
  if (g.boostT > 0) g.boostT -= dt;
  if (g.anchorT > 0) g.anchorT -= dt;
  if (g.hurtT > 0) g.hurtT -= dt;
  for (const ev of g.tide.update(dt)) {
    say(ev.msg, true);
    if (ev.type === 'warn') sound.bell();
  }
  // stranded on mud when tide drains under you
  const pc = g.maze.cells[Math.floor(g.player.py)][Math.floor(g.player.px)];
  if (!g.tide.isPassable(pc.tideZone) && g.hurtT <= 0) {
    g.hurtT = 1.2; g.hearts--; sound.hurt();
    say('🟤 Stranded on the mudflat! The tide left you — back to the shrine.', true);
    g.player.px = g.respawn[0] + 0.5; g.player.py = g.respawn[1] + 0.5;
    if (g.hearts <= 0) finishRun(false);
  }
  movePlayer(dt);
  for (const w of g.wardens) {
    w.update(dt, g.player, g.tide, g.diff.wardenMul, () => { sound.alarm(); say('❗ A harbour warden has seen you — paddle!', true); });
    if (g.hurtT <= 0 && Math.hypot(w.px - g.player.px, w.py - g.player.py) < 0.55) {
      g.hurtT = 1.6; g.hearts--; sound.hurt();
      say('👮 Caught by a warden! Back to the last shrine.', true);
      g.player.px = g.respawn[0] + 0.5; g.player.py = g.respawn[1] + 0.5;
      g.wardens.forEach(x => x.reset(g.maze));
      if (g.hearts <= 0) finishRun(false);
    }
  }
  if (g.modeLabel === 'Endless Tide') {
    g.score += dt * 4;
    if (g.score >= 500) toast('survivor');
  }
}

function draw() {
  if (!g.maze) startRun(0, 0, 'Brisk'), g.state = 'menu';
  drawBackdrop(ctx, g);
  drawMaze(ctx, g);
  drawWardens(ctx, g);
  const px = g.view.ox + g.player.px * g.view.cell, py = g.view.oy + g.player.py * g.view.cell;
  if (!(g.hurtT > 0 && Math.floor(g.time * 10) % 2)) {
    drawBoat(ctx, g, px, py, g.player.dir, { lantern: true, hero: true, scale: 1.78, hull: '#6e3f16', trim: '#e4572e', shirt: '#2a9d8f' });
  }
  drawWeather(ctx, g);
  if (g.state === 'menu') drawMenu(ctx, g);
  else {
    drawHud(ctx, g); drawSidePanel(ctx, g);
    if (g.state === 'win' || g.state === 'lose') drawEnd(ctx, g);
    if (g.state === 'pause') drawPause(ctx);
  }
}

input.attach(canvas, (px, py) => {
  sound.unlock();
  if (g.state === 'menu') {
    DISTRICTS.forEach((d, i) => {
      const x = 96 + (i % 4) * 178, y = 272 + Math.floor(i / 4) * 118;
      if (px >= x && px <= x + 164 && py >= y && py <= y + 102) {
        g.selDistrict = i; sound.click(); startRun(i, g.selMode, g.selDiff);
      }
    });
    const dx8 = 96 + 3 * 178, dy8 = 272 + 118; // Daily Seed card
    if (px >= dx8 && px <= dx8 + 164 && py >= dy8 && py <= dy8 + 102) {
      g.selMode = 1; sound.click(); startRun(g.selDistrict, 1, g.selDiff);
    }
    return null;
  }
  if (!g.view) return null;
  return [(px - g.view.ox) / g.view.cell, (py - g.view.oy) / g.view.cell];
});

window.addEventListener('keydown', e => {
  sound.unlock();
  if (e.code === 'KeyM') say(sound.toggleMute() ? '🔇 Sound off' : '🔊 Sound on');
  if (g.state === 'menu') {
    if (e.code === 'Tab') { e.preventDefault(); g.selMode = (g.selMode + 1) % MODES.length; }
    if (e.code === 'KeyQ') {
      const order = ['Calm', 'Brisk', 'Storm'];
      g.selDiff = order[(order.indexOf(g.selDiff) + 1) % 3];
    }
    if (e.code === 'ArrowRight') g.selDistrict = Math.min(6, g.selDistrict + 1);
    if (e.code === 'ArrowLeft') g.selDistrict = Math.max(0, g.selDistrict - 1);
    if (e.code === 'Enter') startRun(g.selDistrict, g.selMode, g.selDiff);
  } else if (g.state === 'play' || g.state === 'pause') {
    if (e.code === 'KeyP') g.state = g.state === 'pause' ? 'play' : 'pause';
    if (e.code === 'KeyR') startRun(g.district.id, g.selMode, g.selDiff);
    if (e.code === 'Escape') g.state = 'menu';
  } else if (g.state === 'win' || g.state === 'lose') {
    if (e.code === 'Enter' && g.state === 'win') {
      g.selDistrict = Math.min(6, g.district.id + 1);
      startRun(g.selDistrict, g.selMode, g.selDiff);
    }
    if (e.code === 'KeyR') startRun(g.district.id, g.selMode, g.selDiff);
    if (e.code === 'Escape') g.state = 'menu';
  }
});

const shot = new URLSearchParams(location.search).get('shot');
if (shot) applyShot(g, shot, startRun);
else { startRun(0, 0, 'Brisk'); g.state = 'menu'; }

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!shot) update(dt); else g.time += dt;
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
export { g };
