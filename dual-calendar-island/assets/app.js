/* 双历法海岛 · 图形入口控制器（纯 vanilla JS，逻辑全部在 engine.js / scenario.js） */
(function () {
  'use strict';
  const D = window.DualCalendar;
  const DATA = window.ISLAND_DATA;
  const SC = window.IslandScenario;
  if (!D || !DATA || !SC) {
    document.getElementById('view').innerHTML =
      '<div class="card"><h2>资源加载失败</h2><p>请通过 index.html 打开本项目，并确认 assets/ 下的 engine.js、island-data.js、scenario.js 存在。</p></div>';
    return;
  }

  const SAVE_KEY = 'dual-calendar-island:autosave:v1';
  const REF = DATA.reference;
  const PATCH = REF.singleInputMutation.patch;

  let state = D.createInitialState(DATA);
  let view = 'map';
  let clockFocus = null;
  let toastTimer = null;

  const $ = (sel, root) => (root || document).querySelector(sel);
  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  function activeData() { return D.activeData(DATA, state); }
  function regionOfCalendar(calId) { return DATA.regions.find((r) => r.calendarId === calId); }
  function currentRegion() { return D.regionById(DATA, state.regionId) || DATA.regions[0]; }

  function toast(msg, kind) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'show ' + (kind || '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.className = ''; }, 2800);
  }

  function persist() {
    try { localStorage.setItem(SAVE_KEY, D.serializeState(state)); } catch (e) { /* 隐私模式等忽略 */ }
    renderTopbar();
  }

  /* ---------------- 顶栏 / 导航 ---------------- */

  function renderTopbar() {
    const region = currentRegion();
    const local = D.worldToLocal(activeData(), region.calendarId, state.worldDay);
    $('#worldclock').innerHTML =
      '<div class="wc-main"><span class="wc-w">W-' + state.worldDay + '</span>' +
      '<span class="wc-iso">' + D.isoDate(state.worldDay, DATA) + ' · 世界钟</span></div>' +
      '<div class="wc-sep"></div>' +
      '<div class="wc-local"><span class="badge badge-teal">' + esc(region.name) + ' · ' +
      esc(DATA.calendars[region.calendarId].name) + '</span><div>' + esc(local.label) + '</div></div>';
  }

  const NAV = [
    { view: 'map', icon: '岛', label: '关卡地图' },
    { view: 'clock', icon: '钟', label: '世界时钟' },
    { view: 'troupe', icon: '剧', label: '剧团接续' },
    { view: 'festivals', icon: '庆', label: '节庆与任务' },
    { view: 'tickets', icon: '票', label: '票务核销' },
    { view: 'adjust', icon: '历', label: '调历抉择' },
    { view: 'review', icon: '照', label: '对照复盘' },
    { view: 'saves', icon: '档', label: '存档样档' }
  ];

  function renderNav() {
    $('#sidenav').innerHTML = NAV.map((n) =>
      '<button class="nav-btn' + (view === n.view ? ' active' : '') + '" data-act="nav" data-view="' + n.view + '">' +
      '<span class="nav-ico">' + n.icon + '</span><span>' + n.label + '</span></button>'
    ).join('') +
    '<div class="nav-sep"></div>' +
    '<a class="nav-btn nav-ext" href="小样/mini-sample.html" target="_blank" rel="noopener">' +
    '<span class="nav-ico">样</span><span>双年历小样 ↗</span></a>';
  }

  function render() {
    renderNav();
    renderTopbar();
    $('#view').innerHTML = VIEWS[view]();
    window.scrollTo({ top: 0 });
  }
  function persistRender() { persist(); render(); }

  /* ---------------- 弹窗 / Toast ---------------- */

  function showReport(report) {
    const lines = report.checks.map((c, i) =>
      '<div class="report-line ' + (c.ok ? 'pass' : 'fail') + '">' +
      '<span class="r-mark">' + (c.ok ? '✓' : '×') + '</span>' +
      '<div><div><strong>' + String(i + 1).padStart(2, '0') + ' · ' + esc(c.title) + '</strong></div>' +
      (c.detail ? '<div class="report-detail">' + esc(c.detail) + '</div>' : '') +
      '</div></div>').join('');
    $('#modal-root').innerHTML =
      '<div class="modal-backdrop" data-act="close-modal">' +
      '<div class="modal" role="dialog" aria-modal="true" aria-label="验收报告">' +
      '<div class="modal-head"><h2>双历法海岛 · 验收报告</h2>' +
      '<span class="badge ' + (report.ok ? 'badge-green' : 'badge-red') + '">' +
      report.passed + ' / ' + report.total + ' 通过</span>' +
      '<button class="btn btn-ghost btn-sm modal-close" data-act="close-modal">关闭</button></div>' +
      '<div class="btn-row" style="margin-bottom:12px">' +
      '<button class="btn btn-primary btn-sm" data-act="rerun-report">重新运行全部验收</button>' +
      '<span class="small muted">与 <code>node tools/acceptance.js</code>、<code>node --test</code> 同一套断言</span></div>' +
      lines + '</div></div>';
  }
  function closeModal() { $('#modal-root').innerHTML = ''; }

  /* ---------------- 视图：关卡地图 ---------------- */

  function islandSVG(kind, color) {
    if (kind === 'reef') {
      return '<svg class="node-illus" viewBox="0 0 200 96" preserveAspectRatio="none">' +
        '<rect width="200" height="96" fill="#cfeaf2"/>' +
        '<path d="M0 62 Q50 50 100 60 T200 58 V96 H0 Z" fill="#e8d9b0"/>' +
        '<ellipse cx="100" cy="66" rx="58" ry="16" fill="#d9c48f"/>' +
        '<path d="M78 60 l6 -26 l8 26 z" fill="#b45309"/><path d="M96 62 l5 -34 l9 34 z" fill="#d97706"/>' +
        '<path d="M120 62 l4 -20 l7 20 z" fill="#92400e"/><circle cx="40" cy="24" r="10" fill="#fde68a"/>' +
        '<path d="M0 74 Q40 68 80 74 T160 74 T200 72" stroke="#7dd3fc" stroke-width="3" fill="none"/></svg>';
    }
    return '<svg class="node-illus" viewBox="0 0 200 96" preserveAspectRatio="none">' +
      '<rect width="200" height="96" fill="#bfe3ee"/>' +
      '<path d="M0 60 Q60 48 110 58 T200 56 V96 H0 Z" fill="#e8d9b0"/>' +
      '<ellipse cx="104" cy="64" rx="62" ry="15" fill="#d9c48f"/>' +
      '<rect x="96" y="26" width="12" height="40" rx="2" fill="#f8fafc"/>' +
      '<path d="M92 28 h20 l-4 -12 h-12 z" fill="#0f766e"/>' +
      '<rect x="99" y="38" width="6" height="8" fill="#fde68a"/>' +
      '<rect x="40" y="52" width="26" height="14" rx="2" fill="#0e7490"/><rect x="134" y="50" width="30" height="16" rx="2" fill="#155e75"/>' +
      '<circle cx="160" cy="20" r="9" fill="#fde68a"/>' +
      '<path d="M0 72 Q40 66 80 72 T160 72 T200 70" stroke="#67e8f9" stroke-width="3" fill="none"/></svg>';
  }

  function mapNodeHTML(r) {
    const cal = DATA.calendars[r.calendarId];
    const local = D.worldToLocal(activeData(), r.calendarId, state.worldDay);
    const gala = D.listOccurrences(activeData(), r.calendarId, 'leap-gala');
    const next = gala.find((o) => o.worldDay >= state.worldDay) || gala[gala.length - 1];
    const isHere = state.regionId === r.id;
    return '<div class="map-node ' + (r.id === 'star-reef' ? 'reef' : '') + (isHere ? ' current' : '') + '">' +
      '<div class="node-illus-wrap">' + islandSVG(r.id === 'star-reef' ? 'reef' : 'tide', r.color) + '</div>' +
      '<div><h3 style="color:' + esc(r.ink) + ';margin:0">' + esc(r.name) +
      ' <span class="badge ' + (r.id === 'star-reef' ? 'badge-amber' : 'badge-teal') + '">' + esc(cal.name) + '</span></h3>' +
      '<div class="small muted">' + esc(r.tagline) + '</div></div>' +
      '<div class="small">W-' + state.worldDay + ' 本地：<strong>' + esc(local.label) + '</strong></div>' +
      '<div class="small">下一次同名闰庆：<span class="mono">' + esc(next.occurrenceId) + '</span><br>' +
      esc(next.localLabel) + ' · W-' + next.worldDay + '（' + next.isoDate + '）</div>' +
      '<div class="btn-row" style="margin-top:auto">' +
      (isHere
        ? '<span class="player-pin"><span class="pin-dot"></span>玩家当前所在</span>'
        : '<button class="btn btn-primary btn-sm" data-act="travel" data-region="' + r.id + '">跨区前往</button>') +
      '<button class="btn btn-ghost btn-sm" data-act="nav" data-view="clock">查看时钟</button></div></div>';
  }

  function viewMap() {
    const c = state.checklist;
    const steps = [
      { done: c.observeReef, label: '在世界时钟切换星礁，查看闰日庆典对应日期', go: 'clock' },
      { done: c.jumpReef, label: '在礁历节庆卡中从闰庆跳到下一次', go: 'festivals' },
      { done: c.observeTide, label: '回到潮港，核对同名闰庆的另一个地方日期', go: 'clock' },
      { done: c.redeemedBoth, label: '在票务页为阿岚、阿礁分别核销两地入场', go: 'tickets' },
      { done: c.crossMonthReloaded, label: '运行跨月读档验收，确认核销结果保留', go: '__drill__' },
      { done: c.adjusted && c.decided, label: '应用一处调历并做出时间/身份抉择', go: 'adjust' },
      { done: c.rewarded, label: '领取 C1 周期奖励（跨区不可重复）', go: 'festivals' }
    ];
    const doneCount = steps.filter((s) => s.done).length;
    const checklistHTML = '<div class="card" style="margin-top:18px"><h3>关卡路线清单 <span class="badge ' +
      (doneCount === steps.length ? 'badge-green' : 'badge-gray') + '">' + doneCount + ' / ' + steps.length + '</span></h3>' +
      '<div class="checklist">' + steps.map((s, i) =>
        '<div class="check-item' + (s.done ? ' done' : '') + '"><span class="check-mark">' + (s.done ? '✓' : (i + 1)) + '</span>' +
        '<span style="flex:1">' + esc(s.label) + '</span>' +
        (s.go === '__drill__'
          ? '<button class="btn btn-amber btn-sm" data-act="crossmonth-drill">运行读档演练</button>'
          : '<button class="btn btn-outline btn-sm" data-act="nav" data-view="' + s.go + '">前往</button>') +
        '</div>').join('') + '</div></div>';

    const acceptanceHTML = '<div class="card"><h3>本关验收点（游戏现场即可复核）</h3><ol class="accept-list">' +
      DATA.story.acceptance.map((a) => '<li>' + esc(a) + '</li>').join('') + '</ol>' +
      '<div class="btn-row" style="margin-top:10px"><button class="btn btn-primary" data-act="open-report">运行 28 项自动验收</button>' +
      '<button class="btn btn-ghost" data-act="nav" data-view="review">查看独立参照复盘</button></div></div>';

    const tideRegion = DATA.regions.find((r) => r.id === 'tide-harbor');
    const reefRegion = DATA.regions.find((r) => r.id === 'star-reef');

    return '<section class="hero"><h2>' + esc(DATA.title) + ' · 双年历可玩关卡</h2>' +
      '<p>' + esc(DATA.story.opening) + '</p>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn-primary" data-act="nav" data-view="clock" style="background:#fde68a;color:#78350f">开始：打开世界时钟</button>' +
      '<button class="btn btn-ghost" data-act="open-report">运行验收报告（28 项）</button>' +
      '<a class="btn btn-ghost" href="小样/mini-sample.html" target="_blank" rel="noopener">打开人工标注小样</a></div></section>' +

      '<div class="map-board">' + mapNodeHTML(tideRegion) +
      '<div class="map-arrow" aria-hidden="true">⇄<div class="tiny">同一世界日 W</div></div>' +
      mapNodeHTML(reefRegion) + '</div>' +

      '<div class="grid-2" style="margin-top:18px">' + checklistHTML + acceptanceHTML + '</div>';
  }

  /* ---------------- 视图：世界时钟 ---------------- */

  function festivalRowsForCalendar(calId) {
    const ad = activeData();
    const region = regionOfCalendar(calId);
    const fests = DATA.festivals.filter((f) => f.anchor && f.anchor[calId]);
    let html = '';
    fests.forEach((f) => {
      const occs = D.listOccurrences(ad, calId, f.id);
      occs.forEach((o) => {
        const otherId = calId === 'tide' ? 'reef' : 'tide';
        const other = D.worldToLocal(ad, otherId, o.worldDay);
        const focus = clockFocus === o.occurrenceId;
        html += '<tr class="' + (focus ? 'current' : '') + '">' +
          '<td><strong>' + esc(f.name) + '</strong><div class="tiny muted">' + esc(f.id) + '</div></td>' +
          '<td class="mono">' + esc(o.occurrenceId) + (o.cycleId ? ' <span class="badge badge-teal">' + esc(o.cycleId) + '</span>' : '') + '</td>' +
          '<td>' + esc(o.localLabel) + '</td>' +
          '<td class="mono">W-' + o.worldDay + '<br><span class="tiny muted">' + o.isoDate + '</span></td>' +
          '<td class="small">' + esc(DATA.calendars[otherId].name) + '：' + esc(other.label) + '</td>' +
          '<td class="btn-row"><button class="btn btn-outline btn-sm" data-act="clock-observe" data-cal="' + calId +
            '" data-fest="' + f.id + '" data-ord="' + o.ordinal + '">观察</button>' +
          '<button class="btn btn-ghost btn-sm" data-act="clock-jump" data-w="' + o.worldDay + '">跳到此时</button></td></tr>';
      });
    });
    return html;
  }

  function segmentTable(calId) {
    const cal = DATA.calendars[calId];
    const local = D.worldToLocal(activeData(), calId, state.worldDay);
    const segs = D.cycleSegments(cal, local.cycleNumber);
    let prefix = 0;
    const rows = segs.map((s, i) => {
      const isCur = i === local.segmentIndex;
      let inner = '';
      if (isCur) {
        inner = '<tr class="seg-row-current"><td>' + esc(s.name) +
          (s.intercalary ? ' <span class="badge badge-amber">闰段</span>' : '') + '</td>' +
          '<td>' + s.days + ' 日</td><td><strong>第 ' + local.segmentDay + ' 日</strong>（周期序日 ' + local.ordinalInCycle + '）</td></tr>';
      } else {
        inner = '<tr><td>' + esc(s.name) + (s.intercalary ? ' <span class="badge badge-amber">闰段</span>' : '') + '</td>' +
          '<td>' + s.days + ' 日</td><td class="tiny muted">周期序日 ' + (prefix + 1) + '–' + (prefix + s.days) + '</td></tr>';
      }
      prefix += s.days;
      return inner;
    }).join('');
    return '<div class="table-wrap"><table class="data seg-table"><thead><tr><th>段（固定月表）</th><th>长度</th><th>当前位置</th></tr></thead><tbody>' +
      rows + '</tbody></table></div>' +
      '<p class="tiny muted" style="margin-top:8px">' + esc(cal.name) + '第 ' + local.cycleNumber +
      (cal.cycleUnit === '轮' ? ' 轮' : ' 年') + ' 始于 W-' + local.cycleStartWorldDay +
      '，本轮/本年共 ' + local.cycleLengthDays + ' 日；历法纪元偏移 epoch W-' + (cal.epochWorldDay) + '。</p>';
  }

  function viewClock() {
    const region = currentRegion();
    const calId = region.calendarId;
    const local = D.worldToLocal(activeData(), calId, state.worldDay);
    const onDay = D.festivalsOnWorldDay(activeData(), state.worldDay)
      .filter((h) => h.calendarId === calId);
    const chips = [46, 47, 59, 72, 110, 169];
    const regionTabs = DATA.regions.map((r) =>
      '<button class="chip' + (state.regionId === r.id ? ' active' : '') + '" data-act="travel" data-region="' + r.id + '">' +
      esc(r.name) + ' · ' + esc(DATA.calendars[r.calendarId].name) + '</button>').join('');

    let focusBox = '';
    if (clockFocus) {
      const [c2, rest] = clockFocus.split(':');
      const festId = rest.slice(0, rest.lastIndexOf('#'));
      const ord = Number(rest.slice(rest.lastIndexOf('#') + 1));
      const occ = D.listOccurrences(activeData(), c2, festId).find((o) => o.ordinal === ord);
      if (occ) {
        const otherId = c2 === 'tide' ? 'reef' : 'tide';
        const other = D.worldToLocal(activeData(), otherId, occ.worldDay);
        focusBox = '<div class="obs-box ' + (c2 === 'reef' ? 'reef' : '') + '"><strong>节庆对应日期观察 · ' + esc(occ.occurrenceId) + '</strong><br>' +
          '节名 <strong>' + esc(DATA.festivals.find((f) => f.id === festId).name) + '</strong>（周期身份 ' + esc(occ.cycleId || '—') + '）<br>' +
          '本地区显示日期：<strong>' + esc(occ.localLabel) + '</strong>　→　对应世界时刻：<span class="mono">W-' + occ.worldDay + ' / ' + occ.isoDate + '</span><br>' +
          '另一地区在同一世界日的显示：' + esc(DATA.calendars[otherId].name) + '「' + esc(other.label) + '」<br>' +
          '<span class="tiny">周期身份决定“是哪一次节庆”，显示日期随地区历法而变；世界钟 W 是两者的共同坐标。</span></div>';
      }
    }

    return '<div class="card"><h2>世界时钟场景 <span class="badge badge-sea">共用世界时刻</span></h2>' +
      '<p class="muted">切换地图地区不会改变 W；同一世界日在两套固定月表下显示为不同本地日期。</p>' +
      '<div class="btn-row" style="margin-bottom:10px">' +
      '<button class="btn btn-primary btn-sm" data-act="nav" data-view="troupe">从世界时钟打开「节期剧团的曲目接续」→</button>' +
      '<span class="tiny muted">沿用本页区域钟读数作为接续输入</span></div>' +
      '<div class="clock-bar">' + regionTabs + '</div>' +
      '<div class="clock-bar">' +
      '<button class="btn btn-ghost btn-sm" data-act="clock-step" data-delta="-30">−30 日</button>' +
      '<button class="btn btn-ghost btn-sm" data-act="clock-step" data-delta="-1">−1 日</button>' +
      '<button class="btn btn-primary btn-sm" data-act="clock-step" data-delta="1">+1 日</button>' +
      '<button class="btn btn-ghost btn-sm" data-act="clock-step" data-delta="30">+30 日</button>' +
      '<span class="muted small">剧情坐标：</span>' +
      chips.map((w) => '<button class="chip" data-act="clock-jump" data-w="' + w + '">W-' + w + '</button>').join('') +
      '</div>' +
      '<div class="clock-readout-big"><div class="w-big">W-' + state.worldDay + '</div>' +
      '<div class="iso-big">' + D.isoDate(state.worldDay, DATA) + '（世界纪元 ' + DATA.worldClock.epochISO.slice(0, 10) + '）</div>' +
      '<div style="margin-top:6px"><span class="badge ' + (calId === 'reef' ? 'badge-amber' : 'badge-teal') + '">' +
      esc(region.name) + ' · ' + esc(local.label) + '</span></div></div>' +
      (onDay.length ? '<div class="note-callout note-ok">当日节庆：' +
        onDay.map((h) => esc(h.festivalName) + '（' + esc(h.occurrence.occurrenceId) + '）').join('、') + '</div>' : '') +
      focusBox + '</div>' +

      '<div class="grid-2">' +
      '<div class="card" style="margin-bottom:0"><h3>本地区固定月表</h3>' + segmentTable(calId) + '</div>' +
      '<div class="card" style="margin-bottom:0"><h3>该地区节庆与对应日期</h3>' +
      '<div class="table-wrap"><table class="data"><thead><tr><th>节日</th><th>周期身份</th><th>本地显示日期</th><th>对应世界日</th><th>另一历法同日</th><th>操作</th></tr></thead>' +
      '<tbody>' + festivalRowsForCalendar(calId) + '</tbody></table></div></div>' +
      '</div>';
  }

  /* ---------------- 视图：节庆与任务 ---------------- */

  function festivalCard(calId, festId) {
    const ad = activeData();
    const cal = DATA.calendars[calId];
    const region = regionOfCalendar(calId);
    const fest = DATA.festivals.find((f) => f.id === festId);
    const occs = D.listOccurrences(ad, calId, festId);
    const idx = D.currentIndex(state, calId, festId);
    const rows = occs.map((o) => {
      const isCur = idx && idx.occurrenceId === o.occurrenceId;
      const cycle = fest.islandCycles ? fest.islandCycles.find((ic) => ic.realizations[calId] === o.occurrenceId) : null;
      const claimed = cycle && state.rewardClaims[cycle.cycleId];
      let claimBtn = '';
      if (cycle) {
        if (claimed) {
          claimBtn = '<span class="badge badge-green">C' + cycle.cycleId.slice(1) + ' 已领 · ' + esc(claimed.occurrenceId) + '</span>';
        } else {
          claimBtn = '<button class="btn btn-amber btn-sm" data-act="claim" data-cycle="' + cycle.cycleId +
            '" data-occ="' + o.occurrenceId + '">领取 C' + cycle.cycleId.slice(1) + ' 奖励</button>';
        }
      }
      return '<tr class="' + (isCur ? 'current' : '') + '"><td class="mono">' + esc(o.occurrenceId) + '</td>' +
        '<td>' + esc(o.localLabel) + '</td><td class="mono">W-' + o.worldDay + '<br><span class="tiny muted">' + o.isoDate + '</span></td>' +
        '<td>' + (cycle ? '<span class="badge badge-teal">' + esc(cycle.cycleId) + '</span> ' + esc(cycle.edition) : '<span class="muted">—</span>') + '</td>' +
        '<td class="btn-row">' +
        '<button class="btn btn-outline btn-sm" data-act="select-occ" data-cal="' + calId + '" data-fest="' + festId + '" data-ord="' + o.ordinal + '">设为索引</button>' +
        '<button class="btn btn-ghost btn-sm" data-act="goto-clock-observe" data-cal="' + calId + '" data-fest="' + festId + '" data-ord="' + o.ordinal + '">时钟查看</button>' +
        claimBtn + '</td></tr>';
    }).join('');
    return '<div class="card"><h3><span class="badge ' + (calId === 'reef' ? 'badge-amber' : 'badge-teal') + '">' + esc(cal.name) + '</span> ' +
      esc(fest.name) + ' <span class="muted small">' + esc(region.name) + '</span></h3>' +
      '<p class="small muted">' + esc(fest.description || '') + '</p>' +
      '<div class="table-wrap"><table class="data"><thead><tr><th>发生 ID（周期身份）</th><th>显示日期</th><th>对应世界日</th><th>海岛周期</th><th>操作</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table></div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn-primary" data-act="jump-next" data-cal="' + calId + '" data-fest="' + festId + '">从当前跳到下一次 →</button>' +
      '<button class="btn btn-ghost" data-act="book-index" data-cal="' + calId + '" data-fest="' + festId + '">把当前索引写入约会</button>' +
      '<span class="small">约会索引：<span class="mono"><strong>' + esc(idx ? idx.occurrenceId : '未设置') + '</strong></span></span>' +
      '</div></div>';
  }

  function viewFestivals() {
    const q = state.quest.claimed;
    const apptId = state.appointment ? state.appointment.occurrenceId : null;
    const sync = q && apptId && q.occurrenceId === apptId;
    const cycleRows = D.correspondenceRows(DATA).map((r) => {
      const claim = state.rewardClaims[r.cycleId];
      return '<tr><td><strong>' + esc(r.cycleId) + '</strong><div class="tiny muted">' + esc(r.edition) + '</div></td>' +
        '<td>' + esc(r.festivalName) + '</td>' +
        ['reef', 'tide'].map((calId) => {
          const o = r.realizations[calId].occurrence;
          return '<td><span class="badge ' + (calId === 'reef' ? 'badge-amber' : 'badge-teal') + '">' + esc(DATA.calendars[calId].name) + '</span><br>' +
            esc(o.localLabel) + '<br><span class="mono tiny">W-' + o.worldDay + ' · ' + o.isoDate + '</span></td>';
        }).join('') +
        '<td>' + (claim ? '<span class="badge badge-green">已领：' + esc(claim.occurrenceId) + '</span>' : '<span class="badge badge-gray">未领取</span>') + '</td></tr>';
    }).join('');

    return '<div class="card"><h2>节庆与任务 · 周期身份 vs 显示日期</h2>' +
      '<p>' + esc(DATA.quest.description || DATA.quest.rule) + '</p>' +
      '<div class="grid-2">' +
      '<div class="anchor-box anchor-fest"><strong>任务「' + esc(DATA.quest.name) + '」已领取标志</strong><br>' +
      (q ? '<span class="mono">' + esc(q.occurrenceId) + '</span>（周期 ' + esc(q.cycleId) + '）<br>' + esc(q.localLabel) + ' · W-' + q.worldDay : '<span class="muted">尚未领取</span>') + '</div>' +
      '<div class="anchor-box anchor-time"><strong>玩家约会索引</strong><br>' +
      (state.appointment ? '锚点：' + (state.appointment.anchor === 'world-time' ? '固定世界时刻 W-' + state.appointment.worldDay : '节俗身份') +
        '<br><span class="mono">' + esc(apptId || ('W-' + state.appointment.worldDay)) + '</span>' +
        (sync ? ' <span class="badge badge-green">与任务标志指向同一次发生 ✓</span>' : (q ? ' <span class="badge badge-gray">当前约会与已领发生不同（可继续跳下一次）</span>' : ''))
        : '<span class="muted">尚未建立约会（在下方任一历法卡点击“把当前索引写入约会”）</span>') + '</div>' +
      '</div>' +
      '<div class="table-wrap" style="margin-top:12px"><table class="data"><thead><tr><th>周期</th><th>节名</th><th>星礁实现（短周期）</th><th>潮港实现（基础月表）</th><th>奖励状态</th></tr></thead>' +
      '<tbody>' + cycleRows + '</tbody></table></div></div>' +

      festivalCard('reef', 'leap-gala') +
      festivalCard('tide', 'leap-gala') +

      '<div class="card"><h3>边缘用例：闰段与休庆同日</h3>' +
      '<p>星礁每轮第 42 序日举办「休庆」。平轮中它落在 <strong>礁三·2</strong>（第2轮 W-110）；闰轮中第 42 序日进入三日「闰段」，于是 W-47（2026-02-17）的 <strong>闰段·2</strong> 同时是休庆。闰段是历法段，休庆是节庆身份，二者共享日期但不合并身份。</p>' +
      '<div class="btn-row"><button class="btn btn-amber" data-act="goto-clock-w" data-w="47">跳转 W-47 查看同日现象</button>' +
      '<button class="btn btn-ghost" data-act="goto-clock-w" data-w="110">对照平轮 W-110 礁三·2</button></div></div>';
  }

  /* ---------------- 视图：票务核销 ---------------- */

  function viewTickets() {
    const gateOptions = DATA.venues.map((v) => '<option value="' + v.id + '">' + esc(v.name) + '（' + esc(v.entrance) + '）</option>').join('');
    const cards = DATA.tickets.map((t) => {
      const rt = state.tickets[t.id] || { status: 'valid' };
      const redeemed = rt.status === 'redeemed';
      const ad = activeData();
      let anchorHtml = '';
      if (t.anchor.kind === 'world-time') {
        const ticketRegion = D.regionById(DATA, t.regionId);
        const cal = ticketRegion.calendarId;
        const local = D.worldToLocal(ad, cal, t.anchor.worldDay);
        anchorHtml = '<div class="anchor-box anchor-time"><strong>固定世界时刻预约</strong><br>' +
          '世界日 <span class="mono">W-' + t.anchor.worldDay + '</span>（' + D.isoDate(t.anchor.worldDay, DATA) + '）<br>' +
          '该时刻在 ' + esc(DATA.calendars[cal].name) + ' 下：<strong>' + esc(local.label) + '</strong><br>' +
          '<span class="tiny">' + esc(t.anchor.note) + '</span></div>';
      } else {
        const occ = D.findOccurrence(ad, t.anchor.occurrenceId);
        anchorHtml = '<div class="anchor-box anchor-fest"><strong>节俗身份预约 · 约定该地区下一个节日</strong><br>' +
          '固化发生：<span class="mono">' + esc(t.anchor.occurrenceId) + '</span>（周期 ' + esc(t.anchor.cycleId) + '）<br>' +
          '当前解析：<strong>' + esc(occ.localLabel) + '</strong> · W-' + occ.worldDay + '（' + occ.isoDate + '）<br>' +
          '<span class="tiny">' + esc(t.anchor.note) + '</span></div>';
      }
      const rec = state.redemptions.find((r) => r.ticketId === t.id);
      return '<div class="ticket-card' + (redeemed ? ' redeemed' : '') + '">' +
        '<div class="ticket-head"><div><div class="ticket-id">' + esc(t.id) + '</div>' +
        '<div class="small">' + esc(t.guest) + ' · ' + esc(t.guestRole) + '</div></div>' +
        '<span class="badge ' + (redeemed ? 'badge-green' : 'badge-gray') + '">' + (redeemed ? '已核销入场' : '待核销') + '</span></div>' +
        '<h3 style="font-size:.95rem;margin:8px 0 0">' + esc(t.title) + '</h3>' + anchorHtml +
        (rec ? '<div class="note-callout note-ok tiny">入场记录 #' + rec.seq + '：' + esc(rec.localLabel) + ' · W-' + rec.worldDay +
          ' · 闸口 ' + esc((D.venueById(DATA, rec.gateVenueId) || { name: rec.gateVenueId }).name) + '</div>' : '') +
        '<div class="btn-row">' +
        (redeemed
          ? '<button class="btn btn-ghost btn-sm" disabled>已核销 · 不可重复入场</button>'
          : '<button class="btn btn-primary btn-sm" data-act="redeem-scripted" data-ticket="' + t.id + '">按预约时刻到场并核销</button>' +
            '<button class="btn btn-outline btn-sm" data-act="redeem" data-ticket="' + t.id + '">用当前 W-' + state.worldDay + ' 现场核销</button>') +
        '</div></div>';
    }).join('');

    const venueCards = DATA.venues.map((v) => {
      const admitted = state.redemptions.filter((r) => r.venueId === v.id);
      const region = D.regionById(DATA, v.regionId);
      return '<div class="venue-card' + (admitted.length ? ' admitted' : '') + '">' +
        '<strong>' + esc(v.name) + '</strong><div class="tiny muted">' + esc(v.entrance) + ' · ' + esc(region.name) + '</div>' +
        (admitted.length
          ? admitted.map((r) => '<div class="small ok-text" style="margin-top:6px">✓ ' + esc(r.guest) + '（' + esc(r.ticketId) + '）已入场 · ' + esc(r.localLabel) + '</div>').join('')
          : '<div class="small muted" style="margin-top:6px">尚无来宾核销</div>') + '</div>';
    }).join('');

    const ledger = state.redemptions.length
      ? '<div class="table-wrap"><table class="data"><thead><tr><th>#</th><th>票据 / 来宾</th><th>锚点</th><th>入口场地</th><th>世界时刻</th><th>本地日期</th><th>结果</th></tr></thead><tbody>' +
        state.redemptions.map((r) => '<tr><td>' + r.seq + '</td><td><span class="mono">' + esc(r.ticketId) + '</span><br>' + esc(r.guest) + '</td>' +
          '<td>' + (r.anchorKind === 'world-time' ? '固定世界时刻' : '节俗身份 ' + esc(r.occurrenceId || '')) + '</td>' +
          '<td class="small">' + esc((D.venueById(DATA, r.gateVenueId) || {}).name || r.gateVenueId) + '</td>' +
          '<td class="mono">W-' + r.worldDay + '<br><span class="tiny muted">' + r.isoDate + '</span></td>' +
          '<td>' + esc(r.localLabel) + '</td><td><span class="badge badge-green">admitted</span></td></tr>').join('') +
        '</tbody></table></div>'
      : '<div class="note-callout note-info">台账为空。点击票据卡上的「按预约时刻到场并核销」即可复现两位来宾在两地分别入场。</div>';

    return '<div class="card"><h2>票务与现场入场验收</h2>' +
      '<p class="muted">一张预约写死 <strong>固定世界时刻</strong>（阿岚 · 潮港 W-72）；另一张约定 <strong>该地区下一个节日</strong>，出票即固化到发生 <span class="mono">reef:leap-gala#1</span>（阿礁 · 星礁 W-46）。</p>' +
      '<div class="clock-bar"><label class="small" for="gate-select"><strong>当前核销闸口：</strong></label>' +
      '<select id="gate-select" class="btn btn-ghost btn-sm" style="padding:7px 12px"><option value="auto">按票据所属场地（推荐）</option>' + gateOptions + '</select>' +
      '<span class="tiny muted">选错闸口会返回 venue_mismatch；时刻/发生不匹配也会被拒绝。</span></div>' +
      '<div class="venue-status">' + venueCards + '</div></div>' +
      '<div class="ticket-grid">' + cards + '</div>' +
      '<div class="card"><h3>核销台账（跨月读档后仍保留）</h3>' + ledger +
      '<div class="btn-row" style="margin-top:12px"><button class="btn btn-ghost" data-act="nav" data-view="saves">去存档页做跨月读档演练 →</button>' +
      '<button class="btn btn-ghost" data-act="open-report">查看完整验收报告</button></div></div>';
  }

  /* ---------------- 视图：调历抉择 ---------------- */

  function viewAdjust() {
    const applied = !!(state.adjustment && state.adjustment.patch);
    const moved = D.applyPatch(DATA, PATCH);
    const baseG = D.findOccurrence(DATA, 'tide:leap-gala#1');
    const moveG = D.findOccurrence(moved, 'tide:leap-gala#1');
    const diffRows = [
      ['潮历 C1 庆典显示日期', baseG.localLabel, moveG.localLabel, false],
      ['潮历 C1 对应世界日', 'W-' + baseG.worldDay + ' / ' + baseG.isoDate, 'W-' + moveG.worldDay + ' / ' + moveG.isoDate, true],
      ['W-72 当天潮历日期', D.worldToLocal(DATA, 'tide', 72).label, D.worldToLocal(moved, 'tide', 72).label, true],
      ['W-73 当天潮历日期', D.worldToLocal(DATA, 'tide', 73).label, D.worldToLocal(moved, 'tide', 73).label, true],
      ['星礁 C1 庆典世界日（对照）', 'W-46 / 2026-02-16', 'W-46 / 2026-02-16', false],
      ['世界钟纪元', D.isoDate(0, DATA), D.isoDate(0, moved), false]
    ];
    const diffTable = '<div class="table-wrap"><table class="data"><thead><tr><th>核对项</th><th>原始输入：潮三月 24 日</th><th>只改一处：潮三月 25 日</th></tr></thead><tbody>' +
      diffRows.map((r) => '<tr><td>' + r[0] + '</td><td>' + esc(r[1]) + '</td><td class="' + (r[3] ? 'diff-cell-changed' : '') + '">' + esc(r[2]) + '</td></tr>').join('') +
      '</tbody></table></div>';

    const appt = state.appointment;
    let decisionPanel = '';
    if (state.decision === 'keep-time' && appt) {
      const w = appt.worldDay;
      const local = D.worldToLocal(activeData(), appt.calendarId || 'tide', w);
      decisionPanel = '<div class="policy-card chosen-time"><h3>已抉择：保持时间</h3>' +
        '<dl class="kv"><dt>锚定层面</dt><dd>固定世界时刻（world-time）</dd><dt>约会世界日</dt><dd class="mono">W-' + w + '（' + D.isoDate(w, DATA) + '）</dd>' +
        '<dt>调历后本地显示</dt><dd><strong>' + esc(local.label) + '</strong></dd><dt>原节俗身份</dt><dd class="mono">' + esc(appt.formerOccurrenceId || '—') + '（保留为溯源）</dd></dl>' +
        '<p class="small muted">' + esc(DATA.story.keepTime) + '</p></div>';
    } else if (state.decision === 'keep-identity' && appt) {
      const occ = D.findOccurrence(activeData(), appt.occurrenceId);
      decisionPanel = '<div class="policy-card chosen-id"><h3>已抉择：保持节俗身份</h3>' +
        '<dl class="kv"><dt>锚定层面</dt><dd>周期发生（festival identity）</dd><dt>发生 ID</dt><dd class="mono">' + esc(occ.occurrenceId) + '（' + esc(occ.cycleId) + '）</dd>' +
        '<dt>调历后对应世界日</dt><dd class="mono">W-' + occ.worldDay + '（' + occ.isoDate + '）</dd><dt>本地显示日期</dt><dd><strong>' + esc(occ.localLabel) + '</strong>（节名不变）</dd></dl>' +
        '<p class="small muted">' + esc(DATA.story.keepIdentity) + '</p></div>';
    } else {
      decisionPanel = '<div class="note-callout note-warn">尚未做出抉择。先建立玩家约会，再应用调历，然后选择锚定策略；两种策略在验收报告 #19 中都有独立断言。</div>';
    }

    return '<div class="card"><h2>调历与抉择 · 只改一处输入</h2>' +
      '<p>' + esc(DATA.story.dilemma) + '</p>' +
      '<div class="patch-control"><strong>全岛唯一可调输入：</strong>' +
      '<div class="seg-switch" role="group" aria-label="潮历潮三月天数">' +
      '<button type="button" class="' + (!applied ? 'on' : '') + '" disabled>24 日（原始固定月表）</button>' +
      '<button type="button" class="' + (applied ? 'on' : '') + '" disabled>25 日（校准）</button></div>' +
      (applied
        ? '<span class="badge badge-green">调历已应用：months[2].days 24 → 25</span><button class="btn btn-danger-ghost btn-sm" data-act="clear-adjust">还原输入与抉择</button>'
        : '<button class="btn btn-amber" data-act="apply-adjust">应用这一处调历（24 → 25）</button>') +
      '<span class="tiny muted">补丁经 diff 校验：两份数据恰有 1 个叶子不同。</span></div></div>' +

      '<div class="card"><h3>并排核对：节庆对应日期</h3>' + diffTable +
      '<p class="tiny muted">对照参照：data/reference-dates.json → singleInputMutation；命令行 <code>node tools/mutation-check.js</code> 输出同一张表并逐格断言。</p></div>' +

      '<div class="card"><h3>玩家约会的两种保持策略</h3>' +
      '<div class="btn-row" style="margin-bottom:12px">' +
      '<button class="btn btn-outline" data-act="setup-dilemma">建立 / 重置抉择约会（潮历 C1 @ W-72）</button>' +
      '<span class="small">当前约会：' + (appt ? '<span class="mono">' + esc(appt.anchor === 'world-time' ? 'W-' + appt.worldDay : appt.occurrenceId) + '</span>' : '无') + '</span></div>' +
      '<div class="policy-grid">' +
      '<div class="policy-card"><h3>方案 A · 保持时间</h3><p class="small">约会锚定出票时的世界日 W-72；调历后世界钟不动，本地日期改写为「潮三月·25」。</p>' +
      '<button class="btn btn-primary" data-act="decide" data-policy="keep-time" ' + (applied && appt ? '' : 'disabled') + '>选择保持时间</button></div>' +
      '<div class="policy-card"><h3>方案 B · 保持节俗身份</h3><p class="small">约会仍指向发生 tide:leap-gala#1（周期 C1）；显示节名仍是「闰潮日」，对应世界日移到 W-73。</p>' +
      '<button class="btn btn-amber" data-act="decide" data-policy="keep-identity" ' + (applied && appt ? '' : 'disabled') + '>选择保持节俗身份</button></div>' +
      '</div>' +
      '<div style="margin-top:14px">' + decisionPanel + '</div></div>';
  }

  /* ---------------- 视图：节期剧团 · 曲目接续 ---------------- */

  const TROUPE_FEST_ID = (DATA.troupe && DATA.troupe.festivalId) || 'leap-gala';
  const ROLE_LABEL = { opening: '开幕节', makeup: '同名补场', sequel: '续场（未定）' };

  function viewTroupe() {
    const ad = activeData();
    const acts = D.sameNameActs(ad, TROUPE_FEST_ID);
    const timelineRows = acts.map((a) => {
      const otherId = a.calendarId === 'tide' ? 'reef' : 'tide';
      const other = D.worldToLocal(ad, otherId, a.worldDay);
      const badge = a.role === 'opening' ? 'badge-green' : (a.role === 'makeup' ? 'badge-amber' : 'badge-gray');
      return '<tr><td>' + a.order + '</td>' +
        '<td class="mono">' + esc(a.occurrenceId) + '</td>' +
        '<td><span class="badge ' + badge + '">' + ROLE_LABEL[a.role] + '</span>' +
        (a.cycleId ? ' <span class="badge badge-teal">' + esc(a.cycleId) + '</span>' : '') + '</td>' +
        '<td>' + esc(a.localLabel) + '</td>' +
        '<td class="mono">W-' + a.worldDay + '<br><span class="tiny muted">' + a.isoDate + '</span></td>' +
        '<td class="small">' + esc(DATA.calendars[otherId].name) + '：' + esc(other.label) + '</td></tr>';
    }).join('');

    const ticketCards = DATA.tickets.map((t) => {
      const rt = state.tickets[t.id] || { status: 'valid' };
      const redeemed = rt.status === 'redeemed';
      const existing = state.troupe.cases.find((c) => c.ticketId === t.id);
      let body;
      if (!redeemed) {
        body = '<div class="note-callout note-warn tiny">票根尚未核销：旧戏单只写节名，没有到场凭据前不能恢复接续（可先到「票务核销」按预约时刻核销）。</div>';
      } else {
        const ev = D.evidenceFromTicket(state, DATA, t.id, TROUPE_FEST_ID);
        if (!ev.ok) {
          body = '<div class="note-callout note-warn tiny">凭据解析失败：' + esc(ev.message) + '</div>';
        } else {
          const ev2 = existing ? existing.evidenced : null;
          body = '<div class="anchor-box anchor-fest tiny"><strong>票根可证明的唯一场次</strong><br>' +
            '<span class="mono">' + esc(ev.occurrenceId) + '</span>（' + esc(ev.localLabel) + ' / W-' + ev.worldDay + '）<br>' +
            '核销台账序号 #' + ev.redemption.seq + '；同名另一场不推断到场。</div>';
          if (existing) {
            const n = existing.nextAct;
            body += '<div class="policy-card ' + (n.returnConflict ? 'chosen-id' : 'chosen-time') + '" style="padding:12px;margin-top:10px">' +
              '<strong>下一幕（到场演员：' + esc(existing.guest) + '）</strong><br>' +
              '<span class="mono">' + esc(n.occurrenceId) + '</span> · ' + esc(n.localLabel) +
              ' · W-' + n.worldDay + '（' + n.isoDate + '）<br>' +
              '返程截止 W-' + n.returnByWorldDay + '：' +
              (n.returnConflict
                ? '<span class="badge badge-red">返程冲突 · 不可接演</span>'
                : '<span class="badge badge-green">可接演</span>') + '</div>';
            if (existing.sameNameCounterpart) {
              const cp = existing.sameNameCounterpart;
              body += '<div class="note-callout note-info tiny" style="margin-top:10px"><strong>同名' +
                (cp.role === 'makeup' ? '补场' : '开幕节') + '来路核对</strong>：<span class="mono">' + esc(cp.occurrenceId) +
                '</span> · ' + esc(cp.localLabel) + ' · W-' + cp.worldDay +
                '；来路改变=' + cp.pathChanged + '，到场推断=' + cp.attendanceInferred + '（恒为 false）</div>';
            }
            body += '<div class="tiny muted" style="margin-top:8px">未定场 ' + existing.undecidedActs.length +
              ' 场：' + existing.undecidedActs.map((a) => a.occurrenceId).join('、') + '<br>案件 ' +
              esc(existing.caseId) + ' · 换钟重试 ' + existing.retries + ' 次</div>';
          }
        }
      }
      return '<div class="ticket-card' + (redeemed ? ' redeemed' : '') + '"><div class="ticket-head">' +
        '<div><div class="ticket-id">' + esc(t.id) + '</div><div class="small">' + esc(t.guest) + ' · ' + esc(t.guestRole) +
        ' · 返程 W-' + (t.returnByWorldDay == null ? '—' : t.returnByWorldDay) + '</div></div>' +
        '<span class="badge ' + (redeemed ? 'badge-green' : 'badge-gray') + '">' + (redeemed ? '已核销' : '待核销') + '</span></div>' +
        body +
        '<div class="btn-row" style="margin-top:10px">' +
        (redeemed
          ? '<button class="btn btn-primary btn-sm" data-act="troupe-continue" data-ticket="' + t.id + '">' +
            (existing ? '重新恢复接续（换钟重试）' : '凭此票根恢复接续') + '</button>' +
            (existing ? '<button class="btn btn-outline btn-sm" data-act="troupe-retry" data-ticket="' + t.id + '">回同一地点换钟重试</button>' : '')
          : '<button class="btn btn-ghost btn-sm" data-act="nav" data-view="tickets">去票务核销</button>') +
        '</div></div>';
    }).join('');

    const mp = D.checkMakeupPath(ad, 'reef:leap-gala#1', 'tide:leap-gala#1');
    const migrated = (() => {
      const legacy = DATA.sampleSaves.find((b) => b.file === 'data/saves/save-02-reef-gala-w046.json');
      if (!legacy) return null;
      return D.hydrateState(legacy.state, DATA);
    })();

    return '<div class="card"><h2>节期剧团的曲目接续 <span class="badge badge-sea">世界钟读数驱动</span></h2>' +
      '<p class="muted small">' + esc(DATA.troupe.playbill.note) + '<br>' +
      esc(DATA.troupe.stubRule) + '<br>' + esc(DATA.troupe.returnRule) + '</p>' +
      '<div class="btn-row"><button class="btn btn-outline btn-sm" data-act="nav" data-view="clock">回世界时钟核对区域钟读数</button>' +
      '<button class="btn btn-ghost btn-sm" data-act="goto-clock-w" data-w="46">跳到开幕节 W-46</button>' +
      '<button class="btn btn-ghost btn-sm" data-act="goto-clock-w" data-w="72">跳到补场 W-72</button></div></div>' +

      '<div class="card"><h3>旧戏单换算后的同名场次链（跨历开幕 / 补场 / 续场）</h3>' +
      '<div class="table-wrap"><table class="data"><thead><tr><th>#</th><th>发生 ID</th><th>场次角色</th><th>本地显示日期</th><th>世界时刻</th><th>另一历法同日</th></tr></thead>' +
      '<tbody>' + timelineRows + '</tbody></table></div>' +
      '<p class="tiny muted">' + esc(DATA.troupe.playbill.openingRule) + '<br>' + esc(DATA.troupe.playbill.makeupRule) + '</p></div>' +

      '<div class="card"><h3>凭票根恢复可接演的下一幕与未定场</h3><div class="ticket-grid">' + ticketCards + '</div></div>' +

      '<div class="card"><h3>可回走的地图：同名补场是否真的改变来路</h3>' +
      '<div class="grid-2"><div class="anchor-box anchor-fest"><strong>开幕节</strong><br>reef:leap-gala#1<br>' +
      esc(mp.opening.localLabel) + '<br><span class="mono">W-' + mp.opening.worldDay + ' / ' + mp.opening.isoDate + '</span></div>' +
      '<div class="anchor-box anchor-time"><strong>同名补场</strong><br>tide:leap-gala#1<br>' +
      esc(mp.makeup.localLabel) + '<br><span class="mono">W-' + mp.makeup.worldDay + ' / ' + mp.makeup.isoDate + '</span></div></div>' +
      '<div class="btn-row" style="margin-top:10px"><button class="btn btn-amber btn-sm" data-act="troupe-walkback">走回 W-46 同一地点核对往返</button>' +
      '<span class="small">来路改变：<strong>' + mp.pathChanged + '</strong>　·　往返还原：<strong>' + mp.roundTripRestored +
      '</strong>（' + esc(mp.roundTrip.localLabel) + ' @ W-' + mp.roundTrip.worldDay + '）</span></div></div>' +

      '<div class="card"><h3>同名节全部顺延的返程挤占（调历演练，不落盘改数据）</h3>' +
      '<p class="small muted">应用既有单输入调历（潮三月 24→25）后，潮历两届闰庆 W72→W73、W361→W364；礁历身份票坐标不变。阿礁的下一幕 reef#2@W169 仍晚于返程 W72。</p>' +
      '<div class="btn-row"><button class="btn btn-outline btn-sm" data-act="troupe-postpone-drill">运行顺延冲突演练（弹窗报告 #26）</button>' +
      (state.adjustment ? '<span class="badge badge-amber">当前处于调历状态</span>' : '<span class="badge badge-gray">原始月表</span>') +
      '</div></div>' +

      '<div class="card"><h3>两代格式同一件样品：v1 旧档 → v2 续办 → 新版重读</h3>' +
      (migrated ? '<div class="kv"><dt>旧样品</dt><dd class="mono">save-02-reef-gala-w046.json · formatVersion=1</dd>' +
        '<dt>迁移后版本戳</dt><dd class="mono">formatVersion=' + migrated.formatVersion + ' · migratedFromVersion=' + migrated.migratedFromVersion + '</dd>' +
        '<dt>旧字段可证明部分</dt><dd>核销 ' + migrated.redemptions.length + ' 条 · C1 领奖=' + esc(migrated.rewardClaims.C1.occurrenceId) + '</dd>' +
        '<dt>v2 新字段</dt><dd>troupe.cases=' + migrated.troupe.cases.length + '（旧档留空，不凭空补造）</dd></div>' : '') +
      '<div class="btn-row" style="margin-top:10px"><button class="btn btn-primary btn-sm" data-act="troupe-migration-drill">运行两代格式迁移演练（弹窗报告 #28）</button>' +
      '<button class="btn btn-ghost btn-sm" data-act="nav" data-view="saves">去存档页查看四份样档</button></div></div>';
  }

  /* ---------------- 视图：对照复盘 ---------------- */

  function viewReview() {
    const report = SC.runAcceptance(D, DATA);
    const checkList = report.checks.map((c) =>
      '<div class="ref-check-line"><span class="ref-icon ' + (c.ok ? 'pass' : 'fail') + '">' + (c.ok ? '✓' : '×') + '</span>' +
      '<div><strong>' + esc(c.title) + '</strong><div class="tiny muted">' + esc(c.detail) + '</div></div></div>').join('');

    const rows = D.correspondenceRows(DATA).map((r) => {
      const cells = ['reef', 'tide'].map((calId) => {
        const o = r.realizations[calId].occurrence;
        return '<td><span class="badge ' + (calId === 'reef' ? 'badge-amber' : 'badge-teal') + '">' + esc(DATA.calendars[calId].name) + '</span> ' +
          '<span class="mono tiny">' + esc(o.occurrenceId) + '</span><br>' + esc(o.localLabel) + '<br>' +
          '<span class="mono small">W-' + o.worldDay + ' · ' + o.isoDate + '</span></td>';
      }).join('');
      return '<tr><td><strong>' + esc(r.cycleId) + '</strong><div class="tiny muted">' + esc(r.edition) + '</div></td><td>' + esc(r.festivalName) + '</td>' + cells + '</tr>';
    }).join('');

    const twoRounds = REF.shortCycleTwoRounds.map((rd) =>
      '<tr><td>第' + rd.roundNumber + '轮<br><span class="badge ' + (rd.roundKind === 'leap' ? 'badge-amber' : 'badge-gray') + '">' +
      (rd.roundKind === 'leap' ? '闰轮 ' + rd.roundLengthDays + '日' : '平轮 ' + rd.roundLengthDays + '日') + '</span></td>' +
      '<td class="mono">W-' + rd.roundStartWorldDay + '</td>' +
      rd.festivals.map((f) => '<td><strong>' + esc(f.name) + '</strong><br>' + esc(f.localDisplayDate) +
        '<br><span class="mono tiny">序日' + f.ordinalInRound + ' · W-' + f.worldDay + ' · ' + f.isoDate + '</span>' +
        (f.annotation ? '<div class="tiny" style="color:var(--reef-dark)">人工标注：' + esc(f.annotation) + '</div>' : '') + '</td>').join('') +
      '<td><span class="badge badge-green">人工参照 ✓</span></td></tr>').join('');

    const rtRows = REF.roundTripCases.map((c) => {
      const w = D.localToWorld(DATA, c.calendarId, c.localRef);
      const label = D.worldToLocal(DATA, c.calendarId, w).label;
      const ok = w === c.worldDay && label === c.localDisplayDate;
      return '<tr><td class="mono">' + c.caseId + '</td><td>' + esc(DATA.calendars[c.calendarId].name) + '</td>' +
        '<td>' + esc(c.localDisplayDate) + '</td><td class="mono">W-' + c.worldDay + '</td>' +
        '<td>' + (ok ? '<span class="ok-text">还原一致 ✓</span>' : '<span class="fail-text">不一致</span>') + '</td></tr>';
    }).join('');

    return '<div class="card"><h2>节庆对应日期复盘（独立参照）</h2>' +
      '<p>本表所有日期均有人工标注参照 <code>data/reference-dates.json</code>，并由三套独立断言核对：Node <code>node:test</code>、Python 逐日网格复核、浏览器验收场景。</p>' +
      '<div class="table-wrap"><table class="data"><thead><tr><th>周期身份</th><th>同名节</th><th>星礁地方日期 / 世界对应</th><th>潮港地方日期 / 世界对应</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="btn-row" style="margin-top:12px"><button class="btn btn-primary" data-act="open-report">打开 28 项验收报告</button>' +
      '<a class="btn btn-outline" href="小样/mini-sample.html" target="_blank" rel="noopener">打开双年历小样（人工标注页）↗</a></div></div>' +

      '<div class="card"><h3>短周期地区 · 两轮节庆手列</h3>' +
      '<div class="table-wrap"><table class="data"><thead><tr><th>轮次</th><th>轮起点</th><th>该轮节庆（人工标注）</th><th>核对</th></tr></thead><tbody>' + twoRounds + '</tbody></table></div>' +
      '<div class="note-callout note-info" style="margin-top:10px">反向查回示例：用潮港时刻「潮历 1年 潮二月·23」→ W-46（2026-02-16）→ 星礁原日期「礁历 第1轮 闰段·1」。</div></div>' +

      '<div class="card"><h3>地区往返：可还原同一世界日</h3>' +
      '<div class="table-wrap"><table class="data"><thead><tr><th>用例</th><th>历法</th><th>本地日期（手列）</th><th>世界日 W</th><th>往返核对</th></tr></thead><tbody>' + rtRows + '</tbody></table></div></div>' +

      '<div class="card"><h3>独立断言状态（' + report.passed + '/' + report.total + '）</h3>' + checkList + '</div>';
  }

  /* ---------------- 视图：存档样档 ---------------- */

  function viewSaves() {
    const hasLocal = (() => { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } })();
    const sampleCards = DATA.sampleSaves.map((b, i) =>
      '<div class="ticket-card"><div class="ticket-head"><div><div class="ticket-id">' + esc(b.sampleId) + '</div>' +
      '<div class="small muted mono">' + esc(b.file) + '</div></div><span class="badge badge-teal">可载入样档</span></div>' +
      '<p class="small">' + esc(b.title) + '</p>' +
      '<div class="btn-row"><button class="btn btn-primary btn-sm" data-act="load-sample" data-index="' + i + '">载入此样档</button></div>' +
      '<details class="raw"><summary>剧情日期的存储形式（annotatedStoryDates）</summary><pre class="json">' +
      esc(JSON.stringify(b.state.annotatedStoryDates || [], null, 2)) + '</pre></details>' +
      '<details class="raw"><summary>完整样档 JSON</summary><pre class="json">' + esc(JSON.stringify(b.state, null, 2)) + '</pre></details></div>').join('');

    return '<div class="card"><h2>存档与可载入样档</h2>' +
      '<p class="muted">存档格式 <code>' + D.SAVE_FORMAT + '</code> v' + D.SAVE_FORMAT_VERSION +
      '：世界日、当前地区、约会索引、任务领取标志、票据运行状态、核销台账、调历补丁与抉择全部可序列化；读档后业务校验继续生效。</p>' +
      '<div class="kv" style="margin:10px 0"><dt>当前世界日</dt><dd class="mono">W-' + state.worldDay + '（' + D.isoDate(state.worldDay, DATA) + '）</dd>' +
      '<dt>当前地区</dt><dd>' + esc(currentRegion().name) + '</dd>' +
      '<dt>核销记录</dt><dd>' + state.redemptions.length + ' 条；已领周期：' + Object.keys(state.rewardClaims).join('、') + '（无则空）</dd>' +
      '<dt>调历 / 抉择</dt><dd>' + (state.adjustment ? esc(state.adjustment.patch.path) + ' 已改' : '原始月表') + ' / ' + (state.decision || '未抉择') + '</dd></div>' +
      '<div class="btn-row">' +
      '<button class="btn btn-primary" data-act="save-local">保存到本机浏览器</button>' +
      '<button class="btn btn-ghost" data-act="load-local" ' + (hasLocal ? '' : 'disabled') + '>继续本机存档</button>' +
      '<button class="btn btn-ghost" data-act="export-save">导出当前档 JSON</button>' +
      '<button class="btn btn-ghost" data-act="import-save">导入 JSON 存档</button>' +
      '<button class="btn btn-danger-ghost" data-act="new-game">新开关卡</button></div></div>' +

      '<div class="card"><h3>跨月读档验收</h3>' +
      '<p class="small">剧本：W-46 在星礁核销身份票并领取 C1 → 推进越过世界月界 W-58（2026-02-28）→ W-59（2026-03-01）→ 序列化并重新水合读档 → W-72 在潮港核销时间票 → 再次读档。验收断言：两张票保持 <code>redeemed</code>、台账两条、领奖标志指向 <span class="mono">reef:leap-gala#1</span>，重复核销全部被拒。</p>' +
      '<div class="btn-row"><button class="btn btn-amber" data-act="crossmonth-drill">运行跨月读档验收（弹窗报告）</button>' +
      '<button class="btn btn-ghost" data-act="open-report">运行全部 28 项验收</button></div></div>' +

      '<div class="card"><h3>项目保留的四份剧情样档（三份 v1 旧档 + 一份 v2 开幕节接手样档）</h3><div class="ticket-grid">' + sampleCards + '</div></div>' +

      '<div class="card"><h3>当前状态存储形式</h3><details class="raw" open><summary>state JSON（可复制 / 导出）</summary>' +
      '<pre class="json">' + esc(D.serializeState(state)) + '</pre></details></div>';
  }

  const VIEWS = { map: viewMap, clock: viewClock, troupe: viewTroupe, festivals: viewFestivals, tickets: viewTickets, adjust: viewAdjust, review: viewReview, saves: viewSaves };

  /* ---------------- 动作分发 ---------------- */

  function scriptedRedeem(ticketId) {
    const def = D.ticketDefinition(DATA, ticketId);
    const ad = activeData();
    let w;
    if (def.anchor.kind === 'world-time') w = def.anchor.worldDay;
    else w = D.findOccurrence(ad, def.anchor.occurrenceId).worldDay;
    D.travel(state, DATA, def.regionId);
    D.setWorldDay(state, DATA, w);
    return D.redeemTicket(state, DATA, ticketId, def.venueId);
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    const d = el.dataset;

    if (act === 'close-modal') { if (e.target === el) closeModal(); return; }
    if (act === 'rerun-report') { showReport(SC.runAcceptance(D, DATA)); return; }

    switch (act) {
      case 'nav':
        view = d.view; render(); break;
      case 'open-report':
        showReport(SC.runAcceptance(D, DATA)); break;
      case 'travel': {
        const r = D.travel(state, DATA, d.region);
        if (!r.ok) { toast(r.message, 'err'); return; }
        toast('已跨区到「' + r.region.name + '」：世界日保持 W-' + state.worldDay + '，本地 ' + r.local.label, 'ok');
        persistRender(); break;
      }
      case 'clock-step': {
        const r = D.setWorldDay(state, DATA, state.worldDay + parseInt(d.delta, 10));
        if (r.crossedMonth) toast('越过世界月界 → ' + r.isoDate, 'ok');
        persistRender(); break;
      }
      case 'clock-jump':
        D.setWorldDay(state, DATA, parseInt(d.w, 10)); persistRender(); break;
      case 'clock-observe':
      case 'goto-clock-observe': {
        const region = regionOfCalendar(d.cal);
        D.travel(state, DATA, region.id);
        D.selectOccurrence(state, DATA, d.cal, d.fest, parseInt(d.ord, 10));
        clockFocus = d.cal + ':' + d.fest + '#' + d.ord;
        if (d.cal === 'reef') state.checklist.observeReef = true;
        if (d.cal === 'tide') state.checklist.observeTide = true;
        if (act === 'goto-clock-observe') view = 'clock';
        persistRender(); break;
      }
      case 'goto-clock-w':
        D.setWorldDay(state, DATA, parseInt(d.w, 10)); view = 'clock'; clockFocus = null; persistRender(); break;
      case 'jump-next': {
        const r = D.jumpNext(state, DATA, d.cal, d.fest);
        if (!r.ok) { toast(r.message, 'err'); return; }
        clockFocus = r.occurrence.occurrenceId;
        if (d.cal === 'reef') state.checklist.jumpReef = true;
        toast('下一发生：' + r.occurrence.occurrenceId + ' · ' + r.occurrence.localLabel + ' · W-' + r.occurrence.worldDay, 'ok');
        persistRender(); break;
      }
      case 'select-occ':
        D.selectOccurrence(state, DATA, d.cal, d.fest, parseInt(d.ord, 10));
        clockFocus = d.cal + ':' + d.fest + '#' + d.ord;
        persistRender(); break;
      case 'book-index': {
        const r = D.bookCurrentIndex(state, DATA, d.cal, d.fest);
        if (!r.ok) { toast(r.message, 'err'); return; }
        toast('约会索引已写入 ' + r.appointment.occurrenceId, 'ok');
        persistRender(); break;
      }
      case 'claim': {
        const r = D.claimReward(state, DATA, d.cycle, d.occ);
        if (r.ok) toast('周期 ' + d.cycle + ' 奖励已领取（' + r.claim.occurrenceId + '）', 'ok');
        else toast(r.message, 'err');
        persistRender(); break;
      }
      case 'redeem': {
        const gateSel = $('#gate-select');
        const gate = gateSel && gateSel.value !== 'auto' ? gateSel.value : undefined;
        const r = D.redeemTicket(state, DATA, d.ticket, gate);
        if (r.ok) toast('核销成功：' + r.record.guest + ' 入场 · ' + r.record.localLabel, 'ok');
        else toast(r.message, 'err');
        persistRender(); break;
      }
      case 'redeem-scripted': {
        const r = scriptedRedeem(d.ticket);
        if (r.ok) toast('按预约到场核销：' + r.record.guest + ' @ ' + r.record.localLabel + '（W-' + r.record.worldDay + '）', 'ok');
        else toast(r.message, 'err');
        persistRender(); break;
      }
      case 'setup-dilemma':
        D.revertAdjustment(state);
        D.setWorldDay(state, DATA, 72);
        D.selectOccurrence(state, DATA, 'tide', 'leap-gala', 1);
        D.bookCurrentIndex(state, DATA, 'tide', 'leap-gala');
        toast('已建立抉择约会：tide:leap-gala#1 @ W-72（原始月表）', 'ok');
        persistRender(); break;
      case 'apply-adjust': {
        const r = D.applyAdjustment(state, DATA, PATCH);
        if (!r.ok) { toast(r.message, 'err'); return; }
        toast('已应用唯一一处调历：潮三月 24 → 25', 'ok');
        persistRender(); break;
      }
      case 'clear-adjust':
        D.revertAdjustment(state);
        toast('已还原月表输入、抉择与约会锚点', 'ok');
        persistRender(); break;
      case 'decide': {
        const r = D.applyDecision(state, DATA, d.policy);
        if (!r.ok) { toast(r.message, 'err'); return; }
        toast(d.policy === 'keep-time' ? '抉择已记录：保持时间（锚 W-72）' : '抉择已记录：保持节俗身份（→ W-73）', 'ok');
        persistRender(); break;
      }
      case 'save-local':
        try { localStorage.setItem(SAVE_KEY, D.serializeState(state)); toast('当前进度已保存到本机浏览器', 'ok'); }
        catch (e) { toast('保存失败：' + e.message, 'err'); }
        break;
      case 'load-local': {
        const txt = localStorage.getItem(SAVE_KEY);
        if (!txt) { toast('本机没有存档', 'err'); return; }
        try { state = D.hydrateState(txt, DATA); clockFocus = null; render(); toast('已继续本机存档', 'ok'); }
        catch (e) { toast('存档读取失败：' + e.message, 'err'); }
        break;
      }
      case 'export-save': {
        const blob = new Blob([D.serializeState(state)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = 'dual-calendar-island-save-W' + state.worldDay + '.json';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        toast('已导出 JSON 存档', 'ok'); break;
      }
      case 'import-save':
        $('#save-file-input').click(); break;
      case 'load-sample': {
        const b = DATA.sampleSaves[parseInt(d.index, 10)];
        state = D.hydrateState(b.state, DATA);
        clockFocus = null;
        persist(); render();
        toast('已载入样档 ' + b.sampleId, 'ok'); break;
      }
      case 'new-game':
        if (window.confirm('确定放弃当前进度并新开「双历法海岛」关卡吗？（本机自动存档会被新进度覆盖）')) {
          state = D.createInitialState(DATA); clockFocus = null; persist(); render();
          toast('已新开关卡', 'ok');
        }
        break;
      case 'troupe-continue': {
        const r = D.continueRepertoire(state, DATA, d.ticket, TROUPE_FEST_ID);
        if (!r.ok) { toast(r.message, 'err'); return; }
        toast('接续已恢复：' + r.caseRecord.evidenced.occurrenceId + ' → 下一幕 ' +
          (r.caseRecord.nextAct ? r.caseRecord.nextAct.occurrenceId : '无'), 'ok');
        persistRender(); break;
      }
      case 'troupe-retry': {
        const existing = state.troupe.cases.find((c) => c.ticketId === d.ticket);
        if (!existing) { toast('尚无接续案件', 'err'); return; }
        // 走回同一地点（票根所属地区）再换钟重试
        const def = D.ticketDefinition(DATA, d.ticket);
        D.travel(state, DATA, def.regionId);
        const r = D.retryRepertoire(state, DATA, existing.caseId);
        if (!r.ok) { toast(r.message, 'err'); return; }
        toast('换钟重试幂等：' + existing.caseId + '（第 ' + r.retries + ' 次）', 'ok');
        persistRender(); break;
      }
      case 'troupe-walkback': {
        D.setWorldDay(state, DATA, 72);
        D.travel(state, DATA, 'tide-harbor');
        D.setWorldDay(state, DATA, 46);
        D.travel(state, DATA, 'star-reef');
        const ok = state.worldDay === 46 &&
          D.worldToLocal(activeData(), 'reef', 46).label === '礁历 第1轮 闰段·1';
        toast(ok ? '走回 W-46：世界日与本地标签完全还原' : '往返核对失败', ok ? 'ok' : 'err');
        persistRender(); break;
      }
      case 'troupe-postpone-drill': {
        const report = SC.runAcceptance(D, DATA);
        const hit = report.checks.find((c) => c.id === 'troupe-postpone-conflict');
        showReport(report);
        toast(hit && hit.ok ? '顺延冲突演练通过（#26）' : '演练失败', hit && hit.ok ? 'ok' : 'err');
        break;
      }
      case 'troupe-migration-drill': {
        const report = SC.runAcceptance(D, DATA);
        const hit = report.checks.find((c) => c.id === 'troupe-save-migration');
        showReport(report);
        toast(hit && hit.ok ? '两代格式迁移演练通过（#28）' : '演练失败', hit && hit.ok ? 'ok' : 'err');
        break;
      }
      case 'crossmonth-drill': {
        const report = SC.runAcceptance(D, DATA);
        const cm = report.checks.find((c) => c.id === 'cross-month-reload');
        if (cm && cm.ok) state.checklist.crossMonthReloaded = true;
        persist();
        showReport(report);
        break;
      }
      default: break;
    }
  });

  $('#save-file-input').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        state = D.hydrateState(String(reader.result), DATA);
        clockFocus = null;
        persist(); render();
        toast('已导入存档：' + file.name, 'ok');
      } catch (err) { toast('导入失败：' + err.message, 'err'); }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });

  render();
})();
