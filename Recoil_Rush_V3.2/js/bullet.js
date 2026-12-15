// Projéteis: normal (equivale a obj_bala) e especial (obj_balaS).
RR.Bullet = class {
  constructor(x, y, angle, special) {
    this.x = x; this.y = y; this.angle = angle; this.special = special; this.dead = false;
    Object.assign(this, special
      ? { speed: 11, life: 70, len: 16, th: 7, color: '#ff7b00', dmg: 5 }
      : { speed: 16, life: 60, len: 9, th: 3, color: '#ffe66d', dmg: 1 });
    this.vx = Math.cos(angle) * this.speed;
    this.vy = Math.sin(angle) * this.speed;
  }
  update(game) {
    this.x += this.vx; this.y += this.vy;
    if (--this.life <= 0 || RR.Collision.pointSolid(game.grid, this.x, this.y) || this.y > game.level.height + 64) this.dead = true;
    const box = { x: this.x - 2, y: this.y - 2, w: 4, h: 4 };      // acerta qualquer entidade que tenha hit()
    for (const e of game.entities) {
      if (!this.dead && e.hit && !e.dead && RR.Collision.aabb(e, box)) { e.hit(this.dmg); this.dead = true; }
    }
  }
  draw(ctx) {
    ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.angle);
    ctx.fillStyle = this.color; ctx.fillRect(-this.len / 2, -this.th / 2, this.len, this.th);
    ctx.restore();
  }
};
