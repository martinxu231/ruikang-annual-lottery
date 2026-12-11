/* 大连睿康心血管病医院 · 年会抽奖系统 */
(function () {
  'use strict';

  /* ================= 常量与工具 ================= */
  var STORAGE_KEY = 'ruikang-annual-lottery-v2';
  var seq = 0;
  function nid(prefix) { seq += 1; return (prefix || 'u') + Date.now().toString(36) + seq.toString(36); }

  var DEFAULT_PRIZES = [
    { id: 'p1', name: '特等奖', count: 1, perDraw: 1 },
    { id: 'p2', name: '一等奖', count: 3, perDraw: 1 },
    { id: 'p3', name: '二等奖', count: 6, perDraw: 3 },
    { id: 'p4', name: '三等奖', count: 12, perDraw: 6 },
    { id: 'p5', name: '幸运奖', count: 20, perDraw: 10 }
  ];

  var SAMPLE = [
    ['王建国', '心内科', '0101'], ['李慧敏', '心内科', '0102'], ['张伟', '心内科', '0103'],
    ['刘晓东', '心内科', '0104'], ['陈静', '心内科', '0105'], ['赵磊', '心内科', '0106'],
    ['孙丽华', '心内科', '0107'], ['周涛', '心内科', '0108'], ['范晓宇', '心内科', '0109'],
    ['吴海峰', '心外科', '0201'], ['郑雪', '心外科', '0202'], ['马文博', '心外科', '0203'],
    ['黄丽', '心外科', '0204'], ['徐立', '心外科', '0205'], ['侯明', '心外科', '0206'],
    ['朱志强', '麻醉科', '0301'], ['何玉梅', '麻醉科', '0302'], ['高鹏', '麻醉科', '0303'],
    ['林巧', '护理部', '0401'], ['罗芳', '护理部', '0402'], ['谢雨欣', '护理部', '0403'],
    ['韩梅', '护理部', '0404'], ['曹颖', '护理部', '0405'], ['邓小满', '护理部', '0406'],
    ['白露', '护理部', '0407'], ['冯建军', '检验科', '0501'], ['曾丽', '检验科', '0502'],
    ['彭浩', '检验科', '0503'], ['温雅', '检验科', '0504'], ['吕晓霞', '影像科', '0601'],
    ['苏文', '影像科', '0602'], ['蒋涛', '影像科', '0603'], ['常青', '影像科', '0604'],
    ['于海涛', '急诊科', '0701'], ['任静', '急诊科', '0702'], ['董雪', '急诊科', '0703'],
    ['龙飞', '急诊科', '0704'], ['余敏', '门诊部', '0801'], ['潘振宇', '门诊部', '0802'],
    ['杜娟', '门诊部', '0803'], ['岳娜', '门诊部', '0805'], ['袁文静', '行政后勤', '0901'],
    ['蔡志远', '行政后勤', '0902'], ['汤丽', '药学部', '1001'], ['汪浩', '药学部', '1002'],
    ['石红', '财务科', '1101'], ['卢艳', '财务科', '1102'], ['崔凯', '信息科', '1201'],
    ['秦芳', '体检中心', '1301'], ['江涛', '康复科', '1401'], ['魏东', '康复科', '1402']
  ];

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function makePerson(name, dept, no) {
    return { id: nid('p'), name: String(name).trim(), dept: String(dept || '未分组').trim(), no: String(no || '').trim() };
  }

  function defaultState() {
    return {
      participants: SAMPLE.map(function (r) { return makePerson(r[0], r[1], r[2]); }),
      prizes: DEFAULT_PRIZES.map(function (p) { return { id: p.id, name: p.name, count: p.count, perDraw: p.perDraw }; }),
      winners: [],
      settings: { allowRepeat: false, sound: true, speed: 56, dept: '' },
      activePrize: 'p1'
    };
  }

  var state = defaultState();

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      var data = JSON.parse(raw);
      if (!data || !Array.isArray(data.participants) || !Array.isArray(data.prizes)) return false;
      state = {
        participants: data.participants,
        prizes: data.prizes,
        winners: Array.isArray(data.winners) ? data.winners : [],
        settings: Object.assign({ allowRepeat: false, sound: true, speed: 56, dept: '' }, data.settings || {}),
        activePrize: data.activePrize || (data.prizes[0] && data.prizes[0].id) || ''
      };
      return true;
    } catch (e) { return false; }
  }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* 忽略 */ }
  }

  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove('on'); }, 2200);
  }

  function fmtTime(ts) {
    var d = new Date(ts);
    if (isNaN(d.getTime())) return '';
    function pad(n) { return n < 10 ? '0' + n : '' + n; }
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' '
      + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }

  /* ================= 音效 ================= */
  var actx = null;
  function beep(freq, dur, type, vol) {
    if (!state.settings.sound) return;
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      var o = actx.createOscillator();
      var g = actx.createGain();
      o.type = type || 'sine';
      o.frequency.value = freq;
      var t = actx.currentTime;
      g.gain.setValueAtTime(vol == null ? 0.05 : vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(actx.destination);
      o.start(t); o.stop(t + dur + 0.03);
    } catch (e) { /* 忽略 */ }
  }

  /* ================= 礼花 ================= */
  var cv = $('#confetti');
  var ctx = cv.getContext('2d');
  var parts = [];
  var rafId = null;
  var DPR = window.devicePixelRatio || 1;

  function sizeCanvas() {
    DPR = window.devicePixelRatio || 1;
    cv.width = Math.floor(window.innerWidth * DPR);
    cv.height = Math.floor(window.innerHeight * DPR);
  }
  sizeCanvas();
  window.addEventListener('resize', sizeCanvas);

  function confetti(intensity) {
    var n = Math.round(150 * (intensity || 1));
    var colors = ['#f3cf8a', '#e2a94f', '#c1121f', '#ff6b6b', '#fff3d6', '#ffd166', '#ffffff'];
    for (var i = 0; i < n; i++) {
      parts.push({
        x: Math.random() * cv.width,
        y: -Math.random() * cv.height * 0.35,
        vx: (Math.random() - 0.5) * 5 * DPR,
        vy: (Math.random() * 2 + 1.4) * DPR,
        w: (5 + Math.random() * 7) * DPR,
        h: (9 + Math.random() * 11) * DPR,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.24,
        c: colors[(Math.random() * colors.length) | 0],
        life: 0
      });
    }
    if (!rafId) rafId = requestAnimationFrame(stepConfetti);
  }

  function stepConfetti() {
    ctx.clearRect(0, 0, cv.width, cv.height);
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.life++;
      p.vy += 0.09 * DPR;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
      if (p.y > cv.height + 60 * DPR || p.life > 460) parts.splice(i, 1);
    }
    if (parts.length) {
      rafId = requestAnimationFrame(stepConfetti);
    } else {
      rafId = null;
      ctx.clearRect(0, 0, cv.width, cv.height);
    }
  }

  /* ================= 数据查询 ================= */
  function getPrize(id) {
    for (var i = 0; i < state.prizes.length; i++) if (state.prizes[i].id === id) return state.prizes[i];
    return null;
  }
  function wonCount(prizeId) {
    var n = 0;
    for (var i = 0; i < state.winners.length; i++) if (state.winners[i].prizeId === prizeId) n++;
    return n;
  }
  function nextRound(prizeId) {
    var set = {};
    for (var i = 0; i < state.winners.length; i++) {
      if (state.winners[i].prizeId === prizeId) set[state.winners[i].round] = 1;
    }
    return Object.keys(set).length + 1;
  }
  function eligible() {
    var won = {};
    for (var i = 0; i < state.winners.length; i++) won[state.winners[i].uid] = 1;
    var dept = state.settings.dept || '';
    return state.participants.filter(function (p) {
      if (!state.settings.allowRepeat && won[p.id]) return false;
      if (dept && p.dept !== dept) return false;
      return true;
    });
  }
  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  /* ================= 抽奖核心 ================= */
  var rollTimer = null;
  var rolling = false;
  var pending = null;
  var held = null;
  var tickCount = 0;

  function cols(n) {
    if (n <= 4) return n;
    if (n <= 6) return 3;
    if (n <= 8) return 4;
    return 5;
  }

  function buildSlots(n) {
    var box = $('#slots');
    var html = '';
    for (var i = 0; i < n; i++) {
      html += '<div class="slot"><span class="s-name">?</span><span class="s-dept">虚位以待</span></div>';
    }
    box.className = 'slots cols-' + cols(n);
    box.innerHTML = html;
  }

  function setSlot(node, name, dept, locked) {
    if (!node) return;
    var a = node.querySelector('.s-name');
    var b = node.querySelector('.s-dept');
    if (a) a.textContent = name;
    if (b) b.textContent = dept || '';
    node.classList.toggle('locked', !!locked);
    node.classList.toggle('rolling', !locked);
  }

  function renderPrizeBar() {
    var box = $('#prizeBar');
    if (!state.prizes.length) {
      box.innerHTML = '<div class="hint">还没有奖项，请到「名单与奖项」里添加</div>';
      return;
    }
    if (!getPrize(state.activePrize)) state.activePrize = state.prizes[0].id;
    box.innerHTML = state.prizes.map(function (p) {
      return '<button class="prize-chip' + (p.id === state.activePrize ? ' active' : '') + '" data-prize="' + esc(p.id) + '">'
        + '<span class="p-name">' + esc(p.name) + '</span>'
        + '<span class="p-meta">已抽 ' + wonCount(p.id) + ' / ' + p.count + '</span>'
        + '</button>';
    }).join('');
  }

  function updateStat() {
    var pool = eligible().length;
    var won = state.winners.length;
    var total = state.participants.length;
    var dept = state.settings.dept;
    $('#drawStat').innerHTML = '<span>可参与 <b>' + pool + '</b> 人</span>'
      + '<span>已中奖 <b>' + won + '</b> 人</span>'
      + '<span>在册 <b>' + total + '</b> 人</span>'
      + (dept ? '<span>范围 <b>' + esc(dept) + '</b></span>' : '');
  }

  function renderRecent() {
    var box = $('#recent');
    if (!state.winners.length) { box.innerHTML = ''; return; }
    var last = state.winners.slice(-6);
    box.innerHTML = '<span>最近中奖</span>' + last.map(function (w) {
      return '<span><b>' + esc(w.name) + '</b>（' + esc(w.dept || '') + '）</span>';
    }).join('');
  }

  function renderDraw() {
    renderPrizeBar();
    updateStat();
    renderRecent();
    if (!rolling) {
      var prize = getPrize(state.activePrize);
      if (held && held.length) {
        if ($('#slots').children.length !== held.length) buildSlots(held.length);
        $$('#slots .slot').forEach(function (node, i) {
          var w = held[i];
          if (w) setSlot(node, w.name, w.dept, true);
        });
        $('#stageHead').textContent = (held[0] && held[0].prizeName ? held[0].prizeName : '') + ' · 恭喜以下 ' + held.length + ' 位';
      } else if (prize) {
        var n = Math.min(prize.perDraw || 1, Math.max(1, prize.count - wonCount(prize.id)));
        buildSlots(n);
        $('#stageHead').textContent = prize.name + ' · 第 ' + nextRound(prize.id) + ' 轮 · 名额 ' + prize.count + ' 人';
      } else {
        buildSlots(1);
        $('#stageHead').textContent = '准备开始';
      }
      setButton(false);
    }
  }

  function setButton(isRolling) {
    var btn = $('#btnRoll');
    if (isRolling) {
      btn.textContent = '停 止';
      btn.classList.add('stop');
    } else {
      var prize = getPrize(state.activePrize);
      var left = prize ? prize.count - wonCount(prize.id) : 0;
      btn.textContent = left > 0 ? '开 始 抽 奖' : '本奖项已抽完';
      btn.classList.remove('stop');
    }
  }

  function startRoll() {
    if (rolling) return;
    if (!state.participants.length) { toast('名单是空的，请先到「名单与奖项」导入人员'); return; }
    var prize = getPrize(state.activePrize);
    if (!prize) { toast('请先添加奖项'); return; }
    var left = prize.count - wonCount(prize.id);
    if (left <= 0) { toast(prize.name + ' 名额已抽完，可切换其他奖项'); return; }
    var pool = eligible();
    if (!pool.length) { toast('没有可参与抽奖的人员，请检查名单或去重设置'); return; }

    var n = Math.max(1, Math.min(prize.perDraw || 1, left, pool.length));
    pending = { prize: prize, n: n, pool: pool, round: nextRound(prize.id) };
    rolling = true;
    held = null;
    tickCount = 0;

    buildSlots(n);
    tick();
    rollTimer = setInterval(tick, Math.max(20, state.settings.speed || 56));
    $('#stageHead').textContent = prize.name + ' · 第 ' + pending.round + ' 轮 · 抽取 ' + n + ' 人';
    setButton(true);
    updateStat();
  }

  function tick() {
    if (!pending) return;
    var nodes = $$('#slots .slot');
    for (var i = 0; i < nodes.length; i++) {
      var p = pending.pool[Math.floor(Math.random() * pending.pool.length)];
      setSlot(nodes[i], p.name, p.dept, false);
    }
    tickCount++;
    if (tickCount % 3 === 0) beep(1250, 0.012, 'square', 0.018);
  }

  function stopRoll() {
    if (!rolling || !pending) return;
    rolling = false;
    clearInterval(rollTimer);
    rollTimer = null;

    var prize = pending.prize;
    var n = pending.n;
    var pool = pending.pool.slice();
    shuffle(pool);
    var picks = pool.slice(0, n);
    var round = pending.round;
    var now = new Date().toISOString();

    picks.forEach(function (p) {
      state.winners.push({
        uid: p.id, name: p.name, dept: p.dept, no: p.no,
        prizeId: prize.id, prizeName: prize.name, round: round, ts: now
      });
    });

    held = picks.map(function (p) {
      return { name: p.name, dept: p.dept, prizeName: prize.name };
    });
    pending = null;
    save();

    var nodes = $$('#slots .slot');
    if (nodes.length !== picks.length) buildSlots(picks.length);
    nodes = $$('#slots .slot');
    picks.forEach(function (p, i) {
      var node = nodes[i];
      if (node) {
        node.style.animationDelay = (i * 0.08) + 's';
        setSlot(node, p.name, p.dept, true);
      }
    });

    $('#stageHead').textContent = prize.name + ' · 第 ' + round + ' 轮 · 恭喜 ' + picks.length + ' 位';
    confetti(1);
    beep(880, 0.18, 'sine', 0.06);
    setTimeout(function () { beep(1174, 0.2, 'sine', 0.05); }, 150);
    setTimeout(function () { beep(1568, 0.36, 'sine', 0.045); }, 320);

    renderPrizeBar();
    updateStat();
    renderRecent();
    setButton(false);
  }

  function clearConfetti() {
    parts.length = 0;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    ctx.clearRect(0, 0, cv.width, cv.height);
  }

  function cancelRoll() {
    if (!rolling) return;
    rolling = false;
    clearInterval(rollTimer);
    rollTimer = null;
    pending = null;
    setButton(false);
  }

  function toggleRoll() {
    if (location.hash !== '#draw' && location.hash !== '') location.hash = '#draw';
    if (rolling) stopRoll(); else startRoll();
  }

  function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        (document.documentElement.requestFullscreen || function () {}).call(document.documentElement);
      } else {
        document.exitFullscreen();
      }
    } catch (e) { /* 忽略 */ }
  }

  /* ================= 中奖名单 ================= */
  function renderWinners() {
    var sel = $('#winnerFilter');
    var cur = sel.value || 'all';
    var opts = '<option value="all">全部奖项</option>' + state.prizes.map(function (p) {
      return '<option value="' + esc(p.id) + '">' + esc(p.name) + '（' + wonCount(p.id) + '）</option>';
    }).join('');
    if (state.prizes.some(function (p) { return p.id === cur; }) || cur === 'all') {
      sel.innerHTML = opts;
      sel.value = cur;
    } else {
      sel.innerHTML = opts;
    }

    var rows = state.winners.slice().reverse();
    if (sel.value !== 'all') rows = rows.filter(function (w) { return w.prizeId === sel.value; });

    var box = $('#winnerTable');
    if (!rows.length) {
      box.innerHTML = '<div class="empty">还没有中奖记录，去抽奖大屏开始吧</div>';
    } else {
      var html = '<table><thead><tr><th>序号</th><th>奖项</th><th>轮次</th><th>姓名</th><th>科室</th><th>工号</th><th>中奖时间</th><th></th></tr></thead><tbody>';
      rows.forEach(function (w, i) {
        html += '<tr>'
          + '<td class="num">' + (rows.length - i) + '</td>'
          + '<td>' + esc(w.prizeName) + '</td>'
          + '<td class="num">第 ' + w.round + ' 轮</td>'
          + '<td><b>' + esc(w.name) + '</b></td>'
          + '<td>' + esc(w.dept || '') + '</td>'
          + '<td class="num">' + esc(w.no || '') + '</td>'
          + '<td class="num">' + esc(fmtTime(w.ts)) + '</td>'
          + '<td><button class="btn sm danger" data-undo="' + esc(w.uid) + '" data-prize="' + esc(w.prizeId) + '">撤销</button></td>'
          + '</tr>';
      });
      html += '</tbody></table>';
      box.innerHTML = html;
    }

    var per = state.prizes.map(function (p) {
      return '<span>' + esc(p.name) + ' <b>' + wonCount(p.id) + '</b>/' + p.count + '</span>';
    }).join('');
    $('#winnerStats').innerHTML = '<span>合计中奖 <b>' + state.winners.length + '</b> 人</span>' + per;
  }

  function undoWinner(uid, prizeId) {
    var idx = -1;
    for (var i = 0; i < state.winners.length; i++) if (state.winners[i].uid === uid) idx = i;
    if (idx < 0) return;
    var w = state.winners[idx];
    if (!window.confirm('撤销「' + w.name + '」的' + w.prizeName + '中奖记录？')) return;
    state.winners.splice(idx, 1);
    held = null;
    save();
    renderWinners();
    toast('已撤销 ' + w.name + ' 的中奖记录');
  }

  function exportWinners() {
    if (!state.winners.length) { toast('还没有中奖记录可导出'); return; }
    var rows = [['序号', '奖项', '轮次', '姓名', '科室', '工号', '中奖时间']];
    state.winners.forEach(function (w, i) {
      rows.push([i + 1, w.prizeName, '第' + w.round + '轮', w.name, w.dept || '', w.no || '', fmtTime(w.ts)]);
    });
    var csv = '\ufeff' + rows.map(function (r) {
      return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(',');
    }).join('\r\n');
    download('大连睿康心血管病医院_年会中奖名单_' + dateStamp() + '.csv', csv);
  }

  function dateStamp() {
    var d = new Date();
    function p(n) { return n < 10 ? '0' + n : '' + n; }
    return '' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate());
  }

  function download(name, text) {
    try {
      var blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
      toast('已开始下载：' + name);
    } catch (e) {
      toast('导出失败，请换用 Chrome / Edge 浏览器');
    }
  }

  /* ================= 名单解析 ================= */
  function normalizeRow(cells) {
    var t = cells.map(function (v) {
      return String(v == null ? '' : v).trim().replace(/^["']|["']$/g, '');
    }).filter(function (s) { return s !== ''; });
    if (!t.length) return null;
    if (/^(序号|编号|no\.?|index)$/i.test(t[0]) && t.length > 1) t = t.slice(1);
    if (t.length > 1 && /^\d{1,4}$/.test(t[0])) t = t.slice(1);
    var name = t[0];
    if (!name || name.length > 20) return null;
    if (/^[\d\s\-—/]+$/.test(name)) return null;
    var dept = '';
    var no = '';
    for (var i = 1; i < t.length; i++) {
      var v = t[i];
      if (!no && /^[A-Za-z]{0,4}\d{2,10}$/.test(v)) { no = v; continue; }
      if (!dept) dept = v;
    }
    return { name: name, dept: dept || '未分组', no: no };
  }

  function parseText(text) {
    var lines = String(text).replace(/\r\n?/g, '\n').split('\n');
    var out = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      if (i === 0 && /姓名|名字|员工|名单|name/i.test(line) && !/[，,]\s*\S+[，,]\s*\d/.test(line)) continue;
      var cells = line.split(/[\t,，;；|]+|\s+/);
      var r = normalizeRow(cells);
      if (r) out.push(r);
    }
    return out;
  }

  function parseWorkbook(rows) {
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      var r = normalizeRow(rows[i] || []);
      if (r) out.push(r);
    }
    return out;
  }

  function importParsed(list, mode) {
    if (!list || !list.length) { toast('没有解析到有效人员，请检查格式（每行：姓名,科室,工号）'); return; }
    var base = mode === 'append' ? state.participants.slice() : [];
    var seen = {};
    base.forEach(function (p) { seen[p.name + '|' + p.dept + '|' + p.no] = 1; });
    var added = 0;
    list.forEach(function (r) {
      var k = r.name + '|' + (r.dept || '未分组') + '|' + (r.no || '');
      if (seen[k]) return;
      seen[k] = 1;
      base.push(makePerson(r.name, r.dept, r.no));
      added++;
    });
    state.participants = base;
    var valid = {};
    state.participants.forEach(function (p) { valid[p.id] = 1; });
    state.winners = state.winners.filter(function (w) { return valid[w.uid] || state.settings.allowRepeat; });
    save();
    renderSetup();
    renderDraw();
    toast('导入完成：新增 ' + added + ' 人，当前共 ' + state.participants.length + ' 人');
  }

  function readFile(file) {
    var name = (file.name || '').toLowerCase();
    var isExcel = /\.(xlsx|xls)$/.test(name);
    var reader = new FileReader();

    reader.onload = function () {
      try {
        if (isExcel) {
          if (!window.XLSX) { toast('Excel 解析库未加载（可能无网络），请另存为 CSV 后上传'); return; }
          var wb = XLSX.read(new Uint8Array(reader.result), { type: 'array' });
          var sheet = wb.Sheets[wb.SheetNames[0]];
          var rows = XLSX.utils.sheet_to_json(sheet, { header: 1, blankrows: false, defval: '' });
          var list = parseWorkbook(rows);
          if (!list.length) { toast('表格里没有读到内容，请检查第一列是否为姓名'); return; }
          importParsed(list, currentMode());
        } else {
          var text = decodeBuffer(reader.result);
          importParsed(parseText(text), currentMode());
        }
      } catch (e) {
        toast('文件解析失败：' + (e && e.message ? e.message : '格式不支持'));
      }
    };
    reader.onerror = function () { toast('文件读取失败，请重试'); };

    if (isExcel) reader.readAsArrayBuffer(file);
    else reader.readAsArrayBuffer(file);
  }

  function decodeBuffer(buf) {
    var bytes = new Uint8Array(buf);
    var text = '';
    try {
      text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    } catch (e) { text = ''; }
    if (text.indexOf('\ufffd') >= 0) {
      try {
        var gbk = new TextDecoder('gbk').decode(bytes);
        if (gbk && gbk.indexOf('\ufffd') < 0) text = gbk;
      } catch (e) { /* 浏览器不支持 gbk 就保留 utf-8 结果 */ }
    }
    return text.replace(/^\ufeff/, '');
  }

  function currentMode() {
    var el = document.querySelector('input[name="importMode"]:checked');
    return el ? el.value : 'replace';
  }

  /* ================= 设置页渲染 ================= */
  function renderRoster() {
    var total = state.participants.length;
    var depts = {};
    state.participants.forEach(function (p) { depts[p.dept] = (depts[p.dept] || 0) + 1; });
    var deptCount = Object.keys(depts).length;
    $('#rosterStats').innerHTML = '<span>在册 <b>' + total + '</b> 人</span><span>科室 <b>' + deptCount + '</b> 个</span><span>已中奖 <b>' + state.winners.length + '</b> 人</span>';

    // 科室筛选
    var sel = $('#deptFilter');
    var curDept = state.settings.dept || '';
    var opts = '<option value="">全部科室</option>' + Object.keys(depts).sort().map(function (d) {
      return '<option value="' + esc(d) + '">' + esc(d) + '（' + depts[d] + '）</option>';
    }).join('');
    sel.innerHTML = opts;
    if (curDept && depts[curDept]) sel.value = curDept; else { sel.value = ''; state.settings.dept = ''; }

    var box = $('#rosterTable');
    if (!total) {
      box.innerHTML = '<div class="empty">名单为空，粘贴或上传后可开始抽奖</div>';
      return;
    }
    var limit = 300;
    var list = state.participants.slice(0, limit);
    var html = '<table><thead><tr><th>序号</th><th>姓名</th><th>科室</th><th>工号</th><th></th></tr></thead><tbody>';
    list.forEach(function (p, i) {
      html += '<tr><td class="num">' + (i + 1) + '</td><td>' + esc(p.name) + '</td><td>' + esc(p.dept) + '</td>'
        + '<td class="num">' + esc(p.no || '') + '</td>'
        + '<td><button class="btn sm danger" data-delperson="' + esc(p.id) + '">删除</button></td></tr>';
    });
    html += '</tbody></table>';
    if (total > limit) html += '<div class="empty" style="padding:14px">仅显示前 ' + limit + ' 条，共 ' + total + ' 人</div>';
    box.innerHTML = html;
  }

  function renderPrizeRows() {
    var box = $('#prizeRows');
    if (!state.prizes.length) {
      box.innerHTML = '<div class="empty" style="padding:18px">还没有奖项</div>';
      return;
    }
    box.innerHTML = state.prizes.map(function (p, idx) {
      return '<div class="prow" data-idx="' + idx + '">'
        + '<input class="in" data-field="name" value="' + esc(p.name) + '" placeholder="奖项名称">'
        + '<input class="in" type="number" min="0" step="1" data-field="count" value="' + p.count + '">'
        + '<input class="in" type="number" min="1" step="1" data-field="perDraw" value="' + p.perDraw + '">'
        + '<span class="pwon">已抽 ' + wonCount(p.id) + ' / ' + p.count + '</span>'
        + '<button class="btn sm danger" data-act="delPrize" data-idx="' + idx + '">删除</button>'
        + '</div>';
    }).join('');
  }

  function renderSetup() {
    renderRoster();
    renderPrizeRows();
    $('#speedInput').value = state.settings.speed;
    $('#chkRepeat').checked = !!state.settings.allowRepeat;
    $('#chkSound').checked = !!state.settings.sound;
  }

  /* ================= 事件绑定 ================= */
  function bind() {
    // 导航
    window.addEventListener('hashchange', route);

    // 奖项芯片
    $('#prizeBar').addEventListener('click', function (e) {
      var chip = e.target.closest('[data-prize]');
      if (!chip) return;
      if (rolling) { toast('正在抽奖，先停止再切换奖项'); return; }
      state.activePrize = chip.getAttribute('data-prize');
      held = null;
      save();
      renderDraw();
    });

    // 抽奖按钮
    $('#btnRoll').addEventListener('click', function () {
      if (rolling) stopRoll(); else startRoll();
    });

    // 点舞台也抽奖
    $('#slots').addEventListener('click', function () {
      if (rolling) stopRoll(); else startRoll();
    });

    // 键盘
    document.addEventListener('keydown', function (e) {
      var t = e.target;
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        toggleRoll();
      } else if (e.key === 'f' || e.key === 'F' || e.key === 'F11') {
        if (e.key === 'F11') return;
        e.preventDefault();
        toggleFullscreen();
      }
    });

    // 中奖名单
    $('#winnerFilter').addEventListener('change', renderWinners);
    $('#winnerTable').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-undo]');
      if (!btn) return;
      undoWinner(btn.getAttribute('data-undo'), btn.getAttribute('data-prize'));
    });

    // 设置页
    var setup = $('#view-setup');

    setup.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-act]');
      if (!btn) return;
      var act = btn.getAttribute('data-act');

      if (act === 'gotoDraw') { location.hash = '#draw'; return; }
      if (act === 'pickFile') { $('#fileInput').click(); return; }

      if (act === 'importPaste') {
        var txt = $('#pasteBox').value;
        if (!txt.trim()) { toast('先粘贴名单内容'); return; }
        importParsed(parseText(txt), currentMode());
        return;
      }
      if (act === 'fillSample') {
        if (!window.confirm('用 51 位示例人员替换当前名单？')) return;
        state.participants = SAMPLE.map(function (r) { return makePerson(r[0], r[1], r[2]); });
        state.winners = [];
        held = null;
        save(); renderSetup(); renderDraw();
        toast('已载入示例名单，正式使用前请替换为真实名单');
        return;
      }
      if (act === 'clearRoster') {
        if (!window.confirm('清空全部 ' + state.participants.length + ' 位参会人员？中奖记录也会一并清空。')) return;
        state.participants = [];
        state.winners = [];
        held = null;
        save(); renderSetup(); renderDraw();
        toast('名单已清空');
        return;
      }
      if (act === 'downloadTemplate') {
        var tpl = '\ufeff姓名,科室,工号\r\n王建国,心内科,0101\r\n李慧敏,心内科,0102\r\n张伟,心外科,0201\r\n';
        download('参会名单模板.csv', tpl);
        return;
      }
      if (act === 'addOne') {
        var nm = $('#addName').value.trim();
        if (!nm) { toast('请填写姓名'); return; }
        state.participants.push(makePerson(nm, $('#addDept').value.trim() || '未分组', $('#addNo').value.trim()));
        $('#addName').value = ''; $('#addDept').value = ''; $('#addNo').value = '';
        save(); renderSetup(); renderDraw();
        toast('已添加 ' + nm);
        return;
      }
      if (act === 'addPrize') {
        state.prizes.push({ id: nid('pr'), name: '新奖项', count: 1, perDraw: 1 });
        save(); renderPrizeRows(); renderPrizeBar();
        return;
      }
      if (act === 'delPrize') {
        var idx = parseInt(btn.getAttribute('data-idx'), 10);
        var prize = state.prizes[idx];
        if (!prize) return;
        var wn = wonCount(prize.id);
        var msg = '删除奖项「' + prize.name + '」？' + (wn ? '该奖项已有 ' + wn + ' 条中奖记录，将一并删除。' : '');
        if (!window.confirm(msg)) return;
        state.prizes.splice(idx, 1);
        state.winners = state.winners.filter(function (w) { return w.prizeId !== prize.id; });
        if (!getPrize(state.activePrize)) state.activePrize = state.prizes[0] ? state.prizes[0].id : '';
        held = null;
        save(); renderPrizeRows(); renderPrizeBar(); renderDraw(); renderWinners();
        toast('已删除奖项');
        return;
      }
      if (act === 'resetPrizes') {
        if (!window.confirm('恢复默认奖项结构？已抽出的中奖记录会保留。')) return;
        state.prizes = DEFAULT_PRIZES.map(function (p) { return { id: p.id, name: p.name, count: p.count, perDraw: p.perDraw }; });
        state.winners = state.winners.filter(function (w) { return getPrize(w.prizeId); });
        state.activePrize = state.prizes[0].id;
        held = null;
        save(); renderPrizeRows(); renderPrizeBar(); renderDraw();
        return;
      }
      if (act === 'exportRoster') {
        if (!state.participants.length) { toast('名单为空'); return; }
        var rows = [['序号', '姓名', '科室', '工号']];
        state.participants.forEach(function (p, i) { rows.push([i + 1, p.name, p.dept, p.no || '']); });
        var csv = '\ufeff' + rows.map(function (r) {
          return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(',');
        }).join('\r\n');
        download('参会名单_' + dateStamp() + '.csv', csv);
        return;
      }
      if (act === 'resetAll') {
        if (!window.confirm('恢复出厂设置：清空名单、中奖记录，奖项回到默认。此操作不可撤销。')) return;
        state = defaultState();
        held = null;
        save(); renderSetup(); renderDraw(); renderWinners();
        toast('已恢复初始状态');
        return;
      }
    });

    setup.addEventListener('click', function (e) {
      var del = e.target.closest('[data-delperson]');
      if (!del) return;
      var id = del.getAttribute('data-delperson');
      var p = state.participants.filter(function (x) { return x.id === id; })[0];
      if (!p) return;
      if (!window.confirm('从名单中删除「' + p.name + '」？')) return;
      state.participants = state.participants.filter(function (x) { return x.id !== id; });
      state.winners = state.winners.filter(function (w) { return w.uid !== id; });
      held = null;
      save(); renderSetup(); renderDraw();
      return;
    });

    // 奖项字段修改
    $('#prizeRows').addEventListener('input', function (e) {
      var input = e.target;
      var field = input.getAttribute('data-field');
      if (!field) return;
      var row = input.closest('.prow');
      var idx = parseInt(row.getAttribute('data-idx'), 10);
      var prize = state.prizes[idx];
      if (!prize) return;
      if (field === 'name') {
        prize.name = input.value || '未命名奖项';
      } else {
        var v = parseInt(input.value, 10);
        if (isNaN(v)) v = field === 'count' ? 0 : 1;
        if (field === 'count') prize.count = Math.max(0, v);
        else prize.perDraw = Math.max(1, v);
      }
      save();
      renderPrizeBar();
    });

    // 规则
    $('#deptFilter').addEventListener('change', function () {
      state.settings.dept = this.value;
      held = null;
      save(); renderDraw(); updateStat();
      toast(this.value ? '抽奖范围：' + this.value : '抽奖范围：全部科室');
    });
    $('#speedInput').addEventListener('change', function () {
      var v = parseInt(this.value, 10);
      if (isNaN(v) || v < 20) v = 20;
      if (v > 400) v = 400;
      this.value = v;
      state.settings.speed = v;
      save();
    });
    $('#chkRepeat').addEventListener('change', function () {
      state.settings.allowRepeat = this.checked;
      save(); renderDraw();
      toast(this.checked ? '已允许重复中奖' : '已开启中奖去重');
    });
    $('#chkSound').addEventListener('change', function () {
      state.settings.sound = this.checked;
      save();
      if (this.checked) beep(1046, 0.1, 'sine', 0.05);
    });

    // 文件选择
    $('#fileInput').addEventListener('change', function () {
      var f = this.files && this.files[0];
      if (!f) return;
      readFile(f);
      this.value = '';
    });

    // 中奖名单页工具按钮
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-act]');
      if (!btn) return;
      var act = btn.getAttribute('data-act');
      if (act === 'exportWinners') exportWinners();
      if (act === 'clearWinners') {
        if (!state.winners.length) { toast('还没有中奖记录'); return; }
        if (!window.confirm('清空全部 ' + state.winners.length + ' 条中奖记录？抽奖名额会重新释放。')) return;
        state.winners = [];
        held = null;
        save(); renderWinners(); renderDraw(); renderPrizeBar(); updateStat();
        toast('中奖记录已清空');
      }
    });
  }

  /* ================= 路由 ================= */
  function route() {
    var h = (location.hash || '#draw').replace('#', '');
    if (['draw', 'winners', 'setup'].indexOf(h) < 0) h = 'draw';
    ['draw', 'winners', 'setup'].forEach(function (v) {
      document.getElementById('view-' + v).classList.toggle('active', v === h);
    });
    $$('.tabs a').forEach(function (a) {
      a.classList.toggle('on', a.getAttribute('data-view') === h);
    });
    if (h !== 'draw' && rolling) cancelRoll();
    if (h !== 'draw') clearConfetti();
    if (h === 'draw') renderDraw();
    if (h === 'winners') renderWinners();
    if (h === 'setup') renderSetup();
  }

  /* ================= 启动 ================= */
  load();
  bind();
  route();
  if (!location.hash) location.hash = '#draw';

  // 首次进入时给一点提示
  setTimeout(function () {
    if (!state.winners.length && state.participants.length) {
      $('#stageHead').textContent = '按空格或点「开始抽奖」，为 ' + (getPrize(state.activePrize) || { name: '奖项' }).name + ' 抽取';
    }
  }, 60);
})();
