from dify_plugin import ToolProvider


class ShukaPriceProvider(ToolProvider):
    def validate_credentials(self, credentials: dict) -> None:
        # No credentials are required; the price feed is public.
        return None
