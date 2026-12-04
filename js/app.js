/* Белот Брояч – интерфейс. Всичко се пази в localStorage. */
(function () {
  'use strict';
  var B = window.Belot;
  var KEY = 'belot-scorer-v1';
  var app = document.getElementById('app');
  var dialog = document.getElementById('dialog');

  var DEFAULTS = { target: 151, capoNoExit: true, ntCapoDouble: false, wakeLock: true, theme: 'auto' };
  var store = load();
  var view = { name: 'home' };
  var draft = null;       // раздаването, което се въвежда
  var installEvent = null;
  var storageOk = true;
  var wide = matchMedia('(min-width: 820px)');

  /* ---------- данни ---------- */
  function load() {
    var data = null;
    try { data = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* повредени/недостъпни данни */ }
    data = data && Array.isArray(data.games) ? data : { games: [], currentId: null };
    data.settings = Object.assign({}, DEFAULTS, data.settings);
    // имената се пазят отделно от игрите, за да остават и след изтриването им
    if (!Array.isArray(data.names)) {
      if (data.games[0]) data.lastSetup = { teams: data.games[0].teams.slice(), players: data.games[0].players.slice() };
      data.names = [];
      data.games.slice().reverse().forEach(function (g) { rememberNames(data, g.players); });
    }
    return data;
  }
  function rememberNames(data, names) { // най-скоро използваните са отпред
    names.slice().reverse().forEach(function (n) {
      if (typeof n !== 'string' || !n) return;
      data.names = [n].concat(data.names.filter(function (x) { return x !== n; })).slice(0, 30);
    });
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); storageOk = true; }
    catch (e) { storageOk = false; toast('Грешка: данните не могат да се запазят на това устройство.'); }
  }
  function game() { return store.games.find(function (g) { return g.id === store.currentId; }) || null; }
  function state(g) { return B.replay(g.deals, g); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* ---------- помощни ---------- */
  function h(tag, attrs) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }
  function append(el, child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) child.forEach(function (c) { append(el, c); });
    else el.appendChild(typeof child === 'object' ? child : document.createTextNode(String(child)));
  }
  function btn(label, cls, onclick, attrs) {
    return h('button', Object.assign({ type: 'button', class: cls, onclick: onclick }, attrs), label);
  }
  var toastTimer;
  function toast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 3000);
  }
  function ask(title, text, okLabel, onOk) {
    dialog.replaceChildren(
      h('h3', {}, title),
      h('p', {}, text),
      h('div', { class: 'row' },
        btn('Отказ', 'btn', function () { dialog.close(); }),
        btn(okLabel, 'btn primary', function () { dialog.close(); onOk(); }))
    );
    dialog.showModal();
  }
  function go(name, extra) {
    view = Object.assign({ name: name }, extra);
    render();
    window.scrollTo(0, 0);
  }
  function suitIcon(id) {
    return h('img', { src: 'img/' + id + '.svg', alt: '', draggable: 'false' });
  }
  function suitSpan(id) {
    return h('span', { class: 'suit suit-' + id, title: B.CONTRACTS[id].label }, suitIcon(id));
  }
  function header(title, back, right) {
    return h('header', { class: 'top' },
      back ? btn('‹', 'icon', back, { 'aria-label': 'Назад' }) : h('span', { class: 'icon ghost' }),
      h('h1', {}, title),
      right || h('span', { class: 'icon ghost' }));
  }
  function playerOrder(g) { // реда на раздаване (обратно на часовника): A1, B1, A2, B2
    var p = g.players;
    return [p[0] || g.teams[0] + ' 1', p[1] || g.teams[1] + ' 1', p[2] || g.teams[0] + ' 2', p[3] || g.teams[1] + ' 2'];
  }
  function dealerName(g) { return playerOrder(g)[(g.firstDealer + g.deals.length) % 4]; }

  /* ---------- начален екран ---------- */
  function homeScreen() {
    var cur = game();
    var finished = store.games.filter(function (g) { return state(g).winner !== null; });
    var standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    return [
      h('div', { class: 'hero' },
        h('div', { class: 'logo' }, ['spades', 'hearts', 'diamonds', 'clubs'].map(suitSpan)),
        h('h1', {}, 'Белот Брояч')),
      h('main', {},
        cur && state(cur).winner === null ? btn('Продължи: ' + cur.teams.join(' – ') + '  ' + state(cur).totals.join(':'), 'btn primary big', function () { go('game'); }) : null,
        btn('Нова игра', 'btn big' + (cur && state(cur).winner === null ? '' : ' primary'), function () { go('new'); }),
        btn('Запазени игри (' + store.games.length + ')', 'btn big', function () { go('games'); }),
        btn('Настройки', 'btn big', function () { go('settings'); }),
        btn('Правила на точкуването', 'btn big', function () { go('rules'); }),
        !standalone ? btn('📲 Инсталирай приложението', 'btn big accent', install) : null,
        finished.length ? h('p', { class: 'muted center' }, 'Изиграни игри: ' + finished.length) : null,
        !storageOk ? h('p', { class: 'warn' }, 'Браузърът не позволява запазване на данни.') : null)
    ];
  }

  function install() {
    if (installEvent) {
      installEvent.prompt();
      installEvent.userChoice.finally(function () { installEvent = null; render(); });
      return;
    }
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    ask('Инсталиране',
      !window.isSecureContext ? 'Инсталацията изисква HTTPS адрес (или localhost).'
        : ios ? 'В Safari натисни „Сподели“ и после „Към началния екран“.'
          : 'Отвори менюто на браузъра и избери „Инсталиране на приложението“ или „Добавяне към началния екран“. Ако вече е инсталирано, отвори го от иконата.',
      'Добре', function () {});
  }

  /* ---------- нова игра ---------- */
  function newScreen() {
    var last = store.lastSetup;
    var teams = last ? last.teams.slice() : ['Ние', 'Вие'];
    var players = last ? last.players.slice() : ['', '', '', ''];
    var target = store.settings.target;
    var first = 0;
    function input(value, ph, set, list) {
      return h('input', { type: 'text', value: value, placeholder: ph, maxlength: 18, list: list, oninput: function (e) { set(e.target.value.trim()); updateDealers(); } });
    }
    var targetRow = h('div', { class: 'seg' }, [101, 151, 301, 501].map(function (t) {
      return btn(t, t === target ? 'on' : '', function (e) {
        target = t;
        targetRow.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b === e.currentTarget); });
      });
    }));
    var dealerSel = h('select', { onchange: function (e) { first = +e.target.value; } },
      [0, 1, 2, 3].map(function (i) { return h('option', { value: i }); }));
    // имената в списъка следват въведеното; без име – „отбор + номер“
    function updateDealers() {
      var names = playerOrder({ players: players, teams: [teams[0] || 'Ние', teams[1] || 'Вие'] });
      Array.prototype.forEach.call(dealerSel.options, function (o, i) { o.textContent = names[i]; });
    }
    updateDealers();

    return [header('Нова игра', function () { go('home'); }),
      h('main', {},
        h('datalist', { id: 'player-names' }, store.names.map(function (n) { return h('option', { value: n }); })),
        [0, 1].map(function (t) {
          return h('section', { class: 'card team' + t },
            h('label', {}, 'Отбор ' + (t + 1), input(teams[t], t ? 'Вие' : 'Ние', function (v) { teams[t] = v; })),
            h('div', { class: 'row' },
              input(players[t], 'Играч 1 (по избор)', function (v) { players[t] = v; }, 'player-names'),
              input(players[t + 2], 'Играч 2 (по избор)', function (v) { players[t + 2] = v; }, 'player-names')));
        }),
        h('section', { class: 'card' },
          h('h2', {}, 'Играе се до'), targetRow,
          h('label', {}, 'Пръв раздава', dealerSel)),
        btn('Започни', 'btn primary big', function () {
          var g = {
            id: uid(), created: Date.now(), teams: [teams[0] || 'Ние', teams[1] || 'Вие'], players: players,
            target: target, capoNoExit: store.settings.capoNoExit, ntCapoDouble: store.settings.ntCapoDouble, firstDealer: first, deals: []
          };
          store.games.unshift(g);
          store.currentId = g.id;
          store.lastSetup = { teams: g.teams.slice(), players: players.slice() };
          rememberNames(store, players);
          save();
          go('game');
        }))];
  }

  /* ---------- игра ---------- */
  var OUTCOMES = { made: 'изкарана', inside: 'вътре', hanging: 'висяща', pass: 'всички пас', manual: 'ръчно' };

  function gameScreen() {
    var g = game();
    if (!g) return homeScreen();
    var s = state(g);
    var finished = s.winner !== null;
    var series = [0, 0];
    store.games.forEach(function (x) {
      if (x.teams[0] === g.teams[0] && x.teams[1] === g.teams[1]) {
        var w = state(x).winner;
        if (w !== null) series[w]++;
      }
    });

    var board = h('div', { class: 'board' }, [0, 1].map(function (t) {
      return h('div', { class: 'side team' + t + (s.winner === t ? ' winner' : '') },
        h('div', { class: 'name' }, g.teams[t]),
        h('div', { class: 'total' }, s.totals[t]),
        h('div', { class: 'bar' }, h('i', { style: 'width:' + Math.min(100, s.totals[t] / g.target * 100) + '%' })),
        h('div', { class: 'muted' }, finished ? '' : 'още ' + Math.max(0, g.target - s.totals[t])));
    }));

    var rows = g.deals.map(function (d, i) {
      var r = s.rows[i];
      var what = d.type === 'normal'
        ? [suitSpan(d.contract), d.double ? h('b', {}, d.double === 1 ? ' ×2' : ' ×4') : null,
          h('small', {}, ' ' + g.teams[d.declarer])]
        : h('small', {}, d.type === 'pass' ? 'пас' : 'ръчно');
      var tags = [];
      if (r.outcome === 'inside' || r.outcome === 'hanging') tags.push(OUTCOMES[r.outcome]);
      if (d.capo === 0 || d.capo === 1) tags.push('капо');
      if (r.collected) tags.push('+' + r.collected + ' висящи');
      return h('li', {}, btn([
        h('span', { class: 'pts team0' }, d.type === 'pass' ? '–' : r.score[0]),
        h('span', { class: 'mid' }, h('span', {}, what), tags.length ? h('em', {}, tags.join(' · ')) : null),
        h('span', { class: 'pts team1' }, d.type === 'pass' ? '–' : r.score[1])
      ], 'deal', function () { go('detail', { index: i }); }));
    }).reverse();

    var status = null;
    if (finished) status = h('div', { class: 'banner win' }, '🏆 Победител: ' + g.teams[s.winner]);
    else if (s.waiting === 'capo') status = h('div', { class: 'banner' }, 'С капо не се излиза – играе се още едно раздаване.');
    else if (s.waiting === 'tie') status = h('div', { class: 'banner' }, 'Равенство над ' + g.target + ' – играе се още.');

    return [
      header('До ' + g.target, function () { go('home'); },
        btn('↶', 'icon', undo, { 'aria-label': 'Отмени последното раздаване', disabled: !g.deals.length })),
      board,
      h('div', { class: 'info' },
        finished ? null : h('span', {}, '🃏 Раздава: ', h('b', {}, dealerName(g))),
        s.hanging ? h('span', { class: 'hang' }, 'Висящи: ' + s.hanging) : null,
        series[0] + series[1] ? h('span', {}, 'Победи: ' + series.join(' : ')) : null,
        btn('✏️ Имена', 'link', function () { go('names'); })),
      status,
      h('main', { class: 'has-footer' },
        rows.length ? h('ul', { class: 'history' }, rows) : h('p', { class: 'muted center' }, 'Още няма раздавания.')),
      h('footer', {},
        finished
          ? btn('Реванш', 'btn primary big', rematch)
          : [btn('Пас', 'btn', function () { g.deals.push({ type: 'pass' }); save(); render(); toast('Всички пас – раздава следващият.'); }),
            btn('Ръчно', 'btn', function () { go('manual', { index: null }); }),
            btn('+ Раздаване', 'btn primary grow', function () { startDeal(null); })])
    ];
  }

  function undo() {
    ask('Отмяна', 'Да изтрия ли последното раздаване?', 'Изтрий', function () {
      game().deals.pop(); save(); render();
    });
  }
  function rematch() {
    var old = game();
    var g = Object.assign({}, old, { id: uid(), created: Date.now(), deals: [], firstDealer: (old.firstDealer + old.deals.length) % 4, ntCapoDouble: store.settings.ntCapoDouble });
    store.games.unshift(g);
    store.currentId = g.id;
    save();
    go('game');
  }

  /* ---------- редакция на имената в текущата игра ---------- */
  function namesScreen() {
    var g = game();
    var teams = g.teams.slice();
    var players = [0, 1, 2, 3].map(function (i) { return g.players[i] || ''; });
    function input(value, ph, set, list) {
      return h('input', { type: 'text', value: value, placeholder: ph, maxlength: 18, list: list,
        oninput: function (e) { set(e.target.value.trim()); } });
    }
    function back() { go('game'); }
    return [header('Имена', back),
      h('main', {},
        h('datalist', { id: 'player-names' }, store.names.map(function (n) { return h('option', { value: n }); })),
        [0, 1].map(function (t) {
          return h('section', { class: 'card team' + t },
            h('label', {}, 'Отбор ' + (t + 1), input(teams[t], t ? 'Вие' : 'Ние', function (v) { teams[t] = v; })),
            h('div', { class: 'row' },
              input(players[t], 'Играч 1 (по избор)', function (v) { players[t] = v; }, 'player-names'),
              input(players[t + 2], 'Играч 2 (по избор)', function (v) { players[t + 2] = v; }, 'player-names')));
        }),
        btn('Запази', 'btn primary big', function () {
          g.teams = [teams[0] || 'Ние', teams[1] || 'Вие'];
          g.players = players;
          store.lastSetup = { teams: g.teams.slice(), players: players.slice() };
          rememberNames(store, players);
          save();
          back();
        }),
        btn('Отказ', 'btn big', back))];
  }

  /* ---------- въвеждане на раздаване ---------- */
  function startDeal(index) {
    var d = index === null ? null : game().deals[index];
    draft = d ? JSON.parse(JSON.stringify(d)) : {
      type: 'normal', contract: null, declarer: null, double: 0, cardPoints: null, capo: null, announces: [{}, {}]
    };
    draft.entryTeam = 0;
    draft.entry = d && d.capo === null ? String(Math.round(d.cardPoints)) : '';
    // анонсите са отделна стъпка: по подразбиране „Няма“ (при редакция – според записаното)
    draft.annMode = d && annCount() ? 'some' : 'none';
    go('deal', { index: index, stage: dealSteps().stage });
  }

  function annCount() {
    return [0, 1].reduce(function (n, t) { return n + Object.keys(draft.announces[t] || {}).length; }, 0);
  }

  // стъпки на въвеждането: всяка се отключва, когато предишната е попълнена
  function dealSteps() {
    var k = draft.contract ? B.CONTRACTS[draft.contract] : null;
    var s = { s1: draft.declarer !== null };
    s.s2 = s.s1 && !!k;
    s.s3 = s.s2 && (draft.capo !== null || draft.cardPoints !== null);
    s.hasAnn = !k || !!k.announces;
    s.s4 = s.s3 && (!s.hasAnn || draft.annMode === 'none' || (draft.annMode === 'some' && annCount() > 0));
    s.stage = s.s4 ? 4 : s.s3 ? 3 : s.s2 ? 2 : s.s1 ? 1 : 0;
    return s;
  }

  function syncPoints() {
    if (!draft.contract || draft.entry === '') { draft.cardPoints = null; return; }
    var max = B.CONTRACTS[draft.contract].cards;
    var v = Math.min(+draft.entry, max);
    draft.cardPoints = draft.entryTeam === 0 ? v : max - v;
  }

  function dealReady() { return dealSteps().s4; }

  function dealScreen() {
    var g = game();
    var c = draft.contract ? B.CONTRACTS[draft.contract] : null;

    function seg(items, current, pick, cls) {
      return h('div', { class: 'seg ' + (cls || '') }, items.map(function (it) {
        return btn(it[1], current === it[0] ? 'on' : '', function () { pick(it[0]); render(); }, { 'aria-pressed': current === it[0] });
      }));
    }
    var teamItems = [[0, g.teams[0]], [1, g.teams[1]]];

    var contracts = h('div', { class: 'contracts' }, Object.keys(B.CONTRACTS).map(function (id) {
      var k = B.CONTRACTS[id];
      return btn([suitSpan(id), h('small', {}, k.label)], draft.contract === id ? 'on' : '', function () {
        draft.contract = id;
        if (draft.entry !== '' && +draft.entry > k.cards) draft.entry = '';
        syncPoints();
        // белотите зависят от договора: ако вече са повече от позволеното, се нулират
        var belots = (draft.announces[0].belot || 0) + (draft.announces[1].belot || 0);
        if (belots > k.belots) { delete draft.announces[0].belot; delete draft.announces[1].belot; }
        render();
      }, { 'aria-pressed': draft.contract === id });
    }));

    var points = null;
    if (c) {
      var mine = draft.entry === '' ? null : Math.min(+draft.entry, c.cards);
      var shown = [0, 1].map(function (t) {
        if (draft.capo !== null) return draft.capo === t ? c.cards : 0;
        if (mine === null) return null;
        return t === draft.entryTeam ? mine : c.cards - mine;
      });
      points = h('section', { class: 'card', id: 'step3' },
        h('h2', {}, '3. Точки от картите ', h('small', {}, '(с последно 10, общо ' + c.cards + (c.factor === 2 ? ', удвояват се автоматично' : '') + ')')),
        h('div', { class: 'split' }, [0, 1].map(function (t) {
          return btn([h('span', {}, g.teams[t]), h('b', {}, shown[t] === null ? '?' : shown[t])],
            'team' + t + (draft.entryTeam === t && draft.capo === null ? ' on' : ''), function () {
              if (draft.capo !== null) return;
              draft.entryTeam = t; draft.entry = ''; draft.cardPoints = null; render();
            });
        })),
        draft.capo === null ? h('div', { class: 'pad' },
          ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map(function (k) {
            return btn(k, '', function () { press(k); });
          })) : null,
        h('h3', {}, 'Капо (всички взятки, +' + (draft.contract === 'nt' && g.ntCapoDouble ? 180 : 90) + ')'),
        seg([[null, 'Няма'], [0, g.teams[0]], [1, g.teams[1]]], draft.capo, function (v) {
          draft.capo = v;
          if (v !== null) { draft.entry = ''; draft.cardPoints = null; }
        }));
    }

    var st = dealSteps();
    var announces = null;
    if (c && c.announces) {
      var sum = [0, 1].map(function (t) { return B.announcePoints(draft.announces[t], draft.contract); });
      var warnings = [];
      ['seq', 'kare'].forEach(function (group) {
        var both = [0, 1].every(function (t) {
          return B.ANNOUNCES.some(function (a) { return a.group === group && draft.announces[t][a.id]; });
        });
        if (both) warnings.push(group === 'seq'
          ? 'Поредни карти записва само отборът с най-силната. Провери избора.'
          : 'Карета записва само отборът с най-силното. Провери избора.');
      });
      if (draft.annMode === 'some' && !annCount()) warnings.push('Добави поне един анонс или избери „Няма анонси“.');
      announces = h('section', { class: 'card announces', id: 'step4' },
        h('h2', {}, '4. Анонси и белот', draft.annMode === 'some' && sum[0] + sum[1] ? h('small', {}, '  ' + sum[0] + ' : ' + sum[1]) : null),
        seg([['none', 'Няма анонси'], ['some', 'Има анонси']], draft.annMode, function (v) {
          draft.annMode = v;
          if (v === 'none') draft.announces = [{}, {}];
        }),
        draft.annMode === 'some' ? [
          h('div', { class: 'ann head' }, h('b', { class: 'team0' }, g.teams[0]), h('span', {}), h('b', { class: 'team1' }, g.teams[1])),
          B.ANNOUNCES.map(function (a) {
            var max = B.announceMax(a, draft.contract);
            var used = (draft.announces[0][a.id] || 0) + (draft.announces[1][a.id] || 0);
            function stepper(t) {
              var n = draft.announces[t][a.id] || 0;
              return h('div', { class: 'step' },
                btn('−', '', function () {
                  if (n <= 1) delete draft.announces[t][a.id]; else draft.announces[t][a.id] = n - 1;
                  render();
                }, { disabled: !n, 'aria-label': 'Махни ' + a.label + ' – ' + g.teams[t] }),
                h('b', { class: n ? 'set' : '' }, n),
                btn('+', '', function () { draft.announces[t][a.id] = n + 1; render(); },
                  { disabled: used >= max, 'aria-label': 'Добави ' + a.label + ' – ' + g.teams[t] }));
            }
            return h('div', { class: 'ann' }, stepper(0), h('span', {}, a.label, h('small', {}, a.points)), stepper(1));
          }),
          warnings.map(function (w) { return h('p', { class: 'warn' }, w); })] : null);
    } else if (c) {
      announces = h('p', { class: 'card muted center announces', id: 'step4' }, 'На без коз няма анонси и белот.');
    }

    // новоотключената стъпка се показва на екрана
    if (st.stage > (view.stage || 0)) {
      var target = 'step' + (st.stage + 1);
      setTimeout(function () { var el = document.getElementById(target); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 0);
    }
    view.stage = st.stage;

    var labels = [['Кой', st.s1], ['Какво', st.s2], ['Точки', st.s3]].concat(st.hasAnn ? [['Анонси', st.s4]] : []);
    var current = labels.findIndex(function (x) { return !x[1]; });
    var bar = h('ol', { class: 'steps', 'aria-label': 'Стъпки' }, labels.map(function (x, n) {
      return h('li', { class: x[1] ? 'done' : n === current ? 'now' : '' }, (n + 1) + '. ' + x[0]);
    }));

    return [
      header(view.index === null ? 'Ново раздаване' : 'Редакция на раздаване ' + (view.index + 1),
        function () { go(view.index === null ? 'game' : 'detail', { index: view.index }); }),
      h('main', { class: 'has-footer' },
        bar,
        h('section', { class: 'card', id: 'step1' },
          h('h2', {}, '1. Кой обяви?'), seg(teamItems, draft.declarer, function (v) { draft.declarer = v; }, 'teams')),
        st.s1 ? h('section', { class: 'card', id: 'step2' },
          h('h2', {}, '2. Какво?'), contracts,
          seg([[0, 'Без контра'], [1, 'Контра ×2'], [2, 'Реконтра ×4']], draft.double, function (v) { draft.double = v; })) : null,
        points ? h('div', { class: 'calc' }, points, st.s3 ? announces : null) : null),
      h('footer', { class: 'stack' }, preview(g),
        btn('Запиши', 'btn primary big', saveDeal, { disabled: !dealReady() }))
    ];
  }

  function press(k) {
    var max = B.CONTRACTS[draft.contract].cards;
    if (k === 'C') draft.entry = '';
    else if (k === '⌫') draft.entry = draft.entry.slice(0, -1);
    else {
      var next = String(+(draft.entry + k));
      if (+next > max) { toast('Най-много ' + max + ' точки.'); return; }
      draft.entry = next;
    }
    syncPoints();
    render();
  }

  function hangingBefore(g, index) {
    return index === null ? state(g).hanging : (index ? state(g).rows[index - 1].hanging : 0);
  }

  function preview(g) {
    if (!dealReady()) {
      var missing = draft.declarer === null ? 'кой обяви' : !draft.contract ? 'какво е обявено' : (draft.capo === null && draft.cardPoints === null) ? 'точките от картите' : 'анонсите – „Няма“ или „Има“';
      return h('div', { class: 'preview muted' }, 'Избери ' + missing);
    }
    var r = B.scoreDeal(draft, hangingBefore(g, view.index), g);
    return h('div', { class: 'preview' },
      h('b', { class: 'team0' }, r.score[0]),
      h('span', {}, OUTCOMES[r.outcome], r.outcome === 'hanging' ? ' (висят ' + r.hanging + ')' : ''),
      h('b', { class: 'team1' }, r.score[1]));
  }

  function cleanDraft() {
    return {
      type: 'normal', contract: draft.contract, declarer: draft.declarer, double: draft.double,
      cardPoints: draft.capo === null ? draft.cardPoints : null, capo: draft.capo,
      announces: B.CONTRACTS[draft.contract].announces && draft.annMode === 'some' ? draft.announces : [{}, {}]
    };
  }

  function saveDeal() {
    var g = game();
    if (!dealReady()) { toast('Попълни всички стъпки.'); return; }
    if (view.index === null) g.deals.push(cleanDraft());
    else g.deals[view.index] = cleanDraft();
    save();
    go('game');
  }

  /* ---------- ръчно въвеждане ---------- */
  function manualScreen() {
    var g = game();
    var old = view.index === null ? null : g.deals[view.index];
    var inputs = [0, 1].map(function (t) {
      return h('input', { type: 'number', inputmode: 'numeric', min: -999, max: 999, step: 1, value: old ? old.score[t] : '', placeholder: '0' });
    });
    return [header('Ръчен запис', function () { go('game'); }),
      h('main', {},
        h('p', { class: 'muted' }, 'Въведи директно точките за таблото (напр. 16 и 0). Висящите точки не се променят.'),
        h('section', { class: 'card row' }, [0, 1].map(function (t) { return h('label', { class: 'team' + t }, g.teams[t], inputs[t]); })),
        btn('Запиши', 'btn primary big', function () {
          var score = inputs.map(function (i) { return Math.trunc(+i.value || 0); });
          if (!score[0] && !score[1]) { toast('Въведи поне един резултат.'); return; }
          var d = { type: 'manual', score: score };
          if (view.index === null) g.deals.push(d); else g.deals[view.index] = d;
          save();
          go('game');
        }))];
  }

  /* ---------- детайли за раздаване ---------- */
  function detailScreen() {
    var g = game(), i = view.index, d = g.deals[i], s = state(g), r = s.rows[i];
    var body = [];
    if (d.type === 'normal') {
      body.push(h('p', { class: 'center' }, suitSpan(d.contract), ' ' + B.CONTRACTS[d.contract].label + ' – обяви ' + g.teams[d.declarer] +
        (d.double ? (d.double === 1 ? ', контра' : ', реконтра') : '')));
      body.push(h('table', {},
        h('tr', {}, h('th', {}), h('th', {}, g.teams[0]), h('th', {}, g.teams[1])),
        [['Карти', 'cards'], ['Анонси', 'announces'], ['Капо', 'capo'], ['Общо', 'total']].map(function (row) {
          return h('tr', {}, h('td', {}, row[0]), h('td', {}, r.raw[0][row[1]]), h('td', {}, r.raw[1][row[1]]));
        }),
        h('tr', { class: 'sum' }, h('td', {}, 'Записани'), h('td', {}, r.score[0]), h('td', {}, r.score[1]))));
    } else {
      body.push(h('p', { class: 'center' }, d.type === 'pass' ? 'Всички пас' : 'Ръчен запис: ' + d.score.join(' : ')));
    }
    body.push(h('p', { class: 'center muted' }, OUTCOMES[r.outcome] + (r.collected ? ' · прибрани висящи: ' + r.collected : '') + ' · резултат след него: ' + r.totals.join(' : ')));

    return [header('Раздаване ' + (i + 1), function () { go('game'); }),
      h('main', {},
        h('section', { class: 'card' }, body),
        d.type === 'pass' ? null : btn('Редактирай', 'btn primary big', function () {
          if (d.type === 'manual') go('manual', { index: i }); else startDeal(i);
        }),
        btn('Изтрий', 'btn danger big', function () {
          ask('Изтриване', 'Раздаването ще бъде изтрито и резултатът преизчислен.', 'Изтрий', function () {
            g.deals.splice(i, 1); save(); go('game');
          });
        }))];
  }

  /* ---------- запазени игри ---------- */
  function gamesScreen() {
    return [header('Запазени игри', function () { go('home'); }),
      h('main', {},
        store.games.length ? store.games.map(function (g) {
          var s = state(g);
          return h('div', { class: 'card saved' },
            btn([
              h('b', {}, g.teams[0] + '  ' + s.totals[0] + ' : ' + s.totals[1] + '  ' + g.teams[1]),
              h('small', { class: 'muted' }, new Date(g.created).toLocaleString('bg-BG', { dateStyle: 'medium', timeStyle: 'short' }) +
                ' · ' + (s.winner !== null ? 'победа за ' + g.teams[s.winner] : 'незавършена'))
            ], 'open', function () { store.currentId = g.id; save(); go('game'); }),
            btn('🗑', 'icon', function () {
              ask('Изтриване на игра', g.teams.join(' – ') + ' ' + s.totals.join(':'), 'Изтрий', function () {
                store.games = store.games.filter(function (x) { return x.id !== g.id; });
                save(); render();
              });
            }, { 'aria-label': 'Изтрий играта' }));
        }) : h('p', { class: 'muted center' }, 'Няма запазени игри.'),
        store.games.length ? btn('Изтрий всички', 'btn danger', function () {
          ask('Изтриване', 'Всички игри ще бъдат изтрити безвъзвратно.', 'Изтрий всички', function () {
            store.games = []; store.currentId = null; save(); render();
          });
        }) : null)];
  }

  /* ---------- настройки ---------- */
  function settingsScreen() {
    var st = store.settings;
    function toggle(key, label) {
      return h('label', { class: 'check' }, h('input', {
        type: 'checkbox', checked: st[key], onchange: function (e) { st[key] = e.target.checked; save(); applySettings(); }
      }), label);
    }
    var file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: importData });
    return [header('Настройки', function () { go('home'); }),
      h('main', {},
        h('section', { class: 'card' },
          toggle('capoNoExit', 'С капо не се излиза (за нови игри)'),
          h('label', {}, 'Капо на без коз (за нови и текущата игра)', h('select', { onchange: function (e) {
            st.ntCapoDouble = e.target.value === '44';
            var g = game();
            if (g && state(g).winner === null) g.ntCapoDouble = st.ntCapoDouble;
            save();
          } }, [['35', '35 точки (капото не се удвоява)'], ['44', '44 точки (капото се удвоява)']].map(function (o) {
            return h('option', { value: o[0], selected: (o[0] === '44') === st.ntCapoDouble }, o[1]);
          }))),
          toggle('wakeLock', 'Екранът да не изгасва'),
          h('label', {}, 'Тема', h('select', { onchange: function (e) { st.theme = e.target.value; save(); applySettings(); } },
            [['auto', 'Като на устройството'], ['light', 'Светла'], ['dark', 'Тъмна']].map(function (o) {
              return h('option', { value: o[0], selected: st.theme === o[0] }, o[1]);
            })))),
        h('section', { class: 'card' },
          h('h2', {}, 'Имена на играчи'),
          h('p', { class: 'muted' }, store.names.length ? store.names.join(', ') : 'Няма запазени имена.'),
          store.names.length ? btn('Изчисти имената', 'btn danger', function () {
            ask('Изчистване', 'Запазените имена ще бъдат изтрити. Игрите остават.', 'Изчисти', function () {
              store.names = []; delete store.lastSetup; save(); render();
            });
          }) : null),
        h('section', { class: 'card' },
          h('h2', {}, 'Архив'),
          h('p', { class: 'muted' }, 'Данните са само на това устройство. Свали копие, за да ги прехвърлиш или възстановиш.'),
          h('div', { class: 'row' }, btn('Свали архив', 'btn', exportData), btn('Възстанови', 'btn', function () { file.click(); })),
          file))];
  }

  function exportData() {
    var url = URL.createObjectURL(new Blob([JSON.stringify(store)], { type: 'application/json' }));
    var a = h('a', { href: url, download: 'belot-archive.json' });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function validGame(g) {
    if (!g || typeof g.id !== 'string' || !Array.isArray(g.teams) || !Array.isArray(g.players) || !Array.isArray(g.deals)) return false;
    try { B.replay(g.deals, g); return true; } catch (e) { return false; }
  }
  function importData(e) {
    var f = e.target.files[0];
    if (!f) return;
    f.text().then(function (text) {
      var data = JSON.parse(text);
      if (!data || !Array.isArray(data.games) || !data.games.every(validGame)) throw new Error('bad');
      var have = {};
      store.games.forEach(function (g) { have[g.id] = true; });
      var added = data.games.filter(function (g) { return !have[g.id]; });
      store.games = store.games.concat(added).sort(function (a, b) { return b.created - a.created; });
      added.forEach(function (g) { rememberNames(store, g.players); });
      save();
      toast('Добавени игри: ' + added.length);
    }).catch(function () { toast('Файлът не е валиден архив.'); });
    e.target.value = '';
  }

  /* ---------- правила ---------- */
  function rulesScreen() {
    function sec(title, items) {
      return h('section', { class: 'card' }, h('h2', {}, title), h('ul', {}, items.map(function (t) { return h('li', {}, t); })));
    }
    return [header('Точкуване', function () { go('home'); }),
      h('main', {},
        sec('Точки в раздаване', ['Боя: 162 (16)', 'Всичко коз: 258 (26)', 'Без коз: 130 × 2 = 260 (26)', 'Капо: +90; на без коз общо 35 или 44 (избира се в Настройки)']),
        sec('Анонси', ['Терца 20, Кварта 50, Квинта 100', 'Каре 10/Q/K/A 100, каре 9 – 150, каре J – 200', 'Белот (K+Q коз) 20', 'На без коз няма анонси', 'Поредни и карета записва само отборът с най-силните']),
        sec('Изход', ['Изкарана: всеки записва своите точки', 'Вътре: противникът записва всичко', 'Висяща: противникът записва своите, другите остават за победителя в следващото раздаване', 'Контра ×2 / Реконтра ×4: по-силният взима всичко; при равенство всичко виси']),
        sec('Закръгляне', ['Боя: нагоре от 6', 'Всичко коз: нагоре от 4', 'Без коз: нагоре от 5', 'Ако и двата отбора са точно на границата, нагоре отива само по-слабият']),
        h('p', { class: 'muted' }, 'Правилата на различните компании се различават. При друг резултат използвай „Ръчно“.'))];
  }

  /* ---------- тема, екран, рендер ---------- */
  var lock = null, lockPending = false;
  function applyWake() {
    var want = store.settings.wakeLock && view.name !== 'home' && document.visibilityState === 'visible';
    if (!('wakeLock' in navigator)) return;
    if (want && !lock && !lockPending) {
      lockPending = true;
      navigator.wakeLock.request('screen').then(function (l) {
        lock = l;
        l.addEventListener('release', function () { lock = null; });
      }).catch(function () {}).finally(function () { lockPending = false; });
    } else if (!want && lock) {
      lock.release().catch(function () {});
      lock = null;
    }
  }
  function applySettings() {
    var t = store.settings.theme;
    if (t === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', t);
    applyWake();
  }

  var SCREENS = {
    home: homeScreen, new: newScreen, game: gameScreen, names: namesScreen, deal: dealScreen, manual: manualScreen,
    detail: detailScreen, games: gamesScreen, settings: settingsScreen, rules: rulesScreen
  };
  function render() {
    var y = window.scrollY;
    var nodes = [];
    append({ appendChild: function (n) { nodes.push(n); } }, SCREENS[view.name]());
    app.replaceChildren.apply(app, nodes);
    app.classList.toggle('dealing', view.name === 'deal');
    window.scrollTo(0, y);
    applyWake();
  }

  /* физическа клавиатура при въвеждане на точки */
  document.addEventListener('keydown', function (e) {
    if (view.name !== 'deal' || !draft.contract || draft.capo !== null || dialog.open) return;
    if (/^\d$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') press('⌫');
  });
  document.addEventListener('visibilitychange', applyWake);
  wide.addEventListener('change', function () { if (view.name === 'deal') render(); });
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installEvent = e; });
  window.addEventListener('appinstalled', function () { installEvent = null; toast('Инсталирано!'); });

  applySettings();
  var cur = game();
  if (cur && state(cur).winner === null) view = { name: 'game' };
  render();

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
})();
