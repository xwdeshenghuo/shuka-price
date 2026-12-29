import json
import statistics
import urllib.request
from collections.abc import Generator
from typing import Any

from dify_plugin import Tool
from dify_plugin.entities.tool import ToolInvokeMessage

FEED_URL = "https://shukaplanet.com/api/prices.json?utm_source=dify"


class QueryPricesTool(Tool):
    def _invoke(self, tool_parameters: dict[str, Any]) -> Generator[ToolInvokeMessage, None, None]:
        max_price = tool_parameters.get("max_price")
        mode = (tool_parameters.get("mode") or "").strip()
        try:
            limit = int(tool_parameters.get("limit") or 10)
        except (TypeError, ValueError):
            limit = 10
        limit = max(1, min(limit, 50))

        request = urllib.request.Request(FEED_URL, headers={"User-Agent": "shuka-price-dify/0.1.0"})
        try:
            with urllib.request.urlopen(request, timeout=20) as response:
                payload = json.loads(response.read().decode("utf-8"))
        except Exception as exc:
            yield self.create_text_message(f"Price feed request failed: {exc}")
            return

        items = payload.get("items") or []
        filtered = []
        for item in items:
            price = item.get("price")
            if not isinstance(price, (int, float)):
                continue
            if max_price is not None and price > float(max_price):
                continue
            if mode and mode not in f"{item.get('mode', '')} {item.get('delivery', '')} {item.get('variant', '')}":
                continue
            filtered.append(item)
        filtered.sort(key=lambda item: item["price"])

        prices = [item["price"] for item in filtered]
        summary = {
            "source": "https://shukaplanet.com",
            "operator_disclosure": "Operated by Shuka Planet (数卡星球), which also sells subscriptions; its own listing is included in the feed and marked in evidence.",
            "fetched_at": (payload.get("meta") or {}).get("fetched_at"),
            "total_listings": len(items),
            "matched_listings": len(filtered),
            "median_price_cny": statistics.median(prices) if prices else None,
            "listings": [
                {
                    "shop": item.get("shop"),
                    "title": item.get("title"),
                    "price_cny": item.get("price"),
                    "variant": item.get("variant"),
                    "delivery": item.get("delivery"),
                    "warranty": item.get("warranty"),
                    "stock": item.get("stock"),
                    "url": item.get("url"),
                    "evidence": item.get("evidence"),
                }
                for item in filtered[:limit]
            ],
            "note": "Public listing prices recorded by the operator; confirm price, stock and warranty on the listing page before purchase.",
        }
        yield self.create_json_message(summary)
        if filtered:
            lines = [
                f"Matched {len(filtered)} of {len(items)} public listings; median CNY {summary['median_price_cny']}.",
            ]
            for item in filtered[:limit]:
                lines.append(
                    f"- CNY {item['price']} | {item.get('shop')} | {item.get('delivery')} | warranty {item.get('warranty')} | {item.get('url')}"
                )
            yield self.create_text_message("\n".join(lines))
        else:
            yield self.create_text_message("No public listings matched the given filters.")
