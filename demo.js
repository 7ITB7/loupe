/* Demo mode (?demo=1): made-up answers so Loupe can be tried without a key. Nothing is sent anywhere. */
(function () {
  const vase = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
<defs><radialGradient id="g" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#9a6a3c"/><stop offset=".6" stop-color="#5b3a1f"/><stop offset="1" stop-color="#2e1d10"/></radialGradient>
<linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9d4c7"/><stop offset="1" stop-color="#b9b2a2"/></linearGradient></defs>
<rect width="400" height="300" fill="url(#t)"/><ellipse cx="200" cy="262" rx="70" ry="10" fill="#8f877a" opacity=".5"/>
<path d="M172 40h56v14c0 10 18 22 26 52 10 38 4 88-16 128-6 12-20 20-38 20s-32-8-38-20c-20-40-26-90-16-128 8-30 26-42 26-52z" fill="url(#g)"/>
<path d="M150 110c18-10 30-6 42 8M250 104c-14-6-30-2-40 14" stroke="#3d5a2a" stroke-width="6" fill="none" stroke-linecap="round"/>
<ellipse cx="192" cy="128" rx="11" ry="17" fill="#6e4524" stroke="#3a2412" stroke-width="2"/>
<ellipse cx="214" cy="124" rx="10" ry="15" fill="#6e4524" stroke="#3a2412" stroke-width="2"/></svg>`);

  const ID = {
    name: 'Roseville Pine Cone vase, brown', kind: 'Art pottery vase with molded pine cone and needle decoration', category: 'pottery',
    maker: 'Roseville Pottery, Zanesville, Ohio', pattern_or_model: 'Pine Cone, shape 747', origin: 'United States', era: 'about 1935 to 1950', materials: 'Glazed earthenware',
    confidence: 72, confidence_reason: 'The molded cones and twig handles match Roseville Pine Cone, but the base mark is not in the photo.',
    value: { low: 120, high: 380, basis: 'What brown Pine Cone vases of this size bring on eBay and at regional auctions; color, size and condition drive it.',
      by_condition: [{ condition: 'Mint, no chips or crazing', range: '$280–420' }, { condition: 'Small rim chip or repair', range: '$60–120' }] },
    marks: [{ where: 'Base, not shown', reads: 'Not visible in these photos', means: 'Genuine pieces usually carry an impressed "Roseville U.S.A." and a shape number such as 747-10' }],
    story: ['Roseville introduced Pine Cone in 1935 and it became the company\'s best seller, made in blue, brown and green for roughly fifteen years. It is one of the most collected American art pottery lines.',
      'Blue examples bring the most, brown the least. Size, crisp molding and an undamaged rim matter more than anything else, and a clear factory mark adds confidence for buyers.'],
    questions: [
      { id: 'q1', ask: 'Does the base have an impressed "Roseville U.S.A." mark with a number?', how: 'Turn it over and tilt it in the light; the mark is pressed into the clay.', if_yes: { low: 180, high: 380 }, if_no: { low: 40, high: 140 } },
      { id: 'q2', ask: 'Is the rim free of chips, flakes and glued repairs?', how: 'Run a fingernail around the rim and handles; repairs feel smoother and look glossier.', if_yes: { low: 160, high: 380 }, if_no: { low: 60, high: 130 } },
      { id: 'q3', ask: 'Is it 10 inches tall or more?', how: 'Measure from the table to the top of the rim.', if_yes: { low: 200, high: 380 }, if_no: { low: 120, high: 240 } }
    ],
    photo_requests: ['The base, straight on, under a lamp at a low angle', 'The rim and handles up close'],
    reproduction_risk: 'high', reproduction_note: 'Reproductions from the 1990s on often have a raised (not pressed-in) mark, thick muddy glaze and soft, blurry needles.',
    searches: { exact: 'Roseville Pine Cone vase brown 747', alt: ['Roseville Pinecone brown vase', 'Roseville 747-10 vase'], broad: 'Roseville pottery vase' }
  };
  const REFINED = JSON.parse(JSON.stringify(ID));
  Object.assign(REFINED, { confidence: 88, confidence_reason: 'The impressed mark and shape number you confirmed match genuine Roseville Pine Cone.',
    value: Object.assign({}, ID.value, { low: 210, high: 340 }),
    questions: [{ id: 'q4', ask: 'Is the glaze free of fine crazing lines?', how: 'Look across the surface against a light for a web of hairlines.', if_yes: { low: 250, high: 340 }, if_no: { low: 190, high: 260 } }] });

  const eb = q => 'https://www.ebay.com/sch/i.html?_nkw=' + encodeURIComponent(q) + '&LH_Sold=1&LH_Complete=1';
  const COMPS = {
    read: 'Brown Pine Cone vases around 10 inches with clean rims mostly sell between about $180 and $320. Chipped or unmarked examples sell for well under $100.',
    suggested: { low: 180, high: 320 },
    comps: [
      { title: 'Roseville Pine Cone brown vase 747-10, mint', price: 265, status: 'sold', date: 'Nov 2026', venue: 'eBay', url: eb('Roseville Pine Cone 747-10'), match: 'exact' },
      { title: 'Roseville brown Pine Cone handled vase 747', price: 210, status: 'sold', date: 'Oct 2026', venue: 'eBay', url: eb('Roseville Pine Cone 747'), match: 'exact' },
      { title: 'Roseville Pine Cone vase, brown, rim chip', price: 74, status: 'sold', date: 'Sep 2026', venue: 'regional auction', url: eb('Roseville Pine Cone chip'), match: 'close' },
      { title: 'Roseville Pine Cone vase 747-10 brown', price: 345, status: 'asking', date: 'now', venue: 'Etsy', url: eb('Roseville Pine Cone brown'), match: 'exact' }
    ]
  };
  const SECOND = { verdict: 'doubtful', headline: 'The shape and decoration fit, but nothing in these photos rules out a 1990s reproduction.',
    checks: [
      { tell: 'Impressed mark versus raised mark', look_for: 'Genuine marks are pressed into the clay; most fakes have raised lettering.', this_piece: 'cannot tell' },
      { tell: 'Crisp needles and cone scales', look_for: 'Sharp, individual needles; fakes look soft and blurred.', this_piece: 'consistent' },
      { tell: 'Glaze color pooling', look_for: 'Brown shading to amber in the recesses; fakes are flat and dark.', this_piece: 'consistent' },
      { tell: 'Weight', look_for: 'Fakes are often noticeably heavier for their size.', this_piece: 'cannot tell' }],
    alternative: 'A later reproduction made for the decorator market', value_if_alternative: { low: 15, high: 40 }, next_photo: 'The base mark under raking light' };
  const SELL = { title: 'Roseville Pottery Pine Cone Brown Vase 747-10 Handled Art Pottery 1930s 1940s', condition: 'Fill in after checking: rim, handles, base, crazing.',
    description: 'Roseville Pottery Pine Cone vase in the brown colorway, shape 747, with molded pine cones and twig handles.\n\nCondition: please describe the rim, handles and any crazing honestly; buyers of Roseville look closely at photos of the base and rim.\n\nAdd the exact height and the full wording of the mark on the base.',
    specifics: [{ name: 'Brand', value: 'Roseville' }, { name: 'Pattern', value: 'Pine Cone' }, { name: 'Color', value: 'Brown' }, { name: 'Material', value: 'Pottery' }, { name: 'Age', value: '1930s to 1940s' }],
    start_price: 149, buy_now_price: 295, venue: 'eBay', venue_why: 'Roseville collectors search eBay by pattern and shape number, so a well-titled listing finds them.',
    photo_order: ['Front', 'Back', 'Base mark', 'Rim close-up', 'Next to a ruler'], shipping: 'Double box with 2 inches of padding on every side; insure it.' };
  const TABLE = { scene: 'A garage-sale table of kitchenware, glass and a few pottery pieces.',
    items: [
      { n: 1, photo: 1, label: 'Brown pottery vase with pine cones', where: 'center', low: 120, high: 380, marked_price: 8, sleeper: true, why: 'Looks like Roseville Pine Cone. Check the base for an impressed mark.', search: 'Roseville Pine Cone vase brown' },
      { n: 2, photo: 1, label: 'Pyrex bowls, primary colors, set of 3', where: 'front left', low: 30, high: 60, marked_price: 10, sleeper: false, why: 'Complete sets sell steadily; check for dishwasher fading.', search: 'Pyrex primary colors mixing bowls' },
      { n: 3, photo: 1, label: 'Pressed glass candy dish', where: 'back right', low: 4, high: 10, marked_price: 5, sleeper: false, why: '', search: 'pressed glass candy dish' }
    ] };

  window.LoupeDemo = {
    install(AI, A, T, ui) {
      const map = { identify: ID, refine: REFINED, comps: COMPS, second: SECOND, sell: SELL, table: TABLE };
      AI.ask = opts => new Promise((res, rej) => {
        const t = setTimeout(() => res({
          data: JSON.parse(JSON.stringify(map[opts.kind] || {})), model: opts.kind === 'second' ? 'demo second opinion' : 'demo', cost: 0, at: Date.now(),
          sources: opts.kind === 'comps' ? COMPS.comps.map(c => ({ url: c.url, title: c.title })) : []
        }), 1200);
        if (opts.signal) opts.signal.addEventListener('abort', () => { clearTimeout(t); rej(new AI.AIError('aborted', 'Stopped.')); });
      });
      A.photos.main = vase; T.photos.p1 = vase;
      ui.drawTray(document.querySelector('#tray'), ui.APPR_SLOTS, A.photos);
      ui.drawTray(document.querySelector('#tableTray'), ui.TABLE_SLOTS, T.photos);
      document.querySelector('#note').value = 'From my grandmother\'s house.';
      document.querySelector('#ask').value = '40';
      const lede = document.querySelector('#v-appraise .lede');
      lede.insertAdjacentHTML('afterend', '<p class="sub">You are in the demo. Answers are made up and nothing is sent. <a href="./">Leave the demo</a></p>');
    }
  };
})();
