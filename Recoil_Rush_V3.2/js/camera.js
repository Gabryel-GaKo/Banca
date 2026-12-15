// Câmera 2D: o mundo tem coordenadas próprias; a câmera só escolhe o trecho visível.
// O editor vai reutilizar toScreen/toWorld (com zoom).
RR.Camera = class {
  constructor(zoom) { this.x = 0; this.y = 0; this.zoom = zoom || 2; this.w = 1; this.h = 1; }
  resize(pw, ph) { this.w = pw / this.zoom; this.h = ph / this.zoom; }
  follow(cx, cy, world, snap) {
    const k = snap ? 1 : 0.1;
    this.x += (cx - this.w / 2 - this.x) * k;
    this.y += (cy - this.h / 2 - this.y) * k;
    const clamp = (v, size, view) => size <= view ? (size - view) / 2 : Math.max(0, Math.min(size - view, v));
    this.x = clamp(this.x, world.width, this.w);
    this.y = clamp(this.y, world.height, this.h);
  }
  toScreen(x, y) { return { x: (x - this.x) * this.zoom, y: (y - this.y) * this.zoom }; }
  toWorld(sx, sy) { return { x: sx / this.zoom + this.x, y: sy / this.zoom + this.y }; }
  apply(ctx) { ctx.setTransform(this.zoom, 0, 0, this.zoom, -Math.round(this.x * this.zoom), -Math.round(this.y * this.zoom)); }
};
