#!/usr/bin/env node
/*
 * 由 data/ 下的 canonical JSON 生成 assets/island-data.js（UMD）。
 * 浏览器直接 <script> 引入即可在 file:// 下运行（无需 fetch）；
 * Node 测试同样 require 该产物。canonical JSON 仍是唯一事实源。
 */
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

const island = readJson(path.join(root, 'data', 'island-data.json'));
const reference = readJson(path.join(root, 'data', 'reference-dates.json'));
const savesDir = path.join(root, 'data', 'saves');
const sampleSaves = fs.readdirSync(savesDir)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => {
    const doc = readJson(path.join(savesDir, f));
    return {
      file: 'data/saves/' + f,
      sampleId: doc.sampleId || f,
      title: doc.storyMoment || f,
      state: doc
    };
  });

const bundle = Object.assign({}, island, { reference: reference, sampleSaves: sampleSaves });
const body = JSON.stringify(bundle, null, 2);

const out = `/*! 生成文件：由 tools/build-data.js 从 data/ 下 JSON 构建，请勿手改。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ISLAND_DATA = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  return ${body};
});
`;

fs.writeFileSync(path.join(root, 'assets', 'island-data.js'), out, 'utf8');
console.log('[build-data] assets/island-data.js 生成完成：',
  'calendars=' + Object.keys(island.calendars).length,
  'festivals=' + island.festivals.length,
  'tickets=' + island.tickets.length,
  'sampleSaves=' + sampleSaves.length);
