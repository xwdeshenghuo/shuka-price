#!/usr/bin/env node
'use strict';
// 从公开 API https://shukaplanet.com/api/latest.json 生成 README 每日行情快照表，
// 替换 <!-- SNAPSHOT:START --> ... <!-- SNAPSHOT:END --> 区间。零依赖，Node >= 18。
// 本地用法：node scripts/update-snapshot.js [可选：本地 latest.json 路径]
const fs = require('fs');
const path = require('path');

const UTM = 'utm_source=github&utm_medium=readme&utm_campaign=shuka-price';
const START = '<!-- SNAPSHOT:START -->';
const END = '<!-- SNAPSHOT:END -->';

async function loadData() {
  const local = process.argv[2];
  if (local) return JSON.parse(fs.readFileSync(local, 'utf8'));
  const res = await fetch('https://shukaplanet.com/api/latest.json');
  if (!res.ok) throw new Error('latest.json HTTP ' + res.status);
  return res.json();
}

function esc(s) { return String(s == null ? '' : s).replace(/\|/g, '\\|'); }
function fmtPrice(v) { return v == null ? '暂无自营报价' : '¥' + v; }

function buildTable(d) {
  const date = d.generated_at || '未知';
  const rows = (d.products || []).map((p) => {
    const url = p.url ? `[详情](${p.url}?${UTM})` : '';
    return `| ${esc(p.name)} | ${esc(p.official_anchor)} | ${fmtPrice(p.own_price_cny)} | ${esc(p.market)} | ${url} |`;
  });
  const m = d.chatgpt_plus_market || {};
  const marketLine = m.direct_warranty_median_cny != null
    ? `\nChatGPT Plus 直充带质保样本 ${m.direct_warranty_count} 条：中位 ¥${m.direct_warranty_median_cny}，区间 ¥${m.direct_warranty_range_cny[0]}–${m.direct_warranty_range_cny[1]}（核价日 ${m.date || date}）。\n`
    : '';
  return [
    `核价日：**${date}**（数据生成日，来自 [shukaplanet.com/api/latest.json](https://shukaplanet.com/api/latest.json)）。样本口径：市场价为当日公开报价样本的标注价（商家标注，未逐项核实交付与质保）；自营价为数卡星球公开售价，仅为样本之一，不代表最低价。价格与库存以下单页为准。`,
    marketLine,
    '| 产品 | 官方锚点 | 自营价（数卡星球，已披露） | 市场样本 | 详情 |',
    '|---|---|---|---|---|',
    ...rows,
  ].join('\n');
}

async function main() {
  const d = await loadData();
  const readmePath = path.join(__dirname, '..', 'README.md');
  const readme = fs.readFileSync(readmePath, 'utf8');
  const i = readme.indexOf(START);
  const j = readme.indexOf(END);
  if (i < 0 || j < 0 || j < i) throw new Error('README 缺少 SNAPSHOT 标记区间');
  const next = readme.slice(0, i + START.length) + '\n' + buildTable(d) + '\n' + readme.slice(j);
  if (next === readme) { console.log('snapshot unchanged'); return; }
  fs.writeFileSync(readmePath, next);
  console.log('snapshot updated, generated_at=' + d.generated_at);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
