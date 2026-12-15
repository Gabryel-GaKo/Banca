// Construtor de fases: só edita o LevelData (o mesmo formato que o jogo lê). O desenho fica em editor-render.js.
RR.Editor = class {
  constructor() {
    this.$ = id => document.getElementById(id);
    this.canvas = this.$('editor'); this.ctx = this.canvas.getContext('2d');
    this.zoom = 0.5; this.camX = 0; this.camY = 0; this.active = false; this.onTest = null; this.timer = 0;
    this.tool = null; this.sel = null; this.clip = null; this.drag = null; this.pan = null; this.space = false;
    this.id = null; this.data = RR.Level.create('Nova Fase');
    this.$('lvName').value = this.data.name;
    this.brush = false; this.stroke = null;
    this.resetHistory(); this.eraser = false;
    this._palette(); this._bind(); this.select(null);
  }
  start() { const loop = () => { requestAnimationFrame(loop); if (this.active) RR.EditorRender.draw(this); }; loop(); }
  resize() { const p = this.canvas.parentElement; this.canvas.width = p.clientWidth || 1; this.canvas.height = p.clientHeight || 1; }
  msg(t) { const el = this.$('edMsg'); el.textContent = t; clearTimeout(this.timer); this.timer = setTimeout(() => { el.textContent = ''; }, 3500); }

  resetHistory() {
    this.past = []; this.future = []; this.action = null; this.hover = null;
    this.updateHistory();
  }
  updateHistory() {
    this.$('undo').disabled = !this.past.length;
    this.$('redo').disabled = !this.future.length;
  }
  remember() {
    // Um arraste inteiro ocupa uma única entrada, mesmo num traço longo.
    if (this.action?.saved) return;
    if (this.action) this.action.saved = true;
    this.past.push(JSON.stringify(this.data));
    if (this.past.length > 50) this.past.shift();
    this.future.length = 0;
    this.updateHistory();
  }
  history(redo) {
    const src = redo ? this.future : this.past, dst = redo ? this.past : this.future;
    if (!src.length) return;
    this.action = this.stroke = this.drag = this.pan = this.blocked = null;
    dst.push(JSON.stringify(this.data));
    Object.assign(this.data, {objective:undefined}, JSON.parse(src.pop()));
    this.$('objective').value = this.data.objective || 'coin';
    this.$('lvName').value = this.data.name;
    this.select(null); this.updateHistory();
    this.msg(redo ? 'Alteração refeita' : 'Alteração desfeita');
  }
  setEraser(on) {
    if (on) { this.setTool(null); this.select(null); }
    this.eraser = on;
    this.$('erase').classList.toggle('on', on);
    this.$('erase').setAttribute('aria-pressed', String(on));
    this.canvas.style.cursor = on ? 'cell' : this.tool ? 'crosshair' : 'default';
  }
  eraseAt(p) {
    const from = this.stroke.last || p;
    const steps = Math.max(1,Math.ceil(Math.hypot(p.x-from.x,p.y-from.y)/5));
    for (let i=1;i<=steps;i++) {
      const hit = this.pick({x:from.x+(p.x-from.x)*i/steps,y:from.y+(p.y-from.y)*i/steps});
      if (hit) this.remove(hit);
    }
    this.stroke.last = p;
  }
  open(data, id) {
    this.resetHistory(); this.setTool(null); this.pan = null;
    this.stroke = null; this.blocked = null; this.drag = null;
    this.data = JSON.parse(JSON.stringify(data)); this.id = id || null; this.select(null);
    this.$('lvName').value = this.data.name || '';
    this.$('objective').value = this.data.objective || 'coin';
    this.goalHint();
    const p = this.data.objects.find(o => o.type === 'player');
    this.focus(p ? p.x : 0, p ? p.y : this.data.height);
  }
  focus(x, y) { this.camX = x - this.canvas.width / this.zoom / 2; this.camY = y - this.canvas.height / this.zoom / 2; }
  zoomBy(f, sx, sy) {                                     // zoom mantendo o ponto (sx, sy) da tela parado
    sx = sx ?? this.canvas.width / 2; sy = sy ?? this.canvas.height / 2;
    const wx = sx / this.zoom + this.camX, wy = sy / this.zoom + this.camY;
    this.zoom = Math.max(0.1, Math.min(4, this.zoom * f));
    this.camX = wx - sx / this.zoom; this.camY = wy - sy / this.zoom;
  }
  world(e) { const r = this.canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / this.zoom + this.camX, y: (e.clientY - r.top) / this.zoom + this.camY }; }

  // Caixa do objeto no mundo. Escala só vale para tipos com `scale` no registro (igual ao jogo).
  box(o) {
    const t = RR.objectTypes[o.type] || { w: 32, h: 32 };
    return { x: o.x, y: o.y, w: t.w * (t.scale ? o.scaleX || 1 : 1), h: t.h * (t.scale ? o.scaleY || 1 : 1) };
  }
  pick(p) {
    const os = this.data.objects;
    for (let i = os.length - 1; i >= 0; i--) {
      const o = os[i], b = this.box(o);
      // Desfaz a rotação em torno da base para testar o clique no sprite.
      const angle = RR.objectTypes[o.type]?.rot ? (o.rotation || 0)*Math.PI/180 : 0;
      const dx = p.x - b.x - b.w/2, dy = p.y - b.y - b.h;
      const x = dx*Math.cos(angle) + dy*Math.sin(angle);
      const y = dy*Math.cos(angle) - dx*Math.sin(angle);
      if (x >= -b.w/2 && x < b.w/2 && y >= -b.h && y < 0) return o;
    }
    return null;
  }
  collisionBox(o, data) {
    const b = this.box(o);
    if (o.type === 'block') {
      const t = data.grid;
      b.x = Math.floor(o.x/t)*t;
      b.y = Math.floor(o.y/t)*t;
      b.w = Math.max(1, Math.round(o.scaleX || 1))*t;
      b.h = Math.max(1, Math.round(o.scaleY || 1))*t;
    }
    return b;
  }
  reject(b, message) {
    this.blocked = b;
    this.msg(message);
    clearTimeout(this.blockTimer);
    this.blockTimer = setTimeout(() => { this.blocked = null; }, 950);
    return false;
  }
  allowed(candidate, ignored) {
    const b = this.collisionBox(candidate, this.data);
    if (b.x < 0 || b.y < 0 || b.x+b.w > this.data.width || b.y+b.h > this.data.height)
      return this.reject(b, 'Fora dos limites da fase.');
    for (const other of this.data.objects) {
      if (other !== ignored && RR.Collision.aabb(b, this.collisionBox(other, this.data)))
        return this.reject(b, 'Espaço ocupado (' + RR.objectTypes[other.type].label + ').');
    }
    if (this.blocked) { this.blocked = null; this.msg(''); }
    return true;
  }
  validLayout(data) {
    const boxes = [];
    for (const o of data.objects) {
      if (!o || !Object.hasOwn(RR.objectTypes, o.type) ||
          !Number.isFinite(o.x) || !Number.isFinite(o.y) ||
          ![o.scaleX ?? 1, o.scaleY ?? 1].every(v => Number.isFinite(v) && v > 0)) {
        this.msg('Objeto inválido na fase.'); return false;
      }
      const b = this.collisionBox(o, data);
      if (boxes.some(prev => RR.Collision.aabb(b, prev))) {
        this.msg('Sobreposição em X ' + b.x + ', Y ' + b.y + '.'); return false;
      }
      boxes.push(b);
    }
    return true;
  }
  position(o, x, y, free) {
    const b = this.box(o), d = this.data;
    const snap = v => free && o.type !== 'block' ? Math.round(v) : Math.round(v/d.grid)*d.grid;
    return {...o, x: Math.max(0, Math.min(d.width-b.w, snap(x))),
                  y: Math.max(0, Math.min(d.height-b.h, snap(y)))};
  }
  moveTo(o, x, y, free) {
    const next = this.position(o, x, y, free);
    if (!this.allowed(next, o)) return false;
    if (o.x !== next.x || o.y !== next.y) this.remember();
    Object.assign(o, next);
    this.refreshProps();
    return true;
  }
  add(type, x, y, free = false, source = {}) {
    const os = this.data.objects;
    const old = RR.objectTypes[type].unique ? os.find(o => o.type === type) : null;
    const o = this.position({...RR.Level.obj(type,x,y), ...source}, x, y, free);
    if (!this.allowed(o, old)) return null;
    this.remember();
    if (old) os.splice(os.indexOf(old), 1);
    if (type === 'exit') this.data.objective = this.$('objective').value;
    os.push(o); this.select(o); return o;
  }
  remove(o) {
    const i = this.data.objects.indexOf(o);
    if (i >= 0) { this.remember(); this.data.objects.splice(i, 1); }
    if (this.sel === o) this.select(null); else this.goalHint();
  }
  goalHint() {
    const legacy = !this.data.objective && !this.data.objects.some(o=>o.type==='exit');
    this.$('goalHint').textContent = legacy ? 'Fase antiga. Adicione uma saída para ativar o objetivo.' :
      RR.Level.missing(this.data) || 'Cumpra o objetivo e entre na saída.';
  }
  select(o) { this.sel = o; this.refreshProps(); this.goalHint(); }
  setTool(t) {
    if (this.eraser) this.setEraser(false);
    this.stroke = null;
    if (!t || RR.objectTypes[t].unique) this.setBrush(false);
    this.tool = t;
    for (const b of this.$('palette').children) b.classList.toggle('on', b.dataset.type === t);
    this.canvas.style.cursor = t ? 'crosshair' : 'default';
  }
  setBrush(on) {
    this.stroke = this.drag = null;
    if (on && (!this.tool || RR.objectTypes[this.tool].unique)) this.setTool('block');
    this.brush = on;
    const b = this.$('brush');
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
    b.textContent = on ? 'Pincel ativo (B)' : 'Pincel (B)';
    this.$('brushTip').hidden = !on;
  }
  paintAt(point) {
    const t = this.data.grid, stroke = this.stroke;
    const x = Math.floor(point.x/t), y = Math.floor(point.y/t);
    const ax = stroke.x ?? x, ay = stroke.y ?? y;
    stroke.x = x; stroke.y = y;
    // Preenche também as células entre eventos distantes do mouse.
    const steps = Math.max(1, Math.abs(x-ax), Math.abs(y-ay));
    for (let i=1; i<=steps; i++) {
      const px = Math.round(ax+(x-ax)*i/steps)*t;
      const py = Math.round(ay+(y-ay)*i/steps)*t;
      const key = px + ',' + py;
      if (px<0 || py<0 || px+t>this.data.width || py+t>this.data.height || stroke.seen.has(key)) continue;
      stroke.seen.add(key);
      this.add(this.tool, px, py);
    }
  }
  refreshProps() {
    const o = this.sel, t = o && RR.objectTypes[o.type];
    this.$('pObj').textContent = o ? 'Objeto: ' + (t ? t.gm : o.type) : 'Nenhum objeto selecionado';
    const f = { pX: ['x', true], pY: ['y', true], pR: ['rotation', t && t.rot], pSX: ['scaleX', t && t.scale], pSY: ['scaleY', t && t.scale] };
    for (const id in f) { const el = this.$(id); el.disabled = !o || !f[id][1]; el.value = o ? o[f[id][0]] : ''; }
  }

  _palette() {                                            // a barra lateral nasce do registro central de objetos
    for (const [type, t] of Object.entries(RR.objectTypes)) {
      const b = document.createElement('button');
      b.textContent = t.label; b.dataset.type = type; const sprite = RR.EditorRender.sprite(type);
      if (sprite) {
        const icon = sprite.cloneNode();
        icon.alt = ''; icon.draggable = false;
        b.prepend(icon);
      }
      b.onclick = () => this.setTool(!this.brush && this.tool === type ? null : type);
      this.$('palette').appendChild(b);
    }
  }
  _bind() {
    const $ = this.$, c = this.canvas;
    $('undo').onclick = () => this.history(false);
    $('redo').onclick = () => this.history(true);
    $('erase').onclick = () => this.setEraser(!this.eraser);
    c.addEventListener('mousemove', e => { this.hover = e; });
    $('brush').onclick = () => this.setBrush(!this.brush);
    const stop = () => { this.action = null; this.stroke = this.drag = this.pan = null; };
    addEventListener('blur', () => { stop(); this.space = false; });
    c.addEventListener('mouseleave', () => { this.hover = this.stroke = null; });
    c.addEventListener('contextmenu', e => e.preventDefault());
    c.addEventListener('mousedown', e => {
      const p = this.world(e);
      if (e.button === 1 || (e.button === 0 && this.space)) {
        this.pan = { sx: e.clientX, sy: e.clientY, cx: this.camX, cy: this.camY }; e.preventDefault(); return;
      }
      this.action = {};
      if (e.button === 2 || (e.button === 0 && this.eraser)) {
        this.stroke = {erase:true, mask:e.button===2 ? 2 : 1};
        this.eraseAt(p); return;
      }
      if (this.brush && e.button === 0) {
        this.stroke = {seen: new Set()};
        this.paintAt(p);
        return;
      }
      const hit = this.pick(p);

      if (e.button !== 0) return;
      if (hit) { this.select(hit); this.drag = { dx: p.x - hit.x, dy: p.y - hit.y }; }
      else if (this.tool) {
        const t = RR.objectTypes[this.tool];
        this.add(this.tool, p.x - t.w / 2, p.y - t.h / 2, e.altKey);
      } else this.select(null);
    });
    addEventListener('mousemove', e => {
      if (this.stroke) {
        if (!this.active || !(e.buttons & (this.stroke.mask || 1))) { stop(); return; }
        if (this.stroke.erase) this.eraseAt(this.world(e)); else this.paintAt(this.world(e));
        return;
      }
      if (this.pan) { this.camX = this.pan.cx - (e.clientX - this.pan.sx) / this.zoom; this.camY = this.pan.cy - (e.clientY - this.pan.sy) / this.zoom; }
      else if (this.drag && this.sel) { const p = this.world(e); this.moveTo(this.sel, p.x - this.drag.dx, p.y - this.drag.dy, e.altKey); }
    });
    addEventListener('mouseup', stop);
    c.addEventListener('wheel', e => {
      this.stroke = null; e.preventDefault(); const r = c.getBoundingClientRect();
      this.zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
    addEventListener('resize', () => { if (this.active) this.resize(); });

    addEventListener('keydown', e => {
      if (!this.active || ['INPUT','SELECT'].includes(e.target.tagName)) return;
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && ['KeyZ','KeyY'].includes(e.code)) {
        e.preventDefault(); this.history(e.code === 'KeyY' || e.shiftKey); return;
      }
      if (!ctrl && e.code==='KeyE' && !e.repeat) { this.setEraser(!this.eraser); return; }
      if (e.code === 'KeyB' && !ctrl && !e.repeat) { this.setBrush(!this.brush); e.preventDefault(); }
      else if (e.code === 'Space') { this.space = true; e.preventDefault(); }
      else if (e.code === 'Delete' || e.code === 'Backspace') { if (this.sel) this.remove(this.sel); e.preventDefault(); }
      else if (e.code === 'Escape') { this.select(null); this.setTool(null); }
      else if (ctrl && e.code === 'KeyC' && this.sel) this.clip = JSON.parse(JSON.stringify(this.sel));
      else if (ctrl && e.code === 'KeyV' && this.clip) {
        const k = this.clip;
        const o = this.add(k.type, k.x + this.data.grid, k.y + this.data.grid, true, k);
        if (o) this.clip = {...o}; e.preventDefault();
      }
    });
    addEventListener('keyup', e => { if (e.code === 'Space') this.space = false; });

    for (const [id, key] of [['pX', 'x'], ['pY', 'y'], ['pR', 'rotation'], ['pSX', 'scaleX'], ['pSY', 'scaleY']]) {
      $(id).addEventListener('change', e => {
        const o = this.sel, t = o && RR.objectTypes[o.type], v = parseFloat(e.target.value);
        if (!o || !Number.isFinite(v)) return this.refreshProps();
        const next = {...o};
        next[key] = key.startsWith('scale') ? (t.solid ? Math.max(1, Math.round(v)) : Math.max(0.5, v)) : v;
        if (t.solid && (key === 'x' || key === 'y')) next[key] = Math.round(v/this.data.grid)*this.data.grid;
        if (this.allowed(next, o) && next[key] !== o[key]) { this.remember(); Object.assign(o, next); }
        this.refreshProps();
      });
    }
    $('objective').onchange = e => {
      this.remember(); this.data.objective = e.target.value;
      this.goalHint();
    };
    $('lvName').onfocus = () => { this.naming = false; };
    $('lvName').oninput = e => {
      if (!this.naming) this.remember();
      this.naming = true; this.data.name = e.target.value;
    };
    $('edNew').onclick = () => { if (confirm('Criar uma nova fase? O que não foi salvo será perdido.')) this.open(RR.Level.create('Nova Fase'), null); };
    $('edSave').onclick = async () => {
      if (!this.validLayout(this.data)) return;
      if (!this.data.name.trim()) this.data.name = 'Sem nome';
      $('lvName').value = this.data.name;
      const snapshot = this.data;
      $('edSave').disabled = true;
      try {
        const id = await RR.Storage.save(snapshot, this.id);
        if (this.data === snapshot) {
          this.id = id;
          this.msg('Fase salva em Minhas Fases');
        }
      }
      catch (err) { this.msg('Não foi possível salvar: ' + err.message); alert(err.message); }
      finally { $('edSave').disabled = false; }
    };
    $('edTest').onclick = () => { if (this.validLayout(this.data) && this.onTest) this.onTest(this.data); };
    $('edExport').onclick = () => RR.Storage.exportJSON(this.data);
    $('edImport').onclick = () => $('fileIn').click();
    $('fileIn').onchange = e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      RR.Storage.importFile(f)
        .then(d => { if (!this.validLayout(d)) return; this.open(d, null); this.msg('Fase importada (salve para guardá-la)'); })
        .catch(err => this.msg('Arquivo inválido: ' + err.message));
    };
    $('edZoomIn').onclick = () => this.zoomBy(1.25);
    $('edZoomOut').onclick = () => this.zoomBy(0.8);
    $('v-editor').addEventListener('click', e => { if (e.target.tagName === 'BUTTON') e.target.blur(); });
  }
};
