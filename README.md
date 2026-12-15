# Pixel Currency

A Python dashboard for converting currencies and browsing daily exchange rates from the [open currency feed](https://github.com/fawazahmed0/exchange-api), including supported cryptocurrencies and metals.

From the project folder, run:

```powershell
python app.py
```

The app opens at [http://127.0.0.1:8000](http://127.0.0.1:8000). Press **Ctrl+C** in the terminal to stop it. Use `--port 8001` if port 8000 is already occupied or `--no-browser` to skip opening a tab automatically.

Python 3 and an internet connection are required. There are no packages to install or API keys to configure.

The Python server fetches and caches the daily USD snapshot. The browser calculates any supported currency pair by dividing the two USD rates. Use the **Base** selector above the rates table to change its reference currency independently of the converter.
