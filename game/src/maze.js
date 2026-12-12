import { rngFromInt, pick, ri, chance } from './random.js';

// Grid model: cells[y][x] = { walls:{N,E,S,W}, visited, tideZone, current }
// Walls are between cells; outer ring is solid. Shortest path computed later.

export function generateMaze(cols, rows, seed, opts = {}) {
  const rng = rngFromInt(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    const row = [];
    for (let x = 0; x < cols; x++) {
      row.push({ x, y, walls: { N: true, E: true, S: true, W: true }, visited: false });
    }
    cells.push(row);
  }
  const key = (x, y) => x + ',' + y;
  const DIRS = [
    { dx: 0, dy: -1, dir: 'N', opp: 'S' },
    { dx: 1, dy: 0, dir: 'E', opp: 'W' },
    { dx: 0, dy: 1, dir: 'S', opp: 'N' },
    { dx: -1, dy: 0, dir: 'W', opp: 'E' },
  ];
  // Recursive backtracker (iterative stack version)
  const stack = [[0, 0]];
  cells[0][0].visited = true;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = [];
    for (const d of DIRS) {
      const nx = cx + d.dx, ny = cy + d.dy;
      if (nx >= 0 && nx < cols && ny >= 0 && ny < rows && !cells[ny][nx].visited) options.push({ d, nx, ny });
    }
    if (!options.length) { stack.pop(); continue; }
    const { d, nx, ny } = pick(rng, options);
    cells[cy][cx].walls[d.dir] = false;
    cells[ny][nx].walls[d.opp] = false;
    cells[ny][nx].visited = true;
    stack.push([nx, ny]);
  }
  // Braiding: knock down extra walls to create loops (easier routes, more fun)
  const braidPct = opts.braid ?? 0.22;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!chance(rng, braidPct)) continue;
      const closed = DIRS.filter(d => cells[y][x].walls[d.dir]);
      if (!closed.length) continue;
      const d = pick(rng, closed);
      const nx = x + d.dx, ny = y + d.dy;
      if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
      cells[y][x].walls[d.dir] = false;
      cells[ny][nx].walls[d.opp] = false;
    }
  }
  // Tide zones: horizontal bands that flood/drain. zone 0 = deep (always wet),
  // zone 1 = shallow (floods at mid tide), zone 2 = mudflat (floods only at high tide)
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const band = Math.sin((y / Math.max(1, rows - 1)) * Math.PI * 1.4 + rng() * 0.6);
      let zone = 0;
      if (band > 0.82) zone = 2;
      else if (band > 0.55) zone = 1;
      cells[y][x].tideZone = zone;
      cells[y][x].current = { dx: 0, dy: 0 };
    }
  }
  // Currents: horizontal flow in flooded bands, alternating direction per row band
  for (let y = 0; y < rows; y++) {
    const dirSign = (Math.floor(y / 2) % 2 === 0) ? 1 : -1;
    for (let x = 0; x < cols; x++) {
      if (cells[y][x].tideZone > 0) cells[y][x].current = { dx: dirSign, dy: 0 };
    }
  }
  // Ensure start & exit areas are deep water
  cells[0][0].tideZone = 0; cells[0][0].current.dx = 0;
  cells[rows - 1][cols - 1].tideZone = 0; cells[rows - 1][cols - 1].current.dx = 0;

  // BFS distances from start (ignoring tide) for placement
  const dist = bfsDistances(cells, cols, rows, 0, 0);
  const farCells = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (dist[y][x] > cols + rows) farCells.push([x, y]);
  }
  const exitCell = [cols - 1, rows - 1];
  const tokenCells = [];
  const tokenTarget = opts.tokens ?? 2;
  let guard = 0;
  while (tokenCells.length < tokenTarget && farCells.length && guard++ < 500) {
    const c = pick(rng, farCells);
    if (c[0] === exitCell[0] && c[1] === exitCell[1]) continue;
    if (tokenCells.some(t => Math.abs(t[0] - c[0]) + Math.abs(t[1] - c[1]) < 3)) continue;
    tokenCells.push(c);
  }
  // Stall-gates: block some passages on the main route; each needs a brass token.
  // Place gates on edges along a BFS path start->exit, spread out.
  const path = bfsPath(cells, cols, rows, 0, 0, exitCell[0], exitCell[1]);
  const gates = [];
  const gateTarget = Math.max(1, Math.min(tokenCells.length, tokenTarget));
  if (path.length > 6) {
    const step = Math.floor(path.length / (gateTarget + 1));
    for (let i = 1; i <= gateTarget; i++) {
      const idx = Math.min(path.length - 2, i * step);
      const a = path[idx], b = path[idx + 1];
      if (!a || !b) continue;
      const dx = b[0] - a[0], dy = b[1] - a[1];
      let dir = dx === 1 ? 'E' : dx === -1 ? 'W' : dy === 1 ? 'S' : 'N';
      gates.push({ x: a[0], y: a[1], dir, open: false, id: gates.length });
      // re-close the passage visually/logically; also mirror side
      cells[a[1]][a[0]].walls[dir] = true;
      const opp = dir === 'N' ? 'S' : dir === 'S' ? 'N' : dir === 'E' ? 'W' : 'E';
      cells[b[1]][b[0]].walls[opp] = true;
    }
  }
  // Shrines (respawn points) at ~1/3 and 2/3 along path
  const shrines = [];
  if (path.length > 8) {
    shrines.push(path[Math.floor(path.length * 0.33)]);
    shrines.push(path[Math.floor(path.length * 0.66)]);
  }
  // Props: pearls, chilies, anchors on reachable-ish cells
  const pearls = [], chilies = [], anchors = [];
  const pearlTarget = Math.round(cols * rows * 0.09);
  const used = new Set(tokenCells.map(c => key(c[0], c[1])));
  used.add(key(0, 0)); used.add(key(exitCell[0], exitCell[1]));
  shrines.forEach(s => used.add(key(s[0], s[1])));
  guard = 0;
  while (pearls.length < pearlTarget && guard++ < 2000) {
    const x = ri(rng, 0, cols - 1), y = ri(rng, 0, rows - 1);
    if (used.has(key(x, y))) continue;
    used.add(key(x, y));
    pearls.push({ x, y, taken: false, bob: rng() * 6.28 });
  }
  guard = 0;
  while (chilies.length < Math.max(2, Math.round(cols / 4)) && guard++ < 1000) {
    const x = ri(rng, 0, cols - 1), y = ri(rng, 0, rows - 1);
    if (used.has(key(x, y))) continue;
    used.add(key(x, y));
    chilies.push({ x, y, taken: false });
  }
  guard = 0;
  while (anchors.length < 2 && guard++ < 1000) {
    const x = ri(rng, 0, cols - 1), y = ri(rng, 0, rows - 1);
    if (used.has(key(x, y))) continue;
    used.add(key(x, y));
    anchors.push({ x, y, taken: false });
  }
  // Warden spawn cells: mid-distance cells
  const wardenCells = [];
  const wardenTarget = opts.wardens ?? 1;
  guard = 0;
  while (wardenCells.length < wardenTarget && guard++ < 1000) {
    const c = pick(rng, farCells.length ? farCells : cells.flat().map(c => [c.x, c.y]));
    if ((c[0] === 0 && c[1] === 0) || (c[0] === exitCell[0] && c[1] === exitCell[1])) continue;
    if (wardenCells.some(w => Math.abs(w[0] - c[0]) + Math.abs(w[1] - c[1]) < 4)) continue;
    wardenCells.push(c);
  }
  return { cols, rows, cells, exit: exitCell, tokens: tokenCells.map(([x, y], i) => ({ x, y, id: i, taken: false })),
    gates, pearls, chilies, anchors, shrines, wardenCells, solutionPath: path, seed };
}

export function neighbors(maze, x, y, passableZone) {
  const out = [];
  const cells = Array.isArray(maze) ? maze : maze.cells;
  const cols = Array.isArray(maze) ? cells[0].length : maze.cols;
  const rows = Array.isArray(maze) ? cells.length : maze.rows;
  const c = cells[y][x];
  const dirs = [
    { dx: 0, dy: -1, dir: 'N' }, { dx: 1, dy: 0, dir: 'E' },
    { dx: 0, dy: 1, dir: 'S' }, { dx: -1, dy: 0, dir: 'W' },
  ];
  for (const d of dirs) {
    if (c.walls[d.dir]) continue;
    const nx = x + d.dx, ny = y + d.dy;
    if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
    if (passableZone && !passableZone(nx, ny)) continue;
    out.push([nx, ny]);
  }
  return out;
}

export function bfsPath(maze, cols, rows, sx, sy, tx, ty) {
  const prev = new Map();
  const q = [[sx, sy]];
  prev.set(sx + ',' + sy, null);
  while (q.length) {
    const [x, y] = q.shift();
    if (x === tx && y === ty) break;
    for (const [nx, ny] of neighbors(maze, x, y)) {
      const k = nx + ',' + ny;
      if (!prev.has(k)) { prev.set(k, [x, y]); q.push([nx, ny]); }
    }
  }
  if (!prev.has(tx + ',' + ty)) return [];
  const path = [];
  let cur = [tx, ty];
  while (cur) { path.push(cur); cur = prev.get(cur[0] + ',' + cur[1]); }
  return path.reverse();
}

export function bfsDistances(maze, cols, rows, sx, sy) {
  const dist = Array.from({ length: rows }, () => Array(cols).fill(Infinity));
  const q = [[sx, sy]];
  dist[sy][sx] = 0;
  while (q.length) {
    const [x, y] = q.shift();
    for (const [nx, ny] of neighbors(maze, x, y)) {
      if (dist[ny][nx] === Infinity) { dist[ny][nx] = dist[y][x] + 1; q.push([nx, ny]); }
    }
  }
  return dist;
}
