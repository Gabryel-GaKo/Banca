// Aplicação: navegação entre Jogo, Construtor e Minhas Fases, ligando jogo, editor e armazenamento.
(function () {
  const $ = id => document.getElementById(id);
  const game = new RR.Game($('game')), editor = new RR.Editor();
  function chapter(index, start=true) {
    play(RR.Campaign[index].build(), 'levels', start, index);
  }
  RR.Campaign.forEach((stage,i) => {
    const button = document.createElement('button'), label = document.createElement('span');
    label.textContent = i ? ['','01 • COLETA','02 • COMBATE','03 • AMBOS'][i] : 'TUTORIAL';
    button.append(label, stage.name);
    button.onclick = e => { e.stopPropagation(); chapter(i); };
    $('chapters').append(button);
  });
  let records = [], syncId = 0;
  function showProgress() {
    Array.from($('chapters').children).forEach((button, i) => {
      const record = records.find(r => r.stage === i);
      button.classList.toggle('done', !!record);
      button.title = record ? 'Melhor tempo ' + (record.ticks/60).toFixed(2) +
        ' s • Menor número de mortes: ' + record.deaths : '';
    });
    $('progressText').textContent = RR.Auth.isUnlocked()
      ? 'Campanha • ' + records.filter(r=>r.stage>0).length + ' de 3 fases concluídas'
      : 'Entre pelo menu principal para salvar seu progresso.';
  }
  async function syncProgress(result) {
    const id = ++syncId;
    if (!RR.Auth.isUnlocked()) { if (result) records = [...records.filter(r=>r.stage!==result.stage),result]; showProgress(); return; }
    try {
      if (result) await RR.Auth.request('progress/'+result.stage, result, 'PUT');
      if (id !== syncId) return;
      const rows = await RR.Auth.request('progress');
      if (id === syncId) { records=rows; showProgress(); }
    } catch {
      if (id === syncId) {
        $('progressText').textContent = 'Não foi possível sincronizar. Confira o servidor e o login.';
        updateAuthUI();
      }
    }
  }
  game.onFinish = () => {
    if (Number.isInteger(game.chapterIndex)) syncProgress({stage:game.chapterIndex,ticks:game.ticks,deaths:game.deaths});
  };
  $('account').onclick = () => {
    if (RR.Auth.isUnlocked()) { $('navLogout').click(); show('home'); }
    else { pendingView = 'home'; show('login'); }
  };
  let back = 'levels';                                    // para onde o botão Sair volta
  const GATED = ['editor', 'levels'];                     // telas que exigem login
  let currentView = 'play', pendingView = null;           // pendingView: para onde ir depois de entrar

  let navigation = 0, editorOwner = null;
  function clearAccount() {
    syncId++; records=[]; showProgress();
    $('lvList').replaceChildren();
    editor.open(RR.Level.create('Nova Fase'), null);
    editor.clip = editor.drag = editor.pan = null;
    editor.msg('');
    editorOwner = null;
    game.chapterIndex = 0; game.load(RR.Level.sample());
    back = 'levels';
    $('exitBtn').textContent = 'Ir para Minhas Fases';
  }
  async function show(v) {
    const ticket = ++navigation;
    if (GATED.includes(v)) {
      await RR.Auth.valid();
      if (ticket !== navigation) return;
      if (RR.Auth.isUnlocked()) {
        if (editorOwner && editorOwner !== RR.Auth.username) clearAccount();
        editorOwner = RR.Auth.username;
      }
    }
    if (GATED.includes(v) && !RR.Auth.isUnlocked()) { pendingView = v; v = 'login'; }
    currentView = v;
    $('nav').hidden = v === 'home';
    for (const n of ['home', 'credits', 'play', 'editor', 'levels', 'settings', 'login']) $('v-' + n).classList.toggle('on', n === v);
    for (const b of document.querySelectorAll('#nav button[data-view]')) b.classList.toggle('on', b.dataset.view === v);
    game.active = v === 'play'; editor.active = v === 'editor';
    if (v === 'play') game.resize(); else game.setPaused(true);
    if (v === 'editor') editor.resize();
    if (v === 'levels') renderLevels();
    if (v === 'login') renderLogin();
    updateAuthUI();
  }
  // LevelData -> jogo (o mesmo caminho para a fase de teste, "Testar fase" e "Jogar")
  function play(data, to, start, index = null) {
    try { game.load(data); } catch (e) { alert(e.message); return; }
    game.chapterIndex = index;
    back = index == null ? to : 'home'; $('exitBtn').textContent = back === 'home' ? 'Menu principal' : to === 'editor' ? 'Voltar ao construtor' : 'Ir para Minhas Fases';
    show('play'); game.setPaused(!start);
  }

  async function renderLevels() {
    const box = $('lvList'), ticket = navigation;
    box.textContent = 'Carregando fases…';
    let list;
    try { list = await RR.Storage.list(); }
    catch (err) { if (ticket === navigation) box.textContent = err.message; return; }
    if (ticket !== navigation) return;
    box.replaceChildren();
    if (!list.length) box.textContent = 'Nenhuma fase salva ainda. Crie uma no Construtor de Fases.';
    for (const r of list) {
      const row = document.createElement('div'); row.className = 'row';
      const name = document.createElement('span'); name.textContent = r.data.name + ' (' + r.data.objects.length + ' objetos)';
      row.appendChild(name);
      const add = (label, fn) => { const b = document.createElement('button'); b.textContent = label; b.onclick = async () => {
        b.disabled = true;
        try { await fn(); }
        catch (err) { alert(err.message); }
        finally { b.disabled = false; }
      }; row.appendChild(b); };
      add('Jogar', () => play(r.data, 'levels', true));
      add('Editar', () => { show('editor').then(() => { if (editor.active) editor.open(r.data, r.id); }); });
      add('Renomear', async () => { const n = prompt('Novo nome da fase:', r.data.name); if (n && n.trim()) { await RR.Storage.rename(r.id, n.trim());
        if (ticket === navigation && editor.id === r.id) editor.data.name = $('lvName').value = n.trim(); if (ticket === navigation) await renderLevels(); } });
      add('Duplicar', async () => { await RR.Storage.duplicate(r.data); if (ticket === navigation) await renderLevels(); });
      add('Exportar JSON', () => RR.Storage.exportJSON(r.data));
      add('Excluir', async () => { if (confirm('Excluir "' + r.data.name + '"?')) { await RR.Storage.remove(r.id);
        if (ticket !== navigation) return;
        if (editor.id === r.id) editor.id = null;
        await renderLevels(); } });
      box.appendChild(row);
    }
  }

  let creating = false;
  function renderLogin(create = false) {
    creating = create;
    $('loginTitle').textContent = $('authSubmit').textContent = create ? 'Criar conta' : 'Entrar';
    $('loginHint').textContent = 'Acesso ao construtor e às fases salvas na sua conta.';
    $('authSwitch').textContent = create ? 'Já tenho conta. Entrar' : 'Criar conta';
    $('password').autocomplete = create ? 'new-password' : 'current-password';
    $('confirmPassword').style.display = create ? 'block' : 'none';
    $('confirmPassword').required = create;
    $('loginErr').textContent = $('password').value = $('confirmPassword').value = '';
    $('username').focus();
  }
  function updateAuthUI() {
    const locked = !RR.Auth.isUnlocked();
    $('account').textContent = locked ? 'Entrar' : 'Sair • ' + (RR.Auth.username || 'Minha conta');
    $('navLogout').style.display = locked ? 'none' : 'inline-block';
    document.querySelector('[data-view="editor"]').textContent = (locked ? '🔒 ' : '') + 'Construtor de Fases';
    document.querySelector('[data-view="levels"]').textContent = (locked ? '🔒 ' : '') + 'Minhas Fases';
  }

  for (const b of document.querySelectorAll('button[data-view]')) {
    b.onclick = () => { if (b.dataset.view === 'play') chapter(0, false); else show(b.dataset.view); };
  }
  game.onPause = p => {
    $('overlay').classList.toggle('hidden', !p);
    const i = game.chapterIndex;
    const campaign = Number.isInteger(i);
    const next = campaign && RR.Campaign[i+1];
    $('chapters').hidden = !campaign;
    $('progressText').hidden = !campaign;
    $('resultStats').textContent = game.won ? game.stats() : '';
    Array.from($('chapters').children).forEach((b,n)=>b.classList.toggle('on', n===i));
    $('overlay').querySelector('h1').textContent = game.won
      ? (campaign && !next && [1,2].every(n=>records.some(r=>r.stage===n)) ? 'Campanha concluída!' : i===0 ? 'Tutorial concluído!' : 'Fase concluída!') : 'Recoil Rush';
    $('overlay').querySelector('p').textContent = game.won
      ? (next ? 'Clique para avançar • ' + next.name : 'Clique para jogar novamente')
      : (campaign ? 'Clique para jogar • ' + game.level.name : 'Clique para jogar');
    $('overlay').querySelector('small').hidden = !!game.won;
  };
  $('overlay').onclick = () => {
    if (game.won && Number.isInteger(game.chapterIndex) && RR.Campaign[game.chapterIndex+1]) {
      chapter(game.chapterIndex+1);
      return;
    }
    if (game.won) game.load(game.levelData);
    game.setPaused(false);
  };
  $('fullPlay').onclick = async e => {
    e.stopPropagation();
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    try {
      await $('v-play').requestFullscreen();
      $('overlay').onclick();
    } catch {
      $('keyHelp').textContent = 'Tela cheia indisponível. Clique para jogar em janela e evite Ctrl+W.';
    }
  };
  document.addEventListener('fullscreenchange', () => {
    $('fullPlay').textContent = document.fullscreenElement ? 'Sair da tela cheia' : 'Jogar em tela cheia';
  });
  $('exitBtn').onclick = async e => {
    e.stopPropagation();
    if (document.fullscreenElement) await document.exitFullscreen();
    show(back);
  };
  editor.onTest = data => play(data, 'editor', true);

  $('authSwitch').onclick = e => {
    e.preventDefault();
    if (!$('authSubmit').disabled) renderLogin(!creating);
  };
  $('authForm').onsubmit = async e => {
    e.preventDefault();
    if ($('authSubmit').disabled) return;
    const err = $('loginErr'), pw = $('password').value;
    err.textContent = '';
    if (creating && pw !== $('confirmPassword').value) {
      err.textContent = 'As senhas não coincidem.';
      return;
    }
    $('authSubmit').disabled = true;
    const ticket = navigation;
    try {
      await RR.Auth.enter(creating ? 'register' : 'login', $('username').value.trim(), pw);
      records = []; showProgress(); syncProgress();
      $('password').value = $('confirmPassword').value = '';
      if (ticket !== navigation) { updateAuthUI(); return; }
      const to = pendingView || 'editor';
      pendingView = null;
      await show(to);
    } catch (error) { err.textContent = error.message; }
    finally { $('authSubmit').disabled = false; }
  };
  $('navLogout').onclick = () => { RR.Auth.lock(); clearAccount(); show('play'); game.setPaused(true); };

  addEventListener('keydown', e => {
    if (e.code === 'Escape' && ['settings','credits','login'].includes(currentView)) show('home');
  });
  editor.start(); game.start();
  chapter(0, false);
  show('home');
  showProgress();
  if (RR.Auth.isUnlocked()) RR.Auth.valid().then(() => { updateAuthUI(); syncProgress(); });
  window.game = game; window.editor = editor;             // úteis para depurar no console
})();
