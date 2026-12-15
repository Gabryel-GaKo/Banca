// Jogador (obj_player): física simples + recuo da arma como fonte principal de movimento.
RR.Player = class {
  constructor(o) {
    const t = RR.objectTypes.player;
    this.type = 'player'; this.w = t.w; this.h = t.h; this.startX = o.x; this.startY = o.y;
    this.gun = new RR.Weapon(this);
    this.reset();
  }
  reset() {
    this.x = this.startX; this.y = this.startY; this.vx = 0; this.vy = 0; this.onGround = false; this.face = 1;
    this.airJumps = RR.Player.AIR_JUMPS;
    this.walking = false; this.animTimer = 0; this.animFrame = 0;
    this.hp = RR.Player.MAX_HP; this.inv = 0; this.hurtAnim = 0;
    this.stompGrace = 0; this.stompTarget = null;
  }
  hurt(game, dmg, src) {
    if (this.inv > 0 || (this.stompGrace > 0 && src === this.stompTarget)) return;
    RR.Sound.fx("hurt");
    this.hp = Math.max(0, this.hp - dmg);
    if (this.hp === 0) { game.restart(); return; }
    this.inv = RR.Player.INVULN; this.hurtAnim = RR.Player.HURT_ANIM;
    this.vx = (this.x + this.w / 2 >= src.x + src.w / 2 ? 1 : -1) * RR.Player.KNOCK_X;
    this.vy = -RR.Player.KNOCK_Y; this.onGround = false;
  }
  applyRecoil(fx, fy, cap = Infinity) {
    const push = (v, dv) => {
      const n = v + dv;
      return Math.abs(n) > cap && Math.abs(n) > Math.abs(v) ? Math.sign(n) * Math.max(cap, Math.abs(v)) : n;
    };
    this.vx = push(this.vx, -fx);
    this.vy = push(this.vy, -fy);
  }
  update(game) {
    const P = RR.Player, C = RR.Collision, g = game.grid, T = g.T, input = game.input;
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0), max = P.WALK * (input.run ? 1.6 : 1);
    this.gun.update(game);
    this.face = Math.cos(this.gun.angle) >= 0 ? 1 : -1;
    if (this.inv > 0) this.inv--;
    if (this.hurtAnim > 0) this.hurtAnim--;
    if (this.stompGrace > 0) this.stompGrace--;

    this.walking = this.onGround && !!dir;
    if (this.walking) { if (++this.animTimer >= 8) { this.animTimer = 0; this.animFrame ^= 1; } }
    else this.animTimer = 0;

    if (input.jumpPress && (this.onGround || this.airJumps > 0)) RR.Sound.fx('jump');
    const jp = input.jumpPress; input.jumpPress = 0;
    if (this.onGround) {
      this.airJumps = P.AIR_JUMPS;
      this.vx += (dir * max - this.vx) * 0.22;
      if (jp) this.vy = -P.JUMP;
    } else {
      if (dir && dir * this.vx < max) this.vx += dir * P.AIR;
      this.vx *= 0.992;
      if (jp && this.airJumps > 0) { this.airJumps--; this.vy = Math.min(this.vy, -P.JUMP); }
    }
    this.vy = Math.min(this.vy + P.GRAV, P.MAXFALL);

    const bodies = game.entities.filter(e => e.solid && !e.dead && !C.aabb(this, e));
    const hitBody = () => bodies.some(e => C.aabb(this, e));
    const ox = this.x, oy = this.y, vx0 = this.vx, vy0 = this.vy;

    this.x += this.vx;
    if (C.hitsBox(g, this.x, this.y, this.w, this.h)) {
      this.x = this.vx > 0 ? Math.floor((this.x + this.w) / T) * T - this.w : Math.floor(this.x / T) * T + T;
      this.vx = 0;
    }
    for (const e of bodies) if (C.aabb(this, e)) { this.x = vx0 > 0 ? e.x - this.w : e.x + e.w; this.vx = 0; }
    if (C.hitsBox(g, this.x, this.y, this.w, this.h) || hitBody()) { this.x = ox; this.vx = 0; }

    this.y += this.vy; this.onGround = false;
    if (C.hitsBox(g, this.x, this.y, this.w, this.h)) {
      if (this.vy > 0) { this.y = Math.floor((this.y + this.h) / T) * T - this.h; this.onGround = true; }
      else this.y = Math.floor(this.y / T) * T + T;
      this.vy = 0;
    }
    const lands = e => vy0 > 0 && oy + this.h <= e.y + 1e-6 && this.y + this.h >= e.y - 1e-6 &&
                       this.x < e.x + e.w && this.x + this.w > e.x;
    for (const e of bodies) if (C.aabb(this, e) || lands(e)) {
      if (vy0 > 0) {
        this.y = e.y - this.h; this.onGround = true;
        if (e.stompable) {
          e.stomped(game, this);
          this.vy = -P.STOMP_BOUNCE; this.onGround = false;
          this.stompTarget = e; this.stompGrace = P.STOMP_GRACE;
          continue;
        }
      } else this.y = e.y + e.h;
      this.vy = 0;
    }
    if (C.hitsBox(g, this.x, this.y, this.w, this.h) || hitBody()) { this.y = oy; this.vy = 0; }
    if (this.y > game.level.height + 200) game.restart();
  }
  draw(ctx) {
    if (this.inv > 0 && Math.floor(this.inv / 4) % 2 === 1) return;
    const S = RR.Player.SPRITES, size = RR.Player.SPRITE_SIZE;
    const img = this.hurtAnim > 0 ? S.hit : !this.onGround ? S.jump
              : this.walking ? (this.animFrame ? S['walk-b'] : S['walk-a']) : S.idle;
    const cx = Math.round(this.x + this.w / 2), feetY = Math.round(this.y + this.h);
    ctx.save();
    ctx.translate(cx, feetY);
    if (this.face < 0) ctx.scale(-1, 1);
    if (img && img.complete && img.naturalWidth) ctx.drawImage(img, -size / 2, -size, size, size);
    ctx.restore();
    this.gun.draw(ctx);
  }
};
RR.Player.WALK = 2.6; RR.Player.JUMP = 8.5; RR.Player.GRAV = 0.5; RR.Player.AIR = 0.22; RR.Player.MAXFALL = 15;
RR.Player.AIR_JUMPS = 1;
RR.Player.MAX_HP = 6; // 3 corações (6 pontos de vida, onde cada coração vale 2)
RR.Player.INVULN = 90;
RR.Player.HURT_ANIM = 20;
RR.Player.KNOCK_X = 5; RR.Player.KNOCK_Y = 5;
RR.Player.STOMP_BOUNCE = 7;
RR.Player.STOMP_GRACE = 10;

RR.Player.SPRITE_SIZE = 48;
RR.Player.SPRITES = {};
for (const name of ['idle', 'walk-a', 'walk-b', 'jump', 'duck', 'climb-a', 'climb-b', 'hit', 'front']) {
  const img = new Image();
  img.src = 'assets/player/' + name + '.png';
  RR.Player.SPRITES[name] = img;
}