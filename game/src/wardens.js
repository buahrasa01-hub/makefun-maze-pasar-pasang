import { bfsPath } from './maze.js';
import { clamp } from './util.js';

// Harbour Wardens: guard boats patrolling the maze. They pick random reachable
// destination cells, pathfind with BFS, pause to "scan", then move on.
// If the player is inside their vision cone (and line-of-sight via grid raycast
// is clear through open walls), they chase. Speed scales with tide height.

export class Warden {
  constructor(maze, cellX, cellY, idx) {
    this.maze = maze;
    this.cellX = cellX; this.cellY = cellY;
    this.x = cellX; this.y = cellY; // grid-space float coords (cell centers at integer+0.5 handled in render)
    this.px = cellX + 0.5; this.py = cellY + 0.5;
    this.dir = Math.random() * Math.PI * 2;
    this.state = 'patrol'; // patrol | pause | chase | stunned
    this.path = [];
    this.pathIdx = 0;
    this.pauseT = 0;
    this.idx = idx;
    this.speedCells = 1.15; // cells per second base
    this.stunT = 0;
    this.visionRange = 3.4; // cells
    this.visionAngle = 1.15; // radians half-angle
    this.repathT = 0;
    this.alarmCooldown = 0;
  }
  reset(maze) {
    this.maze = maze;
    const c = maze.wardenCells[this.idx % Math.max(1, maze.wardenCells.length)] || [0, 0];
    this.cellX = c[0]; this.cellY = c[1];
    this.px = c[0] + 0.5; this.py = c[1] + 0.5;
    this.path = []; this.pathIdx = 0; this.state = 'patrol'; this.pauseT = 0; this.stunT = 0;
  }
  currentSpeed(tideLevel, diffMul) {
    const tideBonus = 0.75 + tideLevel * 0.7; // wardens speed up at high tide
    return this.speedCells * tideBonus * diffMul;
  }
  canChase(player, tide, diffMul) {
    const dx = player.px - this.px, dy = player.py - this.py;
    const d = Math.sqrt(dx * dx + dy * dy);
    const range = this.visionRange * (diffMul ? 1 : 1);
    if (d > range) return false;
    let ang = Math.atan2(dy, dx);
    let diff = Math.abs(((ang - this.dir) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
    // Also detect very close regardless of facing
    if (d < 0.75) return true;
    if (diff > this.visionAngle) return false;
    return this.hasLOS(player);
  }
  hasLOS(player) {
    // Grid supercover sampling: step along the segment, check walls between cells
    const steps = Math.max(2, Math.ceil(Math.hypot(player.px - this.px, player.py - this.py) * 8));
    let prevCX = Math.floor(this.px), prevCY = Math.floor(this.py);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = this.px + (player.px - this.px) * t;
      const y = this.py + (player.py - this.py) * t;
      const cx = Math.floor(x), cy = Math.floor(y);
      if (cx === prevCX && cy === prevCY) continue;
      if (cx < 0 || cy < 0 || cx >= this.maze.cols || cy >= this.maze.rows) return false;
      // check wall between prev and current cell
      const dx = cx - prevCX, dy = cy - prevCY;
      if (Math.abs(dx) + Math.abs(dy) > 1) { /* diagonal step: require one open */ }
      const cell = this.maze.cells[prevCY] && this.maze.cells[prevCY][prevCX];
      if (!cell) return false;
      if (dx === 1 && cell.walls.E) return false;
      if (dx === -1 && cell.walls.W) return false;
      if (dy === 1 && cell.walls.S) return false;
      if (dy === -1 && cell.walls.N) return false;
      prevCX = cx; prevCY = cy;
    }
    return true;
  }
  newPatrolTarget(tide) {
    if (!this.maze) return;
    const passable = (x, y) => tide.isPassable(this.maze.cells[y][x].tideZone);
    for (let tries = 0; tries < 24; tries++) {
      const tx = Math.floor(Math.random() * this.maze.cols);
      const ty = Math.floor(Math.random() * this.maze.rows);
      if (!passable(tx, ty)) continue;
      const p = bfsPath(this.maze, this.maze.cols, this.maze.rows, this.cellX, this.cellY, tx, ty);
      if (p.length > 2) { this.path = p; this.pathIdx = 1; this.state = 'patrol'; return; }
    }
    this.state = 'pause'; this.pauseT = 1.2;
  }
  update(dt, player, tide, diffMul, onAlarm) {
    this.alarmCooldown = Math.max(0, this.alarmCooldown - dt);
    const speed = this.currentSpeed(tide.level, diffMul);
    if (this.state === 'stunned') {
      this.stunT -= dt;
      if (this.stunT <= 0) { this.state = 'patrol'; this.path = []; }
      return;
    }
    const sees = this.canChase(player, tide, diffMul);
    if (sees && this.state !== 'chase') {
      this.state = 'chase';
      if (this.alarmCooldown <= 0) { onAlarm && onAlarm(this); this.alarmCooldown = 3; }
    }
    if (this.state === 'chase') {
      this.repathT -= dt;
      if (this.repathT <= 0 || !this.path.length) {
        const pcx = clamp(Math.floor(player.px), 0, this.maze.cols - 1);
        const pcy = clamp(Math.floor(player.py), 0, this.maze.rows - 1);
        this.path = bfsPath(this.maze, this.maze.cols, this.maze.rows, this.cellX, this.cellY, pcx, pcy);
        this.pathIdx = 1; this.repathT = 0.35;
      }
      if (!sees && this.repathT < -1.2) { this.state = 'pause'; this.pauseT = 0.8; this.path = []; }
    }
    if (this.state === 'pause') {
      this.pauseT -= dt;
      // slow scan sweep while paused
      this.dir += dt * 0.9 * Math.sin(this.pauseT * 2.2);
      if (this.pauseT <= 0) this.newPatrolTarget(tide);
      return;
    }
    if (!this.path.length || this.pathIdx >= this.path.length) {
      if (this.state === 'chase') { this.state = 'pause'; this.pauseT = 0.6; }
      else { this.state = 'pause'; this.pauseT = 0.5 + Math.random() * 1.1; }
      return;
    }
    const target = this.path[this.pathIdx];
    const tx = target[0] + 0.5, ty = target[1] + 0.5;
    const dx = tx - this.px, dy = ty - this.py;
    const d = Math.hypot(dx, dy);
    const step = speed * dt * (this.state === 'chase' ? 1.25 : 1);
    if (d < Math.max(0.03, step)) {
      this.px = tx; this.py = ty;
      this.cellX = target[0]; this.cellY = target[1];
      this.pathIdx++;
    } else {
      this.px += (dx / d) * step;
      this.py += (dy / d) * step;
      this.cellX = Math.floor(this.px); this.cellY = Math.floor(this.py);
    }
    if (d > 0.001) {
      const want = Math.atan2(dy, dx);
      let diff = ((want - this.dir) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
      this.dir += diff * Math.min(1, dt * 6);
    }
  }
  stun(seconds = 2.2) { this.state = 'stunned'; this.stunT = seconds; }
}

export function makeWardens(maze, count) {
  const list = [];
  for (let i = 0; i < count; i++) list.push(new Warden(maze, 0, 0, i));
  list.forEach(w => w.reset(maze));
  return list;
}
