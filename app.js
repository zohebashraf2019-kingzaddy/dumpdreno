/* DUMPD Junk Removal — site scripts */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const money = n => '$' + Math.round(n).toLocaleString();
  const r5 = n => Math.round(n / 5) * 5;
  const PHONE = '+17759931760';

  /* ---------- NAV ---------- */
  const nav = $('#nav');
  const onScroll = () => nav.classList.toggle('scrolled', scrollY > 30);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  const burger = $('#burger'), links = $('#navLinks');
  burger.addEventListener('click', () => links.classList.toggle('open'));
  $$('#navLinks a').forEach(a => a.addEventListener('click', () => links.classList.remove('open')));
  $('#yr').textContent = new Date().getFullYear();

  /* ---------- REVEAL + COUNTERS ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    const c = e.target.querySelector('[data-count]');
    if (c && !c.dataset.done) {
      c.dataset.done = 1; const end = +c.dataset.count; const t0 = performance.now();
      const step = t => { const p = Math.min(1, (t - t0) / 1400); c.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))).toLocaleString(); if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
    io.unobserve(e.target);
  }), { threshold: .15 });
  $$('.reveal').forEach((el, i) => { el.style.transitionDelay = (i % 4) * 70 + 'ms'; io.observe(el); });

  /* =========================================================
     ESTIMATOR — ballpark pricing (edit numbers here)
     ========================================================= */
  const MIN = 99;               // minimum pickup
  const TRUCK_YD = 15;          // cubic yards in a full load
  const PER_YD = 45;            // $ per cubic yard for sq-ft mode
  const SPREAD = [0.9, 1.15];   // low / high range multipliers

  const LOADS = [
    { k: 'Minimum', sub: '1–2 small items', fill: 7, price: 99 },
    { k: '1/8 Load', sub: 'Couch + a few bags', fill: 12.5, price: 159 },
    { k: '1/4 Load', sub: 'Small room / appliance pile', fill: 25, price: 249 },
    { k: '1/2 Load', sub: '1-car garage', fill: 50, price: 399 },
    { k: '3/4 Load', sub: 'Big garage / basement', fill: 75, price: 549 },
    { k: 'Full Load', sub: 'Whole-house / yard cleanout', fill: 100, price: 699 },
  ];
  const ROOMS = [
    ['Bedroom', 225], ['Living room', 250], ['Kitchen', 200], ['Bathroom', 100],
    ['Garage (1-car)', 325], ['Garage (2-car)', 525], ['Basement', 400], ['Attic', 300],
    ['Office', 175], ['Backyard / patio', 300], ['Shed', 200], ['Storage unit 10×10', 375],
  ];
  const ITEMS = [
    ['Couch / sofa', 99], ['Sectional', 149], ['Recliner / chair', 69], ['Mattress or box spring', 69],
    ['Bed frame', 49], ['Dresser / cabinet', 59], ['Table & chairs', 79], ['Desk', 59],
    ['Fridge / freezer', 119], ['Washer or dryer', 89], ['Dishwasher / stove', 79], ['TV / electronics', 49],
    ['Exercise equipment', 89], ['Hot tub', 450], ['Trash bag / box', 10], ['Misc. small item', 20],
  ];

  const state = { mode: 'load', load: 2, sqft: 150, h: 2.5, d: 1, full: 1, rooms: {}, items: {} };

  // build load options
  const loadOpts = $('#loadOpts');
  LOADS.forEach((l, i) => {
    const b = document.createElement('button');
    b.className = 'load-opt' + (i === state.load ? ' active' : '');
    b.innerHTML = `<b>${l.k}</b><small>${l.sub}</small>`;
    b.onclick = () => { state.load = i; $$('.load-opt').forEach((x, j) => x.classList.toggle('active', j === i)); calc(); };
    loadOpts.appendChild(b);
  });

  // counters
  function buildCounters(list, host, bucket, showPrice) {
    list.forEach(([name, price]) => {
      const row = document.createElement('div');
      row.className = 'counter';
      row.innerHTML = `<div class="c-name">${name}${showPrice ? `<small>from ${money(price)}</small>` : ''}</div>
        <div class="c-ctrl"><button type="button" aria-label="less">−</button><output>0</output><button type="button" aria-label="more">+</button></div>`;
      const [minus, plus] = $$('button', row), out = $('output', row);
      const set = v => { v = Math.max(0, Math.min(99, v)); state[bucket][name] = v; out.textContent = v; row.classList.toggle('on', v > 0); calc(); };
      minus.onclick = () => set((state[bucket][name] || 0) - 1);
      plus.onclick = () => set((state[bucket][name] || 0) + 1);
      host.appendChild(row);
    });
  }
  buildCounters(ROOMS, $('#roomsList'), 'rooms', false);
  buildCounters(ITEMS, $('#itemsList'), 'items', true);

  // tabs
  $$('.est-tab').forEach(t => t.onclick = () => {
    state.mode = t.dataset.mode;
    $$('.est-tab').forEach(x => x.classList.toggle('active', x === t));
    $$('.est-panel').forEach(p => p.classList.toggle('active', p.dataset.panel === state.mode));
    calc();
  });

  // chips
  const chipGroup = (id, key, attr) => $$(`#${id} .chip`).forEach(c => c.onclick = () => {
    $$(`#${id} .chip`).forEach(x => x.classList.toggle('active', x === c));
    state[key] = parseFloat(c.dataset[attr]); calc();
  });
  chipGroup('heightChips', 'h', 'h'); chipGroup('densChips', 'd', 'd'); chipGroup('fullChips', 'full', 'f');

  const sq = $('#sqft');
  sq.oninput = () => { state.sqft = +sq.value; $('#sqftVal').textContent = sq.value; calc(); };
  $$('.extras input').forEach(i => i.onchange = calc);

  let last = { low: 0, high: 0, summary: '' };
  function calc() {
    let base = 0, lines = [], label = '';
    if (state.mode === 'load') {
      const l = LOADS[state.load];
      base = l.price; label = `${l.k} (${l.sub})`;
      lines.push([l.k + ' of truck', money(l.price)]);
      $('#truckFill').style.width = l.fill + '%';
      $('#truckLabel').textContent = l.k;
    }
    if (state.mode === 'sqft') {
      const yd = (state.sqft * state.h / 27);
      base = Math.max(MIN, yd * PER_YD * state.d);
      const loads = yd / TRUCK_YD;
      const hTxt = $('#heightChips .chip.active').textContent, dTxt = $('#densChips .chip.active').textContent.split(' —')[0];
      label = `${state.sqft} sq ft, ${hTxt.toLowerCase()}, ${dTxt.toLowerCase()} junk`;
      lines.push([`${state.sqft} sq ft × ${hTxt.toLowerCase()}`, `≈ ${yd.toFixed(1)} yd³`]);
      lines.push(['Truck space', loads < 1 ? `${Math.max(1, Math.round(loads * 8))}/8 load` : `${loads.toFixed(1)} loads`]);
      if (state.d > 1) lines.push(['Heavy material', 'incl.']);
    }
    if (state.mode === 'rooms') {
      const picked = Object.entries(state.rooms).filter(([, v]) => v > 0);
      const prices = Object.fromEntries(ROOMS);
      picked.forEach(([n, v]) => { const p = prices[n] * v * state.full; base += p; lines.push([`${v}× ${n}`, money(p)]); });
      if (picked.length) base = Math.max(MIN, base);
      const fTxt = $('#fullChips .chip.active').textContent.toLowerCase();
      label = picked.map(([n, v]) => `${v}× ${n}`).join(', ') + (picked.length ? ` (${fTxt})` : '');
      if (!picked.length) lines.push(['Add a room to start', '—']);
    }
    if (state.mode === 'items') {
      const picked = Object.entries(state.items).filter(([, v]) => v > 0);
      const prices = Object.fromEntries(ITEMS);
      picked.forEach(([n, v]) => { const p = prices[n] * v; base += p; lines.push([`${v}× ${n}`, money(p)]); });
      if (picked.length && base < MIN) { lines.push(['Minimum pickup', money(MIN)]); base = MIN; }
      if (base > 699) lines.push(['💡 Tip', 'A load price may be cheaper']);
      label = picked.map(([n, v]) => `${v}× ${n}`).join(', ');
      if (!picked.length) lines.push(['Pick an item to start', '—']);
    }
    let extra = 0; const ex = [];
    $$('.extras input:checked').forEach(i => {
      const p = +i.dataset.price; extra += p;
      const t = i.parentElement.textContent.trim();
      if (p) { lines.push([t, '+' + money(p)]); ex.push(t); }
    });
    const total = base ? base + extra : 0;
    const low = r5(total * SPREAD[0]), high = r5(total * SPREAD[1]);
    const lo = $('#qLow'), hi = $('#qHigh');
    if (lo.textContent !== money(low)) { lo.parentElement.classList.remove('bump'); void lo.offsetWidth; lo.parentElement.classList.add('bump'); }
    lo.textContent = money(low); hi.textContent = money(high);
    $('#qMeter').style.width = Math.min(100, Math.max(4, total / 10)) + '%';
    $('#qLines').innerHTML = lines.map(([a, b]) => `<li><span>${a}</span><span>${b}</span></li>`).join('');
    const modeName = { load: 'By truck load', sqft: 'By square feet', rooms: 'By room', items: 'By item' }[state.mode];
    last = { low, high, summary: total ? `${modeName}: ${label}${ex.length ? ' + ' + ex.join(', ') : ''} → est. ${money(low)}–${money(high)}` : '' };
  }
  calc();

  /* ---------- Estimate → form ---------- */
  const form = $('#quoteForm');
  const attachBox = $('#estAttached');
  $('#useEstimate').onclick = () => {
    if (!last.summary) { $('.est-tabs').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    form.estimate.value = last.summary;
    $('#estAttachedText').textContent = last.summary;
    attachBox.hidden = false;
    const jt = state.mode === 'items' && Object.values(state.items).reduce((a, b) => a + b, 0) <= 2 ? 'Single item' : 'Residential';
    if (!form.jobType.value) selectPill(jt);
    progress();
    $('#contact').scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => form.name.focus({ preventScroll: true }), 700);
  };
  $('#estRemove').onclick = () => { form.estimate.value = ''; attachBox.hidden = true; };

  /* ---------- Form ---------- */
  const pills = $$('#jobPills .pill');
  function selectPill(v) { pills.forEach(p => p.classList.toggle('active', p.dataset.v === v)); form.jobType.value = v; $('#jobPills').classList.remove('invalid'); progress(); }
  pills.forEach(p => p.onclick = () => selectPill(p.dataset.v));

  const req = ['name', 'phone', 'area', 'details'];
  function progress() {
    const done = req.filter(n => form[n].value.trim()).length + (form.jobType.value ? 1 : 0);
    $('#formBar').style.width = (done / (req.length + 1)) * 100 + '%';
  }
  form.addEventListener('input', e => { e.target.classList.remove('invalid'); progress(); });

  const msg = $('#formMsg');
  function smsLink(d) {
    const body = `Hi DUMPD! Quote request from ${d.name} (${d.phone}) — ${d.area}. ${d.jobType}. ${d.timing}. ${d.details}${d.estimate ? ' | ' + d.estimate : ''}`;
    return `sms:${PHONE}?&body=${encodeURIComponent(body)}`;
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (form.company_website.value) return; // bot
    let ok = true;
    req.forEach(n => { if (!form[n].value.trim()) { form[n].classList.add('invalid'); ok = false; } });
    if (form.phone.value && form.phone.value.replace(/\D/g, '').length < 10) { form.phone.classList.add('invalid'); ok = false; }
    if (!form.jobType.value) { $('#jobPills').classList.add('invalid'); ok = false; }
    if (!ok) { msg.hidden = false; msg.className = 'form-msg err'; msg.textContent = 'Please fill in the highlighted fields.'; return; }

    const data = Object.fromEntries(new FormData(form).entries());
    delete data.company_website;
    const btn = $('#submitBtn'); btn.disabled = true; btn.textContent = 'Sending…';
    try {
      const res = await fetch('/api/quote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      if (!res.ok) throw new Error('send failed');
      msg.hidden = false; msg.className = 'form-msg ok';
      msg.innerHTML = `<b>🎉 Got it, ${escapeHtml(data.name.split(' ')[0])}!</b> DUMPD will reach out shortly with your exact price.<br>Want it even faster? Text us photos of the junk:<br><a class="btn btn-green btn-sm" href="sms:${PHONE}">📷 Text photos</a>`;
      form.reset(); pills.forEach(p => p.classList.remove('active')); form.jobType.value = ''; attachBox.hidden = true; progress();
    } catch {
      msg.hidden = false; msg.className = 'form-msg err';
      msg.innerHTML = `Our form couldn't send right now — but your quote is ready to go. Send it straight to DUMPD:<br>
        <a class="btn btn-green btn-sm" href="${smsLink(data)}">💬 Text it to DUMPD</a>
        <a class="btn btn-ghost btn-sm" href="tel:${PHONE}">📞 Call (775) 993-1760</a>
        <a class="btn btn-ghost btn-sm" href="https://www.instagram.com/dumpdreno/" target="_blank" rel="noopener">📸 DM on Instagram</a>`;
    } finally { btn.disabled = false; btn.textContent = 'Send My Free Quote Request →'; }
  });
  const escapeHtml = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- Before / After ---------- */
  const baR = $('#baRange'), baB = $('#baBefore'), baH = $('#baHandle');
  const ba = () => { baB.style.clipPath = `inset(0 ${100 - baR.value}% 0 0)`; baH.style.left = baR.value + '%'; };
  baR.oninput = ba; ba();

  /* ---------- Reels modal ---------- */
  const modal = $('#modal'), mv = $('#modalVideo');
  $$('.reel').forEach(r => r.onclick = () => { mv.src = r.dataset.src; modal.hidden = false; mv.play().catch(() => {}); });
  const close = () => { mv.pause(); mv.removeAttribute('src'); mv.load(); modal.hidden = true; };
  $('#modalX').onclick = close;
  modal.onclick = e => { if (e.target === modal) close(); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) close(); });
})();
