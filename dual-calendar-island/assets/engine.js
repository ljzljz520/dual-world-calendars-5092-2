/*!
 * 双历法海岛 · 双年历引擎
 * 两套地方历法（潮历 / 礁历）共用同一世界钟 W（整数世界日）。
 * 纯数据驱动：固定月表 + 显式闰段规则；无第三方依赖，浏览器与 Node 共用。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.DualCalendar = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SAVE_FORMAT = 'dual-calendar-island-save';
  const SAVE_FORMAT_VERSION = 2;

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function epochMs(data) {
    return Date.parse((data.worldClock && data.worldClock.epochISO) || '2026-01-01T00:00:00Z');
  }

  function isoDate(worldDay, data) {
    const d = new Date(epochMs(data) + worldDay * 86400000);
    return d.toISOString().slice(0, 10);
  }

  function isoInstant(worldDay, data) {
    return new Date(epochMs(data) + worldDay * 86400000).toISOString();
  }

  /* ------------------------------------------------------------------ */
  /* 历法换算：固定月表 + 显式闰段                                        */
  /* ------------------------------------------------------------------ */

  function intercalaryApplies(cal, cycleNumber) {
    const ic = cal.intercalary;
    if (!ic) return false;
    if (cal.id === 'tide') {
      return (ic.leapYears || []).indexOf(cycleNumber) !== -1;
    }
    if (cal.id === 'reef') {
      return (ic.leapRoundIndices || []).indexOf(cycleNumber - 1) !== -1;
    }
    return false;
  }

  // 某一周期（潮历=年，礁历=轮）展开后的完整段表（含可能插入的闰段）
  function cycleSegments(cal, cycleNumber) {
    const segs = (cal.months || []).map(function (m) {
      return { name: m.name, days: m.days, intercalary: false, baseMonth: true };
    });
    const ic = cal.intercalary;
    if (ic && intercalaryApplies(cal, cycleNumber)) {
      const at = typeof ic.insertAfterMonthIndex === 'number'
        ? ic.insertAfterMonthIndex
        : (typeof ic.afterMonthIndex === 'number' ? ic.afterMonthIndex : 0);
      segs.splice(at + 1, 0, { name: ic.name, days: ic.days, intercalary: true, baseMonth: false });
    }
    return segs;
  }

  function cycleLength(cal, cycleNumber) {
    return cycleSegments(cal, cycleNumber).reduce(function (sum, s) { return sum + s.days; }, 0);
  }

  function cycleStartWorldDay(cal, cycleNumber) {
    let w = cal.epochWorldDay || 0;
    for (let c = 1; c < cycleNumber; c += 1) w += cycleLength(cal, c);
    return w;
  }

  function datePartLabel(seg, day) {
    // 单日命名闰段（如「闰潮日」）不追加日序；多日段（如「闰段」）与普通月追加 ·日
    if (seg.intercalary && seg.days === 1) return seg.name;
    return seg.name + '·' + day;
  }

  function fullLabel(cal, cycleNumber, seg, day) {
    const part = datePartLabel(seg, day);
    if (cal.id === 'reef') return cal.name + ' 第' + cycleNumber + '轮 ' + part;
    return cal.name + ' ' + cycleNumber + '年 ' + part;
  }

  // 世界日 W -> 某历法本地日期（富对象）
  function worldToLocal(data, calendarId, worldDay) {
    const cal = data.calendars[calendarId];
    if (!cal) throw new Error('unknown calendar: ' + calendarId);
    const W = Math.trunc(worldDay);
    let cycle = 1;
    let start = cal.epochWorldDay || 0;
    let guard = 0;
    while (W >= start + cycleLength(cal, cycle)) {
      start += cycleLength(cal, cycle);
      cycle += 1;
      if (++guard > 100000) throw new Error('calendar cycle overflow');
    }
    const segs = cycleSegments(cal, cycle);
    const cycleOffset = W - start; // 周期内 0 基绝对偏移
    let prefix = 0;
    for (let i = 0; i < segs.length; i += 1) {
      const seg = segs[i];
      if (cycleOffset < prefix + seg.days) {
        return {
          calendarId: calendarId,
          calendarName: cal.name,
          worldDay: W,
          isoDate: isoDate(W, data),
          cycleNumber: cycle,
          cycleUnit: cal.cycleUnit,
          cycleStartWorldDay: start,
          cycleLengthDays: segs.reduce(function (s, x) { return s + x.days; }, 0),
          segmentIndex: i,
          segmentName: seg.name,
          segmentDays: seg.days,
          segmentDay: cycleOffset - prefix + 1,
          ordinalInCycle: cycleOffset + 1,
          isIntercalarySegment: !!seg.intercalary,
          label: fullLabel(cal, cycle, seg, cycleOffset - prefix + 1)
        };
      }
      prefix += seg.days;
    }
    throw new Error('worldToLocal locate failed for W=' + W);
  }

  // 本地日期 -> 世界日。ref: { cycle: 年/轮序号(1-based), segment: 段名, day: 段内日(1-based) }
  function localToWorld(data, calendarId, ref) {
    const cal = data.calendars[calendarId];
    if (!cal) throw new Error('unknown calendar: ' + calendarId);
    const cycleNumber = ref.cycle || ref.year || ref.round;
    const start = cycleStartWorldDay(cal, cycleNumber);
    const segs = cycleSegments(cal, cycleNumber);
    let offset = 0;
    for (let i = 0; i < segs.length; i += 1) {
      const seg = segs[i];
      if (seg.name === ref.segment) {
        const day = ref.day || 1;
        if (day < 1 || day > seg.days) {
          throw new Error('day out of range in segment ' + ref.segment);
        }
        return start + offset + (day - 1);
      }
      offset += seg.days;
    }
    throw new Error('segment not found: ' + ref.segment + ' in cycle ' + cycleNumber);
  }

  /* ------------------------------------------------------------------ */
  /* 节庆发生（occurrence）：周期身份的最小单位                            */
  /* ------------------------------------------------------------------ */

  function findFestival(data, festivalId) {
    const f = (data.festivals || []).find(function (x) { return x.id === festivalId; });
    if (!f) throw new Error('unknown festival: ' + festivalId);
    return f;
  }

  function makeOccurrence(data, calendarId, festivalId, ordinal, cycleNumber, worldDay) {
    const local = worldToLocal(data, calendarId, worldDay);
    let cycleId = null;
    const fest = (data.festivals || []).find(function (f) { return f.id === festivalId; });
    if (fest && fest.islandCycles) {
      fest.islandCycles.forEach(function (ic) {
        const ref = ic.realizations && ic.realizations[calendarId];
        if (ref && ref === calendarId + ':' + festivalId + '#' + ordinal) cycleId = ic.cycleId;
      });
    }
    return {
      occurrenceId: calendarId + ':' + festivalId + '#' + ordinal,
      calendarId: calendarId,
      festivalId: festivalId,
      ordinal: ordinal,
      cycleId: cycleId,
      cycleNumber: cycleNumber,
      worldDay: worldDay,
      isoDate: isoDate(worldDay, data),
      localLabel: local.label,
      local: local
    };
  }

  function listOccurrences(data, calendarId, festivalId) {
    const fest = findFestival(data, festivalId);
    const cal = data.calendars[calendarId];
    if (!cal) throw new Error('unknown calendar: ' + calendarId);
    const anchor = fest.anchor && fest.anchor[calendarId];
    if (!anchor) return [];
    const out = [];

    if (anchor.kind === 'intercalaryFirstDay') {
      const ic = cal.intercalary;
      let cycles = [];
      if (calendarId === 'tide') {
        const maxYear = (data.horizon && data.horizon.tideYears) || 4;
        cycles = (ic.leapYears || []).filter(function (y) { return y <= maxYear; });
      } else {
        const maxRound = (data.horizon && data.horizon.reefRounds) || 6;
        cycles = (ic.leapRoundIndices || [])
          .map(function (i) { return i + 1; })
          .filter(function (r) { return r <= maxRound; });
      }
      cycles.forEach(function (cycleNumber) {
        const segs = cycleSegments(cal, cycleNumber);
        const icSeg = segs.filter(function (s) { return s.intercalary; })[0];
        if (!icSeg) return;
        let offset = 0;
        for (const s of segs) {
          if (s === icSeg) break;
          offset += s.days;
        }
        const w = cycleStartWorldDay(cal, cycleNumber) + offset;
        out.push(makeOccurrence(data, calendarId, festivalId, out.length + 1, cycleNumber, w));
      });
    } else if (anchor.kind === 'roundOrdinal') {
      const maxRound = (data.horizon && data.horizon.reefRounds) || 6;
      for (let r = 1; r <= maxRound; r += 1) {
        const w = cycleStartWorldDay(cal, r) + (anchor.roundOrdinalDay - 1);
        out.push(makeOccurrence(data, calendarId, festivalId, out.length + 1, r, w));
      }
    }
    return out;
  }

  function findOccurrence(data, occurrenceId) {
    const parts = occurrenceId.split(':');
    const calId = parts[0];
    const rest = parts.slice(1).join(':');
    const hash = rest.lastIndexOf('#');
    const festId = rest.slice(0, hash);
    const ordinal = parseInt(rest.slice(hash + 1), 10);
    const all = listOccurrences(data, calId, festId);
    const hit = all.filter(function (o) { return o.ordinal === ordinal; })[0];
    if (!hit) throw new Error('occurrence not found: ' + occurrenceId);
    return hit;
  }

  function nextOccurrence(data, calendarId, festivalId, currentOrdinal) {
    const all = listOccurrences(data, calendarId, festivalId);
    const idx = all.findIndex(function (o) { return o.ordinal === currentOrdinal; });
    if (idx === -1) return all[0] || null;
    return all[idx + 1] || null;
  }

  // 海岛周期对照：同一 cycleId 在两套历法中的两次实现 + 同一世界日的另一历法显示
  function correspondenceRows(data) {
    const rows = [];
    (data.festivals || []).forEach(function (fest) {
      if (!fest.islandCycles) return;
      fest.islandCycles.forEach(function (ic) {
        const row = {
          cycleId: ic.cycleId,
          order: ic.order,
          edition: ic.edition || '',
          festivalId: fest.id,
          festivalName: fest.name,
          realizations: {}
        };
        Object.keys(ic.realizations || {}).forEach(function (calId) {
          const occ = findOccurrence(data, ic.realizations[calId]);
          const otherCalId = Object.keys(ic.realizations).filter(function (c) { return c !== calId; })[0];
          row.realizations[calId] = {
            occurrence: occ,
            otherCalendarDateAtSameWorldDay: otherCalId ? worldToLocal(data, otherCalId, occ.worldDay) : null
          };
        });
        rows.push(row);
      });
    });
    return rows;
  }

  /* ------------------------------------------------------------------ */
  /* 单输入调历：严格只允许一处叶子改动                                    */
  /* ------------------------------------------------------------------ */

  function getLeaf(root, dottedPath) {
    return dottedPath.split('.').reduce(function (obj, key) { return obj ? obj[key] : undefined; }, root);
  }

  function setLeaf(root, dottedPath, value) {
    const keys = dottedPath.split('.');
    let obj = root;
    for (let i = 0; i < keys.length - 1; i += 1) obj = obj[keys[i]];
    obj[keys[keys.length - 1]] = value;
  }

  function applyPatch(data, patch) {
    if (!patch || !patch.calendarId || !patch.path) throw new Error('bad patch');
    const next = clone(data);
    const cal = next.calendars[patch.calendarId];
    if (!cal) throw new Error('unknown patch calendar: ' + patch.calendarId);
    const current = getLeaf(cal, patch.path);
    if (typeof patch.from !== 'undefined' && current !== patch.from) {
      throw new Error('patch 前置值不符：' + patch.path + ' 当前=' + current + ' 期望 from=' + patch.from);
    }
    setLeaf(cal, patch.path, patch.to);
    return next;
  }

  // 对比两份数据，返回所有发生变化的叶子路径（用于断言“只改一处输入”）
  function diffLeafChanges(a, b, prefix) {
    prefix = prefix || '';
    const changes = [];
    if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) {
      if (a !== b) changes.push({ path: prefix, from: a, to: b });
      return changes;
    }
    const keys = new Set(Object.keys(a).concat(Object.keys(b)));
    keys.forEach(function (k) {
      const p = prefix ? prefix + '.' + k : k;
      const va = a[k];
      const vb = b[k];
      if (Array.isArray(va) || Array.isArray(vb)) {
        const la = Array.isArray(va) ? va.length : 0;
        const lb = Array.isArray(vb) ? vb.length : 0;
        const n = Math.max(la, lb);
        for (let i = 0; i < n; i += 1) {
          changes.push.apply(changes, diffLeafChanges(
            i < la ? va[i] : undefined,
            i < lb ? vb[i] : undefined,
            p + '[' + i + ']'
          ));
        }
      } else {
        changes.push.apply(changes, diffLeafChanges(va, vb, p));
      }
    });
    return changes;
  }

  /* ------------------------------------------------------------------ */
  /* 游戏状态、存档                                                       */
  /* ------------------------------------------------------------------ */

  function createInitialState(data) {
    const firstRegion = (data.regions && data.regions[0]) || { id: 'tide-harbor' };
    const tickets = {};
    (data.tickets || []).forEach(function (t) {
      tickets[t.id] = { status: 'valid' };
    });
    return {
      format: SAVE_FORMAT,
      formatVersion: SAVE_FORMAT_VERSION,
      worldDay: data.worldClock ? data.worldClock.epochWorldDay : 0,
      regionId: firstRegion.id,
      indexes: {
        tide: { 'leap-gala': { occurrenceId: 'tide:leap-gala#1', ordinal: 1, cycleId: 'C1' } },
        reef: {
          'leap-gala': { occurrenceId: 'reef:leap-gala#1', ordinal: 1, cycleId: 'C1' },
          'rest-jubilee': { occurrenceId: 'reef:rest-jubilee#1', ordinal: 1 }
        }
      },
      appointment: null,
      quest: { id: (data.quest && data.quest.id) || 'q-gala-reward', claimed: null },
      rewardClaims: {},
      tickets: tickets,
      redemptions: [],
      events: [
        { seq: 1, type: 'game.start', worldDay: data.worldClock ? data.worldClock.epochWorldDay : 0,
          message: '抵达双历法海岛' }
      ],
      adjustment: null,
      decision: null,
      visitedRegions: [firstRegion.id],
      troupe: { cases: [] },
      checklist: {
        observeReef: false,
        jumpReef: false,
        observeTide: false,
        redeemedBoth: false,
        crossMonthReloaded: false,
        adjusted: false,
        decided: false,
        rewarded: false,
        repertoireContinued: false
      }
    };
  }

  function hydrateState(input, data) {
    const obj = typeof input === 'string' ? JSON.parse(input) : clone(input);
    if (!obj || typeof obj !== 'object') throw new Error('bad save');
    if (obj.format && obj.format !== SAVE_FORMAT) {
      throw new Error('未知存档格式：' + obj.format);
    }
    const legacyVersion = typeof obj.formatVersion === 'number' ? obj.formatVersion : 1;
    if (legacyVersion > SAVE_FORMAT_VERSION) {
      throw new Error('存档格式版本高于本引擎：v' + legacyVersion + ' > v' + SAVE_FORMAT_VERSION);
    }
    const base = createInitialState(data);
    const state = Object.assign({}, base, obj);
    // 两代格式接续：旧档只迁移其字段可证明的部分；v2 新字段缺省，不凭空补造剧团接续记录
    state.formatVersion = SAVE_FORMAT_VERSION;
    state.migratedFromVersion = legacyVersion < SAVE_FORMAT_VERSION ? legacyVersion : (obj.migratedFromVersion || null);
    state.checklist = Object.assign({}, base.checklist, obj.checklist || {});
    state.indexes = Object.assign({}, base.indexes, obj.indexes || {});
    state.quest = Object.assign({}, base.quest, obj.quest || {});
    state.rewardClaims = obj.rewardClaims || {};
    state.redemptions = Array.isArray(obj.redemptions) ? obj.redemptions : [];
    state.events = Array.isArray(obj.events) ? obj.events : base.events;
    state.visitedRegions = Array.isArray(obj.visitedRegions) && obj.visitedRegions.length
      ? obj.visitedRegions : base.visitedRegions;
    state.troupe = obj.troupe && Array.isArray(obj.troupe.cases)
      ? { cases: obj.troupe.cases } : { cases: [] };
    state.tickets = {};
    (data.tickets || []).forEach(function (t) {
      const rt = (obj.tickets && obj.tickets[t.id]) || {};
      state.tickets[t.id] = { status: rt.status === 'redeemed' ? 'redeemed' : 'valid',
        redeemedAt: rt.redeemedAt || null };
    });
    if (!state.tickets) state.tickets = base.tickets;
    return state;
  }

  function serializeState(state) {
    return JSON.stringify(state, null, 2);
  }

  function activeData(data, state) {
    if (state && state.adjustment && state.adjustment.patch) {
      return applyPatch(data, state.adjustment.patch);
    }
    return data;
  }

  function addEvent(state, type, message, extra) {
    const seq = state.events.reduce(function (m, e) { return Math.max(m, e.seq || 0); }, 0) + 1;
    const ev = { seq: seq, type: type, worldDay: state.worldDay, message: message };
    if (extra) Object.assign(ev, extra);
    state.events.push(ev);
    return ev;
  }

  function regionById(data, regionId) {
    return (data.regions || []).find(function (r) { return r.id === regionId; }) || null;
  }

  function regionByCalendarId(data, calendarId) {
    return (data.regions || []).find(function (r) { return r.calendarId === calendarId; }) || null;
  }

  function venueById(data, venueId) {
    return (data.venues || []).find(function (v) { return v.id === venueId; }) || null;
  }

  // 跨区旅行：只换地区与本地换算，世界日保持不变（地区往返可还原同一世界日）
  function travel(state, data, regionId) {
    const region = regionById(data, regionId);
    if (!region) return { ok: false, code: 'unknown_region', message: '未知地区' };
    const before = state.regionId;
    state.regionId = regionId;
    if (state.visitedRegions.indexOf(regionId) === -1) state.visitedRegions.push(regionId);
    const local = worldToLocal(activeData(data, state), region.calendarId, state.worldDay);
    addEvent(state, 'travel', '跨区前往「' + region.name + '」，世界日保持 W-' + state.worldDay,
      { fromRegionId: before, toRegionId: regionId, localLabel: local.label });
    return { ok: true, region: region, worldDay: state.worldDay, local: local };
  }

  function setWorldDay(state, data, worldDay) {
    const W = Math.max(0, Math.trunc(worldDay));
    const old = state.worldDay;
    state.worldDay = W;
    const oldISO = isoDate(old, data);
    const newISO = isoDate(W, data);
    const crossedMonth = oldISO.slice(0, 7) !== newISO.slice(0, 7);
    const region = regionById(data, state.regionId);
    const local = region ? worldToLocal(activeData(data, state), region.calendarId, W) : null;
    addEvent(state, 'clock', '世界钟 W-' + old + ' → W-' + W +
      (crossedMonth ? '（越过世界月界 ' + oldISO + ' → ' + newISO + '）' : ''),
      { fromWorldDay: old, toWorldDay: W, crossedMonth: crossedMonth, localLabel: local ? local.label : null });
    return { ok: true, worldDay: W, isoDate: newISO, crossedMonth: crossedMonth, local: local };
  }

  /* ---------------- 约会索引 ---------------- */

  function indexKey(calendarId, festivalId) { return calendarId + '|' + festivalId; }

  function selectOccurrence(state, data, calendarId, festivalId, ordinal) {
    const ad = activeData(data, state);
    const occ = listOccurrences(ad, calendarId, festivalId)
      .filter(function (o) { return o.ordinal === ordinal; })[0];
    if (!occ) return { ok: false, code: 'no_occurrence', message: '该次发生不存在' };
    if (!state.indexes[calendarId]) state.indexes[calendarId] = {};
    state.indexes[calendarId][festivalId] = {
      occurrenceId: occ.occurrenceId, ordinal: occ.ordinal, cycleId: occ.cycleId
    };
    return { ok: true, occurrence: occ, index: state.indexes[calendarId][festivalId] };
  }

  function currentIndex(state, calendarId, festivalId) {
    return state.indexes[calendarId] && state.indexes[calendarId][festivalId]
      ? state.indexes[calendarId][festivalId] : null;
  }

  function jumpNext(state, data, calendarId, festivalId) {
    const ad = activeData(data, state);
    const cur = currentIndex(state, calendarId, festivalId);
    const all = listOccurrences(ad, calendarId, festivalId);
    const curOrd = cur ? cur.ordinal : 1;
    const next = nextOccurrence(ad, calendarId, festivalId, curOrd);
    if (!next) return { ok: false, code: 'no_next', message: '已经是 horizon 内最后一次' };
    return selectOccurrence(state, data, calendarId, festivalId, next.ordinal);
  }

  function bookCurrentIndex(state, data, calendarId, festivalId) {
    const idx = currentIndex(state, calendarId, festivalId);
    if (!idx) return { ok: false, code: 'no_index', message: '尚无约会索引' };
    const ad = activeData(data, state);
    const occ = findOccurrence(ad, idx.occurrenceId);
    state.appointment = {
      id: 'AP-PLAYER',
      anchor: 'festival',
      calendarId: calendarId,
      festivalId: festivalId,
      occurrenceId: occ.occurrenceId,
      ordinal: occ.ordinal,
      cycleId: occ.cycleId,
      createdAtWorldDay: state.worldDay,
      snapshotWorldDay: occ.worldDay,
      resolvedWorldDay: occ.worldDay
    };
    addEvent(state, 'appointment', '建立约会索引 → ' + occ.occurrenceId + '（' + occ.localLabel + ' / W-' + occ.worldDay + '）');
    return { ok: true, appointment: state.appointment, occurrence: occ };
  }

  /* ---------------- 周期奖励（跨区防重复） ---------------- */

  function findIslandCycle(data, cycleId) {
    const fest = (data.festivals || []).find(function (f) { return f.islandCycles; });
    if (!fest) return null;
    return fest.islandCycles.filter(function (ic) { return ic.cycleId === cycleId; })[0] || null;
  }

  function claimReward(state, data, cycleId, occurrenceId) {
    const cycle = findIslandCycle(data, cycleId);
    if (!cycle) return { ok: false, code: 'unknown_cycle', message: '未知周期：' + cycleId };
    if (state.rewardClaims[cycleId]) {
      const existing = state.rewardClaims[cycleId];
      return {
        ok: false, code: 'cycle_already_claimed',
        message: '周期 ' + cycleId + ' 的奖励已由 ' + existing.occurrenceId + ' 领取，不能重复领取',
        existing: existing
      };
    }
    let refOccId = occurrenceId;
    if (!refOccId) {
      const idx = state.quest && state.quest.indexRef;
      refOccId = idx;
    }
    if (!refOccId) return { ok: false, code: 'missing_occurrence', message: '缺少指向的发生' };
    const linked = Object.keys(cycle.realizations).some(function (calId) {
      return cycle.realizations[calId] === refOccId;
    });
    if (!linked) return { ok: false, code: 'occurrence_not_in_cycle', message: '发生 ' + refOccId + ' 不属于周期 ' + cycleId };

    const ad = activeData(data, state);
    const occ = findOccurrence(ad, refOccId);
    const region = regionByCalendarId(data, occ.calendarId);
    const claim = {
      cycleId: cycleId,
      occurrenceId: occ.occurrenceId,
      calendarId: occ.calendarId,
      worldDay: occ.worldDay,
      isoDate: occ.isoDate,
      localLabel: occ.localLabel,
      regionId: region ? region.id : null,
      claimedAtWorldDay: state.worldDay
    };
    state.rewardClaims[cycleId] = claim;
    state.quest.claimed = {
      cycleId: cycleId,
      occurrenceId: occ.occurrenceId,
      worldDay: occ.worldDay,
      localLabel: occ.localLabel,
      claimedAtWorldDay: state.worldDay
    };
    state.checklist.rewarded = true;
    addEvent(state, 'reward', '领取周期奖励 ' + cycleId + '（经 ' + occ.occurrenceId + '）');
    return { ok: true, claim: claim };
  }

  /* ---------------- 票据核销 ---------------- */

  function ticketDefinition(data, ticketId) {
    return (data.tickets || []).find(function (t) { return t.id === ticketId; }) || null;
  }

  function redeemTicket(state, data, ticketId, gateVenueId) {
    const def = ticketDefinition(data, ticketId);
    if (!def) return { ok: false, code: 'unknown_ticket', message: '未知票据：' + ticketId };
    if (!state.tickets[ticketId]) state.tickets[ticketId] = { status: 'valid' };
    const rt = state.tickets[ticketId];
    if (rt.status === 'redeemed') {
      return { ok: false, code: 'already_redeemed', message: ticketId + ' 已核销，不能重复入场', redeemedAt: rt.redeemedAt };
    }
    const gate = gateVenueId || def.venueId;
    if (gate !== def.venueId) {
      const gv = venueById(data, gate);
      return {
        ok: false, code: 'venue_mismatch',
        message: '该票属于「' + (venueById(data, def.venueId) || {}).name + '」，不能在「' +
          (gv ? gv.name : gate) + '」核销',
        expectedVenueId: def.venueId, actualVenueId: gate
      };
    }
    const W = state.worldDay;
    const ad = activeData(data, state);
    const anchor = def.anchor || {};

    if (anchor.kind === 'world-time') {
      if (W !== anchor.worldDay) {
        return {
          ok: false, code: 'world_time_mismatch',
          message: '固定世界时刻预约要求 W-' + anchor.worldDay + '（' + isoDate(anchor.worldDay, data) +
            '），当前为 W-' + W + '（' + isoDate(W, data) + '）',
          expectedWorldDay: anchor.worldDay, actualWorldDay: W
        };
      }
    } else if (anchor.kind === 'festival') {
      let occ;
      try { occ = findOccurrence(ad, anchor.occurrenceId); }
      catch (e) { return { ok: false, code: 'occurrence_missing', message: e.message }; }
      if (W !== occ.worldDay) {
        return {
          ok: false, code: 'festival_day_mismatch',
          message: '节俗身份预约指向 ' + occ.occurrenceId + '（' + occ.localLabel + ' / W-' +
            occ.worldDay + ' / ' + occ.isoDate + '），当前为 W-' + W + '（' + isoDate(W, data) + '）',
          expectedWorldDay: occ.worldDay, actualWorldDay: W, occurrence: occ
        };
      }
    } else {
      return { ok: false, code: 'unknown_anchor', message: '未知预约锚点类型' };
    }

    const local = (function () {
      const region = regionById(data, def.regionId);
      return region ? worldToLocal(ad, region.calendarId, W) : null;
    })();
    const seq = state.redemptions.reduce(function (m, r) { return Math.max(m, r.seq || 0); }, 0) + 1;
    const record = {
      seq: seq,
      ticketId: def.id,
      guest: def.guest,
      ticketTitle: def.title,
      anchorKind: anchor.kind,
      venueId: def.venueId,
      regionId: def.regionId,
      gateVenueId: gate,
      worldDay: W,
      isoDate: isoDate(W, data),
      localLabel: local ? local.label : null,
      occurrenceId: anchor.occurrenceId || null,
      cycleId: anchor.cycleId || null,
      result: 'admitted',
      redeemedAtISO: isoInstant(W, data)
    };
    state.redemptions.push(record);
    rt.status = 'redeemed';
    rt.redeemedAt = { seq: seq, worldDay: W, isoDate: record.isoDate, localLabel: record.localLabel };
    if (data.tickets.every(function (t) { return state.tickets[t.id] && state.tickets[t.id].status === 'redeemed'; })) {
      state.checklist.redeemedBoth = true;
    }
    addEvent(state, 'redeem', '票据 ' + def.id + '（' + def.guest + '）在 ' +
      (venueById(data, gate) || {}).name + ' 核销入场 @ ' + record.localLabel);
    return { ok: true, record: record, ticketRuntime: rt };
  }

  /* ---------------- 调历抉择 ---------------- */

  function applyAdjustment(state, data, patch) {
    // 先在纯数据上验证补丁只改一处叶子且前置值吻合
    const baseChanges = diffLeafChanges(data, applyPatch(data, patch));
    if (baseChanges.length !== 1) {
      return { ok: false, code: 'patch_not_single_input',
        message: '调历必须只改一处输入，当前差异数=' + baseChanges.length, changes: baseChanges };
    }
    applyPatch(data, patch); // 校验可应用（前置值）
    state.adjustment = { patch: clone(patch), appliedAtWorldDay: state.worldDay };
    state.checklist.adjusted = true;
    addEvent(state, 'adjust', '应用单输入调历：' + patch.calendarId + ' ' + patch.path +
      ' ' + patch.from + ' → ' + patch.to);
    return { ok: true, adjustment: state.adjustment, changes: baseChanges };
  }

  function revertAdjustment(state) {
    if (state.appointment && state.appointment.formerOccurrenceId) {
      state.appointment.anchor = 'festival';
      state.appointment.occurrenceId = state.appointment.formerOccurrenceId;
      state.appointment.festivalId = state.appointment.formerFestivalId || state.appointment.festivalId;
      state.appointment.calendarId = state.appointment.formerCalendarId || state.appointment.calendarId;
      state.appointment.formerOccurrenceId = null;
      state.appointment.resolvedWorldDay = state.appointment.snapshotWorldDay;
    }
    state.adjustment = null;
    state.decision = null;
    state.checklist.decided = false;
    state.checklist.adjusted = false;
    return { ok: true };
  }

  function applyDecision(state, data, decision) {
    if (decision !== 'keep-time' && decision !== 'keep-identity') {
      return { ok: false, code: 'bad_decision', message: '决策只能是 keep-time / keep-identity' };
    }
    if (!state.adjustment) return { ok: false, code: 'no_adjustment', message: '请先应用调历' };
    const appt = state.appointment;
    if (!appt) return { ok: false, code: 'no_appointment', message: '请先建立玩家约会索引' };
    const ad = activeData(data, state);

    if (decision === 'keep-identity') {
      const occ = findOccurrence(ad, appt.occurrenceId || appt.formerOccurrenceId);
      appt.anchor = 'festival';
      appt.occurrenceId = occ.occurrenceId;
      appt.resolvedWorldDay = occ.worldDay;
      state.decision = decision;
      state.checklist.decided = true;
      addEvent(state, 'decision', '抉择：保持节俗身份 → ' + occ.occurrenceId + ' 仍指向同一发生，对应 W-' + occ.worldDay);
      return { ok: true, decision: decision, resolution: {
        anchor: 'festival', occurrenceId: occ.occurrenceId, cycleId: occ.cycleId,
        worldDay: occ.worldDay, isoDate: occ.isoDate, localLabel: occ.localLabel } };
    }

    // keep-time：把约会重新锚定到出票时的固定世界日
    const fixedW = typeof appt.snapshotWorldDay === 'number' ? appt.snapshotWorldDay
      : (appt.worldDay || state.worldDay);
    if (appt.anchor === 'festival' && appt.occurrenceId) {
      appt.formerOccurrenceId = appt.occurrenceId;
      appt.formerFestivalId = appt.festivalId;
      appt.formerCalendarId = appt.calendarId;
    }
    appt.anchor = 'world-time';
    appt.worldDay = fixedW;
    appt.resolvedWorldDay = fixedW;
    const calId = appt.calendarId || 'tide';
    const local = worldToLocal(ad, calId, fixedW);
    state.decision = decision;
    state.checklist.decided = true;
    addEvent(state, 'decision', '抉择：保持时间 → 约会锚定固定 W-' + fixedW + '，调历后本地显示「' + local.label + '」');
    return { ok: true, decision: decision, resolution: {
      anchor: 'world-time', worldDay: fixedW, isoDate: isoDate(fixedW, data),
      calendarId: calId, localLabel: local.label } };
  }

  /* ---------------- 视图辅助：某日节庆 ---------------- */

  function festivalsOnWorldDay(data, worldDay) {
    const hits = [];
    (data.festivals || []).forEach(function (fest) {
      ['tide', 'reef'].forEach(function (calId) {
        if (!fest.anchor || !fest.anchor[calId]) return;
        listOccurrences(data, calId, fest.id).forEach(function (occ) {
          if (occ.worldDay === worldDay) {
            hits.push({ festivalId: fest.id, festivalName: fest.name, calendarId: calId, occurrence: occ });
          }
        });
      });
    });
    return hits;
  }

  /* ------------------------------------------------------------------ */
  /* 节期剧团 · 曲目接续                                                   */
  /* 同名节（如「闰日庆典」）在两套历法各有实现；本模块只依据世界钟 W、     */
  /* 固定月表换算与票根核销凭据排场次，绝不替演员推断另一次同名到场。        */
  /* ------------------------------------------------------------------ */

  // 视界内同名节的全部场次，按世界日排序；角色：opening / makeup / sequel
  function sameNameActs(data, festivalId) {
    const fest = findFestival(data, festivalId);
    const calIds = Object.keys(fest.anchor || {});
    const acts = [];
    calIds.forEach(function (calId) {
      listOccurrences(data, calId, festivalId).forEach(function (occ) {
        acts.push({
          occurrenceId: occ.occurrenceId,
          festivalId: festivalId,
          festivalName: fest.name,
          calendarId: calId,
          ordinal: occ.ordinal,
          cycleId: occ.cycleId,
          worldDay: occ.worldDay,
          isoDate: occ.isoDate,
          localLabel: occ.localLabel
        });
      });
    });
    acts.sort(function (a, b) { return a.worldDay - b.worldDay; });
    acts.forEach(function (act, i) { act.order = i + 1; });
    // 每个海岛周期内世界日最早的实现为开幕节，其余同周期实现为补场；无周期归属为续场
    const cycleFirstW = {};
    acts.forEach(function (act) {
      if (!act.cycleId) return;
      if (typeof cycleFirstW[act.cycleId] !== 'number' || act.worldDay < cycleFirstW[act.cycleId]) {
        cycleFirstW[act.cycleId] = act.worldDay;
      }
    });
    acts.forEach(function (act) {
      if (!act.cycleId) act.role = 'sequel';
      else act.role = act.worldDay === cycleFirstW[act.cycleId] ? 'opening' : 'makeup';
    });
    return acts;
  }

  // 把一张票根解析到它唯一能证明的那一次同名发生；未核销则不可作为到场凭据
  function evidenceFromTicket(state, data, ticketId, festivalId) {
    const def = ticketDefinition(data, ticketId);
    if (!def) return { ok: false, code: 'unknown_ticket', message: '未知票据：' + ticketId };
    const redemption = state.redemptions.filter(function (r) { return r.ticketId === ticketId; })[0];
    if (!redemption) {
      return { ok: false, code: 'stub_not_redeemed',
        message: '票根 ' + ticketId + ' 尚无核销记录，不能证明任何一次到场' };
    }
    const ad = activeData(data, state);
    let occId = null;
    if (def.anchor.kind === 'festival') {
      occId = def.anchor.occurrenceId;
    } else {
      // 固定世界时刻票：不写节俗身份，只能在该世界日、该票所属地区的历法里反查唯一一场
      const region = regionById(data, def.regionId);
      const onDay = festivalsOnWorldDay(ad, def.anchor.worldDay)
        .filter(function (h) { return h.festivalId === festivalId && region && h.calendarId === region.calendarId; });
      if (onDay.length === 0) {
        // 地方调历后该世界时刻可能已无同名节：时间票只守世界钟，不携带可接续的节俗身份
        return {
          ok: false, code: 'no_festival_at_world_time',
          message: '世界时刻 W-' + def.anchor.worldDay + ' 在当前历法下没有同名节，时间票根不携带节俗身份，无法接续同名场次',
          anchorKind: 'world-time', worldDay: def.anchor.worldDay, redemption: redemption
        };
      }
      if (onDay.length !== 1) {
        return { ok: false, code: 'ambiguous_evidence',
          message: '世界时刻 W-' + def.anchor.worldDay + ' 对应多场同名节，无法唯一确定' };
      }
      occId = onDay[0].occurrence.occurrenceId;
    }
    let occ;
    try { occ = findOccurrence(ad, occId); }
    catch (e) { return { ok: false, code: 'occurrence_missing', message: e.message }; }
    return {
      ok: true,
      anchorKind: def.anchor.kind,
      occurrenceId: occ.occurrenceId,
      worldDay: occ.worldDay,
      isoDate: occ.isoDate,
      localLabel: occ.localLabel,
      calendarId: occ.calendarId,
      cycleId: occ.cycleId,
      redemption: redemption
    };
  }

  // 同一海岛周期里另一场同名实现（开幕↔补场），并核对世界钟反查的来路是否改变
  function sameNameCounterpart(data, act) {
    if (!act.cycleId) return null;
    const counterpart = sameNameActs(data, act.festivalId).filter(function (a) {
      return a.cycleId === act.cycleId && a.occurrenceId !== act.occurrenceId;
    })[0];
    if (!counterpart) return null;
    const backLocal = worldToLocal(data, act.calendarId, act.worldDay);
    const otherLocal = worldToLocal(data, counterpart.calendarId, counterpart.worldDay);
    return {
      occurrenceId: counterpart.occurrenceId,
      role: counterpart.role,
      calendarId: counterpart.calendarId,
      worldDay: counterpart.worldDay,
      isoDate: counterpart.isoDate,
      localLabel: counterpart.localLabel,
      attendanceInferred: false, // 票根只证明一次到场，同名另一场不得推断为到场
      pathChanged: counterpart.worldDay !== act.worldDay || counterpart.localLabel !== act.localLabel,
      roundTrip: {
        worldDay: act.worldDay,
        localLabel: backLocal.label,
        otherCalendarAtCounterpartW: otherLocal.label
      }
    };
  }

  // 走回同一地点换钟重试：从接续证据重算整份接续，结果必须与已存案件一致（幂等）
  function retryRepertoire(state, data, caseId) {
    const existing = (state.troupe && state.troupe.cases || []).filter(function (c) { return c.caseId === caseId; })[0];
    if (!existing) return { ok: false, code: 'case_not_found', message: '找不到接续案件：' + caseId };
    const recomputed = continueRepertoire(state, data, existing.ticketId, existing.festivalId, { dryRun: true });
    if (!recomputed.ok) return recomputed;
    const fresh = recomputed.caseRecord;
    const stable = fresh.evidenced.occurrenceId === existing.evidenced.occurrenceId &&
      (!existing.nextAct ? !fresh.nextAct :
        existing.nextAct.occurrenceId === fresh.nextAct.occurrenceId) &&
      JSON.stringify(fresh.undecidedActs.map(function (a) { return a.occurrenceId; })) ===
      JSON.stringify(existing.undecidedActs.map(function (a) { return a.occurrenceId; }));
    if (!stable) {
      return { ok: false, code: 'retry_drifted', message: '换钟重算结果与原案件不一致，接续不可重复' };
    }
    existing.retries = (existing.retries || 0) + 1;
    existing.lastRetryAtWorldDay = state.worldDay;
    addEvent(state, 'troupe.retry', '走回同一地点换钟重试接续 ' + caseId +
      '：重算结果与原案件一致（第 ' + existing.retries + ' 次重试）');
    return { ok: true, caseRecord: existing, retries: existing.retries };
  }

  // 主入口：凭一张带演员的票根，恢复可接演的下一幕与未定场
  function continueRepertoire(state, data, ticketId, festivalId, options) {
    options = options || {};
    const ev = evidenceFromTicket(state, data, ticketId, festivalId);
    if (!ev.ok) return ev;
    const ad = activeData(data, state);
    const def = ticketDefinition(data, ticketId);
    const acts = sameNameActs(ad, festivalId);
    const evidencedAct = acts.filter(function (a) { return a.occurrenceId === ev.occurrenceId; })[0];
    if (!evidencedAct) return { ok: false, code: 'evidence_not_in_horizon', message: '凭据场次不在视界内' };

    const counterpart = sameNameCounterpart(ad, evidencedAct);
    const later = acts.filter(function (a) {
      // 同周期的同名补场只能核对来路，不能当成可接演的下一幕，也不能推断到场
      return a.worldDay > evidencedAct.worldDay && a.cycleId !== evidencedAct.cycleId;
    });
    const nextAct = later[0] || null;
    const returnBy = typeof def.returnByWorldDay === 'number' ? def.returnByWorldDay : null;
    let returnConflict = false;
    if (nextAct && returnBy !== null) returnConflict = nextAct.worldDay > returnBy;

    // 未定场：视界内除该票根已证明的一次、以及同周期同名补场之外，本演员没有任何凭据的同名场次
    const provenIds = {};
    state.redemptions.forEach(function (r) { if (r.occurrenceId) provenIds[r.occurrenceId] = true; });
    if (state.appointment && state.appointment.occurrenceId) provenIds[state.appointment.occurrenceId] = true;
    const undecidedActs = acts.filter(function (a) {
      if (a.occurrenceId === ev.occurrenceId) return false;
      if (counterpart && a.occurrenceId === counterpart.occurrenceId) return false;
      return !provenIds[a.occurrenceId];
    }).map(function (a) {
      const item = Object.assign({}, a);
      item.attendanceInferred = false;
      return item;
    });

    const caseId = 'CONT-' + ticketId + (state.adjustment ? '-PATCHED' : '-BASE');
    const caseRecord = {
      caseId: caseId,
      ticketId: ticketId,
      guest: def.guest,
      guestRole: def.guestRole || '',
      festivalId: festivalId,
      builtAtWorldDay: state.worldDay,
      patchApplied: !!state.adjustment,
      evidenced: {
        anchorKind: ev.anchorKind,
        occurrenceId: ev.occurrenceId,
        role: evidencedAct.role,
        cycleId: ev.cycleId,
        worldDay: ev.worldDay,
        isoDate: ev.isoDate,
        localLabel: ev.localLabel,
        calendarId: ev.calendarId,
        provenByRedemptionSeq: ev.redemption.seq
      },
      sameNameCounterpart: counterpart,
      nextAct: nextAct ? {
        occurrenceId: nextAct.occurrenceId,
        role: nextAct.role,
        cycleId: nextAct.cycleId,
        worldDay: nextAct.worldDay,
        isoDate: nextAct.isoDate,
        localLabel: nextAct.localLabel,
        calendarId: nextAct.calendarId,
        guest: def.guest,
        returnByWorldDay: returnBy,
        returnConflict: returnConflict,
        bookable: !returnConflict
      } : null,
      undecidedActs: undecidedActs,
      retries: 0
    };

    if (options.dryRun) return { ok: true, caseRecord: caseRecord };

    state.troupe = state.troupe || { cases: [] };
    const idx = state.troupe.cases.findIndex(function (c) { return c.caseId === caseId; });
    if (idx === -1) {
      state.troupe.cases.push(caseRecord);
    } else {
      caseRecord.retries = state.troupe.cases[idx].retries || 0;
      caseRecord.lastRetryAtWorldDay = state.troupe.cases[idx].lastRetryAtWorldDay || null;
      state.troupe.cases[idx] = caseRecord;
    }
    state.checklist.repertoireContinued = true;
    addEvent(state, 'troupe.continue', '曲目接续（' + def.guest + ' · ' + ticketId + '）：凭据 ' +
      ev.occurrenceId + '（' + evidencedAct.role + '）→ 下一幕 ' +
      (nextAct ? nextAct.occurrenceId + (returnConflict ? '，返程冲突不可接演' : '，可接演') : '视界内无下一幕') +
      '；未定场 ' + undecidedActs.length + ' 场');
    return { ok: true, caseRecord: caseRecord };
  }

  // 独立的地图核对：从同名补场走回开幕节世界日，验证来路是否真的改变且往返还原
  function checkMakeupPath(data, openingOccurrenceId, makeupOccurrenceId) {
    const opening = findOccurrence(data, openingOccurrenceId);
    const makeup = findOccurrence(data, makeupOccurrenceId);
    const openingLocal = worldToLocal(data, opening.calendarId, opening.worldDay);
    const makeupLocal = worldToLocal(data, makeup.calendarId, makeup.worldDay);
    const back = worldToLocal(data, opening.calendarId, opening.worldDay);
    return {
      opening: {
        occurrenceId: opening.occurrenceId, worldDay: opening.worldDay,
        isoDate: opening.isoDate, localLabel: openingLocal.label
      },
      makeup: {
        occurrenceId: makeup.occurrenceId, worldDay: makeup.worldDay,
        isoDate: makeup.isoDate, localLabel: makeupLocal.label
      },
      pathChanged: makeup.worldDay !== opening.worldDay || makeupLocal.label !== openingLocal.label,
      roundTripRestored: back.worldDay === opening.worldDay && back.label === openingLocal.label,
      roundTrip: { worldDay: opening.worldDay, localLabel: back.label }
    };
  }

  return {
    SAVE_FORMAT: SAVE_FORMAT,
    SAVE_FORMAT_VERSION: SAVE_FORMAT_VERSION,
    isoDate: isoDate,
    isoInstant: isoInstant,
    worldToLocal: worldToLocal,
    localToWorld: localToWorld,
    cycleSegments: cycleSegments,
    cycleStartWorldDay: cycleStartWorldDay,
    cycleLength: cycleLength,
    listOccurrences: listOccurrences,
    findOccurrence: findOccurrence,
    nextOccurrence: nextOccurrence,
    correspondenceRows: correspondenceRows,
    applyPatch: applyPatch,
    diffLeafChanges: diffLeafChanges,
    getLeaf: getLeaf,
    createInitialState: createInitialState,
    hydrateState: hydrateState,
    serializeState: serializeState,
    activeData: activeData,
    travel: travel,
    setWorldDay: setWorldDay,
    selectOccurrence: selectOccurrence,
    currentIndex: currentIndex,
    jumpNext: jumpNext,
    bookCurrentIndex: bookCurrentIndex,
    claimReward: claimReward,
    redeemTicket: redeemTicket,
    ticketDefinition: ticketDefinition,
    applyAdjustment: applyAdjustment,
    revertAdjustment: revertAdjustment,
    applyDecision: applyDecision,
    festivalsOnWorldDay: festivalsOnWorldDay,
    sameNameActs: sameNameActs,
    evidenceFromTicket: evidenceFromTicket,
    sameNameCounterpart: sameNameCounterpart,
    continueRepertoire: continueRepertoire,
    retryRepertoire: retryRepertoire,
    checkMakeupPath: checkMakeupPath,
    regionById: regionById,
    regionByCalendarId: regionByCalendarId,
    venueById: venueById,
    addEvent: addEvent
  };
});
