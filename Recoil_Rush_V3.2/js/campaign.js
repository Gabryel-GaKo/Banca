// Cada par (coluna final, altura do piso) prolonga o terreno até a coluna indicada.
RR.Campaign = [
  {name:'Vale do Impulso', build: () => RR.Level.sample()},
  {
    name:'Nascentes do Céu', objective:'coin', tint:'#35bcec36',
    ground:[[9,35],[19,30],[29,25],[40,21],[43,23],[47,25],[57,27],[67,22],[79,18]],
    boost:[8,18,56], coin:[4,13,16,23,27,33,38,46,52,61,65,71,75],
    killer:[36], enemy:[], exit:77
  },
  {
    name:'Fortaleza dos Slimes', objective:'enemy', tint:'#ff90384a',
    ground:[[14,24],[27,20],[30,22],[44,24],[58,19],[61,21],[76,23]],
    boost:[43], enemy:[10,24,40,54,70], coin:[], killer:[], exit:74
  },
  {
    name:'Cume do Eclipse', objective:'both', tint:'#51388291',
    ground:[[14,34],[24,29],[35,25],[49,21],[52,23],[66,25],[76,20],[90,15]],
    boost:[13,65], enemy:[10,44,61,86], coin:[5,18,22,32,40,48,57,63,69,80,88],
    killer:[29,72], exit:89
  }
];
RR.Campaign.forEach((stage, index) => {
  if (stage.build) return;
  stage.build = () => {
    const map = RR.Level.create(stage.name);
    map.objective = stage.objective;
    map.width = (stage.ground.at(-1)[0]+1)*map.grid;
    const bottom = Math.max(...stage.ground.map(pair=>pair[1]))+2;
    map.height = bottom*map.grid;
    const put = (type,x,y) => map.objects.push(RR.Level.obj(type,x*map.grid,y*map.grid));
    let start = 0;
    for (const [end, floor] of stage.ground) {
      for (let x=start;x<=end;x++) for (let y=floor;y<bottom;y++) put('block',x,y);
      start = end+1;
    }
    const place = (type,x) => put(type,x,stage.ground.find(([end])=>x<=end)[1]-1);
    place('player',2);
    for (const type of ['coin','enemy','boost','killer']) for (const x of stage[type]) place(type,x);
    place('exit',stage.exit);
    return map;
  };
});
