'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const D = require(path.join(__dirname, '..', 'assets', 'engine.js'));
const BUNDLE = require(path.join(__dirname, '..', 'assets', 'island-data.js'));

const root = path.join(__dirname, '..');
const CANON = JSON.parse(fs.readFileSync(path.join(root, 'data', 'island-data.json'), 'utf8'));
const REF = JSON.parse(fs.readFileSync(path.join(root, 'data', 'reference-dates.json'), 'utf8'));

test('数据束与 canonical JSON 一致（构建产物未漂移）', () => {
  assert.deepEqual(BUNDLE.calendars, CANON.calendars);
  assert.deepEqual(BUNDLE.festivals, CANON.festivals);
  assert.deepEqual(BUNDLE.tickets, CANON.tickets);
  assert.deepEqual(BUNDLE.regions, CANON.regions);
  assert.deepEqual(BUNDLE.reference, REF);
  assert.equal(BUNDLE.sampleSaves.length, 4);
});

test('独立参照：ISO 表逐格', () => {
  Object.entries(REF.isoByWorldDay).forEach(([w, iso]) => {
    assert.equal(D.isoDate(Number(w), CANON), iso);
  });
});

test('独立参照：节庆对应日期表（人工标注 vs 引擎）', () => {
  const rows = D.correspondenceRows(CANON);
  REF.festivalCorrespondence.forEach((exp) => {
    const row = rows.find((r) => r.cycleId === exp.cycleId);
    assert.ok(row, '缺少周期 ' + exp.cycleId);
    exp.twoLocalDates.forEach((d) => {
      const occ = row.realizations[d.calendarId].occurrence;
      assert.equal(occ.occurrenceId, d.occurrenceId, exp.cycleId + ' ' + d.calendarId + ' id');
      assert.equal(occ.worldDay, d.worldDay, exp.cycleId + ' ' + d.calendarId + ' W');
      assert.equal(occ.isoDate, d.isoDate, exp.cycleId + ' ' + d.calendarId + ' ISO');
      assert.equal(occ.localLabel, d.localDisplayDate, exp.cycleId + ' ' + d.calendarId + ' 显示日期');
    });
  });
});

test('独立参照：短周期地区两轮节庆的人工标注', () => {
  REF.shortCycleTwoRounds.forEach((rd) => {
    assert.equal(D.cycleStartWorldDay(CANON.calendars.reef, rd.roundNumber), rd.roundStartWorldDay);
    assert.equal(D.cycleLength(CANON.calendars.reef, rd.roundNumber), rd.roundLengthDays);
    rd.festivals.forEach((f) => {
      const occ = D.listOccurrences(CANON, 'reef', f.festivalId).find((o) => o.worldDay === f.worldDay);
      assert.ok(occ, '找不到 ' + f.festivalId + ' @W' + f.worldDay);
      assert.equal(occ.localLabel, f.localDisplayDate);
      assert.equal(occ.local.ordinalInCycle, f.ordinalInRound);
      assert.equal(occ.isoDate, f.isoDate);
    });
  });
});

test('独立参照：反向查找与往返用例', () => {
  const rl = REF.reverseLookup;
  const w = D.localToWorld(CANON, rl.fromCalendar, rl.fromLocalRef);
  assert.equal(w, rl.worldDay);
  assert.equal(D.worldToLocal(CANON, rl.toCalendar, w).label, rl.toLocalDisplayDate);
  assert.equal(D.worldToLocal(CANON, rl.roundTripBack.calendarId, w).label, rl.roundTripBack.localDisplayDate);
  REF.roundTripCases.forEach((c) => {
    const ww = D.localToWorld(CANON, c.calendarId, c.localRef);
    assert.equal(ww, c.worldDay);
    assert.equal(D.worldToLocal(CANON, c.calendarId, ww).label, c.localDisplayDate);
  });
});

test('独立参照：单输入改动前后并排值', () => {
  const M = REF.singleInputMutation;
  const moved = D.applyPatch(CANON, M.patch);
  const changes = D.diffLeafChanges(CANON, moved);
  assert.equal(changes.length, 1);
  const ga = D.findOccurrence(CANON, 'tide:leap-gala#1');
  const gb = D.findOccurrence(moved, 'tide:leap-gala#1');
  assert.equal(ga.worldDay, M.before.tideGalaWorldDay);
  assert.equal(ga.localLabel, M.before.tideGalaDisplayDate);
  assert.equal(D.worldToLocal(CANON, 'tide', 72).label, M.before.tideLocalAtWorldDay72);
  assert.equal(gb.worldDay, M.after.tideGalaWorldDay);
  assert.equal(gb.isoDate, M.after.tideGalaISODate);
  assert.equal(gb.localLabel, M.after.tideGalaDisplayDate);
  assert.equal(D.worldToLocal(moved, 'tide', 72).label, M.after.tideLocalAtWorldDay72);
  assert.equal(D.worldToLocal(moved, 'tide', 73).label, M.after.tideLocalAtWorldDay73);
  assert.equal(D.findOccurrence(moved, 'reef:leap-gala#1').worldDay, M.unchanged.reefGalaC1WorldDay);
});

test('独立参照：票据期望值', () => {
  const T = REF.ticketExpectations;
  const s = D.createInitialState(CANON);
  D.setWorldDay(s, CANON, T['TK-TIME-01'].worldDay);
  const r1 = D.redeemTicket(s, CANON, 'TK-TIME-01', T['TK-TIME-01'].venueId);
  assert.ok(r1.ok);
  assert.equal(r1.record.localLabel, T['TK-TIME-01'].localLabelAtRedeem);
  const s2 = D.createInitialState(CANON);
  D.setWorldDay(s2, CANON, T['TK-FEST-02'].worldDay);
  const r2 = D.redeemTicket(s2, CANON, 'TK-FEST-02', T['TK-FEST-02'].venueId);
  assert.ok(r2.ok);
  assert.equal(r2.record.localLabel, T['TK-FEST-02'].localLabelAtRedeem);
  assert.equal(T.crossMonthBoundary.fromISODate, D.isoDate(T.crossMonthBoundary.fromWorldDay, CANON));
  assert.equal(T.crossMonthBoundary.toISODate, D.isoDate(T.crossMonthBoundary.toWorldDay, CANON));
});
