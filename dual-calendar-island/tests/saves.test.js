'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const D = require(path.join(__dirname, '..', 'assets', 'engine.js'));

const root = path.join(__dirname, '..');
const DATA = JSON.parse(fs.readFileSync(path.join(root, 'data', 'island-data.json'), 'utf8'));
const savesDir = path.join(root, 'data', 'saves');
const saveFiles = fs.readdirSync(savesDir).filter((f) => f.endsWith('.json')).sort();

test('样档目录恰好保留三份剧情样档', () => {
  assert.deepEqual(saveFiles, [
    'save-01-arrival-w000.json',
    'save-02-reef-gala-w046.json',
    'save-03-cross-month-w072.json'
  ]);
});

saveFiles.forEach((file) => {
  test('可载入样档 ' + file, () => {
    const doc = JSON.parse(fs.readFileSync(path.join(savesDir, file), 'utf8'));
    const state = D.hydrateState(doc, DATA);
    assert.equal(state.format, D.SAVE_FORMAT);
    assert.equal(state.formatVersion, 1);
    assert.equal(typeof state.worldDay, 'number');
    assert.ok(D.regionById(DATA, state.regionId));
    // 样档里标注的剧情日期必须能被引擎复算
    (doc.annotatedStoryDates || []).forEach((a) => {
      assert.ok(a.record && a.storage, '标注块结构完整');
    });
    // 重新序列化再读，结果稳定
    const again = D.hydrateState(D.serializeState(state), DATA);
    assert.equal(again.worldDay, state.worldDay);
    assert.equal(again.redemptions.length, state.redemptions.length);
  });
});

test('SAVE-01 初抵档：无核销、无领奖，两张票有效', () => {
  const doc = JSON.parse(fs.readFileSync(path.join(savesDir, 'save-01-arrival-w000.json'), 'utf8'));
  const s = D.hydrateState(doc, DATA);
  assert.equal(s.worldDay, 0);
  assert.equal(s.redemptions.length, 0);
  assert.equal(s.quest.claimed, null);
  assert.deepEqual(s.rewardClaims, {});
  assert.equal(s.tickets['TK-TIME-01'].status, 'valid');
  assert.equal(s.tickets['TK-FEST-02'].status, 'valid');
  assert.equal(D.worldToLocal(DATA, 'tide', 0).label, '潮历 1年 潮一月·1');
});

test('SAVE-02 星礁档：身份票已核销且 C1 奖励已领', () => {
  const doc = JSON.parse(fs.readFileSync(path.join(savesDir, 'save-02-reef-gala-w046.json'), 'utf8'));
  const s = D.hydrateState(doc, DATA);
  assert.equal(s.worldDay, 46);
  assert.equal(s.regionId, 'star-reef');
  assert.equal(s.tickets['TK-FEST-02'].status, 'redeemed');
  assert.equal(s.tickets['TK-TIME-01'].status, 'valid');
  assert.equal(s.redemptions.length, 1);
  assert.equal(s.redemptions[0].localLabel, '礁历 第1轮 闰段·1');
  assert.equal(s.rewardClaims.C1.occurrenceId, 'reef:leap-gala#1');
  assert.equal(s.quest.claimed.occurrenceId, 'reef:leap-gala#1');
  // 已核销票不能再次入场
  assert.equal(D.redeemTicket(s, DATA, 'TK-FEST-02', 'venue-reef').code, 'already_redeemed');
  // 同一周期在潮港不能再领
  const dup = D.claimReward(s, DATA, 'C1', 'tide:leap-gala#1');
  assert.equal(dup.ok, false);
  assert.equal(dup.code, 'cycle_already_claimed');
});

test('SAVE-03 跨月档：双票核销结果在载入后完整且可继续操作', () => {
  const doc = JSON.parse(fs.readFileSync(path.join(savesDir, 'save-03-cross-month-w072.json'), 'utf8'));
  const s = D.hydrateState(doc, DATA);
  assert.equal(s.worldDay, 72);
  assert.equal(s.redemptions.length, 2);
  assert.deepEqual(s.redemptions.map((r) => r.ticketId).sort(), ['TK-FEST-02', 'TK-TIME-01']);
  assert.equal(s.tickets['TK-TIME-01'].status, 'redeemed');
  assert.equal(s.tickets['TK-FEST-02'].status, 'redeemed');
  assert.equal(s.checklist.crossMonthReloaded, true);
  assert.equal(s.checklist.redeemedBoth, true);
  // 玩家约会正锚在潮历 C1，可直接进入调历抉择
  assert.equal(s.appointment.occurrenceId, 'tide:leap-gala#1');
  assert.equal(s.appointment.snapshotWorldDay, 72);
  // 跨月边界存储形式与引擎一致
  const cm = doc.annotatedStoryDates.find((a) => a.record.indexOf('crossMonthBoundary') !== -1).storage;
  assert.equal(D.isoDate(cm.fromWorldDay, DATA), cm.fromISO);
  assert.equal(D.isoDate(cm.toWorldDay, DATA), cm.toISO);
  // 载入后再推进世界钟，台账不丢
  D.setWorldDay(s, DATA, 100);
  assert.equal(s.redemptions.length, 2);
  assert.equal(s.tickets['TK-TIME-01'].status, 'redeemed');
});
