// Arma (obj_gun): segue o jogador, aponta para o mouse, dispara e aplica o recuo.
RR.Weapon = class {
  constructor(owner) {
    this.owner = owner; this.x = 0; this.y = 0; this.angle = 0; this.cd = 0; this.spCd = 0;
    // recoil = força por tiro; cd = frames entre disparos (60 fps);
    // cap = velocidade máxima que esse tiro consegue somar ao jogador (o normal só dá um empurrão; o especial não tem limite)
    this.kinds = {
      normal:  { cd: 9,  recoil: 1.8,  cap: 4.5,      spread: 0.06 },
      special: { cd: 50, recoil: 12.5, cap: Infinity, spread: 0 }
    };
  }
  update(game) {
    const o = this.owner, input = game.input;
    this.x = o.x + o.w / 2; this.y = o.y + o.h / 2 + 2;
    const m = game.camera.toWorld(input.mx, input.my);
    this.angle = Math.atan2(m.y - this.y, m.x - this.x);
    if (this.cd > 0) this.cd--;
    if (this.spCd > 0) this.spCd--;
    if (input.special && this.spCd <= 0) this.fire(game, 'special');
    else if (input.fire && this.cd <= 0) this.fire(game, 'normal');
  }
  fire(game, kind) {
    const k = this.kinds[kind], special = kind === 'special';
    const a = this.angle + (k.spread ? (Math.random() * 2 - 1) * k.spread : 0);
    const dx = Math.cos(a), dy = Math.sin(a);
    RR.Sound.fx(special ? 'pulse' : 'shot');
    game.bullets.push(new RR.Bullet(this.x + dx * 22, this.y + dy * 22, a, special));
    this.owner.applyRecoil(dx * k.recoil, dy * k.recoil, k.cap);
    if (special) { this.spCd = k.cd; this.cd = Math.max(this.cd, 12); } else this.cd = k.cd;
  }
  draw(ctx) {
    ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.angle);
    if (Math.cos(this.angle) < 0) ctx.scale(1, -1);
    ctx.fillStyle = '#8d99ae'; ctx.fillRect(2, -3, 20, 6);
    ctx.fillStyle = '#2b2d42'; ctx.fillRect(2, -3, 6, 9);
    ctx.restore();
  }
};
