'use strict';
// UTM 归因断言（方案203）：自有出站链接带 utm，API/第三方链接不带，cli/mcp 可区分。
const assert = require('assert');
const { withUtm, getPrice, listProducts, LATEST_URL, CATEGORIES_URL } = require('../lib/prices');

function check(url, source) {
  const u = new URL(url);
  assert.strictEqual(u.searchParams.get('utm_source'), source, url);
  assert.strictEqual(u.searchParams.get('utm_medium'), 'tool', url);
  assert.strictEqual(u.searchParams.get('utm_campaign'), 'shuka-price', url);
}

(async () => {
  // 单元：自有域名加、第三方不加、空值透传、已有参数保留
  check(withUtm('https://shukaplanet.com/products/chatgpt-plus/', 'mcp'), 'mcp');
  check(withUtm('https://www.16688.com.cn/goods/G36650209', 'cli'), 'cli');
  assert.strictEqual(withUtm('https://cardnav.xyz/market/shop/x', 'mcp'), 'https://cardnav.xyz/market/shop/x');
  assert.strictEqual(withUtm(null, 'mcp'), null);
  assert.ok(withUtm('https://shukaplanet.com/?a=1', 'cli').includes('a=1'));
  // API 取数 URL 本身无 UTM
  assert.ok(!LATEST_URL.includes('utm_') && !CATEGORIES_URL.includes('utm_'));

  // 集成：CLI 通道 detail/buy 带 cli，source_url（API）不带；披露保留
  const cli = await getPrice('plus', 'cli');
  assert.ok(!cli.error, JSON.stringify(cli));
  check(cli.detail_url, 'cli');
  if (cli.own && cli.own.buy_url) check(cli.own.buy_url, 'cli');
  assert.ok(!cli.market.source_url.includes('utm_'), cli.market.source_url);
  assert.ok(cli.own && cli.own.disclosure.includes('自营'), '利益关系披露须保留');
  assert.ok(cli.own.checked_at && cli.market.checked_at, '核价日期须保留');

  // 集成：MCP 通道与 list
  const mcp = await getPrice('plus', 'mcp');
  check(mcp.detail_url, 'mcp');
  const list = await listProducts('mcp');
  assert.ok(list.products.length > 0);
  for (const p of list.products) if (p.detail_url) check(p.detail_url, 'mcp');

  console.log('UTM assertions: ALL PASS');
  console.log('cli detail_url:', cli.detail_url);
  console.log('cli buy_url:', cli.own && cli.own.buy_url);
  console.log('mcp detail_url:', mcp.detail_url);
  console.log('data_mode:', cli.data_mode, 'generated_at:', cli.generated_at, 'own_price_cny:', cli.own && cli.own.price_cny);
})().catch((e) => { console.error(e); process.exit(1); });
