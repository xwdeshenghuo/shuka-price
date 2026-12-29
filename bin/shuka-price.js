#!/usr/bin/env node
'use strict';
// shuka-price CLI：AI 订阅查价（数卡星球 shukaplanet.com 数据）
//   shuka-price plus            查单个产品（自营价+市场样本，带来源/核价日期）
//   shuka-price compare plus    中立对比自营价 vs 市场直充中位
//   shuka-price list            全部产品
//   shuka-price serve [--port 8787] [--host 127.0.0.1]   起 MCP Streamable HTTP 服务（POST /mcp）
//   shuka-price mcp-stdio       MCP stdio 模式（供本地 MCP 客户端配置 command）
//   --json                      机器可读输出
const prices = require('../lib/prices');
const mcp = require('../lib/mcp');

function fmtOwn(own) {
  if (!own) return '  自营：暂无自营报价';
  return [
    `  自营（数卡星球 16688 店，已披露）：¥${own.price_cny}，${own.note || ''}`,
    `    质保：${own.warranty || '以下单页为准'}｜交付：${own.fulfillment || '以下单页为准'}｜核价：${own.checked_at}`,
    `    交付标签：${own.delivery_label || '未知'}｜赔付分级：${own.compensation || '未知'}｜实付口径：${own.fee_note || '实付口径未明，以下单页为准'}`,
    own.buy_url ? `    购买：${own.buy_url}` : null,
  ].filter(Boolean).join('\n');
}
function fmtMarket(m) {
  const lines = [`  市场：${m.summary}（来源 ${m.source}，核价 ${m.checked_at}）`];
  const dw = m.direct_warranty;
  if (dw && dw.median_cny != null) {
    lines.push(`    直充带质保样本 ${dw.count} 条：中位 ¥${dw.median_cny}，区间 ¥${dw.range_cny[0]}–${dw.range_cny[1]}（核价 ${dw.checked_at}）`);
  }
  const ld = m.label_distribution;
  if (ld) {
    const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join('、');
    lines.push(`    市场三标签分布（${ld.sample_count} 条样本，只从标题明文派生）：交付 ${top(ld.delivery_label)}；赔付 ${top(ld.compensation)}；实付 ${top(ld.fee_note)}`);
  }
  return lines.join('\n');
}
function printPrice(r) {
  if (r.error) { console.error(r.error + '；可用：' + r.available.join(', ')); process.exitCode = 1; return; }
  console.log(`${r.product}（${r.official_anchor}）`);
  console.log(fmtOwn(r.own));
  console.log(fmtMarket(r.market));
  if (r.position) console.log('  对比：' + r.position.reading);
  console.log(`  详情：${r.detail_url}｜数据：${r.data_mode}，生成于 ${r.generated_at}`);
  if (r.stale_warning) console.log('  ⚠ ' + r.stale_warning);
  console.log('  ' + r.disclaimer);
}

async function main() {
  const argv = process.argv.slice(2);
  const json = argv.includes('--json');
  const args = argv.filter((a) => a !== '--json');
  const cmd = args[0];

  if (!cmd || cmd === '-h' || cmd === '--help' || cmd === 'help') {
    console.log('用法：shuka-price <产品别名|compare 产品|list|serve|mcp-stdio> [--json]\n别名：plus gemini claude grok youtube cursor perplexity midjourney codex');
    return;
  }
  if (cmd === 'serve') {
    const pi = args.indexOf('--port'); const hi = args.indexOf('--host');
    const port = pi >= 0 ? Number(args[pi + 1]) : 8787;
    const host = hi >= 0 ? args[hi + 1] : '127.0.0.1';
    const server = await mcp.startHttpServer(port, host);
    console.error(`MCP Streamable HTTP 已启动：http://${host}:${server.address().port}/mcp（POST JSON-RPC；Ctrl+C 停止）`);
    return;
  }
  if (cmd === 'mcp-stdio') { mcp.startStdio(); return; }
  if (cmd === 'list') {
    const r = await prices.listProducts('cli');
    if (json) return console.log(JSON.stringify(r, null, 2));
    for (const p of r.products) {
      console.log(`${p.slug.padEnd(18)} ${p.name}｜自营 ${p.own_price_cny == null ? '—' : '¥' + p.own_price_cny}｜${p.market_summary}`);
    }
    console.log(`数据：${r.data_mode}，生成于 ${r.generated_at}；品类样本抓于 ${r.categories_fetched_at}`);
    if (r.stale_warning) console.log('⚠ ' + r.stale_warning);
    console.log(r.disclaimer);
    return;
  }
  if (cmd === 'compare') {
    const r = await prices.comparePrices(args[1], 'cli');
    if (json) return console.log(JSON.stringify(r, null, 2));
    return printPrice(r);
  }
  const r = await prices.getPrice(cmd, 'cli');
  if (json) return console.log(JSON.stringify(r, null, 2));
  printPrice(r);
}

main().catch((e) => { console.error('错误：' + (e && e.message || e)); process.exit(1); });
