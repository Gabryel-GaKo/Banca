// Objetos simples de fase: moeda (obj_big_coin), perigo (obj_player_killer) e boost (obj_boost_template).
// Todos herdam RR.Thing: caixa AABB (tamanho do tipo × scaleX/scaleY) com update/draw.
RR.ITEM_SPRITES = {};
for (const name of ['coin', 'spikes', 'boost', 'boost-out']) {
  const img = new Image();
  img.src = 'assets/items/' + name + '.png';
  RR.ITEM_SPRITES[name] = img;
}
RR.Thing = class {
  constructor(o) {
    const t = RR.objectTypes[o.type];
    this.type = o.type; this.x = o.x; this.y = o.y; this.rotation = o.rotation || 0;
    this.w = t.w * (o.scaleX || 1); this.h = t.h * (o.scaleY || 1); this.dead = false;
  }
  touching(game) { return RR.Collision.aabb(this, game.player); }
  update() {}
  draw() {}
};

RR.Coin = class extends RR.Thing {
  update(game) { if (this.touching(game)) { RR.Sound.fx('coin'); game.coins++; this.dead = true; } }
  draw(ctx) {
    const img = RR.ITEM_SPRITES.coin;
    const cx = this.x + this.w / 2, cy = this.y + this.h / 2 + Math.sin(performance.now() / 250 + this.x) * 3;
    if (img.complete && img.naturalWidth) ctx.drawImage(img, cx - this.w / 2, cy - this.h / 2, this.w, this.h);
  }
};

RR.Killer = class extends RR.Thing {
  // Perigo agora elimina o jogador instantaneamente ao encostar
  update(game) {
    if (this.touching(game)) {
      game.restart();
    }
  }
  draw(ctx) {
    const img = RR.ITEM_SPRITES.spikes;
    if (img.complete && img.naturalWidth) ctx.drawImage(img, this.x, this.y, this.w, this.h);
  }
};

// Impulso na direção da rotação: 0 = para cima, 90 = para a direita, 180 = para baixo, 270 = para a esquerda.
RR.Boost = class extends RR.Thing {
  constructor(o) { super(o); this.cd = 0; }
  update(game) {
    if (this.cd > 0) this.cd--;
    if (this.cd === 0 && this.touching(game)) {
      const a = (this.rotation - 90) * Math.PI / 180, p = game.player, cx = Math.cos(a), cy = Math.sin(a);
      if (Math.abs(cx) > 0.1) p.vx = cx * 14;
      if (Math.abs(cy) > 0.1) p.vy = cy * 14;
      p.onGround = false; p.airJumps = RR.Player.AIR_JUMPS; this.cd = 20; RR.Sound.fx('spring');
    }
  }
  draw(ctx) {
    const img = RR.ITEM_SPRITES[this.cd > 10 ? 'boost-out' : 'boost'];
    ctx.save();
    ctx.translate(this.x + this.w / 2, this.y + this.h);
    ctx.rotate(this.rotation * Math.PI / 180);
    if (img.complete && img.naturalWidth) ctx.drawImage(img, -this.w / 2, -this.h, this.w, this.h);
    ctx.restore();
  }
};
for (const state of ['exit-open','exit-closed']) {
  const image = new Image();
  image.src = 'assets/items/' + state + '.svg';
  RR.ITEM_SPRITES[state] = image;
}
RR.Exit = class extends RR.Thing {
  draw(ctx) {
    const img = RR.ITEM_SPRITES[this.open ? 'exit-open' : 'exit-closed'];
    if (img.naturalWidth) ctx.drawImage(img, this.x, this.y, this.w, this.h);
  }
};
