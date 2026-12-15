// Motor: carrega LevelData -> cria entidades -> loop (passo fixo de 60 Hz) -> desenha no canvas.
RR.BG_IMG = new Image(); RR.BG_IMG.src = 'assets/backgrounds/hills.png';
RR.BG_TILE_W = 480;   // largura de cada ladrilho do fundo, em pixels de tela
RR.CROSSHAIR_IMG = new Image(); RR.CROSSHAIR_IMG.src = 'assets/ui/crosshair.png';
RR.CROSSHAIR_SIZE = 36;   // lado do quadro (72x72) em tela; o desenho em si ocupa ~28px
RR.Game = class {
  constructor(canvas) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.camera = new RR.Camera(2);
    this.input = { left: 0, right: 0, jump: 0, jumpPress: 0, run: 0, fire: 0, special: 0, mx: 0, my: 0 };
    this.spBar = document.getElementById('spBar');
    this.coinEl = document.getElementById('coins');
    this.heartImgs = []; this.hpShown = -1;      // um <img> por coração; MAX_HP é em meios-corações
    
    const heartsContainer = document.getElementById('hearts');
    heartsContainer.innerHTML = '';
    for (let i = 0; i < RR.Player.MAX_HP / 2; i++) {
      const im = document.createElement('img'); 
      heartsContainer.appendChild(im); 
      this.heartImgs.push(im);
    }
    
    this.paused = true; this.acc = 0; this.last = 0; this.onPause = null; this.active = false;
    this.entities = []; this.bullets = [];
    this._bindInput();
    addEventListener('resize', () => this.resize());
    this.resize();
  }
  stats() {
    const seconds = Math.floor(this.ticks / 60);
    return String(Math.floor(seconds / 60)).padStart(2,'0') + ':' +
      String(seconds % 60).padStart(2,'0') + '  •  Mortes: ' + this.deaths;
  }
  load(data, continuing = false) {
    RR.Level.validate(data);
    const missing = RR.Level.missing(data);
    if (missing) throw new Error(missing);
    if (!continuing) { this.ticks = 0; this.deaths = 0; }
    this.won = false;
    this.level = data; this.levelData = data;
    this.grid = RR.Collision.buildGrid(data);
    this.entities = []; this.bullets = []; this.player = null; this.coins = 0; this.pendingRestart = false;
    for (const o of data.objects) {
      const t = RR.objectTypes[o.type];
      if (!t || !t.spawn) continue;                      // blocos vivem na grade; tipos sem spawn ainda são ignorados
      const e = t.spawn(o, this);
      this.entities.push(e);
      if (o.type === 'player') this.player = e;
    }
    if (!this.player) throw new Error('A fase precisa de um Player Start');
    this.coinsTotal = this.entities.filter(e => e.type === 'coin').length;
    this.exit = this.entities.find(e => e.type === 'exit');
    this.target = data.objective || 'coin';
    this.enemiesTotal = this.entities.filter(e => e.type === 'enemy').length;
    this.updateGoal();
    this._snapCamera();
  }
  updateGoal() {
    const hud = document.getElementById('mission');
    if (!this.exit) { hud.textContent = ''; return; }
    const enemiesLeft = this.entities.filter(e => e.type === 'enemy').length;
    const coinsDone = this.coinsTotal > 0 && this.coins === this.coinsTotal;
    const enemiesDone = this.enemiesTotal > 0 && enemiesLeft === 0;
    const open = this.target === 'both' ? coinsDone && enemiesDone :
      this.target === 'enemy' ? enemiesDone : coinsDone;
    if (open && !this.exit.open) RR.Sound.fx('open');
    this.exit.open = open;
    const defeated = 'Derrotados ' + (this.enemiesTotal - enemiesLeft) + '/' + this.enemiesTotal;
    const label = open ? 'Saída liberada!' : this.target === 'both'
      ? 'Moedas e inimigos · ' + defeated
      : this.target === 'enemy' ? defeated : 'Colete todas as moedas';
    if (hud.textContent !== label) hud.textContent = label;
    hud.classList.toggle('open', open);
    if (open && this.exit.touching(this)) {
      this.won = true;
      if (this.onFinish) this.onFinish();
      RR.Sound.fx('win');
      this.setPaused(true);
    }
  }
  restart(manual=false) {
    if (!this.pendingRestart) {
      if (!manual) this.deaths++;
      RR.Sound.fx('reset');
    } this.pendingRestart = true; }   // recarrega a fase no fim do passo (reseta inimigos e moedas)
  
  setPaused(p) { 
    if (this.won && !p) return;
    this.paused = p;
    if (p) {
      for (const key of ['left','right','jump','jumpPress','run','fire','special']) this.input[key] = 0;
      this.releaseKeys();
    } else {
      this.canvas.focus({preventScroll:true});
      this.captureKeys();
    } 
    if (!p) { this.last = 0; this.acc = 0; } // Reseta o relógio ao despausar para evitar travamentos ou saltos de quadro
    if (this.onPause) this.onPause(p); 
  }
  
  start() { requestAnimationFrame(t => this._frame(t)); }

  _snapCamera() { const p = this.player; this.camera.follow(p.x + p.w / 2, p.y + p.h / 2, this.level, true); }
  resize() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1;
    this.canvas.width = w; this.canvas.height = h; this.camera.resize(w, h);
    if (this.player) this._snapCamera();
  }
  _frame(t) {
    requestAnimationFrame(t2 => this._frame(t2));
    if (!this.active) { this.last = 0; return; }
    const dt = Math.min(100, t - (this.last || t)); this.last = t;
    if (!this.paused) {
      this.acc += dt;
      while (!this.paused && this.acc >= 1000 / 60) { this.step(); this.acc -= 1000 / 60; }
    }
    this.draw();
  }
  step() {
    this.ticks++;
    for (const e of this.entities) e.update(this);
    for (const b of this.bullets) b.update(this);
    this.bullets = this.bullets.filter(b => !b.dead);
    this.entities = this.entities.filter(e => !e.dead);
    if (this.pendingRestart) { this.load(this.levelData,true); return; }
    this.updateGoal();
    const p = this.player;
    this.camera.follow(p.x + p.w / 2, p.y + p.h / 2, this.level);
  }
  valleyHint() {
    const hint = document.getElementById('valleyHint');
    const stage = RR.Campaign[this.chapterIndex];
    hint.hidden = this.paused || !stage;
    if (!hint.hidden && this.chapterIndex > 0) {
      const behind = this.entities.filter(o => (o.type === 'coin' || o.type === 'enemy') && o.x+48 < this.player.x);
      const text = this.exit.open ? 'Saída liberada →' : behind.length
        ? '← Volte para buscar ' + (behind.some(o=>o.type==='coin') ? 'as moedas' : 'os slimes')
        : ['', 'Colete todas as moedas', 'Derrote os cinco slimes', 'Colete as moedas e derrote os slimes'][this.chapterIndex];
      const key = stage.name + text;
      if (hint.dataset.message !== key) {
        hint.dataset.message = key;
        const title = document.createElement('strong');
        title.textContent = '0' + this.chapterIndex + '   /   ' + stage.name.toUpperCase();
        hint.replaceChildren(title,text);
      }
      return;
    }
    if (hint.hidden) return;
    const x = (this.player.x + 12) / 32;
    const coins = this.entities.filter(o => o.type === 'coin');
    const previous = coins.filter(o => o.x/32 < x-1.5);
    let message;
    if (this.exit?.open) message = 'Saída liberada! Siga até a porta verde →';
    else if (previous.length) {
      const back = Math.max(...previous.map(o => o.x / 32));
      message = '← Moeda para trás · ' + Math.round(x-back) + ' blocos';
    }
    else if (x < 6.8) message = 'D para andar • Espaço para pular o degrau';
    else if (x < 14) message = 'Mire para baixo e aperte F para subir';
    else if (x < 21) message = 'Aperte Espaço no ar para pular de novo';
    else if (x < 31) message = 'Pule sobre o slime ou use o clique esquerdo';
    else if (x < 37) message = 'Na mola, segure D para avançar no ar';
    else if (x < 44) message = 'Desça e siga a trilha de moedas →';
    else if (x < 54) message = 'Pule e use F mirando para baixo durante a subida';
    else if (x < 63) message = 'A porta abre quando você pega as 9 moedas';
    else message = 'Pegue a última moeda e entre na saída →';
    if (hint.dataset.message !== message) {
      hint.dataset.message = message;
      const title = document.createElement('strong');
      title.textContent = 'TUTORIAL   /   VALE DO IMPULSO';
      hint.replaceChildren(title, message);
    }
  }
  draw() {
    const run = document.getElementById('runStats');
    if (run.textContent !== this.stats()) run.textContent = this.stats();
    this.valleyHint();
    const ctx = this.ctx, cam = this.camera, g = this.grid, T = g.T, cells = g.cells;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;                         // os sprites novos têm traço suave, não pixel art duro
    const bg = RR.BG_IMG, tw = RR.BG_TILE_W;
    if (bg.complete && bg.naturalWidth) {
      const off = ((cam.x * 0.3) % tw + tw) % tw;             // paralaxe: fundo rola mais devagar que a câmera
      for (let x = -off; x < this.canvas.width; x += tw) ctx.drawImage(bg, x, 0, tw, this.canvas.height);
    } else { ctx.fillStyle = '#1d1b2e'; ctx.fillRect(0, 0, this.canvas.width, this.canvas.height); }
    const tint = RR.Campaign[this.chapterIndex]?.tint;
    if (tint) {
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
    cam.apply(ctx);
    // só as células visíveis são desenhadas
    const c0 = Math.max(0, Math.floor(cam.x / T)), c1 = Math.min(g.cols - 1, Math.floor((cam.x + cam.w) / T));
    const r0 = Math.max(0, Math.floor(cam.y / T)), r1 = Math.min(g.rows - 1, Math.floor((cam.y + cam.h) / T));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      if (!cells[r * g.cols + c]) continue;
      const img = RR.BLOCK_SPRITES[RR.Collision.spriteKey(g, c, r)];
      if (img && img.complete && img.naturalWidth) ctx.drawImage(img, c * T, r * T, T, T);
    }
    for (const e of this.entities) if (e !== this.player) e.draw(ctx);
    this.player.draw(ctx);                                   // jogador por cima dos demais
    for (const b of this.bullets) b.draw(ctx);
    // mira (obj_crosshair) em coordenadas de tela
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const m = this.input, ch = RR.CROSSHAIR_IMG, cs = RR.CROSSHAIR_SIZE;
    if (ch.complete && ch.naturalWidth) ctx.drawImage(ch, m.mx - cs / 2, m.my - cs / 2, cs, cs);
    else {   // reserva caso a imagem não carregue (o cursor do mouse fica escondido sobre o jogo)
      ctx.fillStyle = '#fff';
      ctx.fillRect(m.mx - 1, m.my - 9, 2, 6); ctx.fillRect(m.mx - 1, m.my + 3, 2, 6);
      ctx.fillRect(m.mx - 9, m.my - 1, 6, 2); ctx.fillRect(m.mx + 3, m.my - 1, 6, 2);
    }
    const gun = this.player.gun, coins = this.coins + '/' + this.coinsTotal;
    this.spBar.style.width = (100 - 100 * gun.spCd / gun.kinds.special.cd) + '%';
    if (this.coinEl.textContent !== coins) this.coinEl.textContent = coins;
    const hp = this.player.hp;                    // corações: cheio / meio / vazio conforme a vida
    if (hp !== this.hpShown) {
      this.hpShown = hp;
      this.heartImgs.forEach((im, i) => { 
        const v = hp - i * 2; 
        im.src = 'assets/ui/hud/' + (v >= 2 ? 'heart' : v === 1 ? 'heart-half' : 'heart-empty') + '.png'; 
      });
    }
  }
  notice(text) {
    const box = document.getElementById('keyNotice');
    box.textContent = text; box.hidden = false;
    clearTimeout(this.noticeTimer);
    this.noticeTimer = setTimeout(() => { box.hidden = true; }, 4800);
  }
  releaseKeys() {
    this.lockRequest = null;
    navigator.keyboard?.unlock?.();
    document.getElementById('keyNotice').hidden = true;
  }
  async captureKeys() {
    if (!this.active || this.paused || document.fullscreenElement !== this.canvas.parentElement || this.lockRequest) return;
    const request = this.lockRequest = {};
    try {
      await navigator.keyboard.lock(['KeyW','KeyA','KeyD','KeyF','KeyR']);
      if (this.lockRequest === request) this.notice('Captura de teclado ativa. Esc sai da tela cheia.');
      else if (!this.lockRequest) navigator.keyboard.unlock();
    } catch {
      if (this.lockRequest === request) this.notice('Captura indisponível. Evite Ctrl+W. Use Shift para correr e F para o especial.');
    }
  }
  _bindInput() {
    const inp = this.input;
    const KEYS = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'jump', ArrowUp: 'jump',
                   ControlLeft: 'run', ControlRight: 'run', ShiftLeft: 'run', ShiftRight: 'run', KeyF: 'special' };
    addEventListener('keydown', e => {
      if (!this.active) return;
      if (e.code === 'Escape') {
        if (!e.repeat && !document.fullscreenElement) this.setPaused(!this.paused);
        return;
      }
      if (this.paused || document.activeElement !== this.canvas) return;
      if ((e.ctrlKey || e.metaKey) && ['KeyW','KeyR'].includes(e.code)) {
        e.preventDefault();
        return;
      }
      if (e.altKey || e.metaKey) return;
      if (e.code === 'KeyR' && !this.paused && !e.repeat) this.restart(true);
      if (KEYS[e.code]) {
        inp[KEYS[e.code]] = 1;
        if (KEYS[e.code] === 'jump' && !e.repeat && !this.paused) inp.jumpPress = 1;   // um toque = um pulo
        if (!this.paused) e.preventDefault();
      }
    });
    addEventListener('keyup', e => { if (KEYS[e.code]) inp[KEYS[e.code]] = 0; });
    addEventListener('mousemove', e => { const r = this.canvas.getBoundingClientRect(); inp.mx = e.clientX - r.left; inp.my = e.clientY - r.top; });
    this.canvas.addEventListener('mousedown', e => {
      if (!this.active || this.paused) return;
      if (e.button === 2) e.preventDefault();
      if (e.button === 0) inp.fire = 1; else if (e.button === 2) inp.special = 1;
    });
    addEventListener('mouseup', e => { if (e.button === 0) inp.fire = 0; else if (e.button === 2) inp.special = 0; });
    this.canvas.addEventListener('contextmenu', e => {
      if (this.active && !this.paused && document.activeElement === this.canvas) e.preventDefault();
    });
    const pause = () => { if (this.active && !this.paused) this.setPaused(true); };
    addEventListener('blur', pause);
    this.canvas.addEventListener('blur', pause);
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    document.addEventListener('fullscreenchange', () => {
      if (document.fullscreenElement === this.canvas.parentElement) this.captureKeys();
      else { this.releaseKeys(); pause(); }
      if (this.active) this.resize();
    });
  }
};
