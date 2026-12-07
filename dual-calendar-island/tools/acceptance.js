#!/usr/bin/env node
'use strict';
const path = require('path');
const D = require(path.join(__dirname, '..', 'assets', 'engine.js'));
const DATA = require(path.join(__dirname, '..', 'assets', 'island-data.js'));
const Scenario = require(path.join(__dirname, '..', 'assets', 'scenario.js'));

const report = Scenario.runAcceptance(D, DATA);

console.log('');
console.log('========== 双历法海岛 · 端到端验收 ==========');
report.checks.forEach(function (c, i) {
  const mark = c.ok ? 'PASS' : 'FAIL';
  console.log(String(i + 1).padStart(2, '0') + ' [' + mark + '] ' + c.title);
  if (c.detail) console.log('       ' + (c.ok ? '' : '× ') + c.detail);
});
console.log('--------------------------------------------');
console.log('结果：' + report.passed + '/' + report.total + ' 项通过');
console.log(report.ok ? 'ACCEPTANCE PASS' : 'ACCEPTANCE FAIL');
console.log('');
process.exit(report.ok ? 0 : 1);
