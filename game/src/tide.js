import { clamp, lerp } from './util.js';

// Tide oscillates 0..1 (0 = lowest ebb, 1 = full flood).
// zone0 cells: always passable water. zone1: passable when level >= 0.42.
// zone2: passable when level >= 0.72. Below thresholds they are mud (blocked).
// Cycle length depends on difficulty speed multiplier. A bell warns before a shift
// (when level crosses warning thresholds).

export class Tide {
  constructor(speedMul = 1) {
    this.level = 0.55;
    this.phase = Math.asin(2 * this.level - 1); // start mid-level, rising
    this.speedMul = speedMul;
    this.period = 90; // seconds per full cycle at 1x
    this.warnedHigh = false;
    this.warnedLow = false;
    this.events = []; // drained each frame: {type:'bell'|'shift'|'flood'|'drain', ...}
    this.time = 0;
  }
  reset() {
    this.level = 0.55;
    this.phase = Math.asin(2 * this.level - 1);
    this.time = 0;
    this.warnedHigh = false; this.warnedLow = false;
    this.events = [];
  }
  update(dt) {
    this.events = [];
    this.time += dt;
    this.phase += dt * this.speedMul * (Math.PI * 2 / this.period);
    const prev = this.level;
    this.level = clamp(0.5 + 0.5 * Math.sin(this.phase), 0, 1);
    const rising = this.level > prev;
    if (rising && this.level >= 0.66 && !this.warnedHigh) {
      this.warnedHigh = true; this.warnedLow = false;
      this.events.push({ type: 'warn', msg: '🔔 The tide bell rings — flood is coming! Shallow channels will fill.' });
    }
    if (!rising && this.level <= 0.34 && !this.warnedLow) {
      this.warnedLow = true; this.warnedHigh = false;
      this.events.push({ type: 'warn', msg: '🔔 The tide bell rings — ebb coming! High channels will drain to mud.' });
    }
    if (prev < 0.42 && this.level >= 0.42) this.events.push({ type: 'flood1', msg: '🌊 Shallow channels flood — new routes open!' });
    if (prev >= 0.42 && this.level < 0.42) this.events.push({ type: 'drain1', msg: '🟤 Shallow channels drain to mud — routes close!' });
    if (prev < 0.72 && this.level >= 0.72) this.events.push({ type: 'flood2', msg: '🌊 Deep flood! Mudflat channels are now passable!' });
    if (prev >= 0.72 && this.level < 0.72) this.events.push({ type: 'drain2', msg: '🟤 Mudflats drain — shortcut channels close!' });
    this.rising = rising;
    return this.events;
  }
  isPassable(zone) {
    if (zone === 0) return true;
    if (zone === 1) return this.level >= 0.42;
    return this.level >= 0.72;
  }
  zoneState(zone) {
    // 'water' | 'mud' | 'wet-mud' (near threshold, visual hint)
    if (zone === 0) return 'water';
    const thr = zone === 1 ? 0.42 : 0.72;
    if (this.level >= thr) return 'water';
    if (this.level >= thr - 0.12) return 'wet';
    return 'mud';
  }
  forecast(steps = 6) {
    // Returns array of future levels for the HUD strip
    const out = [];
    for (let i = 0; i < steps; i++) {
      const p = this.phase + i * (Math.PI * 2 / this.period) * 8 * this.speedMul;
      out.push(clamp(0.5 + 0.5 * Math.sin(p), 0, 1));
    }
    return out;
  }
  label() {
    if (this.level >= 0.85) return 'FULL FLOOD';
    if (this.level >= 0.72) return 'HIGH TIDE';
    if (this.level >= 0.42) return 'MID TIDE';
    if (this.level >= 0.2) return 'LOW TIDE';
    return 'EBB';
  }
  currentAt(cell) {
    // current strength scales with how flooded the zone is
    if (!this.isPassable(cell.tideZone) || cell.tideZone === 0) {
      if (cell.tideZone === 0) return { dx: 0, dy: 0 };
      return { dx: 0, dy: 0 };
    }
    const s = cell.tideZone === 1 ? 0.55 : 0.85;
    return { dx: cell.current.dx * s, dy: cell.current.dy * s };
  }
}

export { clamp, lerp };
