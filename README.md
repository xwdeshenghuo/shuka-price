# shuka-price — AI 订阅查价 MCP server + CLI

[![ChatGPT Plus 代充行情](https://shukaplanet.com/badge/plus.svg)](https://shukaplanet.com/embed/?utm_source=badge&utm_medium=github-readme&ref=shuka-price)

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![MCP Registry](https://img.shields.io/badge/MCP%20Registry-com.shukaplanet%2Fshuka--price-purple.svg)](https://registry.modelcontextprotocol.io/v0.1/servers?search=com.shukaplanet/shuka-price)
[![Glama](https://glama.ai/mcp/connectors/com.shukaplanet/shuka-price/badges/score.svg)](https://glama.ai/mcp/connectors/com.shukaplanet/shuka-price)
![npm: publishing](https://img.shields.io/badge/npm-publishing-lightgrey.svg)
[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-xwdeshenghuo-shuka-price-e6e3db3b/badge.svg)](https://www.tensorblock.co/mcp/servers/github-xwdeshenghuo-shuka-price-e6e3db3b)


**在你的 AI 助手里直接查 ChatGPT Plus / Claude Pro / Gemini 等 AI 订阅的中文市场价**：自营价与市场样本分开标注来源与核价日期，中立对比，不置顶、不加权。数据来自[数卡星球比价站](https://shukaplanet.com/?utm_source=github&utm_medium=readme&utm_campaign=shuka-price)，零依赖，Node ≥ 18。

> **利益披露**：本工具由数卡星球维护。数卡星球同时经营一家 AI 订阅店铺，工具返回的「自营价」是自家公开售价，**仅为样本之一，不代表最低价**；自营价不置顶、不加权，并逐条标注。本工具与 OpenAI、Anthropic、Google 等厂商无隶属关系，不承诺账号绝对安全或永不封号。

## 一行安装（远程端点，免安装）

远程 MCP 端点：`https://shukaplanet.com/mcp`（Streamable HTTP，无需 API key）。已收录官方 [MCP Registry](https://registry.modelcontextprotocol.io/v0.1/servers?search=com.shukaplanet/shuka-price)（`com.shukaplanet/shuka-price`）与 [Glama](https://glama.ai/mcp/connectors/com.shukaplanet/shuka-price)。

| 客户端 | 一行命令 / 配置 |
|---|---|
| Claude Code | `claude mcp add --transport http shuka-price https://shukaplanet.com/mcp` |
| Codex | `codex mcp add shuka-price --url https://shukaplanet.com/mcp` |
| Gemini CLI | `gemini mcp add --transport http shuka-price https://shukaplanet.com/mcp` |
| VS Code | 命令面板 `MCP: Add Server` → HTTP → `https://shukaplanet.com/mcp` |
| JSON 配置（Cursor 等） | 见下方配置片段 |

```json
{
  "mcpServers": {
    "shuka-price": {
      "type": "http",
      "url": "https://shukaplanet.com/mcp"
    }
  }
}
```

## 本地运行（stdio / CLI）

> npm 包 `shuka-price` 发布中，发布前先用上面的远程端点；也可克隆本仓本地跑（零依赖，无需 `npm install`）。npm 发布后可用 `npx shuka-price plus` 零安装使用，本地 MCP 配置改为 `"command": "npx", "args": ["-y", "shuka-price", "mcp-stdio"]`。

```bash
git clone https://github.com/xwdeshenghuo/shuka-price.git
cd shuka-price
node bin/shuka-price.js plus            # 查单个（别名 plus/gemini/claude/grok/youtube/cursor/perplexity/midjourney/codex）
node bin/shuka-price.js compare claude  # 自营价 vs 市场直充中位，中立对比
node bin/shuka-price.js list            # 全部产品
node bin/shuka-price.js plus --json     # 机器可读
node bin/shuka-price.js mcp-stdio       # MCP stdio（本地客户端配置 command 用）
node bin/shuka-price.js serve --port 8787   # 本地 MCP Streamable HTTP：POST http://127.0.0.1:8787/mcp
npm test                                # 自测：initialize/tools/list/tools/call/stdio/UTM
```

本地 stdio 配置示例：

```json
{
  "mcpServers": {
    "shuka-price": {
      "command": "node",
      "args": ["/绝对路径/shuka-price/bin/shuka-price.js", "mcp-stdio"]
    }
  }
}
```

## MCP 工具

| 工具 | 参数 | 返回 |
|---|---|---|
| `get_price` | `product`（如 `plus` / `claude` / `gemini`） | 单品自营价（已披露）+ 市场样本 + 官方锚点，带来源、核价日期与详情链接 |
| `compare_prices` | `product` | 自营价 vs 市场直充带质保样本中位的中立对比与读法 |
| `list_products` | 无 | 全部可查产品清单与自营价概览 |

输出均带 `disclosure`（自营披露）、`data_boundary`（样本口径）与核价日期；出站链接带 UTM 归因（`utm_source=mcp` / `cli`），仅用于统计来源。

## 每日行情快照

<!-- SNAPSHOT:START -->
核价日：**2026-12-28**（数据生成日，来自 [shukaplanet.com/api/latest.json](https://shukaplanet.com/api/latest.json)）。样本口径：市场价为当日公开报价样本的标注价（商家标注，未逐项核实交付与质保）；自营价为数卡星球公开售价，仅为样本之一，不代表最低价。价格与库存以下单页为准。

ChatGPT Plus 直充带质保样本 11 条：中位 ¥123，区间 ¥107–155（核价日 2026-12-28）。

| 产品 | 官方锚点 | 自营价（数卡星球，已披露） | 市场样本 | 详情 |
|---|---|---|---|---|
| ChatGPT Plus | 官方 $20/月 | ¥128 | 直充带质保 11 条，中位价 ¥123，区间 ¥107–155 | [详情](https://shukaplanet.com/products/chatgpt-plus/?utm_source=github&utm_medium=readme&utm_campaign=shuka-price) |
| ChatGPT Go | 官方按地区定价（低价档） | 暂无自营报价 | 自营商品仅限埃及区个人免费账号 | [详情](https://shukaplanet.com/products/chatgpt-go/?utm_source=github&utm_medium=readme&utm_campaign=shuka-price) |
| Gemini Google AI Pro | 官方 $19.99/月 | ¥117 | 渠道价波动大，以下单页为准 | [详情](https://shukaplanet.com/products/gemini-pro/?utm_source=github&utm_medium=readme&utm_campaign=shuka-price) |
| YouTube Premium | 官方美区 $13.99/月（各区不同） | ¥85 | 各区价差大，低价多为地区档 | [详情](https://shukaplanet.com/products/youtube-premium/?utm_source=github&utm_medium=readme&utm_campaign=shuka-price) |
| Claude Pro | 官方 $20/月 | ¥153.36 | 市场 ¥145–204，中位约 ¥159–164（2026-12-13核查） | [详情](https://shukaplanet.com/products/claude-pro/?utm_source=github&utm_medium=readme&utm_campaign=shuka-price) |
| Grok Plus | 官方档位按地区/资格定价 | ¥63.75 | 市场 ¥51–86，质保30天档 ¥51 起（2026-12-13核查） | [详情](https://shukaplanet.com/products/grok-plus/?utm_source=github&utm_medium=readme&utm_campaign=shuka-price) |
| Grok Premium | 官方 SuperGrok $30/月 | ¥219 | 市场 ¥125–289，中位约 ¥175–240（2026-12-13核查） | [详情](https://shukaplanet.com/products/grok-premium/?utm_source=github&utm_medium=readme&utm_campaign=shuka-price) |
| Codex 250额度 | 按额度计费，无月费参考价 | ¥84.38 | 市场 ¥70–98（2026-12-13核查） | [详情](https://shukaplanet.com/products/codex-credits/?utm_source=github&utm_medium=readme&utm_campaign=shuka-price) |
| Cursor Pro | 官方 $20/月 | 暂无自营报价 | 市场 ¥90–120 档多为积分API形态（2026-12-13核查） | [详情](https://shukaplanet.com/products/cursor-pro/?utm_source=github&utm_medium=readme&utm_campaign=shuka-price) |
| Perplexity Pro | 官方 $20/月 | 暂无自营报价 | 主流零售约 ¥36–56（2026-12-13全网核查） | [详情](https://shukaplanet.com/products/perplexity-pro/?utm_source=github&utm_medium=readme&utm_campaign=shuka-price) |
| Midjourney | 官方 Basic $10/月、Standard $30/月 | 暂无自营报价 | Basic市场 ¥80–139，Standard ¥210–329（2026-12-13核查） | [详情](https://shukaplanet.com/products/midjourney/?utm_source=github&utm_medium=readme&utm_campaign=shuka-price) |
<!-- SNAPSHOT:END -->

快照由 GitHub Actions 每日从公开 API 自动刷新（`scripts/update-snapshot.js`）。实时数据与全部报价见[数卡星球比价站](https://shukaplanet.com/?utm_source=github&utm_medium=readme&utm_campaign=shuka-price)。

## 数据源与口径

运行时优先拉线上公开 API（10 分钟缓存），随比价站抓价自动更新，本包不用改代码：

- `https://shukaplanet.com/api/latest.json` — 产品清单、自营价、Plus 直充带质保样本（生成日见 `generated_at`）
- `https://shukaplanet.com/api/categories.json` — Claude/Gemini/Grok/Cursor 品类样本统计（抓取时见 `fetched_at`）

拉取失败时回退包内快照 `data/snapshot-*.json`，输出带 `data_mode:"snapshot"` 与过期警告。可用环境变量 `SHUKA_LATEST_URL` / `SHUKA_CATEGORIES_URL` 覆盖数据源。

口径说明：市场样本是抓价时点的商家标注价，库存/质保/交付以下单页为准，未逐项核实；对比只对「直充带质保」同档样本，低价成品号/共享号样本不可直接比，输出中已注明。

## 选购要点（简版）

- **先分清形态**：本人账号直充、成品号、共享号是三种完全不同的东西，价格不可直接比；低价样本多为成品号/共享号。
- **看质保与适用条件**：直充通常要求免费账号无有效订阅、无试用/异常低价开通记录，下单前逐项核对商品页。
- **别只看最低价**：同档样本看中位与区间，远低于中位的报价先核形态、质保与交付方式。
- **续费不能提前叠加**：Plus 等订阅一般须等会员到期掉档后再买，提前买不会顺延。
- **不承诺安全**：任何第三方渠道都存在平台风控风险，本工具不承诺账号绝对安全或永不封号。

## FAQ

**数据多久更新？** 比价站每日抓价，API 随站更新；本 README 快照每日自动刷新。每次返回都带核价日期，过期数据会标注。

**自营价为什么不是最低？** 自营价是数卡星球自家公开售价，仅为样本之一，不代表最低价；工具中立输出市场中位与区间，你可以自己判断。

**需要 API key 吗？** 远程端点与公开 API 均免 key、免费使用。

**支持哪些产品？** ChatGPT Plus / Go、Gemini Google AI Pro、Claude Pro、Grok Plus / Premium、Cursor Pro、Perplexity Pro、Midjourney、YouTube Premium、Codex 额度等，以 `list_products` 返回为准。

**价格能保证吗？** 不能。价格为来源页标注价，随时可能变化，库存/质保/交付以下单页为准。

## 数据 License 与引用

- **代码**：MIT（见 [LICENSE](LICENSE)）。
- **价格数据**（API 与 README 快照）：[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.zh-hans)，可自由使用与转载，须署名并回链。引用格式：

> 数据来源：数卡星球 shukaplanet.com（核价日 YYYY-MM-DD），CC BY 4.0。https://shukaplanet.com/?utm_source=github&utm_medium=readme&utm_campaign=shuka-price

## 相关链接

- 比价站：https://shukaplanet.com/?utm_source=github&utm_medium=readme&utm_campaign=shuka-price
- 开发者页（MCP 接入说明）：https://shukaplanet.com/developers/mcp/?utm_source=github&utm_medium=readme&utm_campaign=shuka-price
- MCP Registry：https://registry.modelcontextprotocol.io/v0.1/servers?search=com.shukaplanet/shuka-price
- Glama：https://glama.ai/mcp/connectors/com.shukaplanet/shuka-price

## 推广者联盟试点

数卡星球自营 ChatGPT Plus 本人账号直充 ¥128/月、质保 30 天。现招募推广者试点：零费用、零囤货，推广者专属优惠券买家券后 ¥123，推广每单佣金 ¥8，满 ¥20 每周结算；试点佣金总上限 ¥500，一人一券。个人卖家，开不出增值税发票；佣金以实际成交为准，不承诺收入。

申请：发邮件至 qiangengshen@gmail.com，写明你的渠道（社群/教程仓/网站等）。详情：https://shukaplanet.com/guide/promoter-alliance/
