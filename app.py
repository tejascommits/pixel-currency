"""Serve the currency dashboard and cache the provider's daily rate snapshot."""

import argparse
from datetime import date
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from threading import Lock, Timer
from time import time
from urllib.parse import urlsplit
from urllib.request import urlopen
import webbrowser


SITE = Path(__file__).with_name("static")
PROVIDER = "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json"


class RateCache:
    def __init__(self):
        self.lock = Lock()
        self.snapshot = None
        self.retry_at = 0

    def get_rates(self):
        with self.lock:
            now = time()
            if now >= self.retry_at:
                try:
                    with urlopen(PROVIDER, timeout=8) as response:
                        data = json.load(response)
                    rates = {code.upper(): rate for code, rate in data["usd"].items()
                             if isinstance(rate, (int, float)) and rate > 0}
                    if rates.get("USD") != 1:
                        raise ValueError("Invalid rate snapshot")
                    self.snapshot = {
                        "rates": rates,
                        "updated": date.fromisoformat(data["date"]).isoformat(),
                        "stale": False,
                    }
                    self.retry_at = now + 3600
                except (OSError, ValueError, KeyError, AttributeError, TypeError):
                    self.retry_at = now + 60
                    if self.snapshot is not None:
                        self.snapshot = {**self.snapshot, "stale": True}
            return self.snapshot


class DashboardHandler(SimpleHTTPRequestHandler):
    cache = RateCache()

    def do_GET(self):
        if urlsplit(self.path).path != "/api/rates":
            return super().do_GET()

        snapshot = self.cache.get_rates()
        body = snapshot or {
            "error": "The rate provider is unavailable. Try again in a minute."
        }
        payload = json.dumps(body).encode("utf-8")
        self.send_response(200 if snapshot else 503)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(payload)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()
    handler = partial(DashboardHandler, directory=str(SITE))
    try:
        server = ThreadingHTTPServer(("127.0.0.1", args.port), handler)
    except OSError as exc:
        parser.exit(1, f"Could not start the dashboard. {exc}\n")

    with server:
        address = f"http://127.0.0.1:{server.server_port}/"
        print(f"Pixel Currency is running at {address}", flush=True)
        if not args.no_browser:
            launcher = Timer(0.4, webbrowser.open, args=(address,))
            launcher.daemon = True
            launcher.start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("\nPixel Currency stopped.")


if __name__ == "__main__":
    main()
