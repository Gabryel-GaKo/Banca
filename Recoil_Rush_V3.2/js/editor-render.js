// Desenho do editor: mundo -> tela com câmera + zoom (setTransform). Desenha grade, objetos e seleção.
RR.EditorRender = {
  draw(ed) {
    const ctx = ed.ctx, c = ed.canvas, z = ed.zoom, d = ed.data, T = d.grid;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0f0e17'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.setTransform(z, 0, 0, z, -ed.camX * z, -ed.camY * z);
    ctx.fillStyle = '#1d1b2e'; ctx.fillRect(0, 0, d.width, d.height);
    const x0 = Math.max(0, ed.camX), y0 = Math.max(0, ed.camY);
    const x1 = Math.min(d.width, ed.camX + c.width / z), y1 = Math.min(d.height, ed.camY + c.height / z);
    if (T * z >= 8) {                                     // grade só quando legível
      ctx.strokeStyle = '#ffffff14'; ctx.lineWidth = 1 / z; ctx.beginPath();
      for (let x = Math.ceil(x0 / T) * T; x <= x1; x += T) { ctx.moveTo(x, y0); ctx.lineTo(x, y1); }
      for (let y = Math.ceil(y0 / T) * T; y <= y1; y += T) { ctx.moveTo(x0, y); ctx.lineTo(x1, y); }
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 2 / z; ctx.strokeRect(0, 0, d.width, d.height);
    const g = RR.Collision.buildGrid(d);
    // Terreno primeiro, depois objetos e personagem. O contorno fica por cima.
    const visible = [];
    for (const o of d.objects) {
      const b = ed.box(o);
      if (b.x > x1 + 48 || b.y > y1 + 48 || b.x+b.w < x0-48 || b.y+b.h < y0-48) continue;
      if (o.type !== 'block') { visible.push(o); continue; }
      const col = Math.floor(b.x/T), row = Math.floor(b.y/T);
      const endX = Math.min(Math.round(b.w/T), Math.ceil((x1-b.x)/T));
      const endY = Math.min(Math.round(b.h/T), Math.ceil((y1-b.y)/T));
      for (let j = Math.max(0, Math.floor((y0-b.y)/T)); j < endY; j++) {
        for (let i = Math.max(0, Math.floor((x0-b.x)/T)); i < endX; i++) {
          const key = RR.Collision.spriteKey(g, col+i, row+j);
          this.paint(ctx, RR.BLOCK_SPRITES[key], b.x+i*T, b.y+j*T, T, T, o.type);
        }
      }
    }
    for (const o of visible) if (o.type !== 'player') this.drawObject(ctx, o, ed.box(o));
    for (const o of visible) if (o.type === 'player') this.drawObject(ctx, o, ed.box(o));
    if (ed.hover && !ed.drag && !ed.pan && !ed.stroke && (ed.tool || ed.eraser)) {
      const p = ed.world(ed.hover), hit = ed.pick(p);
      let candidate = hit, invalid = ed.eraser;
      if (!ed.eraser) {
        const t = RR.objectTypes[ed.tool];
        const x = ed.brush ? Math.floor(p.x/T)*T : p.x-t.w/2;
        const y = ed.brush ? Math.floor(p.y/T)*T : p.y-t.h/2;
        candidate = ed.position(RR.Level.obj(ed.tool,0,0), x,y, !ed.brush && ed.hover.altKey);
        const box = ed.collisionBox(candidate,d);
        invalid = !!(!ed.brush && hit) || d.objects.some(o =>
          !(t.unique && o.type===ed.tool) && RR.Collision.aabb(box,ed.collisionBox(o,d)));
      }
      if (candidate) {
        const box = ed.box(candidate);
        ctx.save();
        ctx.globalAlpha=.56;
        if (!ed.eraser) this.drawObject(ctx,candidate,box);
        ctx.globalAlpha=1;
        ctx.strokeStyle=invalid?'#ff5369':'#60ffd0'; ctx.lineWidth=2/z;
        ctx.setLineDash([5/z,3/z]); ctx.strokeRect(box.x,box.y,box.w,box.h);
        ctx.restore();
      }
    }
    if (ed.blocked) {
      const b = ed.blocked;
      ctx.fillStyle = 'rgba(255,35,63,0.45)';
      ctx.fillRect(b.x,b.y,b.w,b.h);
      ctx.strokeStyle = '#ff365c'; ctx.lineWidth = 3/z;
      ctx.strokeRect(b.x,b.y,b.w,b.h);
    }
    if (ed.sel) {
      const b = ed.box(ed.sel);
      ctx.save();
      ctx.translate(b.x+b.w/2, b.y+b.h);
      if (RR.objectTypes[ed.sel.type]?.rot) ctx.rotate((ed.sel.rotation || 0)*Math.PI/180);
      ctx.strokeStyle = '#101020'; ctx.lineWidth = 4/z;
      ctx.strokeRect(-b.w/2, -b.h, b.w, b.h);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2/z;
      ctx.strokeRect(-b.w/2, -b.h, b.w, b.h);
      ctx.restore();
    }
  },
  sprite(type) {
    switch (type) {
      case 'player': return RR.Player.SPRITES.idle;
      case 'block': return RR.BLOCK_SPRITES.full;
      case 'enemy': return RR.Enemy.SPRITES.rest;
      case 'coin': return RR.ITEM_SPRITES.coin;
      case 'killer': return RR.ITEM_SPRITES.spikes;
      case 'exit': return RR.ITEM_SPRITES['exit-open'];
      case 'boost': return RR.ITEM_SPRITES.boost;
    }
  },
  paint(ctx, img, x, y, w, h, type) {
    if (img?.naturalWidth) ctx.drawImage(img, x, y, w, h);
    else {
      ctx.fillStyle = RR.objectTypes[type]?.color || '#f0f';
      ctx.fillRect(x, y, w, h);
    }
  },
  drawObject(ctx, o, b) {
    const size = o.type === 'player' ? RR.Player.SPRITE_SIZE :
                 o.type === 'enemy' ? RR.Enemy.SPRITE_SIZE : 0;
    const w = size || b.w, h = size || b.h;
    ctx.save();
    ctx.translate(b.x+b.w/2, b.y+b.h);
    if (RR.objectTypes[o.type]?.rot) ctx.rotate((o.rotation || 0)*Math.PI/180);
    this.paint(ctx, this.sprite(o.type), -w/2, -h, w, h, o.type);
    ctx.restore();
  }
};
