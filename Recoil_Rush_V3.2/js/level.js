// Registro central de objetos + formato de fase (recoil_rush_level_v1).
// Editor e jogo leem ESTE registro: novo objeto = nova entrada aqui.
window.RR = window.RR || {};

RR.objectTypes = {
  player: { gm: 'obj_player', label: 'Player', w: 24, h: 30, color: '#5af04c', unique: true,
            spawn: (o, g) => new RR.Player(o, g) },
  block:  { gm: 'obj_block', label: 'Bloco', w: 32, h: 32, color: '#4a4e69', solid: true, scale: true },
  enemy:  { gm: 'obj_enemy', label: 'Inimigo', w: 28, h: 28, color: '#e63946', spawn: o => new RR.Enemy(o) },
  coin:   { gm: 'obj_big_coin', label: 'Moeda', w: 32, h: 32, color: '#ffd60a', scale: true, spawn: o => new RR.Coin(o) },
  killer: { gm: 'obj_player_killer', label: 'Perigo', w: 32, h: 32, color: '#9d0208', scale: true, spawn: o => new RR.Killer(o) },
  exit: { gm: 'obj_exit', label: 'Saída', w: 32, h: 32, color: '#46efb4', unique: true, spawn: o => new RR.Exit(o) },
  boost:  { gm: 'obj_boost_template', label: 'Boost', w: 32, h: 32, color: '#80ed99', scale: true, rot: true, spawn: o => new RR.Boost(o) }
};

RR.Level = {
  FORMAT: 'recoil_rush_level_v1',
  create(name) {
    return { objective: "coin", format: this.FORMAT, name: name || 'Nova Fase', width: 5888, height: 2144, grid: 32, objects: [] };
  },
  obj(type, x, y) { return { type, x, y, rotation: 0, scaleX: 1, scaleY: 1 }; },
  missing(d) {
    if (!d.objects.some(o => o.type === 'player')) return 'Adicione o jogador.';
    if (!d.objective && !d.objects.some(o => o.type === 'exit')) return '';
    if (d.objects.filter(o => o.type === 'exit').length !== 1) return 'Coloque uma saída na fase.';
    if (d.objective !== 'enemy' && !d.objects.some(o => o.type === 'coin'))
      return 'Adicione pelo menos uma moeda.';
    if (['enemy','both'].includes(d.objective) && !d.objects.some(o => o.type === 'enemy'))
      return 'Adicione pelo menos um inimigo.';
    return '';
  },
  validate(d) {
    if (!d || d.format !== this.FORMAT || !Array.isArray(d.objects) || !(d.width > 0 && d.height > 0 && d.grid > 0)) throw new Error('Fase inválida (esperado ' + this.FORMAT + ')');
    if (d.objective !== undefined && !['coin','enemy','both'].includes(d.objective)) throw new Error('Objetivo inválido.');
    if (d.objects.filter(o => o?.type === 'exit').length > 1) throw new Error('Use apenas uma saída.');
    return d;
  },
  // Cada trecho começa e termina em uma coluna da grade de 32 px.
  sample() {
    const map = this.create('Vale do Impulso');
    map.width = 76 * 32;
    map.height = 23 * 32;
    map.intro = true;
    const put = (type, x, y) => map.objects.push(this.obj(type, x * 32, y * 32));
    const ground = (left, right, top) => {
      for (let x = left; x <= right; x++)
        for (let y = top; y < 23; y++) put('block', x, y);
    };
    // Área de treino, com espaço para errar o primeiro impulso.
    ground(0,6,21); ground(7,13,19); ground(14,21,15);
    put('player',2,20);
    put('coin',4,20); put('coin',9,18); put('coin',16,14); put('coin',20,14);
    // Descida e mola. A plataforma inferior permite repetir o salto.
    ground(22,30,17); ground(31,36,20);
    put('enemy',28,16); put('coin',29,16); put('boost',35,19);
    ground(37,43,15); put('coin',40,14);
    // Mirante final. Um salto seguido de recuo vence os cinco blocos.
    ground(44,46,17); ground(47,53,19); ground(54,62,14);
    put('coin',49,18); put('coin',57,13);
    ground(63,75,16);
    put('enemy',70,15); put('coin',71,15); put('exit',74,15);
    return map;
  }
};
