// Colisão AABB contra a grade de blocos (derivada dos objetos 'block' da fase).
RR.Collision = {
  // scaleX/scaleY de um bloco = quantidade de células que ele ocupa.
  buildGrid(level) {
    const T = level.grid || 32, cols = Math.ceil(level.width / T), rows = Math.ceil(level.height / T);
    const g = { T, cols, rows, cells: new Uint8Array(cols * rows) };
    for (const o of level.objects) {
      const t = RR.objectTypes[o.type];
      if (!t || !t.solid) continue;
      const c0 = Math.floor(o.x / T), r0 = Math.floor(o.y / T);
      const c1 = c0 + Math.max(1, Math.round(o.scaleX || 1)), r1 = r0 + Math.max(1, Math.round(o.scaleY || 1));
      for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++)
        if (c >= 0 && r >= 0 && c < cols && r < rows) g.cells[r * cols + c] = 1;
    }
    return g;
  },
  // Laterais e teto do mundo são sólidos; abaixo do mundo é vazio (cair = reiniciar).
  solidCell(g, c, r) { return c < 0 || c >= g.cols || r < 0 || (r < g.rows && g.cells[r * g.cols + c] === 1); },
  pointSolid(g, x, y) { return this.solidCell(g, Math.floor(x / g.T), Math.floor(y / g.T)); },
  hitsBox(g, x, y, w, h) {
    const T = g.T, c1 = Math.floor((x + w - 0.01) / T), r1 = Math.floor((y + h - 0.01) / T);
    for (let r = Math.floor(y / T); r <= r1; r++)
      for (let c = Math.floor(x / T); c <= c1; c++) if (this.solidCell(g, c, r)) return true;
    return false;
  },
  aabb(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; },
  
  // Função de contato com margem (usada pelos inimigos para detectar o jogador)
  touching(a, b, m = 1e-6) { return a.x < b.x + b.w + m && a.x + a.w + m > b.x && a.y < b.y + b.h + m && a.y + a.h + m > b.y; },

  // Sprite do bloco escolhido pelos 4 vizinhos (autotile), pra grama aparecer só nas bordas expostas.
  spriteKey(g, c, r) {
    const u = this.solidCell(g, c, r - 1), d = this.solidCell(g, c, r + 1);
    const l = this.solidCell(g, c - 1, r), rr = this.solidCell(g, c + 1, r);
    if (u && d && l && rr) return 'center';
    if (!u && d && l && rr) return 'top';
    if (u && !d && l && rr) return 'bottom';
    if (u && d && !l && rr) return 'left';
    if (u && d && l && !rr) return 'right';
    if (!u && !d && l && rr) return 'h-middle';
    if (!u && !d && !l && rr) return 'h-left';
    if (!u && !d && l && !rr) return 'h-right';
    if (!l && !rr && u && d) return 'v-middle';
    if (!l && !rr && !u && d) return 'v-top';
    if (!l && !rr && u && !d) return 'v-bottom';
    if (!u && !l && d && rr) return 'top-left';
    if (!u && !rr && d && l) return 'top-right';
    if (!d && !l && u && rr) return 'bottom-left';
    if (!d && !rr && u && l) return 'bottom-right';
    return 'full';   // bloco isolado dos 4 lados
  }
};

// Sprites de grama (16 ladrilhos) pré-carregados
RR.BLOCK_SPRITES = {};
for (const name of ['full', 'top', 'bottom', 'left', 'right', 'center', 'top-left', 'top-right',
                     'bottom-left', 'bottom-right', 'h-left', 'h-middle', 'h-right', 'v-top', 'v-middle', 'v-bottom']) {
  const img = new Image();
  img.src = 'assets/blocks/grass/' + name + '.png';
  RR.BLOCK_SPRITES[name] = img;
}