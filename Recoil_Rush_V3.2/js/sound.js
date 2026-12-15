// Síntese local. O navegador libera o áudio após uma ação do usuário.
RR.Sound = (() => {
  const el = id => document.getElementById(id);
  const prefs = {music:30,effects:55,muted:false};
  try {
    const saved = JSON.parse(localStorage.getItem('rr_mix_31'));
    for (const key of ['music','effects']) if (saved && Number.isFinite(saved[key]))
      prefs[key] = Math.min(100,Math.max(0,saved[key]));
    prefs.muted = saved?.muted === true;
  } catch {}
  let ctx, music, effects, next, step=0;
  function update() {
    for (const key of ['music','effects']) {
      el(key).value = prefs[key];
      el(key).nextElementSibling.value = prefs[key]+'%';
    }
    el('mute').textContent = prefs.muted ? 'Reativar som' : 'Silenciar tudo';
    el('quickSound').textContent = prefs.muted || !ctx ? '♫ Ativar som' : '♫ Silenciar';
    el('quickSound').setAttribute('aria-pressed', String(!!ctx && !prefs.muted));
    if (!ctx) return;
    for (const [channel,key] of [[music,'music'],[effects,'effects']])
      channel.gain.setTargetAtTime(prefs.muted ? 0 : prefs[key]/100,ctx.currentTime,.016);
  }
  function save() {
    update();
    try { localStorage.setItem('rr_mix_31',JSON.stringify(prefs)); } catch {}
  }
  function tone(bus,hz,duration,volume,time,type='triangle',end=hz) {
    const osc=ctx.createOscillator(), gain=ctx.createGain();
    osc.type=type;
    osc.frequency.setValueAtTime(hz,time);
    osc.frequency.exponentialRampToValueAtTime(end,time+duration);
    gain.gain.setValueAtTime(0,time);
    gain.gain.linearRampToValueAtTime(volume,time+.008);
    gain.gain.exponentialRampToValueAtTime(.0001,time+duration);
    osc.connect(gain).connect(bus);
    osc.start(time);osc.stop(time+duration+.02);
  }
  // Oito compassos, com baixo, arpejo, melodia e percussão.
  const chords=[[50,54,57,61],[45,49,52,57],[47,50,54,57],[43,47,50,54],
                [50,54,57,62],[42,45,49,54],[43,47,50,54],[45,49,52,59]];
  const lead=[[74,0,73,69,0,66,69,0],[76,0,73,0,69,0,0,0],
              [71,0,74,78,0,76,74,0],[71,0,69,0,67,0,0,0],
              [66,69,74,0,78,0,76,74],[73,0,69,0,66,0,0,0],
              [67,71,74,0,79,0,78,74],[76,0,73,69,0,71,73,0]];
  const hz = n=>440*2**((n-69)/12);
  function schedule() {
    if (ctx.state!=='running') return;
    if(next<ctx.currentTime) next=ctx.currentTime+.02;
    while(next<ctx.currentTime+.16) {
      const bar=(step>>3)%8, i=step%8, chord=chords[bar], note=lead[bar][i];
      if (i%2===0) tone(music,hz(chord[i===6?2:0]-12),.45,.22,next,'sine');
      tone(music,hz(chord[[0,1,2,3,1,2,3,2][i]]),.34,.08,next);
      if (note && step%128<96) tone(music,hz(note),.44,.13,next+.012);
      if(i===0 || i===4) tone(music,145,.14,.21,next,'sine',42);
      if(i===2 || i===6) tone(music,1200,.055,.018,next,'square',390);
      step++;next+=60/112/2;
    }
  }
  function start() {
    if(!window.AudioContext) return;
    if(!ctx) {
      try { ctx=new AudioContext(); } catch {return;}
      music=ctx.createGain(); effects=ctx.createGain();
      music.connect(ctx.destination);effects.connect(ctx.destination);
      next=ctx.currentTime+.04;update();setInterval(schedule,55);
    }
    if(ctx.state==='suspended') ctx.resume().catch(()=>{});
  }
  const sounds={
    click:[540,810,.08],jump:[340,790,.16],shot:[460,85,.075],
    pulse:[260,42,.29],spring:[230,1250,.28],hurt:[225,64,.25],
    reset:[370,70,.43],slime:[510,92,.13],
    coin:[988,1319],open:[523,659,784],win:[523,659,784,1047,1319,1568]
  };
  function fx(key) {
    if(!ctx || prefs.muted || !sounds[key]) return;
    const notes=sounds[key],now=ctx.currentTime;
    if(['coin','open','win'].includes(key))
      notes.forEach((n,i)=>tone(effects,n,.3,.19,now+i*(key==='coin'?.075:.115),'sine'));
    else tone(effects,notes[0],notes[2],.22,now,'triangle',notes[1]);
  }
  for(const name of ['music','effects']) el(name).oninput=e=>{
    const value=Number(e.target.value);start();prefs[name]=value;save();
  };
  el('effects').onchange=()=>fx('coin');
  el('testSound').onclick=()=>fx('spring');
  el('mute').onclick=()=>{prefs.muted=!prefs.muted;save();};
  el('quickSound').onclick=()=>{
    const enable=!ctx || prefs.muted;start();prefs.muted=!enable;save();
  };
  addEventListener('click',e=>{
    if(e.target.closest('#quickSound')) return;
    start();if(e.target.closest('button'))fx('click');
  },true);
  addEventListener('keydown',e=>{if(!e.repeat)start();},true);
  document.addEventListener('visibilitychange',()=>{
    if(!ctx)return;
    if(document.hidden) ctx.suspend().catch(()=>{});
    else ctx.resume().catch(()=>{});
  });
  update();
  return {fx};
})();
