#!/usr/bin/env node
'use strict';
/*
 * 单输入并排核对：只应用 reference.singleInputMutation.patch 这一处叶子改动，
 * 输出改动前/后节庆对应日期并排表，并与人工参照逐格核对。
 */
const path = require('path');
const D = require(path.join(__dirname, '..', 'assets', 'engine.js'));
const DATA = require(path.join(__dirname, '..', 'assets', 'island-data.js'));

const REF = DATA.reference;
const M = REF.singleInputMutation;
const patch = M.patch;

const base = DATA;
const moved = D.applyPatch(base, patch);
const changes = D.diffLeafChanges(base, moved);

function row(label, before, after) {
  console.log('  ' + label.padEnd(28) + ' | ' + String(before).padEnd(34) + ' | ' + String(after));
}

console.log('');
console.log('===== 双历法海岛 · 一处输入改动并排核对 =====');
console.log('唯一补丁：' + patch.calendarId + ' / ' + patch.path + ' : ' + patch.from + ' -> ' + patch.to);
console.log('检测到叶子差异数：' + changes.length + '（要求恰为 1）');
changes.forEach(function (c) {
  console.log('  diff: ' + c.path + '  ' + JSON.stringify(c.from) + ' -> ' + JSON.stringify(c.to));
});
console.log('');
console.log('  ' + '核对项'.padEnd(28) + ' | ' + '原始输入(24)'.padEnd(34) + ' | ' + '改动一处后(25)');
console.log('  ' + '-'.repeat(28) + '-+-' + '-'.repeat(34) + '-+-' + '-'.repeat(28));

const gBefore = D.findOccurrence(base, 'tide:leap-gala#1');
const gAfter = D.findOccurrence(moved, 'tide:leap-gala#1');
row('潮历 C1 庆典本地显示', gBefore.localLabel, gAfter.localLabel);
row('潮历 C1 对应世界日 W', 'W-' + gBefore.worldDay + ' (' + gBefore.isoDate + ')', 'W-' + gAfter.worldDay + ' (' + gAfter.isoDate + ')');
row('W-072 当天潮历日期', D.worldToLocal(base, 'tide', 72).label, D.worldToLocal(moved, 'tide', 72).label);
row('W-073 当天潮历日期', D.worldToLocal(base, 'tide', 73).label, D.worldToLocal(moved, 'tide', 73).label);
row('星礁 C1 庆典 W（对照区）', 'W-' + D.findOccurrence(base, 'reef:leap-gala#1').worldDay,
  'W-' + D.findOccurrence(moved, 'reef:leap-gala#1').worldDay);
row('世界钟 epoch', D.isoDate(0, base), D.isoDate(0, moved));

console.log('');
let failures = 0;
function expect(name, actual, expected) {
  const ok = actual === expected;
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (ok ? '' : '  期望=' + JSON.stringify(expected) + ' 实际=' + JSON.stringify(actual)));
  if (!ok) failures += 1;
}

expect('差异叶子数为 1', changes.length, 1);
expect('差异路径', changes[0] && changes[0].path, 'calendars.tide.months[2].days');
expect('改动前潮 C1 W', gBefore.worldDay, M.before.tideGalaWorldDay);
expect('改动后潮 C1 W', gAfter.worldDay, M.after.tideGalaWorldDay);
expect('改动后潮 C1 ISO', gAfter.isoDate, M.after.tideGalaISODate);
expect('改动后显示日期不变', gAfter.localLabel, M.after.tideGalaDisplayDate);
expect('改动后 W72 本地日期', D.worldToLocal(moved, 'tide', 72).label, M.after.tideLocalAtWorldDay72);
expect('改动后 W73 本地日期', D.worldToLocal(moved, 'tide', 73).label, M.after.tideLocalAtWorldDay73);
expect('礁历 C1 W 不变', D.findOccurrence(moved, 'reef:leap-gala#1').worldDay, M.unchanged.reefGalaC1WorldDay);
expect('世界 epoch 不变', D.isoDate(0, moved), '2026-01-01');

// 两种抉择的解析结果
const s1 = D.createInitialState(base);
D.setWorldDay(s1, base, 72);
D.selectOccurrence(s1, base, 'tide', 'leap-gala', 1);
D.bookCurrentIndex(s1, base, 'tide', 'leap-gala');
D.applyAdjustment(s1, base, patch);
const keepTime = D.applyDecision(s1, base, 'keep-time');
expect('保持时间锚 W', keepTime.resolution.worldDay, M.policyResolution.keepTime.anchorWorldDay);
expect('保持时间本地显示', keepTime.resolution.localLabel, M.policyResolution.keepTime.localDisplayAtAnchorAfterPatch);

const s2 = D.createInitialState(base);
D.setWorldDay(s2, base, 72);
D.selectOccurrence(s2, base, 'tide', 'leap-gala', 1);
D.bookCurrentIndex(s2, base, 'tide', 'leap-gala');
D.applyAdjustment(s2, base, patch);
const keepId = D.applyDecision(s2, base, 'keep-identity');
expect('保持身份 occurrenceId', keepId.resolution.occurrenceId, M.policyResolution.keepIdentity.occurrenceId);
expect('保持身份后 W', keepId.resolution.worldDay, M.policyResolution.keepIdentity.resolvedWorldDayAfterPatch);
expect('保持身份显示日期', keepId.resolution.localLabel, M.policyResolution.keepIdentity.displayDateUnchanged);

console.log('');
if (failures === 0) {
  console.log('MUTATION CHECK PASS：一处输入改动的并排核对全部符合人工参照。');
  process.exit(0);
}
console.log('MUTATION CHECK FAIL：' + failures + ' 项不符');
process.exit(1);
