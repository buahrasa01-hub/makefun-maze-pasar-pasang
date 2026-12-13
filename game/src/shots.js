// Deterministic screenshot scenes: ?shot=start|play|map|end
// Pick a solution-path point near a target cell so screenshots stage the
// hero mid-market (never clipped at an edge), facing along the route.
function stageOnPath(g, fx, fy, lo, hi) {
  const path = g.maze.solutionPath;
  const tx = g.maze.cols * fx, ty = g.maze.rows * fy;
  let best = Math.floor(path.length * lo), bd = 1e9;
  for (let i = Math.floor(path.length * lo); i < Math.floor(path.length * hi); i++) {
    const d = (path[i][0] - tx) ** 2 + (path[i][1] - ty) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  const mid = path[best], nxt = path[Math.min(best + 1, path.length - 1)];
  g.player.px = mid[0] + 0.5; g.player.py = mid[1] + 0.5;
  g.player.dir = Math.atan2(nxt[1] - mid[1], nxt[0] - mid[0]) || -0.4;
  g.trail = path.slice(0, best + 1).map(q => [q[0] + 0.5, q[1] + 0.5]);
  return best;
}
export function applyShot(g, shot, startRun) {
  if (shot === 'start') {
    startRun(2, 0, 'Brisk');
    g.selDistrict = 2; g.state = 'menu';
    g.save.stars = { 0: 3, 1: 2, 2: 1 };
    return;
  }
  if (shot === 'play') {
    startRun(0, 0, 'Brisk');
    // mid-run: boat deep in the maze, chart half inked, tide near flood
    const path = g.maze.solutionPath;
    const at = stageOnPath(g, 0.55, 0.58, 0.3, 0.78);
    // stage the warden ahead on the route, vision cone toward the hero
    if (g.wardens[0]) {
      // stage warden fully in frame, upper-right of hero (never clipped by banner)
      let wp = path[Math.max(at - 11, 0)], bd = 1e9;
      for (let i = Math.max(0, at - 16); i < Math.min(path.length, at + 16); i++) {
        const q = path[i];
        if (Math.hypot(q[0] - g.player.px, q[1] - g.player.py) < 3.2) continue;
        const d = (q[0] - g.maze.cols * 0.80) ** 2 + (q[1] - g.maze.rows * 0.34) ** 2;
        if (d < bd) { bd = d; wp = q; }
      }
      g.wardens[0].px = wp[0] + 0.5; g.wardens[0].py = wp[1] + 0.5;
      g.wardens[0].dir = Math.atan2(g.player.py - g.wardens[0].py, g.player.px - g.wardens[0].px);
      g.wardens[0].state = 'patrol';
    }
    g.chart = new Set();
    for (let y = 0; y < g.maze.rows; y++) for (let x = 0; x < g.maze.cols; x++) {
      if (x + y < (g.maze.cols + g.maze.rows) * 0.52) g.chart.add(x + ',' + y);
    }
    g.chart.add(g.maze.exit[0] + ',' + g.maze.exit[1]);
    g.chartPct = g.chart.size / (g.maze.cols * g.maze.rows);
    g.tide.level = 0.78; g.tide.phase = Math.asin(2 * 0.78 - 1);
    g.elapsed = 74; g.strokes = 231; g.pearlsGot = 9; g.tokensHeld = 1;
    g.score = 845; g.boostT = 4; g.stamina = 0.72;
    g.ghost = path;
    g.banner = 'Tide bell — flood coming! Shallow channels will fill.';
    g.bannerT = 99;
    g.ticker = 'Shallow channels flood — new routes open! Warden spotted near Spice Row…';
    g.state = 'play';
    return;
  }
  if (shot === 'map') {
    startRun(3, 1, 'Brisk');
    const path = g.maze.solutionPath;
    stageOnPath(g, 0.62, 0.55, 0.45, 0.88);
    g.chart = new Set();
    for (let y = 0; y < g.maze.rows; y++) for (let x = 0; x < g.maze.cols; x++) {
      if ((x * 7 + y * 13) % 10 < 8) g.chart.add(x + ',' + y);
    }
    g.chart.add(g.maze.exit[0] + ',' + g.maze.exit[1]);
    g.chartPct = g.chart.size / (g.maze.cols * g.maze.rows);
    g.tide.level = 0.8; g.tide.phase = Math.asin(2 * 0.8 - 1);
    g.elapsed = 118; g.strokes = 402; g.pearlsGot = 14; g.tokensHeld = 2;
    g.score = 1320; g.weather = 'clear';
    g.ticker = 'Chart 80% inked — the EXIT gate is marked. Deep flood: mudflat shortcuts open!';
    g.banner = 'DEEP FLOOD — every channel is open. Ride the current!';
    g.bannerT = 99;
    g.state = 'play';
    return;
  }
  if (shot === 'end') {
    startRun(2, 0, 'Brisk');
    const path = g.maze.solutionPath;
    g.player.px = g.maze.exit[0] + 0.5; g.player.py = g.maze.exit[1] + 0.5;
    g.trail = path.map(p => [p[0] + 0.5, p[1] + 0.5]);
    g.ghost = path;
    g.chart = new Set();
    for (let y = 0; y < g.maze.rows; y++) for (let x = 0; x < g.maze.cols; x++) g.chart.add(x + ',' + y);
    g.chartPct = 1;
    g.elapsed = 96; g.strokes = 318; g.pearlsGot = 17; g.tokensHeld = 1;
    g.hearts = 3; g.score = 2140; g.stars = 3; g.weather = 'clear';
    g.ticker = 'Batik Bend cleared under par — three stars, captain!';
    g.state = 'win';
  }
}
