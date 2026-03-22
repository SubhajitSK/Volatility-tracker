/* ============================================================
   Binance Volatility Scanner — App Logic
   ============================================================ */

const BASE = 'https://api.binance.com';

let allData    = [];
let filterMode = 'all';
let pageSize   = 10;
let sortKey    = 'volatility';
let sortDir    = -1;
let currentPage = 1;
let countdown  = 300;
let timer;

/* ---------- Filter ---------- */
function setFilter(mode, btn) {
  filterMode = mode;
  document.querySelectorAll('.pill-btn').forEach(b => {
    if (['ALL', 'GAINERS', 'LOSERS'].includes(b.textContent.trim())) {
      b.classList.remove('active');
    }
  });
  btn.classList.add('active');
  currentPage = 1;
  renderTable();
}

/* ---------- Page size ---------- */
function setPageSize(n, btn) {
  pageSize = n;
  ['pg10', 'pg25', 'pg50'].forEach(id => {
    document.getElementById(id).classList.remove('active');
  });
  btn.classList.add('active');
  currentPage = 1;
  renderTable();
}

/* ---------- Sort ---------- */
function setSort(key) {
  if (sortKey === key) sortDir *= -1;
  else { sortKey = key; sortDir = -1; }

  ['symbol', 'price', 'change5m', 'volatility'].forEach(k => {
    const el = document.getElementById('arr-' + k);
    if (!el) return;
    el.textContent = k === key ? (sortDir === -1 ? '↓' : '↑') : '↕';
    el.style.color = k === key ? '#a78bfa' : '#3a3a52';
  });

  currentPage = 1;
  renderTable();
}

/* ---------- Pagination nav ---------- */
function goToPage(p) {
  currentPage = p;
  renderTable();
  document.getElementById('table-wrap').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ---------- Helpers ---------- */
function fmtPrice(p) {
  if (p < 0.00001) return p.toFixed(8);
  if (p < 0.001)   return p.toFixed(6);
  if (p < 0.1)     return p.toFixed(5);
  if (p < 1)       return p.toFixed(4);
  if (p < 100)     return p.toFixed(3);
  return p.toFixed(2);
}

function volTag(vol, maxVol) {
  const r = vol / maxVol;
  if (r > 0.75) return `<span class="tag" style="background:rgba(255,77,106,0.15);color:#ff4d6a">HIGH</span>`;
  if (r > 0.4)  return `<span class="tag" style="background:rgba(255,184,48,0.12);color:#ffb830">MED</span>`;
  return               `<span class="tag" style="background:rgba(0,229,160,0.1);color:#00e5a0">LOW</span>`;
}

function loadingSpinner(message) {
  return `<tr><td colspan="4" class="text-center py-12" style="color:#52526e">
    <div style="display:flex;flex-direction:column;align-items:center;gap:10px">
      <div style="width:20px;height:20px;border:2px solid #3a3a52;border-top-color:#a78bfa;border-radius:50%;animation:spin 0.8s linear infinite"></div>
      <span>${message}</span>
    </div>
  </td></tr>`;
}

/* ---------- Render table ---------- */
function renderTable() {
  let data = [...allData];

  if (filterMode === 'up') data = data.filter(d => d.change5m >= 0);
  if (filterMode === 'dn') data = data.filter(d => d.change5m < 0);

  data.sort((a, b) => {
    const av = a[sortKey], bv = b[sortKey];
    if (typeof av === 'string') return sortDir * av.localeCompare(bv);
    return sortDir * (bv - av);
  });

  const totalItems = data.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  currentPage      = Math.min(currentPage, totalPages);

  const start    = (currentPage - 1) * pageSize;
  const pageData = data.slice(start, start + pageSize);

  if (!pageData.length) {
    document.getElementById('tbody').innerHTML =
      `<tr><td colspan="4" class="text-center py-10" style="color:#52526e">No pairs match this filter.</td></tr>`;
    renderPagination(0, 0, 0);
    return;
  }

  /* Use global max vol across all filtered data for consistent bar scaling */
  const maxVol = Math.max(...data.map(d => d.volatility), 0.001);

  document.getElementById('tbody').innerHTML = pageData.map((d, i) => {
    const globalRank = start + i + 1;
    const isUp       = d.change5m >= 0;
    const cc         = isUp ? '#00e5a0' : '#ff4d6a';
    const pct        = Math.round((d.volatility / maxVol) * 100);
    const bc         = d.volatility > maxVol * 0.75 ? '#ff4d6a'
                     : d.volatility > maxVol * 0.4  ? '#ffb830'
                     : '#00e5a0';

    return `
      <tr class="row-anim" style="animation-delay:${i * 20}ms">
        <td class="py-3 px-4">
          <div style="display:flex;align-items:center;gap:8px">
            <span style="color:#3a3a52;font-size:10px;min-width:22px;text-align:right">${String(globalRank).padStart(2, '0')}</span>
            <div>
              <span style="color:#e0e0f0;font-weight:500">${d.symbol}</span>
              <span style="color:#3a3a52">/USDT</span>
            </div>
          </div>
        </td>
        <td class="py-3 px-4 text-right" style="color:#9090b8">$${fmtPrice(d.price)}</td>
        <td class="py-3 px-4 text-right font-medium" style="color:${cc}">${isUp ? '+' : ''}${d.change5m.toFixed(3)}%</td>
        <td class="py-3 px-4">
          <div style="display:flex;align-items:center;justify-content:flex-end;gap:8px">
            ${volTag(d.volatility, maxVol)}
            <span style="color:#7070a0;min-width:44px;text-align:right">${d.volatility.toFixed(3)}%</span>
            <div class="vol-bar-track">
              <div class="vol-bar-fill" style="width:${pct}%;background:${bc}"></div>
            </div>
          </div>
        </td>
      </tr>`;
  }).join('');

  renderPagination(totalPages, totalItems, start);
}

/* ---------- Render pagination ---------- */
function renderPagination(totalPages, totalItems, start) {
  const el = document.getElementById('pagination');
  if (!el) return;

  if (totalPages <= 1) {
    el.innerHTML = totalItems > 0
      ? `<span class="pg-info">${totalItems} pairs</span>`
      : '';
    return;
  }

  const end  = Math.min(start + pageSize, totalItems);
  const info = `<span class="pg-info">Showing ${start + 1}–${end} of ${totalItems} pairs</span>`;

  const prev = `<button class="pg-btn ${currentPage === 1 ? 'pg-disabled' : ''}"
    onclick="goToPage(${currentPage - 1})" ${currentPage === 1 ? 'disabled' : ''}>← prev</button>`;

  const next = `<button class="pg-btn ${currentPage === totalPages ? 'pg-disabled' : ''}"
    onclick="goToPage(${currentPage + 1})" ${currentPage === totalPages ? 'disabled' : ''}>next →</button>`;

  /* Numbered buttons with ellipsis */
  const pages = [];
  for (let p = 1; p <= totalPages; p++) {
    const near = p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1;
    if (near) {
      pages.push(`<button class="pg-btn pg-num ${p === currentPage ? 'pg-current' : ''}"
        onclick="goToPage(${p})">${p}</button>`);
    } else if (pages[pages.length - 1] !== 'ellipsis') {
      pages.push('ellipsis');
    }
  }

  const nums = pages
    .map(p => p === 'ellipsis' ? `<span class="pg-ellipsis">…</span>` : p)
    .join('');

  el.innerHTML = `${info}<div class="pg-controls">${prev}${nums}${next}</div>`;
}

/* ---------- Fetch & process ---------- */
async function fetchData() {
  const dot = document.getElementById('dot');
  const st  = document.getElementById('status-text');
  const sc  = document.getElementById('scanner');

  dot.style.background = '#ffb830';
  st.textContent       = 'fetching...';
  st.style.color       = '#ffb830';
  sc.style.display     = 'block';

  document.getElementById('tbody').innerHTML = loadingSpinner('Scanning Binance markets...');
  document.getElementById('pagination').innerHTML = '';

  try {
    /* Step 1 — all 24h tickers, keep all USDT pairs with volume > $1M */
    const tickers = await fetch(`${BASE}/api/v3/ticker/24hr`).then(r => r.json());

    const usdtPairs = tickers
      .filter(t => t.symbol.endsWith('USDT') && parseFloat(t.quoteVolume) > 1_000_000)
      .sort((a, b) => Math.abs(parseFloat(b.priceChangePercent)) - Math.abs(parseFloat(a.priceChangePercent)));

    st.textContent = `fetching klines for ${usdtPairs.length} pairs...`;

    /* Step 2 — fetch 1m klines in batches of 10 */
    const BATCH   = 10;
    const results = [];

    for (let i = 0; i < usdtPairs.length; i += BATCH) {
      const batch = usdtPairs.slice(i, i + BATCH);

      const klinesArr = await Promise.all(
        batch.map(t =>
          fetch(`${BASE}/api/v3/klines?symbol=${t.symbol}&interval=1m&limit=6`)
            .then(r => r.json())
            .catch(() => null)
        )
      );

      klinesArr.forEach((klines, j) => {
        const t = batch[j];
        let volatility = 0, change5m = 0;

        if (klines && klines.length >= 2) {
          const closes   = klines.map(k => parseFloat(k[4]));
          const highs    = klines.map(k => parseFloat(k[2]));
          const lows     = klines.map(k => parseFloat(k[3]));
          const open5m   = closes[0];
          const close5m  = closes[closes.length - 1];

          change5m = open5m > 0 ? ((close5m - open5m) / open5m) * 100 : 0;
          const avgRange = klines.reduce((s, _, idx) => s + (highs[idx] - lows[idx]), 0) / klines.length;
          volatility = close5m > 0 ? (avgRange / close5m) * 100 : 0;
        }

        results.push({
          symbol:    t.symbol.replace('USDT', ''),
          price:     parseFloat(t.lastPrice),
          change24h: parseFloat(t.priceChangePercent),
          change5m,
          volatility,
          volume:    parseFloat(t.quoteVolume),
        });
      });

      st.textContent = `scanning ${Math.min(i + BATCH, usdtPairs.length)} / ${usdtPairs.length}`;
    }

    /* Step 3 — update state */
    allData     = results.filter(d => d.volatility > 0);
    currentPage = 1;

    const top = [...allData].sort((a, b) => b.change5m - a.change5m)[0];
    const bot = [...allData].sort((a, b) => a.change5m - b.change5m)[0];
    const avg = allData.reduce((s, d) => s + d.volatility, 0) / allData.length;

    document.getElementById('s-top').textContent     = top ? `+${top.change5m.toFixed(2)}%` : '—';
    document.getElementById('s-top-sym').textContent = top ? `${top.symbol}/USDT` : '—';
    document.getElementById('s-bot').textContent     = bot ? `${bot.change5m.toFixed(2)}%` : '—';
    document.getElementById('s-bot-sym').textContent = bot ? `${bot.symbol}/USDT` : '—';
    document.getElementById('s-avg').textContent     = avg ? `${avg.toFixed(3)}%` : '—';
    document.getElementById('s-cnt').textContent     = allData.length;
    document.getElementById('last-updated').textContent = 'Updated ' + new Date().toLocaleTimeString();

    dot.style.background = '#00e5a0';
    st.textContent       = 'live';
    st.style.color       = '#00e5a0';
    sc.style.display     = 'none';

    renderTable();
    resetCountdown();

  } catch (e) {
    dot.style.background = '#ff4d6a';
    st.textContent       = 'error';
    st.style.color       = '#ff4d6a';
    sc.style.display     = 'none';

    document.getElementById('tbody').innerHTML = `
      <tr><td colspan="4" class="text-center py-10" style="color:#ff4d6a">
        <div style="margin-bottom:8px">Failed to connect to Binance API</div>
        <div style="font-size:11px;color:#52526e">
          ${e.message}<br>Try using a VPN if Binance is blocked in your region.
        </div>
      </td></tr>`;
  }
}

/* ---------- Countdown ---------- */
function resetCountdown() {
  clearInterval(timer);
  countdown = 300;

  timer = setInterval(() => {
    countdown--;
    const m = Math.floor(countdown / 60);
    const s = String(countdown % 60).padStart(2, '0');
    document.getElementById('next-refresh').textContent = `refreshes in ${m}:${s}`;
    document.getElementById('prog').style.width = Math.round((countdown / 300) * 100) + '%';
    if (countdown <= 0) fetchData();
  }, 1000);
}

/* ---------- Init ---------- */
fetchData();