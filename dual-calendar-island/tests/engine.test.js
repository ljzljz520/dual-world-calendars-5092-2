'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const D = require(path.join(__dirname, '..', 'assets', 'engine.js'));
const DATA = require(path.join(__dirname, '..', 'assets', 'island-data.js'));
const REF = DATA.reference;
const PATCH = REF.singleInputMutation.patch;

test('世界钟锚点与 ISO 换算', () => {
  assert.equal(D.isoDate(0, DATA), '2026-01-01');
  Object.entries(REF.isoByWorldDay).forEach(([w, iso]) => {
    assert.equal(D.isoDate(Number(w), DATA), iso, 'W' + w);
  });
  assert.match(D.isoInstant(46, DATA), /^2026-02-16T00:00:00\.000Z$/);
});

test('潮历固定月表：关键本地日期', () => {
  assert.equal(D.worldToLocal(DATA, 'tide', 0).label, '潮历 1年 潮一月·1');
  assert.equal(D.worldToLocal(DATA, 'tide', 46).label, '潮历 1年 潮二月·23');
  assert.equal(D.worldToLocal(DATA, 'tide', 71).label, '潮历 1年 潮三月·24');
  assert.equal(D.worldToLocal(DATA, 'tide', 72).label, '潮历 1年 闰潮日');
  assert.equal(D.worldToLocal(DATA, 'tide', 73).label, '潮历 1年 潮四月·1');
  assert.equal(D.worldToLocal(DATA, 'tide', 361).label, '潮历 3年 闰潮日');
  const w = D.localToWorld(DATA, 'tide', { cycle: 1, segment: '闰潮日', day: 1 });
  assert.equal(w, 72);
});

test('礁历短周期：闰段插入与序日', () => {
  const w46 = D.worldToLocal(DATA, 'reef', 46);
  assert.equal(w46.label, '礁历 第1轮 闰段·1');
  assert.equal(w46.ordinalInCycle, 41);
  assert.equal(w46.isIntercalarySegment, true);
  const w47 = D.worldToLocal(DATA, 'reef', 47);
  assert.equal(w47.label, '礁历 第1轮 闰段·2');
  assert.equal(w47.ordinalInCycle, 42);
  assert.equal(D.worldToLocal(DATA, 'reef', 68).label, '礁历 第1轮 礁三·20');
  assert.equal(D.worldToLocal(DATA, 'reef', 69).label, '礁历 第2轮 礁一·1');
  assert.equal(D.worldToLocal(DATA, 'reef', 110).label, '礁历 第2轮 礁三·2');
  assert.equal(D.worldToLocal(DATA, 'reef', 169).label, '礁历 第3轮 闰段·1');
  assert.equal(D.cycleLength(DATA.calendars.reef, 1), 63);
  assert.equal(D.cycleLength(DATA.calendars.reef, 2), 60);
  assert.equal(D.cycleStartWorldDay(DATA.calendars.reef, 2), 69);
  assert.equal(D.cycleStartWorldDay(DATA.calendars.reef, 3), 129);
});

test('全部往返用例：本地日期 -> W -> 本地日期可逆', () => {
  REF.roundTripCases.forEach((c) => {
    const w = D.localToWorld(DATA, c.calendarId, c.localRef);
    assert.equal(w, c.worldDay, c.caseId + ' W');
    assert.equal(D.worldToLocal(DATA, c.calendarId, w).label, c.localDisplayDate, c.caseId + ' label');
  });
});

test('同一世界日跨区对照：W46 既是潮二月廿三又是礁历闰段初一', () => {
  assert.equal(D.worldToLocal(DATA, 'tide', 46).label, REF.reverseLookup.fromLocalDisplayDate);
  assert.equal(D.worldToLocal(DATA, 'reef', 46).label, REF.reverseLookup.toLocalDisplayDate);
  assert.equal(D.localToWorld(DATA, 'tide', REF.reverseLookup.fromLocalRef), 46);
  assert.equal(D.localToWorld(DATA, 'reef', REF.reverseLookup.toLocalRef), 46);
});

test('闰段与休庆同日（EDGE-LEAP-REST-01）', () => {
  const edge = REF.edgeCases.leapSegmentAndRestSameDay;
  const local = D.worldToLocal(DATA, 'reef', edge.worldDay);
  assert.equal(local.isIntercalarySegment, true);
  assert.equal(local.segmentName, '闰段');
  assert.equal(local.segmentDay, 2);
  const onDay = D.festivalsOnWorldDay(DATA, 47)
    .filter((h) => h.calendarId === 'reef')
    .map((h) => h.festivalId);
  assert.deepEqual(onDay, ['rest-jubilee']);
  const rest = D.listOccurrences(DATA, 'reef', 'rest-jubilee');
  assert.equal(rest[0].worldDay, 47);
  assert.equal(rest[0].localLabel, '礁历 第1轮 闰段·2');
});

test('同名闰日庆典在两套历法各有发生与两个显示日期', () => {
  const tide = D.listOccurrences(DATA, 'tide', 'leap-gala');
  const reef = D.listOccurrences(DATA, 'reef', 'leap-gala');
  assert.equal(tide[0].occurrenceId, 'tide:leap-gala#1');
  assert.equal(tide[0].worldDay, 72);
  assert.equal(tide[1].occurrenceId, 'tide:leap-gala#2');
  assert.equal(tide[1].worldDay, 361);
  assert.equal(reef[0].occurrenceId, 'reef:leap-gala#1');
  assert.equal(reef[0].worldDay, 46);
  assert.equal(reef[1].occurrenceId, 'reef:leap-gala#2');
  assert.equal(reef[1].worldDay, 169);
  assert.notEqual(tide[0].localLabel, reef[0].localLabel);
  const rows = D.correspondenceRows(DATA);
  assert.equal(rows.length, 2);
  const c1 = rows.find((r) => r.cycleId === 'C1');
  assert.equal(c1.realizations.tide.occurrence.cycleId, 'C1');
  assert.equal(c1.realizations.reef.occurrence.cycleId, 'C1');
  // 每个实现的世界日在另一历法中的显示（两次实现本身落在不同 W）
  assert.equal(c1.realizations.reef.otherCalendarDateAtSameWorldDay.label, '潮历 1年 潮二月·23');
  assert.equal(c1.realizations.tide.otherCalendarDateAtSameWorldDay.label, '礁历 第2轮 礁一·4');
});

test('jumpNext：两套历法分别跳到下一次', () => {
  const s = D.createInitialState(DATA);
  const r = D.jumpNext(s, DATA, 'reef', 'leap-gala');
  assert.equal(r.occurrence.occurrenceId, 'reef:leap-gala#2');
  assert.equal(D.currentIndex(s, 'reef', 'leap-gala').occurrenceId, 'reef:leap-gala#2');
  const t = D.jumpNext(D.createInitialState(DATA), DATA, 'tide', 'leap-gala');
  assert.equal(t.occurrence.occurrenceId, 'tide:leap-gala#2');
});

test('约会索引与任务已领取标志指向同一次发生（礁历）', () => {
  const s = D.createInitialState(DATA);
  const sel = D.selectOccurrence(s, DATA, 'reef', 'leap-gala', 1);
  D.bookCurrentIndex(s, DATA, 'reef', 'leap-gala');
  const claim = D.claimReward(s, DATA, 'C1', sel.occurrence.occurrenceId);
  assert.ok(claim.ok);
  assert.equal(D.currentIndex(s, 'reef', 'leap-gala').occurrenceId, 'reef:leap-gala#1');
  assert.equal(s.appointment.occurrenceId, s.quest.claimed.occurrenceId);
  assert.equal(s.quest.claimed.occurrenceId, 'reef:leap-gala#1');
  // 跳到 #2 并领取 C2，标志跟随到同一次发生
  D.jumpNext(s, DATA, 'reef', 'leap-gala');
  D.bookCurrentIndex(s, DATA, 'reef', 'leap-gala');
  const claim2 = D.claimReward(s, DATA, 'C2', 'reef:leap-gala#2');
  assert.ok(claim2.ok);
  assert.equal(s.appointment.occurrenceId, s.quest.claimed.occurrenceId);
  assert.equal(s.quest.claimed.occurrenceId, 'reef:leap-gala#2');
});

test('跨区切换不能重复领同一周期奖励', () => {
  const s = D.createInitialState(DATA);
  assert.ok(D.claimReward(s, DATA, 'C1', 'reef:leap-gala#1').ok);
  D.travel(s, DATA, 'tide-harbor');
  const again = D.claimReward(s, DATA, 'C1', 'tide:leap-gala#1');
  assert.equal(again.ok, false);
  assert.equal(again.code, 'cycle_already_claimed');
  assert.equal(s.rewardClaims.C1.occurrenceId, 'reef:leap-gala#1');
  // 无关周期 C2 仍可领
  assert.ok(D.claimReward(s, DATA, 'C2', 'tide:leap-gala#2').ok);
});

test('固定世界时刻票据：时刻/场地/重复核销', () => {
  const s = D.createInitialState(DATA);
  D.setWorldDay(s, DATA, 72);
  assert.equal(D.redeemTicket(s, DATA, 'TK-TIME-01', 'venue-reef').code, 'venue_mismatch');
  D.setWorldDay(s, DATA, 71);
  assert.equal(D.redeemTicket(s, DATA, 'TK-TIME-01', 'venue-tide').code, 'world_time_mismatch');
  D.setWorldDay(s, DATA, 72);
  const ok = D.redeemTicket(s, DATA, 'TK-TIME-01', 'venue-tide');
  assert.ok(ok.ok);
  assert.equal(ok.record.localLabel, '潮历 1年 闰潮日');
  assert.equal(D.redeemTicket(s, DATA, 'TK-TIME-01', 'venue-tide').code, 'already_redeemed');
});

test('节俗身份票据：按发生身份核销而非写死日期', () => {
  const s = D.createInitialState(DATA);
  D.setWorldDay(s, DATA, 46);
  const ok = D.redeemTicket(s, DATA, 'TK-FEST-02', 'venue-reef');
  assert.ok(ok.ok);
  assert.equal(ok.record.occurrenceId, 'reef:leap-gala#1');
  assert.equal(ok.record.cycleId, 'C1');
  const early = D.createInitialState(DATA);
  D.setWorldDay(early, DATA, 40);
  assert.equal(D.redeemTicket(early, DATA, 'TK-FEST-02', 'venue-reef').code, 'festival_day_mismatch');
});

test('跨月读档：序列化/水合保持核销与领奖结果', () => {
  const s = D.createInitialState(DATA);
  D.setWorldDay(s, DATA, 46);
  D.redeemTicket(s, DATA, 'TK-FEST-02', 'venue-reef');
  D.claimReward(s, DATA, 'C1', 'reef:leap-gala#1');
  D.setWorldDay(s, DATA, 58);
  const cross = D.setWorldDay(s, DATA, 59);
  assert.equal(cross.crossedMonth, true);
  const loaded = D.hydrateState(D.serializeState(s), DATA);
  assert.equal(loaded.redemptions.length, 1);
  assert.equal(loaded.tickets['TK-FEST-02'].status, 'redeemed');
  assert.equal(loaded.rewardClaims.C1.occurrenceId, 'reef:leap-gala#1');
  assert.equal(D.redeemTicket(loaded, DATA, 'TK-FEST-02', 'venue-reef').code, 'already_redeemed');
  D.setWorldDay(loaded, DATA, 72);
  assert.ok(D.redeemTicket(loaded, DATA, 'TK-TIME-01', 'venue-tide').ok);
  const loaded2 = D.hydrateState(D.serializeState(loaded), DATA);
  assert.equal(loaded2.redemptions.length, 2);
  assert.equal(loaded2.checklist.redeemedBoth, true);
});

test('地区往返叙事还原同一世界日', () => {
  const s = D.createInitialState(DATA);
  D.setWorldDay(s, DATA, 46);
  D.travel(s, DATA, 'star-reef');
  assert.equal(D.worldToLocal(DATA, 'reef', s.worldDay).label, '礁历 第1轮 闰段·1');
  D.travel(s, DATA, 'tide-harbor');
  assert.equal(s.worldDay, 46);
  assert.equal(D.worldToLocal(DATA, 'tide', s.worldDay).label, '潮历 1年 潮二月·23');
});

test('单输入补丁：严格一处叶子且传播正确', () => {
  const moved = D.applyPatch(DATA, PATCH);
  const changes = D.diffLeafChanges(DATA, moved);
  assert.equal(changes.length, 1);
  assert.equal(changes[0].path, 'calendars.tide.months[2].days');
  assert.equal(changes[0].from, 24);
  assert.equal(changes[0].to, 25);
  assert.equal(D.findOccurrence(moved, 'tide:leap-gala#1').worldDay, 73);
  assert.equal(D.findOccurrence(moved, 'tide:leap-gala#1').localLabel, '潮历 1年 闰潮日');
  assert.equal(D.worldToLocal(moved, 'tide', 72).label, '潮历 1年 潮三月·25');
  assert.equal(D.worldToLocal(moved, 'tide', 73).label, '潮历 1年 闰潮日');
  assert.equal(D.findOccurrence(moved, 'reef:leap-gala#1').worldDay, 46);
  assert.equal(D.isoDate(0, moved), '2026-01-01');
  // 前置值保护
  assert.throws(() => D.applyPatch(DATA, Object.assign({}, PATCH, { from: 99 })), /前置值不符/);
});

test('调历抉择：两种锚定策略的解析', () => {
  function prep() {
    const s = D.createInitialState(DATA);
    D.setWorldDay(s, DATA, 72);
    D.selectOccurrence(s, DATA, 'tide', 'leap-gala', 1);
    D.bookCurrentIndex(s, DATA, 'tide', 'leap-gala');
    assert.ok(D.applyAdjustment(s, DATA, PATCH).ok);
    return s;
  }
  const t = D.applyDecision(prep(), DATA, 'keep-time');
  assert.equal(t.resolution.anchor, 'world-time');
  assert.equal(t.resolution.worldDay, 72);
  assert.equal(t.resolution.localLabel, '潮历 1年 潮三月·25');
  const id = D.applyDecision(prep(), DATA, 'keep-identity');
  assert.equal(id.resolution.anchor, 'festival');
  assert.equal(id.resolution.occurrenceId, 'tide:leap-gala#1');
  assert.equal(id.resolution.worldDay, 73);
  assert.equal(id.resolution.localLabel, '潮历 1年 闰潮日');
  // 还原调历后约会回到节俗锚点
  const s = prep();
  D.applyDecision(s, DATA, 'keep-time');
  D.revertAdjustment(s);
  assert.equal(s.adjustment, null);
  assert.equal(s.appointment.anchor, 'festival');
  assert.equal(s.appointment.occurrenceId, 'tide:leap-gala#1');
});

test('状态序列化不含函数且可往返', () => {
  const s = D.createInitialState(DATA);
  const text = D.serializeState(s);
  const back = D.hydrateState(text, DATA);
  assert.deepEqual(back.rewardClaims, {});
  assert.equal(back.format, 'dual-calendar-island-save');
  assert.equal(back.formatVersion, D.SAVE_FORMAT_VERSION);
  assert.equal(back.migratedFromVersion, null);
  assert.deepEqual(back.troupe, { cases: [] });
  assert.throws(() => D.hydrateState({ format: 'other' }, DATA), /未知存档格式/);
});

test('水合拒绝高于引擎的存档版本', () => {
  const future = Object.assign(D.createInitialState(DATA), { formatVersion: 99 });
  assert.throws(() => D.hydrateState(future, DATA), /存档格式版本高于本引擎/);
});

test('v1 旧档水合：只迁移旧字段可证明部分，剧团新字段留空', () => {
  const legacy = {
    format: 'dual-calendar-island-save',
    formatVersion: 1,
    worldDay: 46,
    regionId: 'star-reef',
    tickets: { 'TK-FEST-02': { status: 'redeemed' }, 'TK-TIME-01': { status: 'valid' } },
    redemptions: [{ seq: 1, ticketId: 'TK-FEST-02', occurrenceId: 'reef:leap-gala#1' }]
  };
  const s = D.hydrateState(legacy, DATA);
  assert.equal(s.formatVersion, 2);
  assert.equal(s.migratedFromVersion, 1);
  assert.deepEqual(s.troupe, { cases: [] });
  assert.equal(s.tickets['TK-FEST-02'].status, 'redeemed');
  assert.equal(s.redemptions.length, 1);
  // 再次保存并读回，迁移戳保留，内容稳定
  const again = D.hydrateState(D.serializeState(s), DATA);
  assert.equal(again.formatVersion, 2);
  assert.equal(again.migratedFromVersion, 1);
  assert.equal(again.worldDay, 46);
});
