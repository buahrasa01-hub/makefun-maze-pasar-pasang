// Keyboard + mouse waypoint input.
export class Input {
  constructor() {
    this.keys = new Set(); this.waypoint = null; this.clicked = null;
    window.addEventListener('keydown', e => {
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
  }
  attach(canvas, toWorld) {
    canvas.addEventListener('pointerdown', e => {
      const r = canvas.getBoundingClientRect();
      const px = (e.clientX - r.left) * (canvas.width / r.width);
      const py = (e.clientY - r.top) * (canvas.height / r.height);
      this.clicked = { px, py };
      const w = toWorld(px, py);
      if (w) this.waypoint = w;
    });
  }
  axis() {
    let x = 0, y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    const m = Math.hypot(x, y);
    return m ? { x: x / m, y: y / m } : { x: 0, y: 0 };
  }
  down(code) { return this.keys.has(code); }
  takeClick() { const c = this.clicked; this.clicked = null; return c; }
}
