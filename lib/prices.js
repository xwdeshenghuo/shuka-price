'use strict';
// 价格数据层：优先拉线上公开 API（随比价站抓价自动更新，零维护），
// 拉不到时回退到包内快照并明确标注过期风险。不编价格：所有数字来自数据源原样透传。
const fs = require('fs');
const path = require('path');

const LATEST_URL = process.env.SHUKA_LATEST_URL || 'https://shukaplanet.com/api/latest.json';
const CATEGORIES_URL = process.env.SHUKA_CATEGORIES_URL || 'https://shukaplanet.com/api/categories.json';
const PRICES_URL = process.env.SHUKA_PRICES_URL || 'https://shukaplanet.com/api/prices.json';
const CACHE_MS = 10 * 60 * 1000;
const SNAP_DIR = path.join(__dirname, '..', 'data');

const ALIASES = {
  plus: 'chatgpt-plus', chatgpt: 'chatgpt-plus', gpt: 'chatgpt-plus', 'chatgpt-plus': 'chatgpt-plus',
  go: 'chatgpt-go', 'chatgpt-go': 'chatgpt-go',
  gemini: 'gemini-pro', 'gemini-pro': 'gemini-pro', google: 'gemini-pro',
  claude: 'claude-pro', 'claude-pro': 'claude-pro',
  grok: 'grok-plus', 'grok-plus': 'grok-plus', supergrok: 'grok-premium', 'grok-premium': 'grok-premium',
  youtube: 'youtube-premium', yt: 'youtube-premium', 'youtube-premium': 'youtube-premium',
  cursor: 'cursor-pro', 'cursor-pro': 'cursor-pro',
  perplexity: 'perplexity-pro', pplx: 'perplexity-pro', 'perplexity-pro': 'perplexity-pro',
  midjourney: 'midjourney', mj: 'midjourney',
  codex: 'codex-credits', 'codex-credits': 'codex-credits',
};
// categories.json 品类 id -> 产品 slug
const CAT_TO_SLUG = {
  'claude-pro': 'claude-pro', 'gemini-pro': 'gemini-pro',
  'grok-plus': 'grok-plus', 'grok-premium': 'grok-premium', 'cursor-pro': 'cursor-pro',
};

let cache = null; // {at, data}

async function fetchJson(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 25000) // 线上API实测响应8-16s，8s超时会误降级快照;
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { 'user-agent': 'shuka-price/0.1.0 (+https://shukaplanet.com)' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

function readSnapshot(file) {
  return JSON.parse(fs.readFileSync(path.join(SNAP_DIR, file), 'utf8'));
}

async function loadData() {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.data;
  let latest, categories, prices = null, mode, fetchError = null;
  try {
    [latest, categories] = await Promise.all([fetchJson(LATEST_URL), fetchJson(CATEGORIES_URL)]);
    mode = 'live';
    prices = await fetchJson(PRICES_URL).catch(() => null); // 三标签分布可选，失败不拖垮查价
  } catch (e) {
    fetchError = String(e && e.message || e);
    latest = readSnapshot('snapshot-latest.json');
    categories = readSnapshot('snapshot-categories.json');
    mode = 'snapshot';
  }
  const data = normalize(latest, categories, mode, fetchError, prices);
  cache = { at: Date.now(), data };
  return data;
}

// 市场三标签分布：只统计 api/prices.json 明文派生字段，无据即「未知/未明」，不推断。
function labelDistribution(prices) {
  const items = (prices && prices.items) || [];
  if (!items.length) return null;
  const dist = (key) => {
    const out = {};
    for (const i of items) { const v = i[key] || '未知'; out[v] = (out[v] || 0) + 1; }
    return out;
  };
  return {
    sample_count: items.length,
    delivery_label: dist('delivery_label'),
    compensation: dist('compensation'),
    fee_note: dist('fee_note'),
    source_url: 'https://shukaplanet.com/api/prices.json',
    fetched_at: (prices.meta && prices.meta.fetched_at) || null,
    note: 'ChatGPT Plus 公开报价样本三标签分布，只从商品标题明文派生，无据标未知/未明；分布不代表各家真实履约。',
  };
}

function normalize(latest, categories, mode, fetchError, prices) {
  const ownByName = {};
  for (const p of (latest.own_shop && latest.own_shop.products) || []) ownByName[p.name] = p;

  const catBySlug = {};
  for (const [cid, c] of Object.entries(categories.categories || {})) {
    const slug = CAT_TO_SLUG[cid];
    if (!slug) continue;
    catBySlug[slug] = {
      source: c.source, source_url: c.source_url, fetched_at: c.fetched_at,
      sample_count: c.count, shops: c.shops,
      direct_warranty: c.direct, // 本人账号直充档 {count,min,max,median}
      all: c.all,
    };
  }

  const products = (latest.products || []).map((p) => {
    const own = ownByName[p.name] || null;
    const item = {
      slug: p.slug,
      name: p.name,
      official_anchor: p.official_anchor,
      detail_url: p.url,
      // 自营价（数卡星球 16688 店）与大盘价分开标来源/日期，中立输出，不置顶不加权
      own: p.own_price_cny == null ? null : {
        seller: '数卡星球（自营，16688 店）',
        disclosure: '本工具由数卡星球维护，自营价仅为样本之一，不代表最低价',
        price_cny: p.own_price_cny,
        note: own ? own.note : p.standard_answer,
        warranty: own ? own.warranty_label : null,
        fulfillment: own ? own.fulfillment : null,
        delivery_label: (own && own.delivery_label) || '未知',
        compensation: (own && own.compensation) || '未知',
        fee_note: (own && own.fee_note) || '实付口径未明，以下单页为准',
        buy_url: own ? own.url : null,
        checked_at: own ? own.updated : latest.generated_at,
        authorization: p.authorization,
      },
      market: {
        summary: p.market,
        source: latest.source,
        source_url: 'https://shukaplanet.com/api/latest.json',
        checked_at: latest.generated_at,
      },
    };
    if (p.slug === 'chatgpt-plus' && latest.chatgpt_plus_market) {
      const m = latest.chatgpt_plus_market;
      item.market.direct_warranty = {
        count: m.direct_warranty_count,
        median_cny: m.direct_warranty_median_cny,
        range_cny: m.direct_warranty_range_cny,
        checked_at: m.date,
        note: '直充带质保样本（严选口径，非全网全部报价）',
      };
    }
    if (p.slug === 'chatgpt-plus') item.market.label_distribution = labelDistribution(prices);
    if (catBySlug[p.slug]) item.market.category_stats = catBySlug[p.slug];
    return item;
  });

  return {
    mode, // live | snapshot
    fetch_error: fetchError,
    stale_warning: mode === 'snapshot'
      ? '线上 API 拉取失败，当前为包内快照，价格可能已过期，下单前请到来源页核对。'
      : null,
    generated_at: latest.generated_at,
    categories_fetched_at: categories.fetched_at,
    source: latest.source,
    data_boundary: latest.data_boundary,
    products,
  };
}

function resolveSlug(query) {
  if (!query) return null;
  const q = String(query).trim().toLowerCase().replace(/\s+/g, '-');
  return ALIASES[q] || null;
}

function findProduct(data, query) {
  const slug = resolveSlug(query);
  if (slug) return data.products.find((p) => p.slug === slug) || null;
  const q = String(query || '').toLowerCase();
  return data.products.find((p) => p.name.toLowerCase().includes(q) || p.slug.includes(q)) || null;
}

const DISCLAIMER = '价格为来源页标注价，库存/质保/交付以下单页为准；本工具与各厂商无隶属关系，不承诺账号绝对安全或永不封号。';

// UTM 归因（方案203）：只给面向用户的自有出站链接加，区分 cli/mcp 来源；
// API 取数 URL（latest/categories/source_url）不加，避免污染缓存与数据源口径；
// 第三方来源链接（category_stats.source_url）不加。
const UTM_HOSTS = new Set(['shukaplanet.com', 'www.shukaplanet.com', 'www.16688.com.cn', '16688.com.cn']);
function withUtm(url, channel) {
  if (!url) return url;
  let u;
  try { u = new URL(url); } catch { return url; }
  if (!UTM_HOSTS.has(u.hostname)) return url;
  u.searchParams.set('utm_source', channel === 'cli' ? 'cli' : 'mcp');
  u.searchParams.set('utm_medium', 'tool');
  u.searchParams.set('utm_campaign', 'shuka-price');
  return u.toString();
}
function ownWithUtm(own, channel) {
  if (!own) return own;
  return { ...own, buy_url: withUtm(own.buy_url, channel) };
}

async function getPrice(query, channel) {
  const data = await loadData();
  const p = findProduct(data, query);
  if (!p) return { error: `未找到产品「${query}」`, available: data.products.map((x) => x.slug) };
  return {
    product: p.name, slug: p.slug, official_anchor: p.official_anchor, detail_url: withUtm(p.detail_url, channel),
    own: ownWithUtm(p.own, channel), market: p.market,
    data_mode: data.mode, generated_at: data.generated_at,
    stale_warning: data.stale_warning, data_boundary: data.data_boundary, disclaimer: DISCLAIMER,
  };
}

async function comparePrices(query, channel) {
  const data = await loadData();
  const p = findProduct(data, query);
  if (!p) return { error: `未找到产品「${query}」`, available: data.products.map((x) => x.slug) };
  const dw = (p.market.direct_warranty) ||
    (p.market.category_stats && p.market.category_stats.direct_warranty && p.market.category_stats.direct_warranty.count
      ? { count: p.market.category_stats.direct_warranty.count,
          median_cny: p.market.category_stats.direct_warranty.median,
          range_cny: [p.market.category_stats.direct_warranty.min, p.market.category_stats.direct_warranty.max],
          checked_at: p.market.category_stats.fetched_at,
          note: '直充档样本（' + p.market.category_stats.source + '）' }
      : null);
  let position = null;
  if (p.own && dw && dw.median_cny != null) {
    const diff = +(p.own.price_cny - dw.median_cny).toFixed(2);
    position = {
      own_price_cny: p.own.price_cny,
      market_direct_median_cny: dw.median_cny,
      diff_vs_median_cny: diff,
      reading: diff < 0 ? `自营价低于直充样本中位 ¥${Math.abs(diff)}`
        : diff > 0 ? `自营价高于直充样本中位 ¥${diff}（中位样本含不同质保/交付条件，不可直接等同）`
        : '自营价与直充样本中位相同',
    };
  }
  return {
    product: p.name, slug: p.slug, official_anchor: p.official_anchor, detail_url: withUtm(p.detail_url, channel),
    own: ownWithUtm(p.own, channel),
    market: { summary: p.market.summary, direct_warranty: dw, label_distribution: p.market.label_distribution || null,
              category_stats: p.market.category_stats || null,
              source: p.market.source, source_url: p.market.source_url, checked_at: p.market.checked_at },
    position,
    note: '中立对比：自营价不置顶、不加权；低价样本可能为成品号/共享/无质保，与直充带质保不可直接比。',
    data_mode: data.mode, generated_at: data.generated_at,
    stale_warning: data.stale_warning, data_boundary: data.data_boundary, disclaimer: DISCLAIMER,
  };
}

async function listProducts(channel) {
  const data = await loadData();
  return {
    products: data.products.map((p) => ({
      slug: p.slug, name: p.name, official_anchor: p.official_anchor,
      own_price_cny: p.own ? p.own.price_cny : null,
      own_checked_at: p.own ? p.own.checked_at : null,
      market_summary: p.market.summary, detail_url: withUtm(p.detail_url, channel),
    })),
    aliases: ALIASES,
    data_mode: data.mode, generated_at: data.generated_at,
    categories_fetched_at: data.categories_fetched_at,
    stale_warning: data.stale_warning, data_boundary: data.data_boundary, disclaimer: DISCLAIMER,
  };
}

module.exports = { getPrice, comparePrices, listProducts, resolveSlug, withUtm, LATEST_URL, CATEGORIES_URL, PRICES_URL };
