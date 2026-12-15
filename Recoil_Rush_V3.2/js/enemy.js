// Inimigo (obj_enemy): patrulha, persegue o jogador quando ele está perto, recebe dano e morre.
RR.Enemy = class {
  constructor(o) {
    const t = RR.objectTypes.enemy;
    this.type = 'enemy'; this.x = o.x; this.y = o.y; this.w = t.w; this.h = t.h;
    this.vx = 0; this.vy = 0; this.dir = 1; this.ground = false; this.chasing = false;
    this.hp = this.maxHp = 3; this.flash = 0; this.dead = false;
    this.animTimer = 0; this.animFrame = 0;
    this.solid = true;
    this.touchDamage = 1;
    this.stompable = true;
    this.stompDamage = this.maxHp;
  }
  stomped(game, player) { this.hit(this.stompDamage); }
  hit(dmg) { this.hp -= dmg; this.flash = 6; if (this.hp <= 0) { this.dead = true; RR.Sound.fx('slime'); } }
  update(game) {
    const C = RR.Collision, g = game.grid, T = g.T, p = game.player;
    const dx = p.x + p.w / 2 - (this.x + this.w / 2), dy = p.y + p.h / 2 - (this.y + this.h / 2);
    this.chasing = Math.abs(dx) < 260 && Math.abs(dy) < 90;
    if (this.chasing) this.dir = dx >= 0 ? 1 : -1;
    const noFloor = this.ground && !C.pointSolid(g, this.x + (this.dir > 0 ? this.w + 2 : -2), this.y + this.h + 2);
    if (noFloor && !this.chasing) this.dir = -this.dir;
    this.vx = noFloor && this.chasing ? 0 : this.dir * (this.chasing ? 1.6 : 0.7);
    this.vy = Math.min(this.vy + 0.5, 15);

    const blocks = !C.aabb(this, p), ox = this.x, oy = this.y, vy0 = this.vy;
    this.x += this.vx;
    if (C.hitsBox(g, this.x, this.y, this.w, this.h)) {
      this.x = this.vx > 0 ? Math.floor((this.x + this.w) / T) * T - this.w : Math.floor(this.x / T) * T + T;
      if (!this.chasing) this.dir = -this.dir;
    }
    if (blocks && C.aabb(this, p)) this.x = this.vx > 0 ? p.x - this.w : p.x + p.w;
    if (C.hitsBox(g, this.x, this.y, this.w, this.h)) this.x = ox;
    this.y += this.vy; this.ground = false;
    if (C.hitsBox(g, this.x, this.y, this.w, this.h)) {
      if (this.vy > 0) { this.y = Math.floor((this.y + this.h) / T) * T - this.h; this.ground = true; }
      else this.y = Math.floor(this.y / T) * T + T;
      this.vy = 0;
    }
    if (blocks && C.aabb(this, p)) {
      if (vy0 > 0) { this.y = p.y - this.h; this.ground = true; } else this.y = p.y + p.h;
      this.vy = 0;
    }
    if (C.hitsBox(g, this.x, this.y, this.w, this.h)) this.y = oy;
    if (this.flash > 0) this.flash--;
    if (this.vx) { if (++this.animTimer >= 10) { this.animTimer = 0; this.animFrame ^= 1; } } else this.animTimer = 0;
    if (C.touching(this, p)) p.hurt(game, this.touchDamage, this);
    if (this.y > game.level.height + 200) this.dead = true;
  }
  draw(ctx) {
    const S = RR.Enemy.SPRITES, size = RR.Enemy.SPRITE_SIZE;
    const img = this.flash ? S.flat : this.vx ? (this.animFrame ? S['walk-b'] : S['walk-a']) : S.rest;
    const cx = Math.round(this.x + this.w / 2), feetY = Math.round(this.y + this.h);
    ctx.save();
    ctx.translate(cx, feetY);
    // Inverte o sprite horizontalmente se estiver andando para a esquerda (dir < 0)
    if (this.dir > 0) ctx.scale(-1, 1);
    if (img.complete && img.naturalWidth) ctx.drawImage(img, -size / 2, -size, size, size);
    ctx.restore();
    ctx.fillStyle = '#0008'; ctx.fillRect(this.x, this.y - 6, this.w, 3);
    ctx.fillStyle = '#80ed99'; ctx.fillRect(this.x, this.y - 6, this.w * this.hp / this.maxHp, 3);
  }
};
RR.Enemy.SPRITE_SIZE = 40;
RR.Enemy.SPRITES = {};
for (const name of ['rest', 'walk-a', 'walk-b', 'flat']) {
  const img = new Image();
  img.src = 'assets/enemies/slime/' + name + '.png';
  RR.Enemy.SPRITES[name] = img;
}