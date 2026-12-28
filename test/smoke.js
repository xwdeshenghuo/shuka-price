'use strict';
// 自测：起本地 Streamable HTTP 服务，依次跑 initialize / notifications/initialized /
// tools/list / tools/call(get_price, compare_prices, list_products) / GET 405 / stdio 一条。
const { spawn } = require('child_process');
const path = require('path');
const mcp = require('../lib/mcp');

async function post(port, msg) {
  const r = await fetch(`http://127.0.0.1:${port}/mcp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify(msg),
  });
  const text = await r.text();
  console.log(`>>> POST /mcp ${msg.method} -> HTTP ${r.status}`);
  console.log(text ? JSON.stringify(JSON.parse(text), null, 2) : '(no body)');
  return r.status;
}

(async () => {
  const server = await mcp.startHttpServer(0, '127.0.0.1');
  const port = server.address().port;
  console.log('本地服务端口:', port);

  await post(port, { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'smoke', version: '0' } } });
  await post(port, { jsonrpc: '2.0', method: 'notifications/initialized' });
  await post(port, { jsonrpc: '2.0', id: 2, method: 'tools/list' });
  await post(port, { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'get_price', arguments: { product: 'plus' } } });
  await post(port, { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'compare_prices', arguments: { product: 'claude' } } });
  await post(port, { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'list_products', arguments: {} } });

  const g = await fetch(`http://127.0.0.1:${port}/mcp`);
  console.log('>>> GET /mcp -> HTTP', g.status, '(无状态不开 SSE，预期 405)');
  server.close();

  // stdio 模式一条 initialize
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'bin', 'shuka-price.js'), 'mcp-stdio']);
  let out = '';
  child.stdout.on('data', (c) => { out += c; });
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'smoke', version: '0' } } }) + '\n');
  await new Promise((r) => setTimeout(r, 800));
  child.kill();
  console.log('>>> stdio initialize ->', out.trim());
})().catch((e) => { console.error(e); process.exit(1); });
