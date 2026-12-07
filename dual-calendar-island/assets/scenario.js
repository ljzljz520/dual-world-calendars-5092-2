/*!
 * 双历法海岛 · 验收场景（浏览器「验收报告」与 Node tools/acceptance.js 共用）
 * 按题目验收点编排一条完整剧情：两地入场 -> 跨月读档 -> 周期防重 ->
 * 索引/标志同指 -> 往返同一世界日 -> 闰段休庆同日 -> 单输入调历与两种抉择。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.IslandScenario = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function runAcceptance(D, DATA) {
    const REF = DATA.reference;
    const checks = [];
    function check(id, title, fn) {
      try {
        const r = fn() || {};
        checks.push({ id: id, title: title, ok: r.ok !== false, detail: r.detail || '' });
      } catch (e) {
        checks.push({ id: id, title: title, ok: false, detail: '异常：' + (e && e.message ? e.message : String(e)) });
      }
    }
    function assert(cond, detail) {
      if (!cond) throw new Error(detail || '断言失败');
      return { ok: true, detail: detail || '' };
    }
    function freshState() { return D.createInitialState(DATA); }
    const PATCH = REF.singleInputMutation.patch;

    /* 1. 世界钟与关键 ISO */
    check('world-clock', '共用世界钟：W 与 ISO 锚点', function () {
      const exp = REF.isoByWorldDay;
      Object.keys(exp).forEach(function (w) {
        const got = D.isoDate(Number(w), DATA);
        if (got !== exp[w]) throw new Error('W' + w + ' 应为 ' + exp[w] + '，实际 ' + got);
      });
      return assert(D.isoDate(0, DATA) === '2026-01-01',
        'W-000 = 2026-01-01；参照中 ' + Object.keys(exp).length + ' 个关键世界日 ISO 全部一致');
    });

    /* 2-3. 两套历法关键本地日期 */
    check('tide-dates', '潮历固定月表换算（含闰潮日）', function () {
      const cases = [
        [46, '潮历 1年 潮二月·23'], [72, '潮历 1年 闰潮日'],
        [73, '潮历 1年 潮四月·1'], [361, '潮历 3年 闰潮日']
      ];
      cases.forEach(function (c) {
        const label = D.worldToLocal(DATA, 'tide', c[0]).label;
        if (label !== c[1]) throw new Error('W' + c[0] + ' 期望「' + c[1] + '」实际「' + label + '」');
      });
      return assert(true, 'W46=潮二月·23；W72=闰潮日；W361=3年闰潮日');
    });

    check('reef-dates', '礁历短周期换算（含闰段插入）', function () {
      const cases = [
        [46, '礁历 第1轮 闰段·1'], [47, '礁历 第1轮 闰段·2'],
        [110, '礁历 第2轮 礁三·2'], [169, '礁历 第3轮 闰段·1']
      ];
      cases.forEach(function (c) {
        const label = D.worldToLocal(DATA, 'reef', c[0]).label;
        if (label !== c[1]) throw new Error('W' + c[0] + ' 期望「' + c[1] + '」实际「' + label + '」');
      });
      return assert(true, '两轮节庆标注全部命中；闰轮 63 日、平轮 60 日');
    });

    /* 4. 反向查回原日期 */
    check('reverse-lookup', '用潮港时刻反向查回星礁原日期', function () {
      const rl = REF.reverseLookup;
      const w1 = D.localToWorld(DATA, rl.fromCalendar, rl.fromLocalRef);
      const back = D.worldToLocal(DATA, rl.toCalendar, w1);
      const w2 = D.localToWorld(DATA, rl.toCalendar, rl.toLocalRef);
      if (w1 !== rl.worldDay || back.label !== rl.toLocalDisplayDate) {
        throw new Error('反向查找失败：tide=' + w1 + ' reef=' + back.label);
      }
      if (w2 !== rl.worldDay) throw new Error('礁历原日期反推 W=' + w2);
      const round = D.worldToLocal(DATA, 'tide', w2).label;
      if (round !== rl.roundTripBack.localDisplayDate) throw new Error('往返未还原：' + round);
      return assert(true, '潮历「潮二月·23」= W-46 = 礁历「第1轮 闰段·1」，再反查潮历仍为同一日');
    });

    /* 5. 参照中全部往返用例 */
    check('round-trip-cases', '人工参照全部往返用例（日期->W->日期）', function () {
      REF.roundTripCases.forEach(function (c) {
        const w = D.localToWorld(DATA, c.calendarId, c.localRef);
        if (w !== c.worldDay) throw new Error(c.caseId + ' W 期望 ' + c.worldDay + ' 实际 ' + w);
        const label = D.worldToLocal(DATA, c.calendarId, w).label;
        if (label !== c.localDisplayDate) throw new Error(c.caseId + ' 标签期望「' + c.localDisplayDate + '」实际「' + label + '」');
      });
      return assert(true, REF.roundTripCases.length + ' 条手列日期全部可逆');
    });

    /* 6. 地区往返叙事：A 日 -> W -> B 日 -> W -> A 日 */
    check('region-roundtrip', '地区往返可还原同一世界日', function () {
      const s = freshState();
      D.travel(s, DATA, 'tide-harbor');
      D.setWorldDay(s, DATA, 46);
      const a = D.worldToLocal(DATA, 'tide', s.worldDay).label;
      D.travel(s, DATA, 'star-reef');
      const b = D.worldToLocal(DATA, 'reef', s.worldDay).label;
      D.travel(s, DATA, 'tide-harbor');
      const a2 = D.worldToLocal(DATA, 'tide', s.worldDay).label;
      if (s.worldDay !== 46 || a !== '潮历 1年 潮二月·23' || b !== '礁历 第1轮 闰段·1' || a2 !== a) {
        throw new Error('往返不一致：' + a + ' / ' + b + ' / ' + a2 + ' W=' + s.worldDay);
      }
      return assert(true, '潮港 W46「潮二月·23」→ 星礁「闰段·1」→ 回潮港仍是 W46「潮二月·23」');
    });

    /* 7. 闰段与休庆同日 */
    check('leap-rest-same-day', '边缘用例：闰段与休庆同日', function () {
      const edge = REF.edgeCases.leapSegmentAndRestSameDay;
      const local = D.worldToLocal(DATA, 'reef', edge.worldDay);
      const dayFest = D.festivalsOnWorldDay(DATA, edge.worldDay)
        .filter(function (h) { return h.calendarId === 'reef'; })
        .map(function (h) { return h.festivalId; });
      if (!local.isIntercalarySegment || local.segmentName !== '闰段' || local.segmentDay !== 2) {
        throw new Error('W47 不在闰段第2日：' + local.label);
      }
      edge.festivalIdsOnDay.forEach(function (fid) {
        if (dayFest.indexOf(fid) === -1) throw new Error('W47 缺少节庆 ' + fid + '，实际 ' + dayFest.join(','));
      });
      return assert(true, 'W-47（2026-02-17）= 礁历第1轮闰段·2，休庆在此日；事件身份不合并');
    });

    /* 8. 节庆对应日期表 vs 人工参照 */
    check('correspondence-reference', '双历节庆对应表与人工标注一致', function () {
      const rows = D.correspondenceRows(DATA);
      REF.festivalCorrespondence.forEach(function (expCycle) {
        const row = rows.filter(function (r) { return r.cycleId === expCycle.cycleId; })[0];
        if (!row) throw new Error('缺少周期 ' + expCycle.cycleId);
        expCycle.twoLocalDates.forEach(function (d) {
          const got = row.realizations[d.calendarId].occurrence;
          if (got.occurrenceId !== d.occurrenceId || got.worldDay !== d.worldDay ||
              got.isoDate !== d.isoDate || got.localLabel !== d.localDisplayDate) {
            throw new Error(expCycle.cycleId + '/' + d.calendarId + ' 不一致：' +
              JSON.stringify({ id: got.occurrenceId, w: got.worldDay, iso: got.isoDate, label: got.localLabel }));
          }
        });
      });
      return assert(true, 'C1：礁 W46/闰段初一、潮 W72/闰潮日；C2：礁 W169、潮 W361');
    });

    /* 9. 短周期两轮节庆手列 */
    check('reef-two-rounds', '短周期地区两轮节庆手列核对', function () {
      REF.shortCycleTwoRounds.forEach(function (rd) {
        const start = D.cycleStartWorldDay(DATA.calendars.reef, rd.roundNumber);
        if (start !== rd.roundStartWorldDay) throw new Error('第' + rd.roundNumber + '轮起点 ' + start);
        const len = D.cycleLength(DATA.calendars.reef, rd.roundNumber);
        if (len !== rd.roundLengthDays) throw new Error('第' + rd.roundNumber + '轮长度 ' + len);
        rd.festivals.forEach(function (f) {
          const occs = D.listOccurrences(DATA, 'reef', f.festivalId);
          const hit = occs.filter(function (o) { return o.worldDay === f.worldDay; })[0];
          if (!hit || hit.localLabel !== f.localDisplayDate) {
            throw new Error('第' + rd.roundNumber + '轮 ' + f.name + ' 期望 ' + f.localDisplayDate + '@W' + f.worldDay);
          }
          if (hit.local.ordinalInCycle !== f.ordinalInRound) {
            throw new Error('序日不符：' + hit.local.ordinalInCycle);
          }
        });
      });
      return assert(true, '第1轮（闰，63日）：闰庆 W46、休庆 W47；第2轮（平，60日）：休庆 W110');
    });

    /* 10. 两套历法分别从同一节日跳到下一次 */
    check('jump-next-both', '两套历法分别跳到下一次，索引前移', function () {
      const s1 = freshState();
      const r1 = D.jumpNext(s1, DATA, 'reef', 'leap-gala'); // 默认 #1 -> #2
      if (!r1.ok || r1.occurrence.occurrenceId !== 'reef:leap-gala#2' || r1.occurrence.worldDay !== 169) {
        throw new Error('礁历下一跳错误：' + JSON.stringify(r1.occurrence && r1.occurrence.occurrenceId));
      }
      const s2 = freshState();
      const t1 = D.jumpNext(s2, DATA, 'tide', 'leap-gala');
      if (!t1.ok || t1.occurrence.occurrenceId !== 'tide:leap-gala#2' || t1.occurrence.worldDay !== 361) {
        throw new Error('潮历下一跳错误：' + JSON.stringify(t1.occurrence && t1.occurrence.occurrenceId));
      }
      return assert(true, '礁历 reef:leap-gala#1@W46 → #2@W169；潮历 tide:leap-gala#1@W72 → #2@W361');
    });

    /* 11. 约会索引与任务已领取标志同指（礁历侧） */
    check('index-quest-sync-reef', '礁历：约会索引 == 任务已领取标志（同一次发生）', function () {
      const s = freshState();
      const sel = D.selectOccurrence(s, DATA, 'reef', 'leap-gala', 1);
      if (!sel.ok) throw new Error('select 失败');
      const book = D.bookCurrentIndex(s, DATA, 'reef', 'leap-gala');
      const claim = D.claimReward(s, DATA, 'C1', sel.occurrence.occurrenceId);
      if (!claim.ok) throw new Error('领奖失败：' + claim.message);
      const idxId = D.currentIndex(s, 'reef', 'leap-gala').occurrenceId;
      const apptId = s.appointment.occurrenceId;
      const questId = s.quest.claimed.occurrenceId;
      if (!(idxId === apptId && apptId === questId && questId === 'reef:leap-gala#1')) {
        throw new Error('三者不一致：index=' + idxId + ' appt=' + apptId + ' quest=' + questId);
      }
      return assert(true, '索引/约会/任务标志均指向 reef:leap-gala#1（周期 C1）');
    });

    /* 12. 同上（潮历侧） */
    check('index-quest-sync-tide', '潮历：约会索引 == 任务已领取标志（同一次发生）', function () {
      const s = freshState();
      D.setWorldDay(s, DATA, 72);
      const sel = D.selectOccurrence(s, DATA, 'tide', 'leap-gala', 1);
      D.bookCurrentIndex(s, DATA, 'tide', 'leap-gala');
      const claim = D.claimReward(s, DATA, 'C1', sel.occurrence.occurrenceId);
      if (!claim.ok) throw new Error('领奖失败：' + claim.message);
      const questId = s.quest.claimed.occurrenceId;
      if (questId !== 'tide:leap-gala#1' || s.appointment.occurrenceId !== questId) {
        throw new Error('潮历侧指向不一致：' + questId);
      }
      return assert(true, '索引/约会/任务标志均指向 tide:leap-gala#1（周期 C1 的潮港实现）');
    });

    /* 13. 跨区不能重复领周期奖励 */
    check('no-double-reward', '切换地区后同一周期奖励不可重复领取', function () {
      const s = freshState();
      D.claimReward(s, DATA, 'C1', 'reef:leap-gala#1');
      D.travel(s, DATA, 'tide-harbor');
      const again = D.claimReward(s, DATA, 'C1', 'tide:leap-gala#1');
      if (again.ok || again.code !== 'cycle_already_claimed') {
        throw new Error('跨区重复领取未被拒绝：' + JSON.stringify(again));
      }
      if (s.rewardClaims.C1.occurrenceId !== 'reef:leap-gala#1') {
        throw new Error('首个领取记录被覆盖');
      }
      return assert(true, 'C1 已由 reef:leap-gala#1 领取；潮港侧再领返回 cycle_already_claimed');
    });

    /* 14. 两地分别入场（两张票） */
    check('two-venues-admission', '两位来宾在两地分别入场成功', function () {
      const s = freshState();
      D.travel(s, DATA, 'star-reef');
      D.setWorldDay(s, DATA, 46);
      const r1 = D.redeemTicket(s, DATA, 'TK-FEST-02', 'venue-reef');
      if (!r1.ok) throw new Error('阿礁星礁入场失败：' + r1.message);
      D.travel(s, DATA, 'tide-harbor');
      D.setWorldDay(s, DATA, 72);
      const crossed = D.setWorldDay(s, DATA, 72); // no-op; keep explicit
      const r2 = D.redeemTicket(s, DATA, 'TK-TIME-01', 'venue-tide');
      if (!r2.ok) throw new Error('阿岚潮港入场失败：' + r2.message);
      if (r1.record.localLabel !== '礁历 第1轮 闰段·1' || r2.record.localLabel !== '潮历 1年 闰潮日') {
        throw new Error('核销时本地日期记录错误');
      }
      if (!s.checklist.redeemedBoth) throw new Error('redeemedBoth 标志未置位');
      return assert(true, '阿礁 @星礁广场 W46 入场；阿岚 @潮港主会场 W72 入场，台账各一条');
    });

    /* 15. 票据拒绝路径 */
    check('ticket-rejections', '错场地 / 错时刻 / 重复核销均被拒绝', function () {
      const s = freshState();
      D.setWorldDay(s, DATA, 72);
      const wrongGate = D.redeemTicket(s, DATA, 'TK-TIME-01', 'venue-reef');
      if (wrongGate.ok || wrongGate.code !== 'venue_mismatch') throw new Error('错场地未拦截');
      D.setWorldDay(s, DATA, 71);
      const wrongTime = D.redeemTicket(s, DATA, 'TK-TIME-01', 'venue-tide');
      if (wrongTime.ok || wrongTime.code !== 'world_time_mismatch') throw new Error('错时刻未拦截');
      D.setWorldDay(s, DATA, 72);
      const ok = D.redeemTicket(s, DATA, 'TK-TIME-01', 'venue-tide');
      if (!ok.ok) throw new Error('正确时刻核销应成功');
      const dup = D.redeemTicket(s, DATA, 'TK-TIME-01', 'venue-tide');
      if (dup.ok || dup.code !== 'already_redeemed') throw new Error('重复核销未拦截');

      const s2 = freshState();
      D.setWorldDay(s2, DATA, 45);
      const earlyFest = D.redeemTicket(s2, DATA, 'TK-FEST-02', 'venue-reef');
      if (earlyFest.ok || earlyFest.code !== 'festival_day_mismatch') throw new Error('节日票提前一天未拦截');
      return assert(true, '场地不符、W71 时刻不符、重复核销、节日票提前均返回明确错误码');
    });

    /* 16. 跨月读档后核销结果 */
    check('cross-month-reload', '跨月推进 + 序列化读档：核销与领奖结果完整', function () {
      const s = freshState();
      D.travel(s, DATA, 'star-reef');
      D.setWorldDay(s, DATA, 46);
      const r1 = D.redeemTicket(s, DATA, 'TK-FEST-02', 'venue-reef');
      if (!r1.ok) throw new Error('reef 核销失败');
      D.claimReward(s, DATA, 'C1', 'reef:leap-gala#1');
      D.setWorldDay(s, DATA, 58);
      const cross = D.setWorldDay(s, DATA, 59);
      if (!cross.crossedMonth || cross.isoDate !== '2026-03-01') throw new Error('未检测到跨月');
      const json1 = D.serializeState(s);
      const loaded1 = D.hydrateState(json1, DATA);
      if (loaded1.redemptions.length !== 1 || loaded1.tickets['TK-FEST-02'].status !== 'redeemed') {
        throw new Error('读档后第一张票核销结果丢失');
      }
      const dupAfterLoad = D.redeemTicket(loaded1, DATA, 'TK-FEST-02', 'venue-reef');
      if (dupAfterLoad.ok || dupAfterLoad.code !== 'already_redeemed') throw new Error('读档后重复核销未拦截');
      D.travel(loaded1, DATA, 'tide-harbor');
      D.setWorldDay(loaded1, DATA, 72);
      const r2 = D.redeemTicket(loaded1, DATA, 'TK-TIME-01', 'venue-tide');
      if (!r2.ok) throw new Error('读档后潮港核销失败');
      const json2 = D.serializeState(loaded1);
      const loaded2 = D.hydrateState(json2, DATA);
      if (loaded2.redemptions.length !== 2) throw new Error('第二次读档台账条数错误');
      ['TK-TIME-01', 'TK-FEST-02'].forEach(function (id) {
        if (loaded2.tickets[id].status !== 'redeemed') throw new Error(id + ' 状态未持久化');
      });
      if (!loaded2.rewardClaims.C1 || loaded2.quest.claimed.occurrenceId !== 'reef:leap-gala#1') {
        throw new Error('领奖标志未持久化');
      }
      const dup2 = D.redeemTicket(loaded2, DATA, 'TK-TIME-01', 'venue-tide');
      if (dup2.ok) throw new Error('最终档重复核销应拒绝');
      return assert(true, '跨越 2026-02-28→03-01 后两次读档：2 条核销、双票 used、C1 领奖标志均在');
    });

    /* 17. 随包样档全部可载入且关键内容正确 */
    check('sample-saves', '三份可载入样档通过 hydrate 与业务校验', function () {
      if (!DATA.sampleSaves || DATA.sampleSaves.length < 3) throw new Error('样档数量不足');
      DATA.sampleSaves.forEach(function (bundle) {
        const st = D.hydrateState(bundle.state, DATA);
        if (st.format !== D.SAVE_FORMAT) throw new Error(bundle.file + ' 格式标识错误');
        if (st.worldDay < 0) throw new Error(bundle.file + ' W 非法');
      });
      const s2 = D.hydrateState(DATA.sampleSaves[1].state, DATA);
      if (s2.tickets['TK-FEST-02'].status !== 'redeemed' || !s2.rewardClaims.C1) {
        throw new Error('SAVE-02 核销/领奖内容不符');
      }
      const s3 = D.hydrateState(DATA.sampleSaves[2].state, DATA);
      if (s3.redemptions.length !== 2 || s3.tickets['TK-TIME-01'].status !== 'redeemed' ||
          s3.tickets['TK-FEST-02'].status !== 'redeemed') {
        throw new Error('SAVE-03 双票核销内容不符');
      }
      const dup = D.redeemTicket(s3, DATA, 'TK-TIME-01', 'venue-tide');
      if (dup.ok || dup.code !== 'already_redeemed') throw new Error('SAVE-03 已核销票应拒绝再次入场');
      return assert(true, DATA.sampleSaves.map(function (b) { return b.sampleId; }).join('、') + ' 均可载入');
    });

    /* 18. 单输入改动并排核对 */
    check('single-input-mutation', '只改一处输入：潮三月 24→25 的传播', function () {
      const mutated = D.applyPatch(DATA, PATCH);
      const changes = D.diffLeafChanges(DATA, mutated);
      const expectedPath = 'calendars.tide.months[2].days';
      if (changes.length !== 1 || changes[0].path !== expectedPath ||
          changes[0].from !== 24 || changes[0].to !== 25) {
        throw new Error('改动不是唯一叶子：' + JSON.stringify(changes));
      }
      const before = REF.singleInputMutation.before;
      const after = REF.singleInputMutation.after;
      const gBefore = D.findOccurrence(DATA, 'tide:leap-gala#1');
      const gAfter = D.findOccurrence(mutated, 'tide:leap-gala#1');
      if (gBefore.worldDay !== before.tideGalaWorldDay || gBefore.isoDate !== before.tideGalaISODate) {
        throw new Error('改动前基准不符');
      }
      if (gAfter.worldDay !== after.tideGalaWorldDay || gAfter.isoDate !== after.tideGalaISODate ||
          gAfter.localLabel !== after.tideGalaDisplayDate) {
        throw new Error('改动后庆典对应不符：' + JSON.stringify({ w: gAfter.worldDay, label: gAfter.localLabel }));
      }
      const w72after = D.worldToLocal(mutated, 'tide', 72).label;
      const w73after = D.worldToLocal(mutated, 'tide', 73).label;
      if (w72after !== after.tideLocalAtWorldDay72 || w73after !== after.tideLocalAtWorldDay73) {
        throw new Error('改动后 W72/W73 本地日期不符：' + w72after + ' / ' + w73after);
      }
      if (D.worldToLocal(mutated, 'reef', 46).label !== '礁历 第1轮 闰段·1') {
        throw new Error('另一地区被意外影响');
      }
      if (D.isoDate(0, mutated) !== '2026-01-01') throw new Error('世界钟 epoch 被改动');
      return assert(true, '唯一差异 calendars.tide.months[2].days；潮 C1 对应 W72→W73（显示名仍闰潮日）；W72 变为潮三月·25；礁历与世界钟不变');
    });

    /* 19. 调历后两种抉择 */
    check('decision-policies', '调历后保持时间 vs 保持节俗身份', function () {
      function prep() {
        const s = freshState();
        D.setWorldDay(s, DATA, 72);
        D.selectOccurrence(s, DATA, 'tide', 'leap-gala', 1);
        D.bookCurrentIndex(s, DATA, 'tide', 'leap-gala');
        const adj = D.applyAdjustment(s, DATA, PATCH);
        if (!adj.ok) throw new Error('调历失败：' + adj.message);
        return s;
      }
      const sTime = prep();
      const t = D.applyDecision(sTime, DATA, 'keep-time');
      const expT = REF.singleInputMutation.policyResolution.keepTime;
      if (!t.ok || t.resolution.anchor !== 'world-time' || t.resolution.worldDay !== expT.anchorWorldDay ||
          t.resolution.localLabel !== expT.localDisplayAtAnchorAfterPatch) {
        throw new Error('保持时间结果不符：' + JSON.stringify(t.resolution));
      }
      const sId = prep();
      const id = D.applyDecision(sId, DATA, 'keep-identity');
      const expI = REF.singleInputMutation.policyResolution.keepIdentity;
      if (!id.ok || id.resolution.anchor !== 'festival' ||
          id.resolution.occurrenceId !== expI.occurrenceId ||
          id.resolution.worldDay !== expI.resolvedWorldDayAfterPatch ||
          id.resolution.localLabel !== expI.displayDateUnchanged) {
        throw new Error('保持身份结果不符：' + JSON.stringify(id.resolution));
      }
      return assert(true, '保持时间→锚 W72，本地显示潮三月·25；保持身份→仍指 tide:leap-gala#1，对应 W73 闰潮日');
    });

    /* 20. 调历状态下票据两种锚点仍各得其所 */
    check('tickets-under-adjustment', '调历后：时间票守 W、身份票守发生', function () {
      const s = freshState();
      D.applyAdjustment(s, DATA, PATCH);
      D.setWorldDay(s, DATA, 72);
      const timeAt72 = D.redeemTicket(s, DATA, 'TK-TIME-01', 'venue-tide');
      if (!timeAt72.ok) throw new Error('调历后 W72 时间票应可核销：' + timeAt72.message);
      if (timeAt72.record.localLabel !== '潮历 1年 潮三月·25') {
        throw new Error('调历后 W72 本地标签应为潮三月·25，实际 ' + timeAt72.record.localLabel);
      }
      const s2 = freshState();
      D.applyAdjustment(s2, DATA, PATCH); // 补丁只影响潮历；礁票坐标不变
      D.setWorldDay(s2, DATA, 46);
      const fest = D.redeemTicket(s2, DATA, 'TK-FEST-02', 'venue-reef');
      if (!fest.ok) throw new Error('调历后礁历身份票应可核销：' + fest.message);
      return assert(true, '时间票 TK-TIME-01 在 W72 照常入场（地方标签已变）；礁历身份票 W46 不受潮历调历影响');
    });

    /* 21. 剧团接续：同名节场次链与角色（开幕/补场/续场） */
    check('troupe-act-timeline', '曲目接续：同名节场次链与开幕/补场/续场角色', function () {
      const TR = REF.troupeRepertoire;
      const acts = D.sameNameActs(DATA, TR.festivalId);
      if (acts.length !== TR.actTimeline.length) throw new Error('场次数量不符：' + acts.length);
      TR.actTimeline.forEach(function (exp) {
        const got = acts.filter(function (a) { return a.occurrenceId === exp.occurrenceId; })[0];
        if (!got) throw new Error('缺少场次 ' + exp.occurrenceId);
        if (got.worldDay !== exp.worldDay || got.role !== exp.role || got.localLabel !== exp.localDisplayDate) {
          throw new Error(exp.occurrenceId + ' 不符：' + JSON.stringify({ w: got.worldDay, role: got.role }));
        }
      });
      return assert(true, '五场按 W 排序：reef#1 开幕 → tide#1 补场 → reef#2 开幕 → reef#3 续场 → tide#2 补场');
    });

    /* 22. 未核销票根不能作为到场凭据 */
    check('troupe-stub-evidence', '曲目接续：未核销票根不证明任何到场', function () {
      const s = freshState();
      const r = D.continueRepertoire(s, DATA, 'TK-FEST-02', 'leap-gala');
      if (r.ok || r.code !== 'stub_not_redeemed') throw new Error('未核销票根应被拒绝：' + r.code);
      return assert(true, '无核销记录时返回 stub_not_redeemed，不产生接续案件');
    });

    /* 23. 凭一张票根恢复下一幕与未定场（含返程冲突） */
    check('troupe-continue-next', '曲目接续：一张票根恢复下一幕与未定场', function () {
      const s = freshState();
      D.travel(s, DATA, 'star-reef');
      D.setWorldDay(s, DATA, 46);
      D.redeemTicket(s, DATA, 'TK-FEST-02', 'venue-reef');
      const out = D.continueRepertoire(s, DATA, 'TK-FEST-02', 'leap-gala');
      if (!out.ok) throw new Error(out.message);
      const c = out.caseRecord;
      if (c.evidenced.occurrenceId !== 'reef:leap-gala#1' || c.evidenced.role !== 'opening') {
        throw new Error('凭据场次/角色错误：' + JSON.stringify(c.evidenced));
      }
      if (!c.nextAct || c.nextAct.occurrenceId !== 'reef:leap-gala#2' ||
          c.nextAct.returnConflict !== true || c.nextAct.bookable !== false) {
        throw new Error('下一幕或返程判定错误：' + JSON.stringify(c.nextAct));
      }
      const exp = REF.troupeRepertoire.continuationCases.filter(function (x) {
        return x.caseId === 'CONT-TK-FEST-02-BASE';
      })[0];
      const ids = c.undecidedActs.map(function (a) { return a.occurrenceId; });
      if (JSON.stringify(ids) !== JSON.stringify(exp.undecidedOccurrenceIds)) {
        throw new Error('未定场不符：' + ids.join(','));
      }
      return assert(true, '阿礁 reef#1（开幕）→ 下一幕 reef#2@W169 晚于返程 W72 不可接演；未定场 3 场');
    });

    /* 24. 票根只证明一次到场：同名补场不推断到场 */
    check('troupe-single-attendance', '曲目接续：同名补场不得推断为演员到场', function () {
      const s = freshState();
      D.travel(s, DATA, 'star-reef');
      D.setWorldDay(s, DATA, 46);
      D.redeemTicket(s, DATA, 'TK-FEST-02', 'venue-reef');
      const c = D.continueRepertoire(s, DATA, 'TK-FEST-02', 'leap-gala').caseRecord;
      if (c.sameNameCounterpart.occurrenceId !== 'tide:leap-gala#1' ||
          c.sameNameCounterpart.attendanceInferred !== false) {
        throw new Error('补场到场推断错误：' + JSON.stringify(c.sameNameCounterpart));
      }
      if (s.redemptions.length !== 1 || s.redemptions[0].occurrenceId !== 'reef:leap-gala#1') {
        throw new Error('台账应只有一次到场');
      }
      if (c.undecidedActs.some(function (a) { return a.attendanceInferred; })) {
        throw new Error('未定场不得带到场标记');
      }
      return assert(true, '同名补场 tide#1 仅作来路核对，attendanceInferred 恒为 false，台账仍只 1 条');
    });

    /* 25. 可回走的地图：同名补场来路核对，往返还原同一世界日 */
    check('troupe-makeup-path', '曲目接续：同名补场来路改变且地图往返还原', function () {
      const mp = REF.troupeRepertoire.makeupPathCheck;
      const r = D.checkMakeupPath(DATA, mp.fromOccurrenceId, mp.toOccurrenceId);
      if (!r.pathChanged || !r.roundTripRestored ||
          r.roundTrip.worldDay !== mp.roundTripWorldDay ||
          r.roundTrip.localLabel !== mp.roundTripLocalDisplayDate) {
        throw new Error('补场来路/往返核对失败：' + JSON.stringify(r));
      }
      return assert(true, 'W46 礁历闰段·1 与 W72 潮历闰潮日来路不同；走回 W46 仍还原同一世界日与本地标签');
    });

    /* 26. 同名场次整体顺延：调历后潮历后移、礁历不变、返程冲突仍在 */
    check('troupe-postpone-conflict', '曲目接续：同名节顺延后的返程冲突', function () {
      const s = freshState();
      D.travel(s, DATA, 'star-reef');
      D.setWorldDay(s, DATA, 46);
      D.redeemTicket(s, DATA, 'TK-FEST-02', 'venue-reef');
      D.applyAdjustment(s, DATA, PATCH);
      const moved = D.activeData(DATA, s);
      const exp = REF.troupeRepertoire.continuationCases.filter(function (x) {
        return x.caseId === 'CONT-TK-FEST-02-PATCHED';
      })[0];
      exp.postponedOccurrences.forEach(function (p) {
        const occ = D.findOccurrence(moved, p.occurrenceId);
        if (occ.worldDay !== p.worldDayAfter || occ.localLabel !== p.displayDateAfter) {
          throw new Error(p.occurrenceId + ' 顺延不符：W' + occ.worldDay);
        }
      });
      if (D.findOccurrence(moved, 'reef:leap-gala#1').worldDay !== 46) throw new Error('礁历坐标被误移');
      const c = D.continueRepertoire(s, DATA, 'TK-FEST-02', 'leap-gala').caseRecord;
      if (c.caseId !== 'CONT-TK-FEST-02-PATCHED' || c.nextAct.returnConflict !== true) {
        throw new Error('顺延接续案件错误：' + c.caseId);
      }
      return assert(true, '潮历两场 W72→W73、W361→W364；礁历身份票 W46 不变；reef#2 仍晚于返程 W72');
    });

    /* 27. 走回同一地点换钟重试：幂等不漂移 */
    check('troupe-retry-idempotent', '曲目接续：回同一地点换钟重试结果幂等', function () {
      const s = freshState();
      D.travel(s, DATA, 'star-reef');
      D.setWorldDay(s, DATA, 46);
      D.redeemTicket(s, DATA, 'TK-FEST-02', 'venue-reef');
      const first = D.continueRepertoire(s, DATA, 'TK-FEST-02', 'leap-gala').caseRecord;
      D.setWorldDay(s, DATA, 60);
      D.setWorldDay(s, DATA, 46);
      const retry = D.retryRepertoire(s, DATA, first.caseId);
      if (!retry.ok || retry.retries !== 1) throw new Error('重试失败：' + retry.message);
      if (s.troupe.cases.length !== 1 ||
          s.troupe.cases[0].nextAct.occurrenceId !== first.nextAct.occurrenceId) {
        throw new Error('重试后案件漂移');
      }
      return assert(true, '换钟重算与原案件完全一致，案件仍只 1 份、重试计数 +1');
    });

    /* 28. 两代格式：v1 旧档可证明部分续办，保存后新版重读并对上版本 */
    check('troupe-save-migration', '曲目接续：两代格式同件样品的迁移与版本戳', function () {
      const M = REF.troupeRepertoire.saveMigration;
      const bundle = DATA.sampleSaves.filter(function (b) {
        return b.file === M.legacySampleFile;
      })[0];
      if (!bundle) throw new Error('缺少旧版样品 ' + M.legacySampleFile);
      const v1 = bundle.state;
      if (v1.formatVersion !== 1 || v1.troupe !== undefined) throw new Error('样品并非 v1 旧档');
      const migrated = D.hydrateState(v1, DATA);
      if (migrated.formatVersion !== 2 || migrated.migratedFromVersion !== 1) {
        throw new Error('迁移版本戳错误：v=' + migrated.formatVersion + ' from=' + migrated.migratedFromVersion);
      }
      if (migrated.troupe.cases.length !== 0) throw new Error('旧档不得凭空补造接续案件');
      if (migrated.redemptions.length !== v1.redemptions.length ||
          migrated.rewardClaims.C1.occurrenceId !== 'reef:leap-gala#1') {
        throw new Error('旧字段可证明部分丢失');
      }
      const reopened = D.hydrateState(D.serializeState(migrated), DATA);
      if (reopened.formatVersion !== 2 || reopened.migratedFromVersion !== 1 ||
          reopened.worldDay !== migrated.worldDay) {
        throw new Error('新版重读版本/内容不稳定');
      }
      const v2bundle = DATA.sampleSaves.filter(function (b) {
        return b.file === REF.troupeRepertoire.v2HandoffSample.file;
      })[0];
      const v2 = D.hydrateState(v2bundle.state, DATA);
      const handoff = v2.troupe.cases[0];
      if (v2.formatVersion !== 2 || v2.migratedFromVersion !== null ||
          handoff.evidenced.occurrenceId !== 'reef:leap-gala#1' ||
          handoff.nextAct.guest !== '阿礁' || handoff.nextAct.occurrenceId !== 'reef:leap-gala#2') {
        throw new Error('v2 接手样档的下一幕到场演员查验失败');
      }
      return assert(true, 'v1 样品迁移为 v2（migratedFromVersion=1，新字段留空）；保存后新版重读稳定；v2 开幕样档下一幕演员=阿礁');
    });

    const okCount = checks.filter(function (c) { return c.ok; }).length;
    return {
      ok: okCount === checks.length,
      total: checks.length,
      passed: okCount,
      checks: checks
    };
  }

  return { runAcceptance: runAcceptance };
});
