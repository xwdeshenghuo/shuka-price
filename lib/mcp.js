'use strict';
// MCP 协议层（零依赖，手写 JSON-RPC 2.0）。
// 支持：Streamable HTTP（无状态，POST /mcp 返回 application/json；GET 返回 405 表示不开 SSE 流）
//       stdio（换行分隔 JSON-RPC，供本地客户端如 Claude Desktop / Cursor 配置 command 使用）
// 工具：get_price / compare_prices / list_products，输出均带来源与核价日期。
const http = require('http');
const prices = require('./prices');

const SERVER_INFO = { name: 'shuka-price', version: '0.1.0' };
const PROTOCOL_VERSIONS = ['2025-03-26', '2024-11-05'];

const TOOLS = [
  {
    name: 'get_price',
    description: '查单个 AI 订阅的当前报价：自营价（数卡星球 16688 店，含披露）与市场样本分开标注来源和核价日期；自营带交付标签/赔付分级/实付口径三字段，Plus 市场样本带三标签分布（只从标题明文派生，无据标未知）。支持别名：plus/gemini/claude/grok/youtube/cursor/perplexity/midjourney/codex。',
    inputSchema: {
      type: 'object',
      properties: { product: { type: 'string', description: '产品名或别名，如 plus、claude-pro、Gemini' } },
      required: ['product'],
    },
  },
  {
    name: 'compare_prices',
    description: '中立对比：自营价 vs 市场直充带质保样本中位/区间（自营不置顶不加权），标注样本量、来源与核价日期，自营三字段（交付/赔付/实付口径）与 Plus 市场三标签分布一并给出，并说明不同质保/交付条件不可直接等同。',
    inputSchema: {
      type: 'object',
      properties: { product: { type: 'string', description: '产品名或别名，如 plus' } },
      required: ['product'],
    },
  },
  {
    name: 'list_products',
    description: '列出全部可查产品：官方锚点价、自营价（无自营为 null）、市场摘要、核价日期与详情页。',
    inputSchema: { type: 'object', properties: {} },
  },
];

async function callTool(name, args) {
  args = args || {};
  if (name === 'get_price') return prices.getPrice(args.product, 'mcp');
  if (name === 'compare_prices') return prices.comparePrices(args.product, 'mcp');
  if (name === 'list_products') return prices.listProducts('mcp');
  throw Object.assign(new Error('Unknown tool: ' + name), { code: -32602 });
}

// 处理一条 JSON-RPC 消息；通知返回 null。
async function handleMessage(msg) {
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return { jsonrpc: '2.0', id: (msg && msg.id) ?? null, error: { code: -32600, message: 'Invalid Request' } };
  }
  const isNotification = msg.id === undefined || msg.id === null;
  try {
    let result;
    switch (msg.method) {
      case 'initialize': {
        const wanted = msg.params && msg.params.protocolVersion;
        result = {
          protocolVersion: PROTOCOL_VERSIONS.includes(wanted) ? wanted : PROTOCOL_VERSIONS[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: SERVER_INFO,
          instructions: 'AI 订阅查价（数卡星球 shukaplanet.com 数据）。自营价与市场价分开标注来源/核价日期；下单前以下单页为准。',
        };
        break;
      }
      case 'ping': result = {}; break;
      case 'tools/list': result = { tools: TOOLS }; break;
      case 'tools/call': {
        const out = await callTool(msg.params && msg.params.name, msg.params && msg.params.arguments);
        result = {
          content: [{ type: 'text', text: JSON.stringify(out, null, 2) }],
          structuredContent: out,
          isError: !!out.error,
        };
        break;
      }
      default:
        if (isNotification) return null; // notifications/initialized 等直接吞掉
        return { jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: 'Method not found: ' + msg.method } };
    }
    if (isNotification) return null;
    return { jsonrpc: '2.0', id: msg.id, result };
  } catch (e) {
    if (isNotification) return null;
    return { jsonrpc: '2.0', id: msg.id, error: { code: e.code || -32603, message: String(e.message || e) } };
  }
}

function startHttpServer(port, host) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/healthz') {
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ ok: true, server: SERVER_INFO }));
    }
    if (url.pathname !== '/mcp') {
      res.writeHead(404, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ error: 'not found; MCP endpoint is POST /mcp' }));
    }
    if (req.method === 'GET') {
      // 无状态模式不开服务端 SSE 流：按 Streamable HTTP 规范返回 405
      res.writeHead(405, { 'content-type': 'application/json', allow: 'POST' });
      return res.end(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Method Not Allowed: stateless server, use POST' } }));
    }
    if (req.method !== 'POST') {
      res.writeHead(405, { allow: 'POST' }); return res.end();
    }
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 1e6) req.destroy(); });
    req.on('end', async () => {
      let msg;
      try { msg = JSON.parse(body); } catch {
        res.writeHead(400, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }));
      }
      const out = await handleMessage(msg);
      if (out === null) { res.writeHead(202); return res.end(); } // 通知：202 无 body
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(out));
    });
  });
  return new Promise((resolve) => {
    server.listen(port, host || '127.0.0.1', () => resolve(server));
  });
}

function startStdio() {
  const readline = require('readline');
  const rl = readline.createInterface({ input: process.stdin });
  rl.on('line', async (line) => {
    if (!line.trim()) return;
    let msg;
    try { msg = JSON.parse(line); } catch { return; }
    const out = await handleMessage(msg);
    if (out !== null) process.stdout.write(JSON.stringify(out) + '\n');
  });
}

module.exports = { handleMessage, startHttpServer, startStdio, TOOLS, SERVER_INFO };
