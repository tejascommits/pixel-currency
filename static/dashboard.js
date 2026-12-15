const byId = id => document.getElementById(id);
const amount = byId("amount");
const from = byId("from");
const to = byId("to");
const base = byId("base");
const search = byId("search");
const swap = byId("swap");
const retry = byId("retry");
const names = new Intl.DisplayNames(["en"], { type: "currency" });
const numbers = new Intl.NumberFormat("en", { maximumFractionDigits: 6 });
const smallNumbers = new Intl.NumberFormat("en", { maximumSignificantDigits: 5 });
const totals = new Intl.NumberFormat("en", {
  minimumFractionDigits: 2, maximumFractionDigits: 2
});
const popular = [["EUR", "€"], ["GBP", "£"], ["INR", "₹"], ["JPY", "¥"]];
let rates = {};
let currencies = [];

function formatRate(value) {
  return value !== 0 && Math.abs(value) < 0.0001
    ? smallNumbers.format(value) : numbers.format(value);
}

function renderConversion() {
  const input = amount.valueAsNumber;
  const rate = rates[to.value] / rates[from.value];
  const result = input * rate;
  byId("unit-rate").textContent = `1 ${from.value} = ${formatRate(rate)} ${to.value}`;
  byId("conversion-input").textContent = "Converted amount";
  byId("conversion-result").textContent = "—";
  if (amount.value === "" && !amount.validity.badInput) return;
  if (!Number.isFinite(result) || input < 0) {
    byId("conversion-input").textContent = "Enter a valid, non-negative amount.";
    return;
  }
  byId("conversion-input").textContent = `${numbers.format(input)} ${from.value} equals`;
  const formatted = result > 0 && result < 0.01 ? formatRate(result) : totals.format(result);
  byId("conversion-result").textContent = `${formatted} ${to.value}`;
}

function renderPopular() {
  byId("popular-base").textContent = `Per 1 ${base.value}`;
  const cards = popular.filter(([code]) => code in rates).map(([code, symbol]) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "rate-card panel";
    card.innerHTML = '<span class="currency-icon" aria-hidden="true"></span>'
      + '<span><span class="currency-code"></span><span class="currency-name"></span></span>'
      + '<span class="card-rate"></span>';
    const [icon, details, value] = card.children;
    icon.textContent = symbol;
    details.children[0].textContent = code;
    details.children[1].textContent = names.of(code);
    value.textContent = formatRate(rates[code] / rates[base.value]);
    card.addEventListener("click", () => {
      from.value = base.value;
      to.value = code;
      renderConversion();
      amount.focus();
    });
    return card;
  });
  byId("popular").replaceChildren(...cards);
}

function tableMessage(message) {
  const row = document.createElement("tr");
  const cell = row.insertCell();
  cell.colSpan = 3;
  cell.textContent = message;
  byId("rate-rows").replaceChildren(row);
}

function renderTable() {
  const query = search.value.trim().toLowerCase();
  const matches = currencies.filter(({ code, name }) =>
    code.toLowerCase().includes(query) || name.toLowerCase().includes(query));
  byId("rates-summary").textContent = query
    ? `${matches.length} of ${currencies.length} rates`
    : `${currencies.length} rates · Per 1 ${base.value}`;
  byId("rate-heading").textContent = `Rate per 1 ${base.value}`;
  if (!matches.length) {
    tableMessage("No currencies match your search.");
    return;
  }
  const rows = matches.map(({ code, name }) => {
    const row = document.createElement("tr");
    for (const value of [name, code, formatRate(rates[code] / rates[base.value])]) {
      row.insertCell().textContent = value;
    }
    return row;
  });
  byId("rate-rows").replaceChildren(...rows);
}

async function loadRates() {
  retry.hidden = true;
  byId("updated").textContent = "Fetching latest rates…";
  try {
    const response = await fetch("/api/rates");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    rates = data.rates;
    currencies = Object.keys(rates).sort().map(code => ({
      code, name: /^[A-Z]{3}$/.test(code) ? names.of(code) : code
    }));
    for (const select of [from, to, base]) {
      select.replaceChildren(...currencies.map(({ code, name }) =>
        new Option(select === base || code === name ? code : `${code} · ${name}`, code)));
      select.disabled = false;
    }
    from.value = base.value = "USD";
    to.value = "INR" in rates ? "INR" : currencies[0].code;
    swap.disabled = search.disabled = false;
    const updated = new Intl.DateTimeFormat("en", {
      dateStyle: "medium", timeZone: "UTC"
    }).format(new Date(data.updated));
    byId("updated").textContent = `${data.stale ? "Cached rates for" : "Rates for"} ${updated}`;
    byId("feed").classList.toggle("degraded", data.stale);
    byId("feed-label").textContent = data.stale ? "Cached exchange rates" : "Daily exchange rates";
    renderConversion();
    renderPopular();
    renderTable();
  } catch {
    byId("updated").textContent = "Rates unavailable";
    byId("feed").classList.add("degraded");
    byId("feed-label").textContent = "Rates unavailable";
    byId("rates-summary").textContent = "Waiting for exchange rates";
    byId("conversion-input").textContent = "Could not load exchange rates. Try again in a minute.";
    tableMessage("Exchange rates are temporarily unavailable.");
    retry.hidden = false;
  }
}

amount.addEventListener("input", () => {
  if (currencies.length) renderConversion();
});
from.addEventListener("change", renderConversion);
to.addEventListener("change", renderConversion);
swap.addEventListener("click", () => {
  [from.value, to.value] = [to.value, from.value];
  renderConversion();
});
base.addEventListener("change", () => {
  renderPopular();
  renderTable();
});
search.addEventListener("input", renderTable);
retry.addEventListener("click", loadRates);
loadRates();

function drawGlobe() {
  const canvas = byId("globe");
  const { width, height } = canvas.getBoundingClientRect();
  const density = window.devicePixelRatio || 1;
  canvas.width = width * density;
  canvas.height = height * density;
  const ctx = canvas.getContext("2d");
  const radius = Math.min(width * 0.32, height * 0.38);
  ctx.scale(density, density);
  ctx.translate(width * 0.57, height * 0.49);

  function project(latitude, longitude) {
    const x = Math.cos(latitude) * Math.sin(longitude);
    const y = Math.sin(latitude);
    const z = Math.cos(latitude) * Math.cos(longitude);
    const tilt = -0.28;
    return [
      radius * (x * Math.cos(tilt) - y * Math.sin(tilt)),
      -radius * (x * Math.sin(tilt) + y * Math.cos(tilt)), z
    ];
  }

  function gridLine(point) {
    ctx.beginPath();
    let visible = false;
    for (let i = 0; i <= 120; i++) {
      const [x, y, z] = point(i / 120);
      if (z >= 0) {
        if (visible) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      visible = z >= 0;
    }
    ctx.stroke();
  }

  ctx.strokeStyle = "#7845b465";
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, 2 * Math.PI);
  ctx.stroke();
  for (let i = -4; i <= 4; i++) {
    gridLine(t => project(i * Math.PI / 12, (2 * t - 1) * Math.PI));
    gridLine(t => project((t - 0.5) * Math.PI, i * Math.PI / 9));
  }

  ctx.setLineDash([3, 6]);
  ctx.strokeStyle = "#7845b48c";
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.55, radius * 0.48, -0.42, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.setLineDash([]);

  const markers = [["$", -1.05, 0.13], ["€", 0.68, -0.74], ["₹", 1.12, 0.44], ["¥", -0.52, 0.83]];
  ctx.font = "650 17px system-ui";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const [symbol, x, y] of markers) {
    ctx.beginPath();
    ctx.arc(radius * x, radius * y, 17, 0, 2 * Math.PI);
    ctx.fillStyle = "#f1e7fc";
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#603098";
    ctx.fillText(symbol, radius * x, radius * y);
  }
}

new ResizeObserver(drawGlobe).observe(byId("globe"));
