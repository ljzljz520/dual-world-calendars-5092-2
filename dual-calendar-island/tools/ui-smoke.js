#!/usr/bin/env node
'use strict';
/*
 * 双历法海岛 · jsdom DOM 冒烟（可选验证层）
 * 用法：
 *   1) 任意目录安装 jsdom：npm install jsdom
 *   2) NODE_PATH=/path/to/node_modules node tools/ui-smoke.js
 * 未安装 jsdom 时本工具打印 SKIP 并以 0 退出（run-checks.sh 不会因此失败）。
 * 真实浏览器未在本环境提供；本工具验证 DOM 渲染、事件委托、视图切换与弹窗链路。
 */
const path = require('path');

let JSDOM;
try {
  ({ JSDOM } = require('jsdom'));
} catch (e) {
  console.log('UI SMOKE SKIP：未解析到 jsdom（需要时先 npm install jsdom，并用 NODE_PATH 指向其 node_modules）');
  process.exit(0);
}

const ROOT = path.join(__dirname, '..');
let failures = 0;
function check(cond, msg) {
  console.log((cond ? '  PASS  ' : '  FAIL  ') + msg);
  if (!cond) failures += 1;
}

async function loadPage(rel) {
  const errors = [];
  const dom = await JSDOM.fromFile(path.join(ROOT, rel), {
    runScripts: 'dangerously',
    resources: 'usable',
    pretendToBeVisual: true,
    beforeParse(window) {
      window.scrollTo = function () {};
    }
  });
  dom.virtualConsole.on('jsdomError', (err) => {
    const msg = err && err.message ? err.message : String(err);
    if (/Not implemented: window\.(scrollTo|confirm|alert)/.test(msg)) return;
    errors.push(msg);
  });
  await new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; setTimeout(resolve, 250); } };
    dom.window.addEventListener('load', finish);
    setTimeout(finish, 20000);
  });
  return { dom, errors };
}

function runMain() {
  return loadPage('index.html').then(async ({ dom, errors }) => {
    const win = dom.window;
    const doc = win.document;
    const $ = (sel, root) => (root || doc).querySelector(sel);
    const $$ = (sel, root) => Array.from((root || doc).querySelectorAll(sel));
    const text = (sel) => ($(sel) ? $(sel).textContent : '');
    function click(sel, root) {
      const el = $(sel, root);
      if (!el) throw new Error('冒烟缺少元素：' + sel);
      el.click();
      return el;
    }

    console.log('\n[1] 首屏与顶栏');
    check(!!$('.hero h2') && $('.hero h2').textContent.includes('双历法海岛'), '地图首屏 hero 渲染');
    check($$('#sidenav .nav-btn').length >= 8, '左侧导航 8 个场景按钮（实际 ' + $$('#sidenav .nav-btn').length + '）');
    check(text('#worldclock').includes('W-0') && text('#worldclock').includes('2026-01-01'), '顶栏世界钟 W-0 / 2026-01-01');
    check($$('.map-board .map-node').length === 2, '地图板两个地区节点（实际 ' + $$('.map-board .map-node').length + '；map-board 存在=' + !!$('.map-board') + '）');

    console.log('\n[2] 世界时钟切区与节庆对应日期');
    click('#sidenav [data-view="clock"]');
    check(!!$('.clock-readout-big .w-big') && text('.w-big').includes('W-0'), '时钟视图大读数渲染');
    click('[data-act="clock-jump"][data-w="46"]');
    check(text('#worldclock').includes('潮二月·23'), 'W-46 潮港本地标签 = 潮二月·23');
    click('.clock-bar [data-act="travel"][data-region="star-reef"]');
    check(text('#worldclock').includes('闰段·1'), '切到星礁后 W-46 标签 = 闰段·1');
    check($('#view').textContent.includes('reef:leap-gala#1'), '礁历节庆表出现 reef:leap-gala#1');
    click('[data-act="clock-observe"][data-cal="reef"][data-fest="leap-gala"][data-ord="1"]');
    check(!!$('.obs-box.reef') && $('.obs-box.reef').textContent.includes('W-46'), '节庆对应日期观察盒显示 W-46');

    console.log('\n[3] 节庆索引 / 跳次 / 领奖');
    click('#sidenav [data-view="festivals"]');
    click('[data-act="jump-next"][data-cal="reef"][data-fest="leap-gala"]');
    check($('#view').textContent.includes('reef:leap-gala#2'), '礁历从 #1 跳到下一次 #2');
    click('[data-act="claim"][data-cycle="C1"][data-occ="reef:leap-gala#1"]');
    check($('#view').textContent.includes('C1 已领'), 'C1 周期奖励领取后渲染已领状态');
    check(!!$('[data-act="claim"][data-cycle="C1"]') === false || $$('[data-act="claim"][data-cycle="C1"]').length === 0,
      'C1 领取后不再出现 C1 领取按钮');

    console.log('\n[4] 两张票两地分别核销');
    click('#sidenav [data-view="tickets"]');
    check($$('.ticket-card').length === 2, '两张票据卡渲染');
    click('[data-act="redeem-scripted"][data-ticket="TK-FEST-02"]');
    check($$('.ticket-card.redeemed').length === 1 && $('#view').textContent.includes('阿礁'), 'TK-FEST-02 阿礁在星礁核销');
    click('[data-act="redeem-scripted"][data-ticket="TK-TIME-01"]');
    check($$('.ticket-card.redeemed').length === 2, 'TK-TIME-01 阿岚在潮港核销，两票均 redeemed');
    check($('#view').textContent.includes('台账') && $$('table.data tbody tr').length >= 2, '核销台账至少两行');
    check($$('.venue-card.admitted').length === 2, '两个场地卡均显示 admitted');

    console.log('\n[5] 单输入调历与两种抉择');
    click('#sidenav [data-view="adjust"]');
    click('[data-act="setup-dilemma"]');
    click('[data-act="apply-adjust"]');
    check($$('.diff-cell-changed').length >= 3, '并排核对表出现改动格（' + $$('.diff-cell-changed').length + '）');
    check($('#view').textContent.includes('潮三月·25'), '改后 W-72 显示潮三月·25');
    click('[data-act="decide"][data-policy="keep-time"]');
    check(!!$('.policy-card.chosen-time'), '保持时间抉择卡出现');
    check($('.policy-card.chosen-time').textContent.includes('W-72') &&
          $('.policy-card.chosen-time').textContent.includes('潮三月·25'), 'keep-time 解析 W-72 / 潮三月·25');
    click('[data-act="clear-adjust"]');
    check(!!$('[data-act="apply-adjust"]'), '还原后重新出现应用调历按钮');

    console.log('\n[6] 验收报告弹窗');
    click('header [data-act="open-report"]');
    const passLines = $$('.modal-backdrop .report-line.pass');
    check(passLines.length === 28, '验收弹窗列出 28 项通过（实际 ' + passLines.length + '）');
    check($('.modal-head .badge-green') && $('.modal-head .badge-green').textContent.includes('28 / 28'), '弹窗徽标 28 / 28');
    click('.modal-head [data-act="close-modal"]');
    check($('#modal-root').innerHTML === '', '关闭按钮可关闭弹窗');

    console.log('\n[6b] 对照复盘视图');
    click('#sidenav [data-view="review"]');
    check($$('.ref-check-line').length === 28, '复盘页列出 28 条独立断言（实际 ' + $$('.ref-check-line').length + '）');
    check($('#view').textContent.includes('短周期地区 · 两轮节庆手列'), '复盘页含短周期两轮手列');
    check($('#view').textContent.includes('地区往返：可还原同一世界日'), '复盘页含往返还原表');
    check($$('#view table.data tbody tr').length >= 10, '复盘页三张数据表共 10 行（对应表 2 + 两轮 2 + 往返 6；实际 ' + $$('#view table.data tbody tr').length + '）');
    check($('#view').textContent.includes('RT-01') && $('#view').textContent.includes('RT-06'), '复盘页往返用例 RT-01..RT-06 全部渲染');
    check($('#view').textContent.includes('潮二月·23') && $('#view').textContent.includes('闰段·1'), '复盘页含 RL-01 反向查回关键日期');

    console.log('\n[7] 存档样档与跨月读档演练');
    click('#sidenav [data-view="saves"]');
    check($$('[data-act="load-sample"]').length === 4, '四份样档卡片可载入（实际 ' + $$('[data-act="load-sample"]').length + '）');
    click('[data-act="load-sample"][data-index="2"]');
    check($('.kv').textContent.includes('W-72'), '载入 save-03 后当前 W-72');
    check($('.kv').textContent.includes('2 条'), 'save-03 核销记录 2 条');
    check($$('details.raw').length >= 6, '样档含存储形式与完整 JSON 折叠面板');
    click('[data-act="crossmonth-drill"]');
    check($$('.modal-backdrop .report-line.pass').length === 28, '跨月读档演练弹窗 28/28');
    click('.modal-head [data-act="close-modal"]');
    click('#sidenav [data-view="map"]');
    check($$('.check-item.done').length >= 3, '地图清单随样档/演练显示已完成项（' + $$('.check-item.done').length + '）');

    console.log('\n[7b] 剧团接续视图（曲目接续）');
    // 第 [4] 步已核销两张票，直接进入剧团视图验证接续链路
    click('#sidenav [data-view="troupe"]');
    check($('#view').textContent.includes('节期剧团的曲目接续'), '剧团接续视图渲染');
    check($('#view').textContent.includes('reef:leap-gala#1') && $('#view').textContent.includes('同名补场'), '场次链含开幕节与补场角色');
    click('[data-act="troupe-continue"][data-ticket="TK-FEST-02"]');
    check($('#view').textContent.includes('返程冲突') && $('#view').textContent.includes('reef:leap-gala#2'), '恢复出下一幕与返程冲突');
    check($('#view').textContent.includes('阿礁'), '下一幕到场演员为票根本人阿礁');
    click('[data-act="troupe-retry"][data-ticket="TK-FEST-02"]');
    check($('#view').textContent.includes('换钟重试 1 次') || $('#view').textContent.includes('换钟重试 1'), '换钟重试计数累加且幂等');
    click('[data-act="troupe-walkback"]');
    check($('#view').textContent.includes('W-46'), '走回同一地点后仍在 W-46');
    click('[data-act="troupe-migration-drill"]');
    check($$('.modal-backdrop .report-line.pass').length === 28, '迁移演练弹窗 28/28');
    click('.modal-head [data-act="close-modal"]');
    click('#sidenav [data-view="clock"]');
    check(!!$('[data-act="nav"][data-view="troupe"]'), '世界时钟视图提供剧团接续入口');

    console.log('\n[8] 运行时错误');
    const real = errors.filter((m) => !/Failed to load resource|ERR_FILE|Could not load/i.test(m));
    check(real.length === 0, '页面脚本无 jsdomError' + (real.length ? '：' + real.slice(0, 3).join(' || ') : ''));

    await win.close();
  });
}

function runMini() {
  return loadPage(path.join('小样', 'mini-sample.html')).then(async ({ dom, errors }) => {
    const doc = dom.window.document;
    await new Promise((r) => setTimeout(r, 400));
    console.log('\n[9] 人工标注小样页');
    check(doc.querySelectorAll('#corr-table tbody tr').length === 4, '小样对应表 4 行（C1/C2 × 两历法）');
    check(doc.querySelectorAll('#two-rounds .ticket-card').length === 2, '小样展示两轮手列卡片');
    check(doc.querySelectorAll('.verify-fail').length === 0, '小样逐格对照无失败标记');
    check(doc.querySelector('#tally').textContent.includes('全部一致'), '小样 tally 宣告全部一致：' + doc.querySelector('#tally').textContent.replace(/\s+/g, ' ').slice(0, 80));
    check(doc.querySelector('#edge-box').textContent.includes('EDGE-LEAP-REST-01'), '小样含闰段休庆同日边缘用例');
    check(doc.querySelector('#mutation-diff').textContent.includes('恰有 1 处') ||
          doc.querySelector('#mutation-diff').textContent.includes('叶子差异数：1'), '小样单输入证明仅 1 处叶子差异');
    const real = errors.filter((m) => !/Failed to load resource|ERR_FILE|Could not load/i.test(m));
    check(real.length === 0, '小样脚本无 jsdomError' + (real.length ? '：' + real.slice(0, 3).join(' || ') : ''));
    await dom.window.close();
  });
}

runMain()
  .then(runMini)
  .then(() => {
    console.log('\nUI SMOKE ' + (failures === 0 ? 'PASS' : 'FAIL') + '（' + failures + ' 项断言失败）');
    process.exit(failures === 0 ? 0 : 1);
  })
  .catch((err) => {
    console.error('UI SMOKE 运行异常：', err && err.stack ? err.stack : err);
    process.exit(2);
  });
