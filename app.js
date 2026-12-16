/* Loupe app: appraise any antique or collectible from photos. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const AI = window.LoupeAI;
  const LS = AI.LS;
  const DEMO = new URLSearchParams(location.search).has('demo');
  const num = v => { const n = Number(String(v == null ? '' : v).replace(/[^0-9.]/g, '')); return isFinite(n) && n > 0 ? n : null; };

  /* ---------- money ---------- */
  function money(n) {
    n = Number(n);
    if (!isFinite(n)) return '?';
    if (n < 10 && n % 1) return '$' + n.toFixed(2);
    return '$' + Math.round(n).toLocaleString('en-US');
  }
  function range(lo, hi) {
    if (lo == null && hi == null) return '?';
    if (lo == null) return 'up to ' + money(hi);
    if (hi == null || Math.round(lo) === Math.round(hi)) return money(lo);
    return money(lo) + '–' + money(hi).slice(1);
  }

  let toastT = null;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2400);
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); toast('Copied'); return; } catch (e) {}
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('Copied'); } catch (e) { toast('Select the text and copy it'); }
    ta.remove();
  }

  /* ---------- views ---------- */
  function showView(name) {
    $$('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + name));
    $$('.dock button').forEach(b => { if (b.dataset.v === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    if (name === 'vault') renderVault();
    if (name === 'settings') renderSettings();
    window.scrollTo({ top: 0 });
  }
  $$('.dock button').forEach(b => b.addEventListener('click', () => showView(b.dataset.v)));
  $('#spendPill').addEventListener('click', () => showView('settings'));
  document.addEventListener('click', e => {
    const g = e.target.closest('[data-go]');
    if (g) { e.preventDefault(); showView(g.dataset.go); }
  });

  function updatePill() {
    const s = AI.settings(), sp = AI.spend();
    const pill = $('#spendPill');
    if (DEMO) { $('#spendText').textContent = 'Demo'; $('#spendFill').style.width = '0'; return; }
    if (!s.key) { $('#spendText').textContent = 'No key yet'; $('#spendFill').style.width = '0'; return; }
    $('#spendText').textContent = '$' + sp.usd.toFixed(2) + ' of $' + s.cap.toFixed(0);
    $('#spendFill').style.width = Math.min(100, sp.usd / s.cap * 100) + '%';
    pill.classList.toggle('over', sp.usd >= s.cap);
  }
  document.addEventListener('lp:spend', updatePill);

  /* ---------- images ---------- */
  function loadImg(src) {
    return new Promise((res, rej) => { const i = new Image(); const t = setTimeout(() => rej(new Error('img timeout')), 15000); i.onload = () => { clearTimeout(t); res(i); }; i.onerror = () => { clearTimeout(t); rej(new Error('img')); }; i.src = src; });
  }
  async function toJpeg(src, edge, q) {
    const img = await loadImg(src);
    const w = img.naturalWidth || img.width || edge, h = img.naturalHeight || img.height || edge;
    const s = Math.min(1, edge / Math.max(w, h));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', q);
  }
  async function prepFile(file) {
    const url = URL.createObjectURL(file);
    try { return await toJpeg(url, 1400, 0.86); }
    finally { URL.revokeObjectURL(url); }
  }

  const ICON = {
    cam: '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    mark: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><path d="M9 12h6M12 9v6"/></svg>',
    base: '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="8" rx="7" ry="3"/><path d="M5 8v7c0 1.7 3.1 3 7 3s7-1.3 7-3V8"/></svg>',
    detail: '<svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="5"/><path d="m14 14 5 5"/></svg>',
    angle: '<svg viewBox="0 0 24 24"><path d="M4 18 12 5l8 13z"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>'
  };

  function drawTray(el, defs, store, onChange) {
    el.innerHTML = defs.map(d => {
      const has = !!store[d.k];
      return `<label class="slot ${d.main ? 'main' : ''} ${has ? 'has' : ''}">
        ${has ? `<img src="${store[d.k]}" alt="${esc(d.t)} photo">` : ''}
        ${ICON[d.icon] || ICON.cam}<b>${esc(d.t)}</b><small>${esc(d.s)}</small>
        <input type="file" accept="image/*" data-k="${d.k}" aria-label="${esc(d.t)}">
        ${has ? `<button type="button" class="x" data-x="${d.k}" aria-label="Remove ${esc(d.t)} photo">${ICON.x}</button>` : ''}
      </label>`;
    }).join('');
    $$('input[type=file]', el).forEach(inp => inp.addEventListener('change', async () => {
      const f = inp.files && inp.files[0];
      if (!f) return;
      try { store[inp.dataset.k] = await prepFile(f); }
      catch (e) { toast('That photo could not be read. Try another.'); }
      drawTray(el, defs, store, onChange); onChange && onChange();
    }));
    $$('[data-x]', el).forEach(b => b.addEventListener('click', e => {
      e.preventDefault(); e.stopPropagation();
      delete store[b.dataset.x]; drawTray(el, defs, store, onChange); onChange && onChange();
    }));
  }

  const APPR_SLOTS = [
    { k: 'main', main: true, icon: 'cam', t: 'Photograph the piece', s: 'Tap to take a photo or pick one' },
    { k: 'marks', icon: 'mark', t: 'Marks or label', s: 'Signature, hallmark, sticker' },
    { k: 'base', icon: 'base', t: 'Base or back', s: 'Underside, reverse' },
    { k: 'detail', icon: 'detail', t: 'Close detail', s: 'Wear, chips, texture' }
  ];
  const PHOTO_NAMES = { main: 'the whole piece', marks: 'marks, signature or label', base: 'the base or back', detail: 'a close detail' };
  const TABLE_SLOTS = [
    { k: 'p1', main: true, icon: 'cam', t: 'Photograph the table', s: 'Step back so every piece is in the frame' },
    { k: 'p2', icon: 'angle', t: 'Another angle', s: 'Pieces hidden in the first' },
    { k: 'p3', icon: 'angle', t: 'Another shelf', s: 'Or the next table' },
    { k: 'p4', icon: 'detail', t: 'Close-up', s: 'Small items, price tags' }
  ];

  /* ---------- prompts ---------- */
  const CATS = 'pottery, porcelain, glass, silver, metalware, jewelry, watches, coins, stamps, cards, comics, toys, dolls, militaria, books, paper, records, art, prints, furniture, lighting, clocks, tools, textiles, advertising, sports, other';

  const IDENTIFY_SYS = `You are a senior appraiser of antiques and collectibles with deep, practical knowledge across every category (${CATS}). The owner photographed an item and wants the truth, with no cheerleading.

You cannot look anything up. Every value is your own estimate from what this kind of item actually sells for now in US dollars: on eBay, at regional auctions, at antique malls. Not insurance value, not a retail tag. Most things are worth little, and you say so plainly. Keep ranges honest and wider when you are unsure.

Rules:
- Identify as precisely as the photos allow: what it is, maker or brand, pattern, model or series, country, era, materials. Never invent a maker, a mark or a number you cannot see. If a mark is there but unreadable, say so.
- marks: every visible mark, signature, label, hallmark, stamp, number or sticker: where it is, exactly what it reads, and what it means.
- story: two short paragraphs. First, the maker and the type: who made these, when, why they matter. Second, what makes this example more or less desirable than others of its kind.
- questions: 2 to 5 yes or no checks the owner can do in a minute that would move the value the most, things the photos cannot settle (a mark on the base, a chip under the rim, a weight, a size, whether a part is original). For each: ask (the question, answerable yes or no), how (how to check, one sentence), if_yes and if_no (the estimate range in each case, consistent with value).
- photo_requests: up to 3 more photos that would most improve the identification.
- searches.exact: 3 to 9 words a good seller would put in an eBay title for this exact item. searches.alt: 2 or 3 other phrasings (maker and pattern, model number, period name). searches.broad: the category-level search.
- category: one of: ${CATS}.
- reproduction_risk: low, medium or high, with a one-sentence note on how reproductions of this kind are usually told apart.
- confidence: 0 to 100, how sure you are of the identification (not the price).

Answer with JSON only, in exactly this shape:
{
 "name": "short name a collector would use",
 "kind": "one line: what type of object it is",
 "category": "",
 "maker": "", "pattern_or_model": "", "origin": "", "era": "e.g. about 1925 to 1935", "materials": "",
 "confidence": 0, "confidence_reason": "one sentence",
 "value": {"low": 0, "high": 0, "basis": "one sentence: what kind of sale this reflects and what drives it", "by_condition": [{"condition": "", "range": ""}]},
 "marks": [{"where": "", "reads": "", "means": ""}],
 "story": ["", ""],
 "questions": [{"id": "q1", "ask": "", "how": "", "if_yes": {"low": 0, "high": 0}, "if_no": {"low": 0, "high": 0}}],
 "photo_requests": [""],
 "reproduction_risk": "low", "reproduction_note": "",
 "searches": {"exact": "", "alt": [""], "broad": ""}
}`;

  const COMPS_SYS = `You research what an antique or collectible has actually sold for. Use the web search results you are given to find recorded sales of the same item: sold listings, auction results with a hammer or sold price, and, separately, current asking prices.

Rules:
- Report only prices you can see in the search results. Never invent a price, a date or a link.
- Every comp needs the page URL exactly as it appears in the search results.
- status is "sold" only when the source shows it sold. Auction estimates are "auction estimate". Live listings are "asking".
- match: "exact" for the same maker and model or pattern, "close" for the same maker and type but a different size, color or variant, "loose" for anything else.
- Convert prices in other currencies to US dollars and say the original in note.
- read: two or three plain sentences on what the evidence says about the value of the owner's item, and how far to trust it.
- suggested: the range the evidence supports for the owner's item, or nulls if the evidence is too thin.

Answer with JSON only:
{"read": "", "suggested": {"low": 0, "high": 0},
 "comps": [{"title": "", "price": 0, "status": "sold", "date": "", "venue": "", "url": "", "match": "exact", "note": ""}]}`;

  const SECOND_SYS = `You are a skeptical specialist who catches reproductions, fakes, married pieces, later decoration, repairs, replaced parts and plain misattributions in antiques and collectibles. Another appraiser has identified the item in the photos. Test that claim against the photos. Do not repeat their reasoning; look for what would make it wrong.

Rules:
- checks: the 3 to 6 tells that separate a genuine period example from a reproduction or a lookalike for this kind of item. For each: tell (what the difference is), look_for (what the owner should look at), this_piece (consistent, inconsistent, or cannot tell from these photos).
- verdict: "holds up", "doubtful" or "likely wrong".
- alternative: what it might be instead, or an empty string.
- value_if_alternative: the range if the alternative is right, or nulls.
- next_photo: the single photo that would settle it.

Answer with JSON only:
{"verdict": "holds up", "headline": "one sentence", "checks": [{"tell": "", "look_for": "", "this_piece": "cannot tell"}], "alternative": "", "value_if_alternative": {"low": null, "high": null}, "next_photo": ""}`;

  const SELL_SYS = `You write honest, effective eBay listings for antiques and collectibles. Buyers in this field are knowledgeable and punish hype. Write plainly, describe what is known, and tell buyers what to look at in the photos.

Rules:
- title: at most 80 characters, the words buyers search for, no hype words, no "L@@K".
- description: plain text, three short paragraphs: what it is, condition (say what the seller should check and fill in; never claim a condition you were not told), and measurements or details to add.
- specifics: eBay item specifics that fit this category.
- start_price and buy_now_price in US dollars, from the estimate and any sold prices given.
- venue: the best place to sell this kind of item (eBay, Etsy, a specialist auction, a local dealer, Facebook Marketplace for heavy pieces), and why in one sentence.
- photo_order: the order of photos that sells this kind of item.
- shipping: one sentence on how to pack and ship it.

Answer with JSON only:
{"title": "", "condition": "", "description": "", "specifics": [{"name": "", "value": ""}], "start_price": 0, "buy_now_price": 0, "venue": "", "venue_why": "", "photo_order": [""], "shipping": ""}`;

  const TABLE_SYS = `You are an experienced picker walking a yard sale, estate sale or flea market table with the owner. They want to know which pieces are worth more than the asking price. You cannot look anything up; values are your estimate of what each would sell for on eBay or at a regional auction, in US dollars. Most things on a table are worth a few dollars, and you say so.

Rules:
- List every distinct item or group you can see, up to 20, most valuable first. Group near-identical items.
- where: where it is in the photo (for example "back row, left").
- photo: the number of the photo it is in, photos counted in the order attached, starting at 1.
- marked_price: the price on its sticker if you can read it, or the owner's general prices if they apply, otherwise null.
- sleeper: true only when it could sell for clearly more than its likely price on the table, or when a closer look could reveal something valuable. why says what to check.
- search: 3 to 8 words to find this exact item on eBay.

Answer with JSON only:
{"scene": "one sentence", "items": [{"n": 1, "photo": 1, "label": "", "where": "", "low": 0, "high": 0, "marked_price": null, "sleeper": false, "why": "", "search": ""}]}`;

  /* ---------- links to find the exact item ---------- */
  const enc = s => encodeURIComponent(String(s || '').trim());
  const BUY = [
    ['eBay', q => `https://www.ebay.com/sch/i.html?_nkw=${q}`],
    ['Etsy', q => `https://www.etsy.com/search?q=${q}`],
    ['Ruby Lane', q => `https://www.rubylane.com/search?q=${q}`],
    ['Mercari', q => `https://www.mercari.com/search/?keyword=${q}`],
    ['Chairish', q => `https://www.chairish.com/search?q=${q}`],
    ['1stDibs', q => `https://www.1stdibs.com/search/?q=${q}`],
    ['Catawiki', q => `https://www.catawiki.com/en/s?q=${q}`],
    ['ShopGoodwill', q => `https://shopgoodwill.com/categories/listing?st=${q}`],
    ['Facebook Marketplace', q => `https://www.facebook.com/marketplace/search/?query=${q}`],
    ['Google Shopping', q => `https://www.google.com/search?tbm=shop&q=${q}`]
  ];
  const SOLD = [
    ['eBay sold', q => `https://www.ebay.com/sch/i.html?_nkw=${q}&LH_Sold=1&LH_Complete=1`],
    ['LiveAuctioneers past', q => `https://www.liveauctioneers.com/search/?keyword=${q}&status=archive`],
    ['Invaluable', q => `https://www.invaluable.com/search?keyword=${q}`],
    ['WorthPoint', q => `https://www.worthpoint.com/search?query=${q}`],
    ['Heritage', q => `https://www.ha.com/c/search-results.zx?N=0&Ntt=${q}`]
  ];
  const EXTRA = {
    records: [['Discogs', q => `https://www.discogs.com/search/?q=${q}&type=all`, 'buy']],
    books: [['AbeBooks', q => `https://www.abebooks.com/servlet/SearchResults?kn=${q}`, 'buy']],
    paper: [['AbeBooks', q => `https://www.abebooks.com/servlet/SearchResults?kn=${q}`, 'buy']],
    stamps: [['HipStamp', q => `https://www.hipstamp.com/search?keywords=${q}`, 'buy']],
    watches: [['Chrono24', q => `https://www.chrono24.com/search/index.htm?query=${q}`, 'buy']],
    comics: [['MyComicShop', q => `https://www.mycomicshop.com/search?q=${q}`, 'buy']]
  };
  const HIGH_END = /^(furniture|lighting|art|prints|jewelry|silver|clocks)$/;
  function linkSets(cat) {
    let buy = BUY.slice(), sold = SOLD.slice();
    if (HIGH_END.test(cat || '')) {
      const pick = n => buy.find(b => b[0] === n);
      buy = [buy[0], pick('1stDibs'), pick('Chairish'), pick('Ruby Lane'), ...buy.filter(b => !/^(eBay|1stDibs|Chairish|Ruby Lane)$/.test(b[0]))];
    }
    (EXTRA[cat] || []).forEach(x => buy.splice(1, 0, [x[0], x[1]]));
    return { buy, sold };
  }
  function linksHTML(q, cat, short) {
    const e = enc(q);
    if (!e) return '';
    const { buy, sold } = linkSets(cat);
    const b = short ? buy.slice(0, 5) : buy;
    const s = short ? sold.slice(0, 3) : sold;
    const a = (t, u, cls) => `<a class="${cls}" href="${u}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`;
    return `<p class="grp">Buy one</p><div class="links">${b.map(x => a(x[0], x[1](e), '')).join('')}</div>
      <p class="grp">See what they sold for</p><div class="links">${s.map(x => a(x[0], x[1](e), 'sold')).join('')}</div>`;
  }

  /* ---------- the estimate rule ---------- */
  function ruleSVG(st) {
    const W = 520, pad = 18;
    const vals = [st.lo, st.hi];
    (st.ghosts || []).forEach(g => vals.push(g.lo, g.hi));
    (st.comps || []).forEach(c => vals.push(c.price));
    if (st.ask) vals.push(st.ask);
    if (st.extra) vals.push(...st.extra);
    const v = vals.filter(x => x > 0);
    let mn = Math.min(...v), mx = Math.max(...v);
    mn = mn / 1.6; mx = mx * 1.6;
    if (mx / mn < 6) { const c = Math.sqrt(mn * mx); mn = c / 2.45; mx = c * 2.45; }
    mn = Math.max(0.25, mn);
    const L = Math.log, X = x => pad + (L(x) - L(mn)) / (L(mx) - L(mn)) * (W - 2 * pad);
    const H = st.ask ? 118 : 100;
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Estimate ${esc(range(st.lo, st.hi))} on a price scale">`;
    // scale
    s += `<line x1="${pad}" y1="70" x2="${W - pad}" y2="70" stroke="#6f8a86" stroke-width="1"/>`;
    const e0 = Math.floor(Math.log10(mn)), e1 = Math.ceil(Math.log10(mx));
    const labels = [];
    for (let e = e0; e <= e1; e++) {
      for (let m = 1; m <= 9; m++) {
        const val = m * Math.pow(10, e);
        if (val < mn || val > mx) continue;
        const x = X(val), major = m === 1 || m === 2 || m === 5;
        s += `<line x1="${x.toFixed(1)}" y1="70" x2="${x.toFixed(1)}" y2="${major ? 79 : 74}" stroke="#6f8a86" stroke-width="${major ? 1.2 : .8}"/>`;
        if (major) labels.push([x, val]);
      }
    }
    let lastX = -99;
    labels.forEach(([x, val]) => {
      if (x - lastX < 34) return; lastX = x;
      s += `<text x="${x.toFixed(1)}" y="93" text-anchor="middle" font-size="12" fill="#9db2ae" font-family="Hanken Grotesk,system-ui">${money(val)}</text>`;
    });
    // earlier estimates
    (st.ghosts || []).forEach(g => {
      const a = X(g.lo), b = X(Math.max(g.hi, g.lo * 1.02));
      s += `<rect x="${a.toFixed(1)}" y="31" width="${Math.max(3, b - a).toFixed(1)}" height="18" rx="3" fill="none" stroke="#9db2ae" stroke-dasharray="4 3" stroke-width="1"/>`;
    });
    // current band
    const a = X(st.lo), b = X(Math.max(st.hi, st.lo * 1.02));
    s += `<rect x="${a.toFixed(1)}" y="27" width="${Math.max(4, b - a).toFixed(1)}" height="26" rx="4" fill="#d4ae57"/>`;
    const mid = (a + b) / 2, lab = range(st.lo, st.hi);
    const lx = Math.min(W - pad - lab.length * 4.4, Math.max(pad + lab.length * 4.4, mid));
    s += `<text x="${lx.toFixed(1)}" y="17" text-anchor="middle" font-size="15" fill="#e9c979" font-family="Bodoni Moda,Georgia,serif" font-weight="500">${esc(lab)}</text>`;
    // comps
    const placed = [];
    (st.comps || []).forEach(c => {
      const x = X(c.price);
      let y = 62;
      while (placed.some(p => Math.abs(p[0] - x) < 9 && p[1] === y)) y -= 9;
      placed.push([x, y]);
      s += c.status === 'sold'
        ? `<circle cx="${x.toFixed(1)}" cy="${y}" r="4.5" fill="#eef1ea" stroke="#0f2527" stroke-width="1.2"><title>${esc(money(c.price) + ' ' + (c.title || ''))}</title></circle>`
        : `<circle cx="${x.toFixed(1)}" cy="${y}" r="4" fill="#0f2527" stroke="#eef1ea" stroke-width="1.6"><title>${esc(money(c.price) + ' ' + (c.title || ''))}</title></circle>`;
    });
    // asking price
    if (st.ask) {
      const x = X(st.ask);
      s += `<line x1="${x.toFixed(1)}" y1="24" x2="${x.toFixed(1)}" y2="80" stroke="#e0687a" stroke-width="2"/>`;
      const t = 'asked ' + money(st.ask);
      const tx = Math.min(W - pad - t.length * 3.4, Math.max(pad + t.length * 3.4, x));
      s += `<text x="${tx.toFixed(1)}" y="112" text-anchor="middle" font-size="12.5" fill="#e0687a" font-family="Hanken Grotesk,system-ui" font-weight="600">${esc(t)}</text>`;
    }
    return s + '</svg>';
  }
  const reduceMotion = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function drawRule(el, st, from) {
    if (!el) return;
    const legend = () => {
      const parts = [`<span><i style="background:#d4ae57"></i>Loupe's estimate</span>`];
      if ((st.ghosts || []).length) parts.push(`<span><i style="border:1px dashed #9db2ae"></i>Earlier estimate</span>`);
      if ((st.comps || []).some(c => c.status === 'sold')) parts.push(`<span><i style="background:#eef1ea;border-radius:50%"></i>Sold</span>`);
      if ((st.comps || []).some(c => c.status !== 'sold')) parts.push(`<span><i style="border:1.5px solid #eef1ea;border-radius:50%"></i>For sale or estimate</span>`);
      if (st.ask) parts.push(`<span><i style="background:#e0687a;width:3px"></i>Price you were asked</span>`);
      return `<div class="legend">${parts.join('')}</div>`;
    };
    if (!from || reduceMotion() || (from.lo === st.lo && from.hi === st.hi)) { el.innerHTML = ruleSVG(st) + legend(); return; }
    const t0 = performance.now(), D = 650;
    const extra = [from.lo, from.hi];
    const step = now => {
      const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3);
      const lg = (p, q) => Math.exp(Math.log(p) + (Math.log(q) - Math.log(p)) * e);
      el.innerHTML = ruleSVG(Object.assign({}, st, { lo: lg(from.lo, st.lo), hi: lg(from.hi, st.hi), extra })) + legend();
      if (k < 1) requestAnimationFrame(step);
      else el.innerHTML = ruleSVG(Object.assign({}, st, { extra })) + legend();
    };
    requestAnimationFrame(step);
  }

  /* ---------- errors and busy state ---------- */
  function errHTML(e) {
    if (e && e.code === 'no_key') {
      return `<div class="err"><b>Add your OpenRouter key first.</b> Loupe's AI runs on your own key, usually a cent or two per item. <a href="#" data-go="settings">Open Settings</a> or <a href="?demo=1">try the demo</a>.</div>`;
    }
    if (e && e.code === 'aborted') return '';
    const raw = e && e.raw ? `<details><summary>Show what came back</summary><pre>${esc(String(e.raw).slice(0, 3000))}</pre></details>` : '';
    return `<div class="err"><b>That didn't work.</b> ${esc(e && e.message ? e.message : 'Something went wrong. Try again.')}${raw}</div>`;
  }
  function busy(btn, working, statusEl, on, label) {
    if (btn) btn.disabled = on;
    if (working) working.hidden = !on;
    if (on && statusEl) {
      const t0 = Date.now();
      statusEl.textContent = label;
      clearInterval(statusEl._t);
      statusEl._t = setInterval(() => { statusEl.textContent = label + ', ' + Math.round((Date.now() - t0) / 1000) + 's'; }, 1000);
    } else if (statusEl) clearInterval(statusEl._t);
  }

  /* ---------- normalizing model answers ---------- */
  function fixRange(r) {
    if (!r) return null;
    let lo = Number(r.low), hi = Number(r.high);
    if (!isFinite(lo) || lo < 0) lo = null;
    if (!isFinite(hi) || hi <= 0) hi = null;
    if (lo == null && hi == null) return null;
    if (lo == null) lo = hi / 3;
    if (hi == null) hi = lo * 2;
    if (lo > hi) [lo, hi] = [hi, lo];
    lo = Math.max(lo, 0.25); hi = Math.max(hi, lo);
    return { low: lo, high: hi };
  }
  function normId(d) {
    d = d || {};
    d.name = d.name || 'Unidentified piece';
    d.value = Object.assign({}, d.value, fixRange(d.value) || { low: 1, high: 10 });
    d.marks = Array.isArray(d.marks) ? d.marks.filter(m => m && (m.reads || m.where)) : [];
    d.story = Array.isArray(d.story) ? d.story.filter(Boolean) : d.story ? [String(d.story)] : [];
    d.questions = (Array.isArray(d.questions) ? d.questions : []).filter(q => q && q.ask).map((q, i) => ({
      id: q.id || 'q' + (i + 1), ask: q.ask, how: q.how || '', if_yes: fixRange(q.if_yes), if_no: fixRange(q.if_no)
    })).slice(0, 5);
    d.photo_requests = (Array.isArray(d.photo_requests) ? d.photo_requests : []).filter(Boolean).slice(0, 3);
    d.searches = d.searches || {};
    d.searches.exact = d.searches.exact || d.name;
    d.searches.alt = (Array.isArray(d.searches.alt) ? d.searches.alt : []).filter(Boolean).slice(0, 3);
    d.confidence = Math.max(0, Math.min(100, Number(d.confidence) || 0));
    d.category = String(d.category || 'other').toLowerCase().trim();
    return d;
  }
  function normComps(d, sources) {
    d = d || {};
    const srcs = (sources || []).map(s => s.url.replace(/[#?].*$/, '').replace(/\/$/, ''));
    d.comps = (Array.isArray(d.comps) ? d.comps : []).map(c => {
      const price = Number(String(c.price).replace(/[^0-9.]/g, ''));
      const url = /^https?:\/\//.test(c.url || '') ? c.url : '';
      const bare = url.replace(/[#?].*$/, '').replace(/\/$/, '');
      return {
        title: c.title || '', price, url, date: c.date || '', venue: c.venue || '', note: c.note || '',
        status: /sold/i.test(c.status || '') ? 'sold' : /estimate/i.test(c.status || '') ? 'estimate' : 'asking',
        match: /exact/i.test(c.match || '') ? 'exact' : /close/i.test(c.match || '') ? 'close' : 'loose',
        seen: !!url && srcs.some(s => s === bare || bare.startsWith(s) || s.startsWith(bare))
      };
    }).filter(c => isFinite(c.price) && c.price > 0);
    d.suggested = fixRange(d.suggested);
    return d;
  }
  const median = arr => {
    const a = arr.slice().sort((x, y) => x - y);
    if (!a.length) return null;
    const m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  };

  /* ---------- deal math ---------- */
  const FEE = 0.1325, FEE_FIXED = 0.40;
  const net = p => p * (1 - FEE) - FEE_FIXED;
  function dealHTML(lo, hi, ask) {
    if (!ask) return `<p class="sub">Type the price you've been asked above the Appraise button, or here, to see whether it pays.</p>`;
    const mid = Math.sqrt(lo * hi);
    const a = net(lo) - ask, b = net(mid) - ask;
    let v;
    if (a > 0) v = 'Worth buying at this price. Even the low end of the estimate covers it after eBay fees.';
    else if (b > 0) v = 'A maybe. It pays only if it sells near the middle of the estimate or better.';
    else v = 'Pass at this price, unless you want it for itself.';
    const cell = (t, n) => `<div><small>${t}</small><b class="${n >= 0 ? 'pos' : 'neg'}">${n >= 0 ? '+' : '−'}${money(Math.abs(n))}</b></div>`;
    return `<p class="dealverdict">${esc(v)}</p>
      <div class="deal">${cell('Left over if it sells at the low end', a)}${cell('Left over at the middle', b)}</div>
      <p class="sub">After eBay's usual fee of about 13% plus 40¢. Shipping and your time are not counted.</p>`;
  }

  /* ================= APPRAISE ================= */
  const A = { photos: {}, res: null, answers: {}, history: [], comps: null, second: null, sell: null, ask: null, note: '', savedId: null, ctrl: null, shown: null };

  drawTray($('#tray'), APPR_SLOTS, A.photos);

  function photoList() {
    const keys = APPR_SLOTS.map(s => s.k).filter(k => A.photos[k]);
    return { imgs: keys.map(k => A.photos[k]), names: keys.map((k, i) => `photo ${i + 1} = ${PHOTO_NAMES[k]}`) };
  }

  $('#goAppraise').addEventListener('click', appraise);
  $('#appraiseStop').addEventListener('click', () => A.ctrl && A.ctrl.abort());
  $('#ask').addEventListener('input', () => { A.ask = num($('#ask').value); if (A.res) { syncAsk(); } });

  async function appraise() {
    $('#appraiseErr').innerHTML = '';
    if (!A.photos.main) { toast('Add a photo of the piece first'); return; }
    const { imgs, names } = photoList();
    A.note = $('#note').value.trim();
    A.ask = num($('#ask').value);
    const text = `Photos attached in this order: ${names.join('; ')}.` +
      (A.note ? `\nWhat the owner already knows: ${A.note}` : '') +
      `\nIdentify and appraise the item.`;
    A.ctrl = new AbortController();
    busy($('#goAppraise'), $('#appraiseWorking'), $('#appraiseStatus'), true, 'Looking closely');
    try {
      const r = await AI.ask({ kind: 'identify', system: IDENTIFY_SYS, text, images: imgs, maxTokens: 3500, signal: A.ctrl.signal });
      const d = normId(r.data);
      Object.assign(A, { res: Object.assign({}, r, { data: d }), answers: {}, comps: null, second: null, sell: null, savedId: null, shown: null });
      A.history = [];
      renderResult(true);
    } catch (e) {
      $('#appraiseErr').innerHTML = errHTML(e);
    } finally {
      busy($('#goAppraise'), $('#appraiseWorking'), $('#appraiseStatus'), false);
    }
  }

  function currentRange() {
    const d = A.res.data;
    let lo = d.value.low, hi = d.value.high;
    d.questions.forEach(q => {
      const a = A.answers[q.id];
      if (a !== 'yes' && a !== 'no') return;
      const r = a === 'yes' ? q.if_yes : q.if_no;
      if (!r) return;
      const nlo = Math.max(lo, r.low), nhi = Math.min(hi, r.high);
      if (nlo <= nhi) { lo = nlo; hi = nhi; } else { lo = r.low; hi = r.high; }
    });
    return { lo, hi };
  }
  function sureWords(c) {
    if (c >= 80) return 'Confident';
    if (c >= 55) return 'Fairly sure';
    if (c >= 30) return 'A reasonable guess';
    return 'Unsure';
  }
  function ruleState() {
    const { lo, hi } = currentRange();
    const comps = A.comps ? A.comps.data.comps.filter(c => c.match !== 'loose') : [];
    return { lo, hi, ghosts: A.history.map(h => ({ lo: h.lo, hi: h.hi })), comps, ask: A.ask };
  }
  function refreshNumbers(animate) {
    const st = ruleState();
    $('#estNum').textContent = range(st.lo, st.hi);
    drawRule($('#rule'), st, animate ? A.shown : null);
    A.shown = { lo: st.lo, hi: st.hi };
    const dl = $('#dealBody');
    if (dl) dl.innerHTML = dealHTML(st.lo, st.hi, A.ask);
  }
  function syncAsk() {
    const di = $('#dealAsk');
    if (di && document.activeElement !== di) di.value = A.ask || '';
    const ai = $('#ask');
    if (ai && document.activeElement !== ai) ai.value = A.ask || '';
    refreshNumbers(false);
  }

  function renderResult(scroll) {
    const r = A.res, d = r.data;
    const facts = [['Maker', d.maker], ['Model or pattern', d.pattern_or_model], ['Made in', d.origin], ['Made', d.era], ['Material', d.materials]]
      .filter(f => f[1] && !/^(unknown|n\/?a|none)$/i.test(String(f[1]).trim()));
    const qs = d.questions.map(q => {
      const a = A.answers[q.id] || '';
      const mv = q.if_yes && q.if_no ? `Yes means about ${range(q.if_yes.low, q.if_yes.high)}. No means about ${range(q.if_no.low, q.if_no.high)}.` : '';
      return `<div class="q" data-q="${esc(q.id)}">
        <p>${esc(q.ask)}</p>${q.how ? `<p class="how">${esc(q.how)}</p>` : ''}
        <div class="ans" role="group" aria-label="Answer">
          ${['yes', 'no', 'unsure'].map(v => `<button type="button" data-a="${v}" aria-pressed="${a === v}">${v === 'unsure' ? 'Not sure' : v[0].toUpperCase() + v.slice(1)}</button>`).join('')}
        </div>
        ${mv ? `<p class="move">${esc(mv)}</p>` : ''}
      </div>`;
    }).join('');
    const queries = [d.searches.exact, ...d.searches.alt, d.searches.broad].filter(Boolean).filter((v, i, arr) => arr.indexOf(v) === i);

    $('#result').innerHTML = `
      <article class="tag" aria-labelledby="tagName">
        <p class="kind">${esc(d.kind || d.category)}</p>
        <h2 id="tagName">${esc(d.name)}</h2>
        ${facts.length ? `<dl class="facts">${facts.map(f => `<dt>${esc(f[0])}</dt><dd>${esc(f[1])}</dd>`).join('')}</dl>` : ''}
        <div class="est"><span class="lbl">Would likely sell for</span><span class="num" id="estNum"></span></div>
        <p class="sure"><b>${sureWords(d.confidence)}</b> of what it is. ${esc(d.confidence_reason || '')}</p>
        ${d.value.basis ? `<p class="sure">${esc(d.value.basis)}</p>` : ''}
        ${d.reproduction_risk === 'high' ? `<span class="flag">Often reproduced. Get the second opinion below.</span>` : ''}
        ${r.cached ? `<p class="cached">Saved answer, opened free.</p>` : ''}
        ${DEMO ? `<p class="cached">Demo answer, made up to show how Loupe works.</p>` : ''}
        <div class="actions">
          <button type="button" class="primary" id="saveBtn">${A.savedId ? 'Saved to vault' : 'Save to vault'}</button>
          <button type="button" id="jumpFind">Find this exact one</button>
        </div>
      </article>
      <div class="rule" id="rule"></div>

      ${d.questions.length ? `<section class="sec" aria-labelledby="hSharp">
        <div class="head"><div><h2 id="hSharp">Sharpen the estimate</h2>
        <p class="sub">The photos can't settle these. Each answer moves the range right away.</p></div></div>
        <div class="body">${qs}
          ${d.photo_requests.length ? `<p class="grp">Photos that would help most</p><ul class="photo-asks">${d.photo_requests.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
          <button type="button" class="quiet brass" id="refineBtn" style="margin-top:14px">Re-appraise with my answers</button>
          <div id="refineErr"></div>
        </div>
      </section>` : ''}

      <section class="sec" aria-labelledby="hComps">
        <div class="head"><div><h2 id="hComps">What it actually sold for</h2>
        <p class="sub">Searches the web for recorded sales of this item, with a link to every one.</p></div><span class="cost">about 3¢</span></div>
        <div class="body" id="compsBody"></div>
      </section>

      <section class="sec" aria-labelledby="hSecond">
        <div class="head"><div><h2 id="hSecond">Second opinion</h2>
        <p class="sub">A different AI looks for signs this is a reproduction, a repair or something else entirely.</p></div><span class="cost">about 1¢</span></div>
        <div class="body" id="secondBody"></div>
      </section>

      ${d.story.length || d.marks.length ? `<section class="sec story" aria-labelledby="hStory">
        <div class="head"><h2 id="hStory">Its story</h2></div>
        <div class="body">${d.story.map(p => `<p>${esc(p)}</p>`).join('')}
          ${d.marks.length ? `<p class="grp">Marks</p><ul class="marks">${d.marks.map(m => `<li><b>${esc(m.reads || 'Unreadable')}</b><span>${esc([m.where, m.means].filter(Boolean).join('. '))}</span></li>`).join('')}</ul>` : ''}
          ${(d.value.by_condition || []).length ? `<p class="grp">By condition</p><ul class="marks">${(d.value.by_condition || []).map(c => `<li><b>${esc(c.range)}</b><span>${esc(c.condition)}</span></li>`).join('')}</ul>` : ''}
          ${d.reproduction_note ? `<p class="sub" style="margin-top:12px">${esc(d.reproduction_note)}</p>` : ''}
        </div>
      </section>` : ''}

      <section class="sec" id="findSec" aria-labelledby="hFind">
        <div class="head"><div><h2 id="hFind">Find this exact one</h2>
        <p class="sub">Opens each site's own search for this item. Loupe never buys anything.</p></div></div>
        <div class="body">
          <div class="qpick" role="group" aria-label="Search words">${queries.map((q, i) => `<button type="button" data-qi="${i}" aria-pressed="${i === 0}">${esc(q)}</button>`).join('')}</div>
          <div id="findLinks">${linksHTML(queries[0], d.category)}</div>
        </div>
      </section>

      <section class="sec" aria-labelledby="hDeal">
        <div class="head"><h2 id="hDeal">Is the price right?</h2></div>
        <div class="body">
          <div class="money-in"><span aria-hidden="true">$</span><input type="text" id="dealAsk" inputmode="decimal" placeholder="Price you've been asked" aria-label="Price you've been asked" value="${A.ask || ''}"></div>
          <div id="dealBody"></div>
        </div>
      </section>

      <section class="sec" aria-labelledby="hSell">
        <div class="head"><div><h2 id="hSell">Sell it</h2>
        <p class="sub">An honest eBay listing: title, description, item details and a starting price.</p></div><span class="cost">under 1¢</span></div>
        <div class="body" id="sellBody"></div>
      </section>`;

    // wire
    $$('.q', $('#result')).forEach(qe => qe.addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const id = qe.dataset.q, v = b.dataset.a;
      A.answers[id] = A.answers[id] === v ? '' : v;
      $$('[data-a]', qe).forEach(x => x.setAttribute('aria-pressed', String(A.answers[id] === x.dataset.a)));
      refreshNumbers(true);
    }));
    const rb = $('#refineBtn'); if (rb) rb.addEventListener('click', refine);
    $('#saveBtn').addEventListener('click', saveToVault);
    $('#jumpFind').addEventListener('click', () => $('#findSec').scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth' }));
    $$('.qpick button').forEach(b => b.addEventListener('click', () => {
      $$('.qpick button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      $('#findLinks').innerHTML = linksHTML(queries[Number(b.dataset.qi)], d.category);
    }));
    $('#dealAsk').addEventListener('input', () => { A.ask = num($('#dealAsk').value); syncAsk(); });

    renderComps(); renderSecond(); renderSell();
    refreshNumbers(false);
    if (scroll) $('#result').scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
  }

  async function refine() {
    const d = A.res.data;
    const answered = d.questions.filter(q => A.answers[q.id] === 'yes' || A.answers[q.id] === 'no');
    $('#refineErr').innerHTML = '';
    if (!answered.length) { toast('Answer at least one check first'); return; }
    const { imgs, names } = photoList();
    const prev = { name: d.name, maker: d.maker, era: d.era, value: d.value };
    const text = `Photos attached in this order: ${names.join('; ')}.` + (A.note ? `\nWhat the owner already knows: ${A.note}` : '') +
      `\nA first appraisal said: ${JSON.stringify(prev)}.` +
      `\nThe owner checked the piece by hand and answered:\n` + answered.map(q => `- ${q.ask} ${A.answers[q.id] === 'yes' ? 'Yes' : 'No'}`).join('\n') +
      `\nTreat the owner's answers as true. Re-appraise the item from scratch with the photos and these answers, and narrow the range where the answers allow. Ask new checks only if they would still move the value.`;
    const btn = $('#refineBtn');
    btn.disabled = true; btn.textContent = 'Re-appraising…';
    try {
      const before = currentRange();
      const r = await AI.ask({ kind: 'refine', system: IDENTIFY_SYS, text, images: imgs, maxTokens: 3500 });
      A.history.push({ lo: before.lo, hi: before.hi });
      A.res = Object.assign({}, r, { data: normId(r.data) });
      A.answers = {}; A.sell = null;
      A.shown = before;
      renderResult(false);
      refreshNumbers(true);
      toast('Estimate updated');
    } catch (e) {
      $('#refineErr').innerHTML = errHTML(e);
      btn.disabled = false; btn.textContent = 'Re-appraise with my answers';
    }
  }

  function itemBrief() {
    const d = A.res.data, { lo, hi } = currentRange();
    return `Item: ${d.name}. Type: ${d.kind || d.category}. Maker: ${d.maker || 'unknown'}. Model or pattern: ${d.pattern_or_model || 'unknown'}. Made in: ${d.origin || 'unknown'}. Era: ${d.era || 'unknown'}. Material: ${d.materials || 'unknown'}.` +
      `\nCurrent estimate: ${range(lo, hi)}.` +
      `\nSearch phrases: ${[d.searches.exact, ...d.searches.alt].join(' | ')}`;
  }

  /* --- sold prices --- */
  function renderComps() {
    const el = $('#compsBody'); if (!el) return;
    if (!A.comps) {
      el.innerHTML = `<button type="button" class="quiet brass" id="compsGo">Find sold prices</button><div id="compsErr"></div>`;
      $('#compsGo').addEventListener('click', findComps);
      return;
    }
    const d = A.comps.data, list = d.comps.slice().sort((a, b) => (a.status === 'sold' ? 0 : 1) - (b.status === 'sold' ? 0 : 1) || b.price - a.price);
    const soldGood = d.comps.filter(c => c.status === 'sold' && c.match !== 'loose').map(c => c.price);
    const ask = d.comps.filter(c => c.status !== 'sold' && c.match !== 'loose').map(c => c.price);
    const mSold = median(soldGood), mAsk = median(ask);
    el.innerHTML = `
      ${d.read ? `<p class="read">${esc(d.read)}</p>` : ''}
      <div class="median">
        <div><b>${mSold ? money(mSold) : 'none'}</b>middle sold price${soldGood.length ? `, ${soldGood.length} sale${soldGood.length > 1 ? 's' : ''}` : ''}</div>
        <div><b>${mAsk ? money(mAsk) : 'none'}</b>middle asking price</div>
        ${d.suggested ? `<div><b>${range(d.suggested.low, d.suggested.high)}</b>what the evidence supports</div>` : ''}
      </div>
      ${list.length ? `<ul class="comps">${list.map(c => `<li>
        <span class="p">${money(c.price)}<small>${c.status === 'sold' ? 'sold' : c.status === 'estimate' ? 'auction estimate' : 'asking'}${c.match === 'exact' ? ', same item' : c.match === 'close' ? ', close match' : ', loose match'}</small></span>
        <span class="t">${esc(c.title || 'Listing')}</span>
        <span class="m">${esc([c.venue, c.date, c.note].filter(Boolean).join(', '))}${c.url ? ` <a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">Open</a>` : ''}${c.url && !c.seen ? ' (link not in the search results; check it)' : ''}</span>
      </li>`).join('')}</ul>` : `<p class="sub">No recorded sales turned up. Use the sold-price links under Find this exact one.</p>`}
      ${A.comps.sources && A.comps.sources.length ? `<details class="sources"><summary>Pages searched (${A.comps.sources.length})</summary>${A.comps.sources.map(s => `<div><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title || s.url)}</a></div>`).join('')}</details>` : ''}
      <p class="sub">Found by a web search and read by AI. Open the ones that matter before you rely on them.</p>`;
  }
  async function findComps() {
    const btn = $('#compsGo'); btn.disabled = true; btn.textContent = 'Searching sales…';
    $('#compsErr').innerHTML = '';
    try {
      const r = await AI.ask({ kind: 'comps', system: COMPS_SYS, text: itemBrief() + '\nFind recorded sales and current asking prices for this exact item.', web: true, maxTokens: 2500 });
      A.comps = Object.assign({}, r, { data: normComps(r.data, r.sources) });
      renderComps(); refreshNumbers(false);
    } catch (e) {
      $('#compsErr').innerHTML = errHTML(e);
      btn.disabled = false; btn.textContent = 'Find sold prices';
    }
  }

  /* --- second opinion --- */
  function renderSecond() {
    const el = $('#secondBody'); if (!el) return;
    if (!A.second) {
      el.innerHTML = `<button type="button" class="quiet brass" id="secondGo">Get a second opinion</button><div id="secondErr"></div>`;
      $('#secondGo').addEventListener('click', secondOpinion);
      return;
    }
    const d = A.second.data;
    const v = String(d.verdict || '').toLowerCase();
    const col = /holds/.test(v) ? '#8fc79a' : /wrong/.test(v) ? '#e0687a' : '#d4ae57';
    const words = /holds/.test(v) ? 'The identification holds up' : /wrong/.test(v) ? 'Probably not what the first read says' : 'Some doubt about the identification';
    const ch = Array.isArray(d.checks) ? d.checks : [];
    const alt = fixRange(d.value_if_alternative);
    el.innerHTML = `<p class="verdict"><span class="pip" style="background:${col}"></span>${words}</p>
      ${d.headline ? `<p class="read">${esc(d.headline)}</p>` : ''}
      <ul class="checks">${ch.map(c => {
        const s = String(c.this_piece || '').toLowerCase(), cls = /inconsistent/.test(s) ? 'bad' : /consistent/.test(s) ? 'ok' : '';
        const lbl = cls === 'bad' ? 'Doesn\'t fit' : cls === 'ok' ? 'Fits' : 'Can\'t tell from the photos';
        return `<li class="${cls}"><span class="d"></span><span><b>${esc(c.tell)}</b> <span class="sub">${lbl}</span></span><span class="lf">${esc(c.look_for)}</span></li>`;
      }).join('')}</ul>
      ${d.alternative ? `<p class="read" style="margin-top:12px">It may instead be: ${esc(d.alternative)}${alt ? `, worth about ${range(alt.low, alt.high)}` : ''}.</p>` : ''}
      ${d.next_photo ? `<p class="sub">The photo that would settle it: ${esc(d.next_photo)}</p>` : ''}
      <p class="sub">Read by ${esc(A.second.model)}. Neither AI can prove a piece genuine; for anything valuable, ask a specialist.</p>`;
  }
  async function secondOpinion() {
    const btn = $('#secondGo'); btn.disabled = true; btn.textContent = 'Looking for problems…';
    $('#secondErr').innerHTML = '';
    const { imgs, names } = photoList();
    try {
      const r = await AI.ask({ kind: 'second', model: AI.settings().second, system: SECOND_SYS, images: imgs, maxTokens: 2000,
        text: `Photos attached in this order: ${names.join('; ')}.\nThe first appraiser's identification:\n${itemBrief()}` + (A.note ? `\nWhat the owner says: ${A.note}` : '') });
      A.second = r; renderSecond();
    } catch (e) {
      $('#secondErr').innerHTML = errHTML(e);
      btn.disabled = false; btn.textContent = 'Get a second opinion';
    }
  }

  /* --- sell it --- */
  function renderSell() {
    const el = $('#sellBody'); if (!el) return;
    if (!A.sell) {
      el.innerHTML = `<button type="button" class="quiet brass" id="sellGo">Write my listing</button><div id="sellErr"></div>`;
      $('#sellGo').addEventListener('click', writeListing);
      return;
    }
    const d = A.sell.data;
    const box = (lbl, txt, id) => `<div class="copybox"><span class="lbl">${esc(lbl)}</span><span id="${id}">${esc(txt)}</span><button type="button" data-copy="${id}">Copy</button></div>`;
    el.innerHTML = `${box('Title (' + String(d.title || '').length + ' of 80 characters)', d.title || '', 'sTitle')}
      ${box('Description', [d.description, d.condition ? 'Condition: ' + d.condition : ''].filter(Boolean).join('\n\n'), 'sDesc')}
      ${(d.specifics || []).length ? `<p class="grp">Item details</p><dl class="specs">${d.specifics.map(s => `<dt>${esc(s.name)}</dt><dd>${esc(s.value)}</dd>`).join('')}</dl>` : ''}
      <div class="deal" style="margin-top:14px">
        <div><small>Start the auction at</small><b>${money(d.start_price)}</b></div>
        <div><small>Or Buy It Now at</small><b>${money(d.buy_now_price)}</b></div>
      </div>
      ${d.venue ? `<p class="read" style="margin-top:14px">Best place to sell: ${esc(d.venue)}. ${esc(d.venue_why || '')}</p>` : ''}
      ${(d.photo_order || []).length ? `<p class="grp">Photo order</p><ul class="photo-asks">${d.photo_order.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
      ${d.shipping ? `<p class="sub">${esc(d.shipping)}</p>` : ''}`;
    $$('[data-copy]', el).forEach(b => b.addEventListener('click', () => copy($('#' + b.dataset.copy).textContent)));
  }
  async function writeListing() {
    const btn = $('#sellGo'); btn.disabled = true; btn.textContent = 'Writing…';
    $('#sellErr').innerHTML = '';
    const sold = A.comps ? A.comps.data.comps.filter(c => c.status === 'sold' && c.match !== 'loose').map(c => money(c.price)).join(', ') : '';
    try {
      const r = await AI.ask({ kind: 'sell', system: SELL_SYS, maxTokens: 2000,
        text: itemBrief() + (sold ? `\nRecorded sales found: ${sold}.` : '') + (A.note ? `\nWhat the owner says: ${A.note}` : '') +
          (A.res.data.marks.length ? `\nMarks: ${A.res.data.marks.map(m => m.reads).join('; ')}` : '') });
      A.sell = r; renderSell();
    } catch (e) {
      $('#sellErr').innerHTML = errHTML(e);
      btn.disabled = false; btn.textContent = 'Write my listing';
    }
  }

  /* --- search by name (no AI) --- */
  function byName() {
    const q = $('#nameQ').value.trim();
    $('#nameOut').innerHTML = q ? linksHTML(q, '') : '';
  }
  $('#nameGo').addEventListener('click', byName);
  $('#nameQ').addEventListener('keydown', e => { if (e.key === 'Enter') byName(); });

  /* ================= VAULT ================= */
  const vault = () => LS.get('vault', []);
  async function saveToVault() {
    if (!A.res) return;
    const { lo, hi } = currentRange();
    let thumb = '';
    try { if (A.photos.main) thumb = await toJpeg(A.photos.main, 360, 0.72); } catch (e) { thumb = ''; }
    const list = vault();
    const entry = {
      id: A.savedId || ('v' + Date.now().toString(36)), at: Date.now(), name: A.res.data.name, low: lo, high: hi, ask: A.ask || null, note: A.note || '',
      thumb, res: { data: A.res.data, model: A.res.model }, comps: A.comps ? { data: A.comps.data, sources: A.comps.sources } : null,
      second: A.second ? { data: A.second.data, model: A.second.model } : null, sell: A.sell ? { data: A.sell.data } : null, history: A.history
    };
    const i = list.findIndex(x => x.id === entry.id);
    if (i >= 0) list[i] = entry; else list.unshift(entry);
    if (!LS.set('vault', list)) {
      entry.thumb = '';
      if (i >= 0) list[i] = entry;
      if (!LS.set('vault', list)) { toast('This browser is out of room. Back up the vault and remove some items.'); return; }
      toast('Saved, without the photo (storage is nearly full)');
    } else toast('Saved to your vault');
    A.savedId = entry.id;
    const b = $('#saveBtn'); if (b) b.textContent = 'Saved to vault';
  }
  function renderVault() {
    const list = vault();
    if (!list.length) {
      $('#vaultTotal').innerHTML = '';
      $('#vaultList').innerHTML = `<div class="empty"><b>Nothing kept yet</b>Appraise a piece and press Save to vault. It stays in this browser.</div>`;
      return;
    }
    const lo = list.reduce((s, x) => s + (x.low || 0), 0), hi = list.reduce((s, x) => s + (x.high || 0), 0);
    $('#vaultTotal').innerHTML = `<div class="vtotal"><small>${list.length} piece${list.length > 1 ? 's' : ''} together would likely bring</small><b>${range(lo, hi)}</b></div>`;
    $('#vaultList').innerHTML = `<ul class="vlist">${list.map(x => `<li data-id="${esc(x.id)}" tabindex="0" role="button" aria-label="Open ${esc(x.name)}">
      ${x.thumb ? `<img src="${x.thumb}" alt="">` : `<span class="ph"></span>`}
      <span><span class="t">${esc(x.name)}</span><br><span class="d">Saved ${new Date(x.at).toLocaleDateString()}${x.ask ? ', asked ' + money(x.ask) : ''}</span></span>
      <span class="v">${range(x.low, x.high)}</span>
    </li>`).join('')}</ul>`;
    $$('.vlist li').forEach(li => {
      const open = () => openSaved(li.dataset.id);
      li.addEventListener('click', open);
      li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    });
  }
  function openSaved(id) {
    const x = vault().find(v => v.id === id); if (!x) return;
    Object.keys(A.photos).forEach(k => delete A.photos[k]);
    if (x.thumb) A.photos.main = x.thumb;
    Object.assign(A, {
      res: { data: normId(x.res.data), model: x.res.model, cached: true }, answers: {}, history: x.history || [],
      comps: x.comps ? { data: normComps(x.comps.data, x.comps.sources), sources: x.comps.sources } : null,
      second: x.second || null, sell: x.sell || null, ask: x.ask, note: x.note || '', savedId: x.id, shown: null
    });
    $('#note').value = A.note; $('#ask').value = A.ask || '';
    drawTray($('#tray'), APPR_SLOTS, A.photos);
    showView('appraise');
    renderResult(true);
    const tag = $('.tag'); if (tag) {
      const del = document.createElement('button'); del.type = 'button'; del.textContent = 'Remove from vault';
      del.addEventListener('click', () => {
        if (!confirm('Remove ' + x.name + ' from your vault?')) return;
        LS.set('vault', vault().filter(v => v.id !== x.id)); A.savedId = null; del.remove();
        const b = $('#saveBtn'); if (b) b.textContent = 'Save to vault';
        toast('Removed');
      });
      $('.tag .actions').appendChild(del);
    }
  }
  function download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  $('#vCsv').addEventListener('click', () => {
    const list = vault(); if (!list.length) { toast('The vault is empty'); return; }
    const q = s => '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"';
    const rows = [['Name', 'Maker', 'Era', 'Low', 'High', 'Asked', 'Saved', 'eBay title search']].concat(list.map(x => {
      const d = x.res.data || {};
      return [x.name, d.maker, d.era, Math.round(x.low), Math.round(x.high), x.ask || '', new Date(x.at).toLocaleDateString(), (d.searches || {}).exact];
    }));
    download('loupe-vault.csv', rows.map(r => r.map(q).join(',')).join('\n'), 'text/csv');
  });
  $('#vBackup').addEventListener('click', () => {
    const list = vault(); if (!list.length) { toast('The vault is empty'); return; }
    download('loupe-vault-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify({ loupe: 2, vault: list }), 'application/json');
  });
  $('#vRestore').addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      const inc = Array.isArray(j) ? j : j.vault;
      if (!Array.isArray(inc)) throw new Error('shape');
      const have = vault(), ids = new Set(have.map(x => x.id));
      const add = inc.filter(x => x && x.id && x.name && x.res && !ids.has(x.id));
      if (!LS.set('vault', add.concat(have))) throw new Error('room');
      toast(add.length ? `Restored ${add.length} piece${add.length > 1 ? 's' : ''}` : 'Everything in that backup is already here');
      renderVault();
    } catch (err) { toast(err.message === 'room' ? 'Not enough room in this browser' : 'That file is not a Loupe backup'); }
    e.target.value = '';
  });

  /* ================= TABLE SCAN ================= */
  const T = { photos: {}, res: null, ctrl: null };
  drawTray($('#tableTray'), TABLE_SLOTS, T.photos);
  $('#goTable').addEventListener('click', scanTable);
  $('#tableStop').addEventListener('click', () => T.ctrl && T.ctrl.abort());

  async function scanTable() {
    $('#tableErr').innerHTML = '';
    const keys = TABLE_SLOTS.map(s => s.k).filter(k => T.photos[k]);
    if (!keys.length) { toast('Add a photo of the table first'); return; }
    const prices = $('#tablePrices').value.trim();
    T.ctrl = new AbortController();
    busy($('#goTable'), $('#tableWorking'), $('#tableStatus'), true, 'Walking the table');
    try {
      const r = await AI.ask({ kind: 'table', system: TABLE_SYS, images: keys.map(k => T.photos[k]), maxTokens: 3500, signal: T.ctrl.signal,
        text: `${keys.length} photo${keys.length > 1 ? 's' : ''} attached.` + (prices ? `\nPrices the seller marked: ${prices}` : '') + `\nList what is on the table and what each is worth.` });
      T.res = r; T.keys = keys; renderTable();
    } catch (e) {
      $('#tableErr').innerHTML = errHTML(e);
    } finally {
      busy($('#goTable'), $('#tableWorking'), $('#tableStatus'), false);
    }
  }
  function renderTable() {
    const d = T.res.data || {};
    const items = (Array.isArray(d.items) ? d.items : []).map(it => Object.assign({}, it, fixRange(it) || { low: 1, high: 5 }, { marked: num(it.marked_price) }))
      .sort((a, b) => (b.sleeper ? 1 : 0) - (a.sleeper ? 1 : 0) || b.high - a.high);
    const flagged = items.filter(i => i.sleeper).length;
    $('#tableOut').innerHTML = `
      ${d.scene ? `<p class="scene">${esc(d.scene)}</p>` : ''}
      <p class="sub">${items.length} piece${items.length === 1 ? '' : 's'} found${flagged ? `, ${flagged} worth a closer look` : ''}. Numbers match the order Loupe saw them in.</p>
      ${DEMO ? `<p class="sub">Demo answer, made up to show how Loupe works.</p>` : ''}
      <ul class="titems">${items.map((it, i) => {
        let badge = '';
        if (it.marked) {
          const ok = net(it.low) > it.marked, maybe = net(Math.sqrt(it.low * it.high)) > it.marked;
          badge = ok ? `<span class="badge">Buy at ${money(it.marked)}</span>` : maybe ? `<span class="badge">Maybe at ${money(it.marked)}</span>` : `<span class="badge pass">Pass at ${money(it.marked)}</span>`;
        } else if (it.sleeper) badge = `<span class="badge">Look closer</span>`;
        const q = enc(it.search || it.label);
        return `<li class="${it.sleeper ? 'sleeper' : ''}">
          <span class="n">${it.n || i + 1}</span>
          <span><span class="lbl">${esc(it.label)}</span>${badge}<br><span class="w">${esc(it.where || '')}</span></span>
          <span class="v">${range(it.low, it.high)}</span>
          ${it.why ? `<span class="why">${esc(it.why)}</span>` : ''}
          <span class="row-actions">
            <button type="button" data-ti="${i}">Appraise this one</button>
            <a href="https://www.ebay.com/sch/i.html?_nkw=${q}&LH_Sold=1&LH_Complete=1" target="_blank" rel="noopener noreferrer">eBay sold</a>
            <a href="https://www.ebay.com/sch/i.html?_nkw=${q}" target="_blank" rel="noopener noreferrer">Buy one</a>
          </span>
        </li>`;
      }).join('')}</ul>`;
    $$('[data-ti]').forEach(b => b.addEventListener('click', () => {
      const it = items[Number(b.dataset.ti)];
      const pk = T.keys[(Number(it.photo) || 1) - 1] || T.keys[0];
      Object.keys(A.photos).forEach(k => delete A.photos[k]);
      A.photos.main = T.photos[pk];
      $('#note').value = `Several things are in this photo. Appraise only the ${it.label}${it.where ? ' (' + it.where + ')' : ''}.`;
      $('#ask').value = it.marked || '';
      A.res = null; $('#result').innerHTML = '';
      drawTray($('#tray'), APPR_SLOTS, A.photos);
      showView('appraise');
      toast('Add a close photo of it if you can, then press Appraise');
    }));
  }

  /* ================= SETTINGS ================= */
  async function renderSettings() {
    const s = AI.settings(), sp = AI.spend();
    $('#sKey').value = s.key; $('#sCap').value = s.cap; $('#sWeb').value = String(s.webResults <= 3 ? 3 : s.webResults >= 10 ? 10 : 6);
    const monthName = new Date().toLocaleString('en-US', { month: 'long' });
    $('#sMeter').innerHTML = `<b>$${sp.usd.toFixed(2)}</b> spent in ${monthName}, of your $${s.cap.toFixed(2)} cap
      <div class="bar"><span style="width:${Math.min(100, sp.usd / s.cap * 100)}%"></span></div>
      <span class="sub">${sp.calls} request${sp.calls === 1 ? '' : 's'} this month. Resets on the 1st.</span>`;
    $('#sCache').textContent = `${AI.cacheCount()} answer${AI.cacheCount() === 1 ? '' : 's'} saved on this device. Opening one again is free.`;
    const fill = (sel, list, cur) => {
      sel.innerHTML = list.map(m => `<option value="${esc(m.id)}"${m.id === cur ? ' selected' : ''}>${esc(m.name)}, $${m.inM.toFixed(2)} per million tokens in</option>`).join('');
    };
    try {
      const { list, model, second } = await AI.settleModels();
      fill($('#sModel'), list, model); fill($('#sSecond'), list, second);
    } catch (e) {
      const own = [{ id: s.model, name: s.model, inM: 0 }];
      $('#sModel').innerHTML = `<option value="${esc(s.model)}">${esc(s.model)}</option>`;
      $('#sSecond').innerHTML = `<option value="${esc(s.second)}">${esc(s.second)}</option>`;
      $('#sModelNote').textContent = 'The model list did not load, so your saved choices stay. Check your connection and reopen Settings.';
    }
  }
  $('#sSave').addEventListener('click', () => {
    AI.save({ key: $('#sKey').value, model: $('#sModel').value, second: $('#sSecond').value, cap: $('#sCap').value, webResults: $('#sWeb').value });
    $('#sSaved').textContent = 'Saved';
    setTimeout(() => { $('#sSaved').textContent = ''; }, 2000);
    updatePill(); renderSettings();
  });
  $('#sClearCache').addEventListener('click', () => { AI.cacheClear(); renderSettings(); toast('Saved answers cleared'); });

  /* ================= DEMO ================= */
  if (DEMO && window.LoupeDemo) window.LoupeDemo.install(AI, A, T, { drawTray, APPR_SLOTS, TABLE_SLOTS });

  updatePill();
  window.Loupe = { A, T, showView, money, range, ruleSVG, net, normId, normComps, linksHTML };
})();
