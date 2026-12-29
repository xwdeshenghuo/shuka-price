# Shuka Price — Dify Plugin

Query current public ChatGPT Plus subscription listing prices in CNY from [shukaplanet.com](https://shukaplanet.com), with delivery mode, warranty, stock and listing URL for each result.

**Disclosure:** this plugin is operated by Shuka Planet (数卡星球), which also sells subscriptions. Its own listing is included in the public feed and marked in the `evidence` field. Results are sorted by price; there is no paid placement.

## Setup

No credentials are required. Install the plugin and add the **Query Subscription Prices** tool to your workflow or agent.

## Usage

Parameters (all optional):

- `max_price` (number): only listings at or below this CNY price.
- `mode` (string): delivery-mode keyword filter, matched against mode/delivery/variant text.
- `limit` (number, 1-50, default 10): maximum listings returned.

The tool returns a JSON summary (matched count, median price, listings, feed timestamp) plus a plain-text list.

## Data and limitations

- Source: `https://shukaplanet.com/api/prices.json`, a public feed of recorded listing prices.
- Prices and stock change; always confirm on the listing page before purchase.
- The plugin makes one HTTPS request to shukaplanet.com per invocation and stores nothing.

## Source repository

https://github.com/xwdeshenghuo/shuka-price/tree/main/dify-plugin

## Privacy

See [PRIVACY.md](PRIVACY.md).
