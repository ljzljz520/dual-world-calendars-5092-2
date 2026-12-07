'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('path');
const D = require(path.join(__dirname, '..', 'assets', 'engine.js'));
const DATA = require(path.join(__dirname, '..', 'assets', 'island-data.js'));

const REF = DATA.reference;
const TR = REF.troupeRepertoire;
const PATCH = REF.singleInputMutation.patch;

function freshRedeemed(ticketId, venueId, worldDay, regionId) {
  const s = D.createInitialState(DATA);
  D.setWorldDay(s, DATA, worldDay);
  D.travel(s, DATA, regionId);
  const r = D.redeemTicket(s, DATA, ticketId, venueId);
  assert.ok(r.ok, r.message);
  return s;
}

test('同名节场次链：五场按世界日排序，角色 opening/makeup/sequel 与人工标注一致', () => {
  const acts = D.sameNameActs(DATA, 'leap-gala');
  assert.deepEqual(acts.map((a) => a.occurrenceId), TR.actTimeline.map((a) => a.occurrenceId));
  TR.actTimeline.forEach((exp) => {
    const got = acts.find((a) => a.occurrenceId === exp.occurrenceId);
    assert.equal(got.worldDay, exp.worldDay, exp.occurrenceId + ' W');
    assert.equal(got.isoDate, exp.isoDate, exp.occurrenceId + ' ISO');
    assert.equal(got.localLabel, exp.localDisplayDate, exp.occurrenceId + ' label');
    assert.equal(got.role, exp.role, exp.occurrenceId + ' role');
    assert.equal(got.cycleId || null, exp.cycleId, exp.occurrenceId + ' cycle');
  });
});

test('票根未核销不能作为到场凭据', () => {
  const s = D.createInitialState(DATA);
  const r = D.continueRepertoire(s, DATA, 'TK-FEST-02', 'leap-gala');
  assert.equal(r.ok, false);
  assert.equal(r.code, 'stub_not_redeemed');
});

test('阿礁身份票：恢复下一幕 reef#2（返程冲突不可接演）与三场未定场', () => {
  const s = freshRedeemed('TK-FEST-02', 'venue-reef', 46, 'star-reef');
  const exp = TR.continuationCases.find((c) => c.caseId === 'CONT-TK-FEST-02-BASE');
  const out = D.continueRepertoire(s, DATA, 'TK-FEST-02', 'leap-gala');
  assert.ok(out.ok);
  const c = out.caseRecord;
  assert.equal(c.caseId, exp.caseId);
  assert.equal(c.guest, '阿礁');
  assert.equal(c.evidenced.occurrenceId, exp.evidencedOccurrenceId);
  assert.equal(c.evidenced.role, 'opening');
  assert.equal(c.evidenced.provenByRedemptionSeq, 1);
  assert.equal(c.nextAct.occurrenceId, exp.nextActOccurrenceId);
  assert.equal(c.nextAct.worldDay, exp.nextActWorldDay);
  assert.equal(c.nextAct.returnConflict, exp.nextActReturnConflict);
  assert.equal(c.nextAct.bookable, exp.bookable);
  assert.deepEqual(c.undecidedActs.map((a) => a.occurrenceId), exp.undecidedOccurrenceIds);
  assert.ok(c.undecidedActs.every((a) => a.attendanceInferred === false));
  assert.equal(s.checklist.repertoireContinued, true);
});

test('一张票根只证明一次到场：同名补场不登记到场，且来路确实改变', () => {
  const s = freshRedeemed('TK-FEST-02', 'venue-reef', 46, 'star-reef');
  const c = D.continueRepertoire(s, DATA, 'TK-FEST-02', 'leap-gala').caseRecord;
  const mk = TR.continuationCases.find((c) => c.caseId === 'CONT-TK-FEST-02-BASE').sameNameMakeup;
  assert.equal(c.sameNameCounterpart.occurrenceId, mk.occurrenceId);
  assert.equal(c.sameNameCounterpart.attendanceInferred, false);
  assert.equal(c.sameNameCounterpart.pathChanged, mk.pathChanged);
  // 台账与接续案件都只有一次到场，补场不出现在任何到场凭据里
  assert.equal(s.redemptions.length, 1);
  assert.equal(s.redemptions[0].occurrenceId, 'reef:leap-gala#1');
  assert.ok(c.undecidedActs.every((a) => a.attendanceInferred === false));
});

test('可回走的地图：同名补场来路核对，往返还原同一世界日', () => {
  const mp = TR.makeupPathCheck;
  const r = D.checkMakeupPath(DATA, mp.fromOccurrenceId, mp.toOccurrenceId);
  assert.equal(r.pathChanged, mp.pathChanged);
  assert.equal(r.roundTripRestored, true);
  assert.equal(r.roundTrip.worldDay, mp.roundTripWorldDay);
  assert.equal(r.roundTrip.localLabel, mp.roundTripLocalDisplayDate);
  // 引擎叙事层面的地区往返也还原同一世界日
  const s = D.createInitialState(DATA);
  D.setWorldDay(s, DATA, mp.fromWorldDay);
  D.travel(s, DATA, 'star-reef');
  const reefLabel = D.worldToLocal(DATA, 'reef', s.worldDay).label;
  D.travel(s, DATA, 'tide-harbor');
  D.travel(s, DATA, 'star-reef');
  assert.equal(s.worldDay, mp.fromWorldDay);
  assert.equal(D.worldToLocal(DATA, 'reef', s.worldDay).label, reefLabel);
});

test('阿岚世界时刻票：反查到潮历补场身份，下一幕可接演且无返程冲突', () => {
  const s = freshRedeemed('TK-TIME-01', 'venue-tide', 72, 'tide-harbor');
  const exp = TR.continuationCases.find((c) => c.caseId === 'CONT-TK-TIME-01-BASE');
  const c = D.continueRepertoire(s, DATA, 'TK-TIME-01', 'leap-gala').caseRecord;
  assert.equal(c.evidenced.anchorKind, 'world-time');
  assert.equal(c.evidenced.occurrenceId, exp.evidencedOccurrenceId);
  assert.equal(c.evidenced.role, 'makeup');
  assert.equal(c.nextAct.occurrenceId, exp.nextActOccurrenceId);
  assert.equal(c.nextAct.returnConflict, false);
  assert.equal(c.nextAct.bookable, true);
  assert.deepEqual(c.undecidedActs.map((a) => a.occurrenceId), exp.undecidedOccurrenceIds);
  // 下一幕到场演员就是票根本人
  assert.equal(c.nextAct.guest, '阿岚');
});

test('调历后世界时刻票根不携带节俗身份：W72 已无同名节时拒绝接续而非臆造', () => {
  const s = freshRedeemed('TK-FEST-02', 'venue-reef', 46, 'star-reef');
  // 另起一档给阿岚：调历后在 W72 核销时间票（守世界钟仍可入场）
  const t = D.createInitialState(DATA);
  assert.ok(D.applyAdjustment(t, DATA, PATCH).ok);
  D.setWorldDay(t, DATA, 72);
  D.travel(t, DATA, 'tide-harbor');
  const redeem = D.redeemTicket(t, DATA, 'TK-TIME-01', 'venue-tide');
  assert.ok(redeem.ok);
  assert.equal(redeem.record.localLabel, '潮历 1年 潮三月·25');
  const r = D.continueRepertoire(t, DATA, 'TK-TIME-01', 'leap-gala');
  assert.equal(r.ok, false);
  assert.equal(r.code, 'no_festival_at_world_time');
  // 身份票（阿礁）在同一调历下仍可正常接续，坐标不变
  const reef = D.continueRepertoire(s, DATA, 'TK-FEST-02', 'leap-gala');
  assert.ok(reef.ok);
  assert.equal(reef.caseRecord.evidenced.anchorKind, 'festival');
  assert.equal(reef.caseRecord.evidenced.occurrenceId, 'reef:leap-gala#1');
});

test('同名场次整体顺延：调历后潮历两场后移、礁历坐标不变，返程冲突仍在', () => {
  const s = freshRedeemed('TK-FEST-02', 'venue-reef', 46, 'star-reef');
  assert.ok(D.applyAdjustment(s, DATA, PATCH).ok);
  const moved = D.activeData(DATA, s);
  const exp = TR.continuationCases.find((c) => c.caseId === 'CONT-TK-FEST-02-PATCHED');
  exp.postponedOccurrences.forEach((p) => {
    const occ = D.findOccurrence(moved, p.occurrenceId);
    assert.equal(occ.worldDay, p.worldDayAfter, p.occurrenceId + ' after W');
    assert.equal(occ.isoDate, p.isoAfter, p.occurrenceId + ' after ISO');
    assert.equal(occ.localLabel, p.displayDateAfter, p.occurrenceId + ' label');
  });
  assert.equal(D.findOccurrence(moved, 'reef:leap-gala#1').worldDay, 46);
  const c = D.continueRepertoire(s, DATA, 'TK-FEST-02', 'leap-gala').caseRecord;
  assert.equal(c.caseId, 'CONT-TK-FEST-02-PATCHED');
  assert.equal(c.patchApplied, true);
  assert.equal(c.evidenced.occurrenceId, 'reef:leap-gala#1');
  assert.equal(c.nextAct.occurrenceId, exp.nextActOccurrenceId);
  assert.equal(c.nextAct.returnConflict, true);
});

test('走回同一地点换钟重试：重算幂等，案件内容不漂移且计数累加', () => {
  const s = freshRedeemed('TK-FEST-02', 'venue-reef', 46, 'star-reef');
  const first = D.continueRepertoire(s, DATA, 'TK-FEST-02', 'leap-gala').caseRecord;
  // 换钟移动后再回到同一世界日重试
  D.setWorldDay(s, DATA, 60);
  D.setWorldDay(s, DATA, 46);
  const retry = D.retryRepertoire(s, DATA, first.caseId);
  assert.ok(retry.ok, retry.message);
  assert.equal(retry.retries, 1);
  assert.equal(s.troupe.cases.length, 1);
  assert.equal(s.troupe.cases[0].evidenced.occurrenceId, first.evidenced.occurrenceId);
  assert.equal(s.troupe.cases[0].nextAct.occurrenceId, first.nextAct.occurrenceId);
  const again = D.retryRepertoire(s, DATA, first.caseId);
  assert.equal(again.retries, 2);
  // 未知案件拒绝
  assert.equal(D.retryRepertoire(s, DATA, 'CONT-NOPE').code, 'case_not_found');
});

test('最终成件查验：下一幕到场演员、版本戳与 v1 迁移在序列化往返后保持', () => {
  const s = freshRedeemed('TK-FEST-02', 'venue-reef', 46, 'star-reef');
  D.continueRepertoire(s, DATA, 'TK-FEST-02', 'leap-gala');
  const text = D.serializeState(s);
  const reopened = D.hydrateState(text, DATA);
  assert.equal(reopened.formatVersion, 2);
  const c = reopened.troupe.cases[0];
  assert.equal(c.nextAct.guest, '阿礁');
  assert.equal(c.nextAct.occurrenceId, 'reef:leap-gala#2');
  assert.equal(c.evidenced.occurrenceId, 'reef:leap-gala#1');
  // v1 旧档交给另一人打开：办理当时的版本（migratedFromVersion）仍可对上
  const v1 = JSON.parse(fs.readFileSync(
    path.join(__dirname, '..', TR.saveMigration.legacySampleFile), 'utf8'));
  const handed = D.hydrateState(v1, DATA);
  assert.equal(handed.migratedFromVersion, 1);
  assert.equal(handed.formatVersion, 2);
  const reSaved = D.hydrateState(D.serializeState(handed), DATA);
  assert.equal(reSaved.migratedFromVersion, 1);
  assert.deepEqual(reSaved.troupe, { cases: [] });
  assert.equal(reSaved.redemptions.length, 1);
});
