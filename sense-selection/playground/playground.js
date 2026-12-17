(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s);
  const PG = document.getElementById("pg"), PGB = "playground/";
  const el = (t, a, h) => { const e = document.createElement(t); if (a) for (const k in a) { if (k === "class") e.className = a[k]; else if (k === "style") e.style.cssText = a[k]; else e.setAttribute(k, a[k]); } if (h != null) e.innerHTML = h; return e; };
  const RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NAMES = { sd15: "SD1.5", sdxl: "SDXL", sd35m: "SD3.5-M", flux_schnell: "FLUX.1-schnell" };
  function toast(t) { const e = $("#toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(() => e.classList.remove("on"), 2200); }
  function css(v) { return getComputedStyle(PG).getPropertyValue(v).trim(); }
  function seg(box, opts, cur, cb) {
    box.innerHTML = "";
    opts.forEach((o) => {
      const b = el("button", { "aria-pressed": String(o.v === cur) }, o.t);
      if (o.dis) b.disabled = true;
      if (o.title) b.title = o.title;
      b.onclick = () => { if (b.disabled) return; [...box.children].forEach((c) => c.setAttribute("aria-pressed", "false")); b.setAttribute("aria-pressed", "true"); cb(o.v); };
      box.appendChild(b);
    });
  }
  function bindSeg(box, cb) { box.querySelectorAll("button").forEach((b) => (b.onclick = () => { box.querySelectorAll("button").forEach((c) => c.setAttribute("aria-pressed", String(c === b))); cb(b.dataset.v); })); }
  // atlas tile as CSS background
  function bg(node, url, i, cols, rows) {
    const c = i % cols, r = Math.floor(i / cols);
    node.style.backgroundImage = `url("${PGB}${url}?v=202612170734")`;
    node.style.backgroundSize = `${cols * 100}% ${rows * 100}%`;
    node.style.backgroundPosition = `${cols > 1 ? (c / (cols - 1)) * 100 : 0}% ${rows > 1 ? (r / (rows - 1)) * 100 : 0}%`;
  }

  // ---------- theme: follow the page's toggle ----------
  function redrawAll() { if (MX.K) { drawDisk(); } }
  new MutationObserver(() => redrawAll()).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  // ---------- sense colours ----------
  const SPAL = ["--s0", "--s1", "--s2", "--s3", "--s4"];
  // the transplant uses its own two sense colours (gold, teal): blue and orange there mean recipient and donor
  function mixColor(order, l) { const i = order.indexOf(String(l)); return i === 0 || i === 1 ? `var(${["--s2", "--s3"][i]})` : senseColor(order, l); }
  function senseColor(order, l) {
    if (l == null || l === "?") return "transparent";
    l = String(l);
    if (l === "no_majority" || l === "no majority") return "var(--nom)";
    const i = order.indexOf(l);
    if (i >= 0 && i < SPAL.length) return `var(${SPAL[i]})`;
    return "var(--oth)";
  }
  const pretty = (l) => (l === "no_majority" || l === "no majority" ? "no majority" : l);

  // =========================================================
  // COLLAPSE
  // =========================================================
  const CL = { D: null, w: null, mode: "ctx" };
  const GLOSS = (w, s) => `${w}, ${s}`;
  // senses shown in Glossed mode: a word can name its own pair (e.g. a sense the models never draw unprompted)
  const GS = (W) => W.gsenses || W.senses;
  function cInit(D) {
    CL.D = D; CL.w = D.words[Math.floor(Math.random() * D.words.length)];
    seg($("#cWords"), D.words.slice().sort((a, b) => a.word.localeCompare(b.word)).map((W) => ({ v: W.id, t: W.word, title: W.prompt })), CL.w.id, (v) => { CL.w = D.words.find((W) => W.id === v); cRender(); });
    // a mouse wheel scrolls the word row sideways when it overflows
    $("#cWords").addEventListener("wheel", (e) => { const w = e.currentTarget; if (w.scrollWidth <= w.clientWidth + 1 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; w.scrollLeft += e.deltaY; e.preventDefault(); }, { passive: false });
    cRender();
  }
  function cOrder(W) {
    // every real sense seen for this word in any model, bare or sentence; the two named senses first
    const JUNK = ["other", "multiple", "unclear", "no_majority", "no majority"];
    const o = W.senses.slice(), tally = {};
    D_models().forEach((m) => { const e = W.m[m], bc = e.bare_counts || {}; Object.keys(bc).forEach((k) => (tally[k] = (tally[k] || 0) + bc[k])); (e.ctx || []).concat(e.bare || []).forEach((l) => (tally[l] = (tally[l] || 0) + 1)); });
    Object.keys(tally).filter((k) => tally[k] > 0 && !JUNK.includes(k) && !o.includes(k)).sort((a, b) => tally[b] - tally[a]).forEach((k) => o.push(k));
    return o;
  }
  function D_models() { return CL.D.models; }
  // senses to list: every sense of the word, except bass's "sound" and bow's "bend"
  function cShown(W, order, mode) {
    return order.filter((s) => !(W.id === "bass" && s === "sound") && !(W.id === "bow" && s === "bend"));
  }
  function cRender() {
    LOOP.t0 = performance.now(); LOOP.n = 0; LOOP.sched = rowSched(CL.D.models.length * (CL.mode === "gloss" ? 2 : 1)); hideZoom();
    const W = CL.w, D = CL.D;
    seg($("#cMode"), [
      { v: "ctx", t: "Sentence" },
      { v: "bare", t: "Bare" },
      { v: "gloss", t: "Glossed" },
    ], CL.mode, (v) => { CL.mode = v; cRender(); });
    const order = cOrder(W);
    const shown = cShown(W, order, CL.mode), padN = Math.max(cShown(W, order, "bare").length, cShown(W, order, "ctx").length, 3);
    // every mode lists the same number of fixed-height rows, so the name and bars never move
    const padTo = (st, from) => { for (let k = from; k < padN; k++) { st.appendChild(el("span", { class: "chip cstat", "aria-hidden": "true", style: "visibility:hidden" }, "<i></i>&nbsp;")); st.appendChild(el("div", { "aria-hidden": "true" })); } };
    // prompt line
    const P = $("#cPrompt");
    const swap = !!CL.pwid && CL.pwid !== W.id;
    const morph = !RM && CL.pm && (CL.pm !== CL.mode || swap) && !!P.animate;
    const olds = morph ? [...P.querySelectorAll("q:not(.pghost)")].filter((q) => q.querySelector(".pw")).map((q) => ({ node: q.cloneNode(true), r: zrect(q), w: zrect(q.querySelector(".pw")) })) : [];
    CL.pm = CL.mode; CL.pwid = W.id;
    P.innerHTML = promptHTML(W, CL.mode);
    P.classList.toggle("split", CL.mode === "gloss");
    fitPrompt();
    if (morph && olds.length) promptMorph(P, olds, swap);
    // legend
    const used = new Set();
    D.models.forEach((m) => { const e = W.m[m]; const arr = CL.mode === "bare" ? (e.bare || Object.keys(e.bare_counts || {}).filter((k) => (e.bare_counts || {})[k] > 0)) : CL.mode === "ctx" ? e.ctx : e.gloss || []; arr.forEach((l) => used.add(l)); });
    
    
    
    // models
    const box = $("#cModels"); box.innerHTML = "";
    let missing = 0;
    D.models.forEach((m, mi) => {
      const e = W.m[m];
      const row = el("div", { class: "cmodel" });
      const left = el("div");
      left.appendChild(el("div", { class: "cname" }, D.names[mi]));
      const right = el("div");
      let counts = {}, n = 0, statTxt = "";
      if (CL.mode === "gloss") {
        const g = el("div", { class: "gsp" }), st = el("div", { class: "glstat" }), halves = [];
        [0, 1].forEach((k) => {
          
          const s = GS(W)[k];
          const labs = e.gloss ? e.gloss.slice(k * 8, k * 8 + 8) : null;
          const hit = labs ? labs.filter((l) => l === s).length : null;
          
          const grid = el("div", { class: "cstrip half" }); g.appendChild(grid);
          for (let i = 0; i < 8; i++) { const t = el("div", { class: "tile" }); if (labs || e.gloss8) { const l = labs ? labs[i] : null; if (l) t.title = pretty(l); bg(t, `collapse/${m}_${W.id}_gloss.jpg`, k * 8 + i, 16, 1); t.style.setProperty("--sc", senseColor(order, l)); } else t.classList.add("ph"); t.style.animationDelay = RM ? "0s" : (i * 18 + k * 60) + "ms"; grid.appendChild(t); }
          halves.push(grid);
          
          if (labs) { counts[s] = (counts[s] || 0) + hit; } n += 8;
        });
        statTxt = "";
        // Glossed: the sense rows become the drawn-when-named meter, so the dots sit where the first two bars sit in Sentence and Bare
        row.classList.add("gl");
        left.appendChild(st);
        // drawn-when-named meter: 8 dots per named sense, filled for each image that shows it (overlaid, so the row height stays put)
        const mt = st;
        [0, 1].forEach((k) => {
          const s = GS(W)[k], labs = e.gloss ? e.gloss.slice(k * 8, k * 8 + 8) : null;
          const r = el("div", { class: "gm", title: labs ? `${s}: ${labs.filter((l) => l === s).length} of 8` : s });
          for (let i = 0; i < 8; i++) { const d = el("i"); if (labs && labs[i] === s) d.style.background = senseColor(order, s); r.appendChild(d); }
          mt.appendChild(r);
        });
        mt.appendChild(el("div", { class: "gml" }, "Sense drawn"));
        if (!e.gloss) mt.querySelectorAll(".gm, .gml").forEach((x) => (x.style.visibility = "hidden"));   // glossed images not labelled yet
        // blank rows so Glossed keeps the same row height as Bare and Sentence
        padTo(st, 3);
        right.appendChild(g);
        // each sense column takes its own turn on the shared beat, one column at a time
        halves.forEach((h) => pagerSync(h, 8, 4));
      } else {
        let labs = null, url = null;
        if (CL.mode === "ctx") { labs = e.ctx; url = `collapse/${m}_${W.id}_ctx.jpg`; }
        else if (e.bare16) { labs = e.bare ? e.bare.slice(0, 16) : Array(16).fill(null); url = `collapse/${m}_${W.id}_bare16.jpg`; }
        else if (e.bare) { labs = e.bare; url = `collapse/${m}_${W.word}_bare.jpg`; }
        if (CL.mode === "bare") { counts = Object.assign({}, e.bare_counts || {}); n = 64; }
        else { labs.forEach((l) => (counts[l] = (counts[l] || 0) + 1)); n = labs.length; }
        const ranked = Object.keys(counts).filter((k) => counts[k] > 0 && !["other", "multiple", "unclear", "no_majority"].includes(k)).sort((a, b) => counts[b] - counts[a]).slice(0, 2);
        const st = el("div", { class: "glstat" });
        const tot = order.reduce((a, s) => a + (counts[s] || 0), 0);
        shown.forEach((s) => sRow(st, order, s, tot ? (counts[s] || 0) / tot : 0));
        padTo(st, shown.length);
        left.appendChild(st);
        const bar = el("div", { class: "cbar" });
        order.concat(Object.keys(counts).filter((k) => !order.includes(k))).forEach((l) => { if (counts[l]) { const s = el("span", { title: `${pretty(l)}: ${counts[l]}` }); s.style.background = senseColor(order, l); s.style.flexGrow = counts[l]; bar.appendChild(s); } });
        const rest = n - Object.values(counts).reduce((a, b) => a + b, 0);
        if (rest > 0) { const s = el("span", { title: `unlisted / unclear: ${rest}` }); s.style.background = "var(--nom)"; s.style.flexGrow = rest; bar.appendChild(s); }

        let rows = url && labs ? Math.max(1, Math.ceil(labs.length / 16)) : 4;
        if (CL.mode === "ctx" && e.ctx16) { labs = e.ctx.slice(0, 16); url = `collapse/${m}_${W.id}_ctx16.jpg`; rows = 1; }   // 384 px census seeds 0-15
        const hide = CL.mode === "ctx" ? e.hide || [] : [];
        const keep = url ? labs.map((l, i) => i).filter((i) => !hide.includes(i) && !["other", "multiple", "unclear", "no_majority"].includes(labs[i])).slice(0, 16) : [];
        const N = url ? keep.length : 8;
        const grid = el("div", { class: "cstrip" });
        for (let i = 0; i < N; i++) {
          const t = el("div", { class: "tile" });
          if (url) { const j = keep[i]; bg(t, url, j, 16, rows); t.style.setProperty("--sc", senseColor(order, labs[j])); if (labs[j]) t.title = pretty(labs[j]); }
          else t.classList.add("ph");
          t.style.animationDelay = RM ? "0s" : Math.min(i, 8) * 24 + "ms";
          grid.appendChild(t);
        }
        right.appendChild(grid);
        if (!url) { missing++; }
        else if (N > 1) { pager(grid, N, D.names[mi], 8); } else if (0) {
          const sl = el("div", { class: "cslide" });
          const prev = el("button", { class: "arr l", "aria-label": `Previous ${D.names[mi]} images` }, "&lsaquo;");
          const next = el("button", { class: "arr r", "aria-label": `Next ${D.names[mi]} images` }, "&rsaquo;");
          let cur = 0;
          const show = (v, scroll) => { cur = Math.max(0, Math.min(N - 8, v)); if (scroll) grid.scrollLeft = pos(cur); prev.disabled = cur === 0; next.disabled = cur >= N - 8; };
          prev.onclick = () => show(cur - 8, true);
          next.onclick = () => show(cur + 8, true);
          let dId = null, dX = 0, dL = 0;
          grid.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse" || e.button !== 0) return; dId = e.pointerId; dX = e.clientX; dL = grid.scrollLeft; grid.setPointerCapture(e.pointerId); grid.classList.add("drag"); e.preventDefault(); });
          grid.addEventListener("pointermove", (e) => { if (e.pointerId !== dId) return; grid.scrollLeft = dL - (e.clientX - dX); });
          const dEnd = (e) => { if (e.pointerId !== dId) return; dId = null; grid.classList.remove("drag"); const w = pos(1) || 1; const v = Math.max(0, Math.min(N - 8, Math.round(grid.scrollLeft / w))); grid.scrollTo({ left: pos(v), behavior: RM ? "auto" : "smooth" }); };
          grid.addEventListener("pointerup", dEnd); grid.addEventListener("pointercancel", dEnd);
          const lab = el("span", null, `1–8 of ${N}`);
          const pos = (v) => grid.children[v].offsetLeft - grid.children[0].offsetLeft;
          if (0) (() => { const v = 0; lab.textContent = `${v + 1}–${v + 8} of ${N}`; });
          grid.addEventListener("scroll", () => { const w = pos(1) || 1; const v = Math.max(0, Math.min(N - 8, Math.round(grid.scrollLeft / w))); show(v, false); return; lab.textContent = `${v + 1}–${v + 8} of ${N}`; }, { passive: true });
          const wr = el("div", { class: "cview" }); grid.replaceWith(wr); wr.appendChild(grid); wr.appendChild(prev); wr.appendChild(next); show(0, false);
        }
      }
      row.appendChild(left); row.appendChild(right); box.appendChild(row);
    });
  }

  function promptHTML(W, mode) {
    if (mode === "bare") return promptQ(W.word, W.word);
    if (mode === "ctx") return promptQ(W.prompt, W.word);
    return `<span></span><div class="gsp">${promptQ(GLOSS(W.word, GS(W)[0]), W.word)}${promptQ(GLOSS(W.word, GS(W)[1]), W.word)}</div>`;
  }
  // keep the prompt line as tall as the tallest of the three modes, so the image rows never move
  function fitPrompt() {
    const P = $("#cPrompt"); if (!CL.w || !P.clientWidth) return;
    const m = el("div", { class: "prompt", "aria-hidden": "true" });
    m.style.cssText = `position:absolute;visibility:hidden;pointer-events:none;left:0;top:0;margin:0;width:${P.clientWidth}px`;
    PG.appendChild(m);
    let h = 0;
    ["bare", "gloss", "ctx"].forEach((md) => { m.innerHTML = promptHTML(CL.w, md); m.classList.toggle("split", md === "gloss"); h = Math.max(h, m.offsetHeight); });
    m.remove();
    P.style.minHeight = h + "px";
  }
  window.addEventListener("resize", fitPrompt);

  // prompt text split around the word: “before | word | after”
  function promptQ(text, word) {
    const m = new RegExp("\\b" + word + "\\b", "i").exec(text);
    const i = m ? m.index : 0, w = m ? m[0] : text;
    const b = m ? text.slice(0, i) : "", a = m ? text.slice(i + w.length) : "";
    const bt = b.replace(/\s+$/, ""), bs = b.slice(bt.length), at = a.replace(/^\s+/, ""), as = a.slice(0, a.length - at.length);
    return `<q><span class="pb">“${bt}</span>${bs}<span class="pw">${w}</span>${as}<span class="pa">${at}”</span></q>`;
  }
  // morph: the word slides (and splits or merges) while the text around it unfurls from it or folds into it
  // swap (a new word): the old word blurs out and the new one blurs in where it stood, before the new prompt unfurls from it
  function promptMorph(P, olds, swap) {
    const PR = zrect(P);
    const news = [...P.querySelectorAll("q:not(.pghost)")];
    if (!news.length) return;
    const nw = news.map((q) => zrect(q.querySelector(".pw")));
    const D = 620, E = "cubic-bezier(.2,.75,.2,1)";
    const OPEN = "inset(-30% 0 -30% 0)", SHUT_L = "inset(-30% 0 -30% 100%)", SHUT_R = "inset(-30% 100% -30% 0)";
    news.forEach((q, j) => {
      const o = olds[Math.min(j, olds.length - 1)].w, n = nw[j];
      const pw = q.querySelector(".pw"), lag = swap ? 0.45 : 0.3;
      pw.animate([{ transform: `translate(${o.left - n.left}px, ${o.top - n.top}px)` }, { transform: "none" }], { duration: D, easing: E });
      if (swap) pw.animate([{ opacity: 0, filter: "blur(3px)" }, { opacity: 0, filter: "blur(3px)", offset: 0.25 }, { opacity: 1, filter: "blur(0)" }], { duration: D * 0.5, easing: E });
      q.querySelector(".pb").animate([{ clipPath: SHUT_L, opacity: 0 }, { clipPath: OPEN, opacity: 1 }], { duration: D, delay: D * lag, easing: E, fill: "backwards" });
      q.querySelector(".pa").animate([{ clipPath: SHUT_R, opacity: 0 }, { clipPath: OPEN, opacity: 1 }], { duration: D, delay: D * lag, easing: E, fill: "backwards" });
    });
    olds.forEach((o, i) => {
      const n = nw[Math.min(i, nw.length - 1)], g = o.node;
      g.classList.add("pghost"); g.setAttribute("aria-hidden", "true");
      g.style.cssText = `position:absolute;left:${o.r.left - PR.left}px;top:${o.r.top - PR.top}px;margin:0;white-space:nowrap;pointer-events:none`;
      P.appendChild(g);
      const an = g.animate([{ transform: "none" }, { transform: `translate(${n.left - o.w.left}px, ${n.top - o.w.top}px)` }], { duration: D, easing: E, fill: "forwards" });
      if (swap) g.querySelector(".pw").animate([{ opacity: 1, filter: "blur(0)" }, { opacity: 0, filter: "blur(3px)" }], { duration: D * 0.28, easing: E, fill: "forwards" });
      else g.querySelector(".pw").style.visibility = "hidden";
      g.querySelector(".pb").animate([{ clipPath: OPEN, opacity: 1 }, { clipPath: SHUT_L, opacity: 0 }], { duration: D * 0.55, easing: E, fill: "forwards" });
      g.querySelector(".pa").animate([{ clipPath: OPEN, opacity: 1 }, { clipPath: SHUT_R, opacity: 0 }], { duration: D * 0.55, easing: E, fill: "forwards" });
      an.onfinish = () => g.remove();
    });
  }

  // strip that scrolls itself in a seamless loop; drag, swipe or wheel still scroll it by hand
  function pager(grids, N, name, per) { return pagerSync(grids, N, per); }
  // drives one or more strips as one: a glossed row's two halves step, drag and loop together
  function pagerSync(grids, N, per) {
    grids = [].concat(grids); per = per || 8;
    grids.forEach((g) => { const w = el("div", { class: "cview" }); g.replaceWith(w); w.appendChild(g); });
    if (N < 2) return;
    // clone from the start until a full loop plus a visible row's worth sits in the strip, so short rows loop too
    grids.forEach((g) => { const src = [...g.children].slice(0, N); for (let i = 0; g.children.length < N + per + 1; i++) { const c = src[i % N].cloneNode(true); c.setAttribute("aria-hidden", "true"); g.appendChild(c); } g.style.scrollSnapType = "none"; g.style.scrollBehavior = "auto"; });
    const grid = grids[0], r = LOOP.n++;
    const pos = (i) => grid.children[i].offsetLeft - grid.children[0].offsetLeft;
    const period = () => pos(N);
    let idx = 0, anim = null, dirty = false, hold = 0, hover = false, dId = null, dG = null, dX = 0, dL = 0, seen = 0, next = nextMove(r, LOOP.t0);
    const beat = (t) => nextMove(r, t);
    const setX = (v) => { grids.forEach((g) => (g.scrollLeft = v)); seen = grid.scrollLeft; };
    const unwrap = () => { const p = period(); if (p > 0 && grid.scrollLeft >= p - 1) setX(grid.scrollLeft - p); };
    const touched = (ms) => { anim = null; dirty = true; hold = Math.max(hold, performance.now() + ms); hideZoom(); };
    const edge = () => { const p = period(); if (p <= 0) return; const mx = grid.scrollWidth - grid.clientWidth; if (grid.scrollLeft <= 0) setX(grid.scrollLeft + p); else if (grid.scrollLeft >= mx - 1) setX(grid.scrollLeft - p); };
    grids.forEach((g) => {
      g.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse" || e.button !== 0) return; dId = e.pointerId; dG = g; dX = e.clientX; dL = g.scrollLeft; g.setPointerCapture(e.pointerId); grids.forEach((h) => h.classList.add("drag")); touched(0); e.preventDefault(); });
      g.addEventListener("pointermove", (e) => { if (e.pointerId !== dId || g !== dG) return; let v = dL - (e.clientX - dX); const p = period(); if (p > 0) { while (v < 0) { v += p; dL += p; } while (v >= p) { v -= p; dL -= p; } } setX(v); });
      const dEnd = (e) => { if (e.pointerId !== dId || g !== dG) return; dId = null; dG = null; grids.forEach((h) => h.classList.remove("drag")); unwrap(); touched(700); };
      g.addEventListener("pointerup", dEnd); g.addEventListener("pointercancel", dEnd);
      g.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") hover = true; });
      g.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { hover = false; hold = Math.max(hold, performance.now() + 400); } });
      g.addEventListener("touchstart", () => touched(1500), { passive: true });
      g.addEventListener("wheel", () => touched(1200), { passive: true });
      g.addEventListener("scroll", () => { if (Math.abs(g.scrollLeft - seen) > 2) { setX(g.scrollLeft); if (dId == null) edge(); touched(1200); } }, { passive: true });
    });
    const go = (to, dur, now) => { anim = { from: grid.scrollLeft, to: pos(to), i: to, t: now, d: dur }; };
    const step = (now) => {
      if (!grid.isConnected) return;
      if (anim) {
        const k = Math.min(1, (now - anim.t) / anim.d);
        setX(anim.from + (anim.to - anim.from) * ease(k));
        if (k >= 1) { idx = anim.i; anim = null; if (idx >= N) { idx -= N; setX(pos(idx)); } }
        if (ZM.tile && grids.some((g) => g.contains(ZM.tile))) placeZoom();
      } else if (!hover && dId == null && now >= hold) {
        if (dirty) { dirty = false; const w = pos(1) || 1; if (Math.floor((grid.scrollLeft + 1) / w) < 1) setX(grid.scrollLeft + period()); const i = Math.max(0, Math.min(N, Math.floor((grid.scrollLeft + 1) / w) - 1)); go(i, LOOP.DUR, now); next = beat(now + 1100); }
        else if (now >= next) { if (now - next > 200) next = beat(now); else { if (idx <= 0) { idx = N; setX(pos(N)); } go(idx - 1, LOOP.DUR, now); next = beat(now + 1); } }
      }
      requestAnimationFrame(step);
    };
    if (RM) return;
    requestAnimationFrame(step);
  }
  function pagerCont(grid, N, name, per) {
    per = per || 8;
    const wr = el("div", { class: "cview" }); grid.replaceWith(wr); wr.appendChild(grid);
    if (N <= per) return;
    [...grid.children].slice(0, per).forEach((t) => { const c = t.cloneNode(true); c.setAttribute("aria-hidden", "true"); grid.appendChild(c); });
    grid.style.scrollSnapType = "none"; grid.style.scrollBehavior = "auto";
    const period = () => grid.children[N].offsetLeft - grid.children[0].offsetLeft;
    let x = 0, seen = 0, hold = 0, last = 0, hover = false, dId = null, dX = 0, dL = 0;
    const wrap = () => { const p = period(); if (p > 0 && grid.scrollLeft >= p) grid.scrollLeft -= p; x = seen = grid.scrollLeft; };
    const pause = (ms) => { hold = Math.max(hold, performance.now() + ms); };
    grid.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse" || e.button !== 0) return; dId = e.pointerId; dX = e.clientX; dL = grid.scrollLeft; grid.setPointerCapture(e.pointerId); grid.classList.add("drag"); e.preventDefault(); });
    grid.addEventListener("pointermove", (e) => { if (e.pointerId !== dId) return; grid.scrollLeft = dL - (e.clientX - dX); });
    const dEnd = (e) => { if (e.pointerId !== dId) return; dId = null; grid.classList.remove("drag"); wrap(); pause(1500); };
    grid.addEventListener("pointerup", dEnd); grid.addEventListener("pointercancel", dEnd);
    grid.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") hover = true; });
    grid.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { hover = false; pause(600); } });
    grid.addEventListener("touchstart", () => pause(2500), { passive: true });
    grid.addEventListener("wheel", () => pause(2500), { passive: true });
    grid.addEventListener("scroll", () => { if (Math.abs(grid.scrollLeft - seen) > 2) { if (dId == null) wrap(); else seen = grid.scrollLeft; pause(2500); } }, { passive: true });
    if (RM) return;
    const step = (now) => {
      if (!grid.isConnected) return;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now;
      const p = period();
      if (p > 0 && !hover && dId == null && now > hold) {
        x += (dt * (p / N)) / 1.6;
        if (x >= p) x -= p;
        grid.scrollLeft = x; seen = grid.scrollLeft;
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  function pagerOld(grid, N, name, per) {
    per = per || 8;
    const prev = el("button", { class: "arr l", "aria-label": `Previous ${name} images` }, "&lsaquo;");
    const next = el("button", { class: "arr r", "aria-label": `Next ${name} images` }, "&rsaquo;");
    let cur = 0;
    const pos = (v) => grid.children[v].offsetLeft - grid.children[0].offsetLeft;
    const show = (v, scroll) => { cur = Math.max(0, Math.min(N - per, v)); if (scroll) grid.scrollLeft = pos(cur); prev.disabled = cur === 0; next.disabled = cur >= N - per; };
    prev.onclick = () => show(cur - per, true);
    next.onclick = () => show(cur + per, true);
    let dId = null, dX = 0, dL = 0;
    grid.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse" || e.button !== 0) return; dId = e.pointerId; dX = e.clientX; dL = grid.scrollLeft; grid.setPointerCapture(e.pointerId); grid.classList.add("drag"); e.preventDefault(); });
    grid.addEventListener("pointermove", (e) => { if (e.pointerId !== dId) return; grid.scrollLeft = dL - (e.clientX - dX); });
    const dEnd = (e) => { if (e.pointerId !== dId) return; dId = null; grid.classList.remove("drag"); const w = pos(1) || 1; const v = Math.max(0, Math.min(N - per, Math.round(grid.scrollLeft / w))); grid.scrollTo({ left: pos(v), behavior: RM ? "auto" : "smooth" }); };
    grid.addEventListener("pointerup", dEnd); grid.addEventListener("pointercancel", dEnd);
    grid.addEventListener("scroll", () => { const w = pos(1) || 1; show(Math.round(grid.scrollLeft / w), false); }, { passive: true });
    const wr = el("div", { class: "cview" }); grid.replaceWith(wr); wr.appendChild(grid); wr.appendChild(prev); wr.appendChild(next); show(0, false);
  }

  // rows step one image at a time on a shared beat, each row a little after the one above
  const LOOP = { t0: 0, n: 0, PER: 3400, STAG: 240, DUR: 800, FIRST: 600, sched: null };
  // a deliberate cycle of about 16 moves: every row steps once per beat, in a new order each beat;
  // each row takes a different turn from beat to beat and neighbouring rows seldom follow each other
  function rowSched(n) {
    const B = Math.max(1, Math.min(n, Math.round(16 / n)));
    const shuf = () => { const o = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
    let best = null, bs = Infinity;
    for (let t = 0; t < 800 && bs > 0; t++) {
      const S = Array.from({ length: B }, shuf), f = S.flat();
      let s = 0;
      for (let i = 0; i < f.length; i++) { const d = Math.abs(f[i] - f[(i + 1) % f.length]); if (d === 0) s += 10; else if (d === 1) s += (i + 1) % n ? 3 : 1; }
      for (let r = 0; r < n; r++) s += 2 * (B - new Set(S.map((o) => o.indexOf(r))).size);
      if (s < bs) { bs = s; best = S; }
    }
    return { C: B * LOOP.PER, off: Array.from({ length: n }, (_, r) => best.map((o, b) => b * LOOP.PER + o.indexOf(r) * LOOP.STAG)) };
  }
  // next scheduled step for row r at or after time t
  function nextMove(r, t) {
    const S = LOOP.sched, t1 = LOOP.t0 + LOOP.FIRST;
    const o = S && S.off[r] ? S.off[r] : [r * LOOP.STAG], C = S ? S.C : LOOP.PER;
    const k = Math.max(0, Math.floor((t - t1) / C));
    for (let kk = k; kk <= k + 1; kk++) for (const x of o) { const v = t1 + kk * C + x; if (v >= t) return v; }
    return t1 + (k + 2) * C + o[0];
  }
  // rows take their turns in a shuffled order, never two neighbours one after the other
  function rowOrder(n) {
    let o;
    do { o = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } }
    while (n > 3 && o.some((v, i) => i && Math.abs(v - o[i - 1]) === 1));
    return o;
  }
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function pagerLoop(grid, N, per) {
    per = per || 8;
    const wr = el("div", { class: "cview" }); grid.replaceWith(wr); wr.appendChild(grid);
    if (N <= per) return;
    [...grid.children].slice(0, per + 1).forEach((t) => { const c = t.cloneNode(true); c.setAttribute("aria-hidden", "true"); grid.appendChild(c); });
    grid.style.scrollSnapType = "none"; grid.style.scrollBehavior = "auto";
    const r = LOOP.n++;
    const pos = (i) => grid.children[i].offsetLeft - grid.children[0].offsetLeft;
    const period = () => pos(N);
    let idx = 0, anim = null, dirty = false, hold = 0, hover = false, dId = null, dX = 0, dL = 0, seen = 0, next = nextMove(r, LOOP.t0);
    const beat = (t) => nextMove(r, t);
    const setX = (v) => { grid.scrollLeft = v; seen = grid.scrollLeft; };
    const unwrap = () => { const p = period(); if (p > 0 && grid.scrollLeft >= p - 1) setX(grid.scrollLeft - p); };
    const touched = (ms) => { anim = null; dirty = true; hold = Math.max(hold, performance.now() + ms); hideZoom(); };
    grid.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse" || e.button !== 0) return; dId = e.pointerId; dX = e.clientX; dL = grid.scrollLeft; grid.setPointerCapture(e.pointerId); grid.classList.add("drag"); touched(0); e.preventDefault(); });
    grid.addEventListener("pointermove", (e) => { if (e.pointerId !== dId) return; let v = dL - (e.clientX - dX); const p = period(); if (p > 0) { while (v < 0) { v += p; dL += p; } while (v >= p) { v -= p; dL -= p; } } grid.scrollLeft = v; seen = grid.scrollLeft; });
    // native swipe or wheel: jump by one loop at either end so it never hits a wall
    const edge = () => { const p = period(); if (p <= 0) return; const mx = grid.scrollWidth - grid.clientWidth; if (grid.scrollLeft <= 0) setX(grid.scrollLeft + p); else if (grid.scrollLeft >= mx - 1) setX(grid.scrollLeft - p); };
    const dEnd = (e) => { if (e.pointerId !== dId) return; dId = null; grid.classList.remove("drag"); unwrap(); touched(700); };
    grid.addEventListener("pointerup", dEnd); grid.addEventListener("pointercancel", dEnd);
    grid.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") hover = true; });
    grid.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { hover = false; hold = Math.max(hold, performance.now() + 400); } });
    grid.addEventListener("touchstart", () => touched(1500), { passive: true });
    grid.addEventListener("wheel", () => touched(1200), { passive: true });
    grid.addEventListener("scroll", () => { if (Math.abs(grid.scrollLeft - seen) > 2) { seen = grid.scrollLeft; if (dId == null) edge(); touched(1200); } }, { passive: true });
    const go = (to, dur, now) => { anim = { from: grid.scrollLeft, to: pos(to), i: to, t: now, d: dur }; };
    const step = (now) => {
      if (!grid.isConnected) return;
      if (anim) {
        const k = Math.min(1, (now - anim.t) / anim.d);
        setX(anim.from + (anim.to - anim.from) * ease(k));
        if (k >= 1) { idx = anim.i; anim = null; if (idx >= N) { idx -= N; setX(pos(idx)); } }
        if (ZM.tile && grid.contains(ZM.tile)) placeZoom();
      } else if (!hover && dId == null && now >= hold) {
        if (dirty) { dirty = false; const w = pos(1) || 1; if (Math.floor((grid.scrollLeft + 1) / w) < 1) setX(grid.scrollLeft + period()); const i = Math.max(0, Math.min(N, Math.floor((grid.scrollLeft + 1) / w) - 1)); go(i, LOOP.DUR, now); next = beat(now + 1100); }
        else if (now >= next) { if (now - next > 200) next = beat(now); else { if (idx <= 0) { idx = N; setX(pos(N)); } go(idx - 1, LOOP.DUR, now); next = beat(now + 1); } }
      }
      requestAnimationFrame(step);
    };
    if (RM) return;
    requestAnimationFrame(step);
  }
  // hover: a slightly larger copy of the image floats over it, so nothing in the row moves
  const ZM = { el: null, tile: null };
  // the page is zoomed (html { zoom }), so fixed positions are scaled; measure the factor with a probe and undo it
  var ZP;
  function zk() { if (!ZP) { ZP = el("div", { "aria-hidden": "true" }); Object.assign(ZP.style, { position: "fixed", left: "100px", top: "0", width: "100px", height: "1px", visibility: "hidden", pointerEvents: "none" }); PG.appendChild(ZP); } const p = ZP.getBoundingClientRect(); return [p.width / 100 || 1, p.left / 100 || 1]; }
  // a box in CSS pixels of the zoomed page (getBoundingClientRect gives screen pixels)
  function zrect(n) { const r = n.getBoundingClientRect(), q = zk()[0]; return { left: r.left / q, right: r.right / q, top: r.top / q, bottom: r.bottom / q, width: r.width / q, height: r.height / q, x: r.x / q, y: r.y / q }; }
  function placeZoom() { const r = ZM.tile.getBoundingClientRect(), [ks, kp] = zk(); Object.assign(ZM.el.style, { left: r.left / kp + "px", top: r.top / kp + "px", width: r.width / ks + "px", height: r.height / ks + "px" }); }
  function showZoom(t) {
    if (t.classList.contains("ph") || !t.style.backgroundImage) return;
    if (!ZM.el) { ZM.el = el("div", { class: "tzoom", "aria-hidden": "true" }); PG.appendChild(ZM.el); }
    ZM.tile = t; const z = ZM.el;
    z.style.backgroundImage = t.style.backgroundImage; z.style.backgroundSize = t.style.backgroundSize; z.style.backgroundPosition = t.style.backgroundPosition;
    placeZoom(); z.classList.add("on");
  }
  function hideZoom() { if (ZM.el) ZM.el.classList.remove("on"); ZM.tile = null; }
  window.addEventListener("scroll", hideZoom, { passive: true });
  $("#cModels").addEventListener("pointerover", (e) => { const t = e.target.closest(".tile"); if (e.pointerType === "mouse" && t && !t.closest(".drag")) showZoom(t); });
  $("#cModels").addEventListener("pointerout", (e) => { const t = e.target.closest(".tile"); if (t && !t.contains(e.relatedTarget)) hideZoom(); });

  function sRow(st, order, s, frac) {
    st.appendChild(el("span", { class: "chip cstat" }, `<i style="background:${senseColor(order, s)}"></i>${s}`));
    const b = el("div", { class: "sbar" });
    if (frac != null) { const f = el("span"); f.style.width = Math.max(0, Math.min(100, frac * 100)) + "%"; f.style.background = senseColor(order, s); b.appendChild(f); }
    st.appendChild(b);
  }


  // =========================================================
  // MIXER
  // =========================================================
  const MX = { D: null, K: null, R: null, Dn: null, band: "low", ki: 2 };
  // extra track beyond the first and last cutoff, in steps
  const KPAD = 0.35;
  const kFrac = (i) => (i + KPAD) / (MX.D.conds.length - 1 + 2 * KPAD);
  function mInit(D) {
    MX.D = D; const k0 = (D.keys.find((K) => K.key === "sd35m-trunk") || D.keys[0]).key;
    seg($("#mKeys"), D.keys.map((K) => {
      // two thumbnails, one per sense, then the word over the model name
      const n = K.porder.length, cols = 8, rows = Math.ceil(n / cols);
      const th = (s) => { const i = K.porder.indexOf(s), c = i % cols, r = Math.floor(i / cols); return `<i style="background-image:url('${PGB}mix/${K.key}/parents.jpg?v=202612170734');background-size:${cols * 100}% ${rows * 100}%;background-position:${(c / (cols - 1)) * 100}% ${rows > 1 ? (r / (rows - 1)) * 100 : 0}%"></i>`; };
      return { v: K.key, t: `<span class="kth" aria-hidden="true">${th(K.pairs[0].a)}${th(K.pairs[0].b)}</span><span class="ktx"><b>${K.word}</b><small>${K.label}</small></span>`, title: `${K.word}: ${K.senses.join(" / ")} · ${K.label}` };
    }), k0, (v) => mSetKey(v));
    $("#mK").min = -KPAD; $("#mK").max = D.conds.length - 1 + KPAD; $("#mKt").innerHTML = D.conds.map((c, i) => `<button tabindex="-1" data-i="${i}" style="left:calc(11px + (100% - 22px) * ${kFrac(i)})">${c.slice(1)}</button>`).join(""); $("#mKt").onclick = (e) => { const b = e.target.closest("button"); if (b) { MX.ki = +b.dataset.i; mUpdate(); } }; $("#mK").addEventListener("input", (e) => { MX.ki = Math.max(0, Math.min(D.conds.length - 1, Math.round(+e.target.value))); mUpdate(); });
    $("#mK").addEventListener("keydown", (e) => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; const j = e.key === "Home" ? 0 : e.key === "End" ? D.conds.length - 1 : d != null ? MX.ki + d : null; if (j == null) return; e.preventDefault(); MX.ki = Math.max(0, Math.min(D.conds.length - 1, j)); mUpdate(); });
    ["sRec", "sDon"].forEach((id) => {
      const s = $("#" + id);
      // drag one slot onto the other to swap recipient and donor
      s.draggable = true; s.title = "Drag onto the other image to swap";
      s.addEventListener("dragstart", (e) => { e.dataTransfer.setData("text/plain", "slot:" + id); e.dataTransfer.effectAllowed = "move"; });
      s.addEventListener("dragover", (e) => { e.preventDefault(); s.classList.add("over"); });
      s.addEventListener("dragleave", () => s.classList.remove("over"));
      s.addEventListener("drop", (e) => { e.preventDefault(); s.classList.remove("over"); const raw = e.dataTransfer.getData("text/plain"); if (raw.startsWith("slot:")) { if (raw !== "slot:" + id && MX.R != null && MX.Dn != null) { [MX.R, MX.Dn] = [MX.Dn, MX.R]; mUpdate(); } return; } const v = +raw; if (!isNaN(v)) mDrop(id === "sRec" ? "R" : "D", v); });
    });
    mSetKey(k0);
    if (window.ResizeObserver) new ResizeObserver(() => drawArrows()).observe($(".eq"));
    window.addEventListener("resize", drawArrows);
  }
  function senseOf(K, s) { for (const p of K.pairs) { if (p.a === s) return p.sa; if (p.b === s) return p.sb; } return null; }
  function partners(K, s) { const o = new Set(); K.pairs.forEach((p) => { if (p.a === s) o.add(p.b); if (p.b === s) o.add(p.a); }); return o; }
  function pairOf(K, x, y) { return K.pairs.find((p) => (p.a === x && p.b === y) || (p.a === y && p.b === x)); }
  function parBg(node, K, s) { const i = K.porder.indexOf(s); bg(node, `mix/${K.key}/parents.jpg`, i, 8, Math.ceil(K.porder.length / 8)); }
  function mSetKey(key) {
    const K = MX.D.keys.find((k) => k.key === key); MX.K = K;
    const cx = K.pairs.filter((p) => p.kind === "cross"), p0 = (cx.length ? cx : K.pairs)[Math.floor(Math.random() * (cx.length || K.pairs.length))];
    if (Math.random() < 0.5) { MX.R = p0.a; MX.Dn = p0.b; } else { MX.R = p0.b; MX.Dn = p0.a; }
    // tray, cross-pair seeds first grouped by sense
    const box = $("#mTray"); box.innerHTML = "";
    const rows = {};
    K.senses.forEach((sn) => { const r = el("div", { class: "trow" }); r.appendChild(el("div", { class: "tl" }, `<i style="background:${mixColor(K.senses, sn)}"></i>${sn}`)); rows[sn] = el("div", { class: "tray" }); r.appendChild(rows[sn]); box.appendChild(r); });
    const seeds = K.porder.slice().sort((a, b) => a - b);
    seeds.forEach((s) => {
      const sn = senseOf(K, s); const tray = rows[sn];
      const c = el("button", { class: "card", draggable: "true", "data-s": s, title: sn });
      const im = el("div", { class: "im" }); parBg(im, K, s); c.appendChild(im);
      
      c.addEventListener("dragstart", (e) => { e.dataTransfer.setData("text/plain", String(s)); e.dataTransfer.effectAllowed = "copy"; });
      c.onclick = () => mTap(s);
      tray.appendChild(c);
    });
    // noise canvases size
    const dk = $("#mDisk"); dk.width = dk.height = K.latent;
    NZ.cache = {};
    mUpdate();
  }
  function mTap(s) {
    const K = MX.K;
    if (s === MX.R || s === MX.Dn) { if (s === MX.Dn && MX.R != null) { [MX.R, MX.Dn] = [MX.Dn, MX.R]; mUpdate(); } return; }
    if (MX.R != null && partners(K, MX.R).has(s)) { MX.Dn = s; }
    else { MX.R = s; const pt = [...partners(K, s)]; MX.Dn = pt.includes(MX.Dn) ? MX.Dn : pt[0]; }
    mUpdate();
  }
  function mDrop(slot, s) {
    const K = MX.K;
    if (slot === "R") { MX.R = s; if (!partners(K, s).has(MX.Dn)) { const pt = [...partners(K, s)]; MX.Dn = pt[0]; toast("Donor set to a partner"); } }
    else {
      if (s === MX.R) { [MX.R, MX.Dn] = [MX.Dn, MX.R]; }
      else if (!partners(K, MX.R).has(s)) { toast("Not a partner, pick a dashed card"); return; }
      else MX.Dn = s;
    }
    mUpdate();
  }
  function hyb(K, p, R, band, ci) {
    const RisA = R === p.a;
    const dir = band === "low" ? (RisA ? "bina" : "ainb") : (RisA ? "ainb" : "bina");
    return { row: dir === "bina" ? 0 : 1, lab: p.lab[MX.D.conds[ci] + "_" + dir] };
  }
  function mUpdate() {
    const K = MX.K, R = MX.R, Dn = MX.Dn, p = pairOf(K, R, Dn);
    const pt = partners(K, R);
    document.querySelectorAll("#mTray .card").forEach((c) => {
      const s = +c.dataset.s;
      c.classList.toggle("isrec", s === R); c.classList.toggle("isdon", s === Dn);
      c.classList.toggle("partner", s !== Dn && pt.has(s)); c.classList.toggle("dim", s !== R && !pt.has(s));
    });
    { const kv = MX.D.conds[MX.ki].slice(1); $("#mK").value = MX.ki; $("#mK").style.setProperty("--f", kFrac(MX.ki)); $("#mK").setAttribute("aria-valuetext", "k = " + kv); $("#mKv").textContent = "k = " + kv; $("#mKt").querySelectorAll("button").forEach((b, i) => b.classList.toggle("on", i === MX.ki)); }
    const sr = $("#sRec"), sd = $("#sDon");
    sr.classList.add("filled", "rec"); sd.classList.add("filled", "don"); parBg(sr, K, R); parBg(sd, K, Dn);
    const sR = senseOf(K, R), sD = senseOf(K, Dn);
    $("#sRecL").innerHTML = `<span class="chip"><i style="background:${mixColor(K.senses, sR)}"></i>${sR}</span>`;
    $("#sDonL").innerHTML = `<span class="chip"><i style="background:${mixColor(K.senses, sD)}"></i>${sD}</span>`;
    const h = hyb(K, p, R, MX.band, MX.ki);
    const url = `mix/${K.key}/${p.id}.jpg`;
    const res = $("#mRes"), fb = $("#mResB");
    // crossfade: back layer = previous, front fades in
    if (res.dataset.cur) { const pr = JSON.parse(res.dataset.cur); bg(res, pr.u, pr.i, 5, 2); }
    fb.style.transition = "none"; fb.style.opacity = 0; bg(fb, url, h.row * 5 + MX.ki, 5, 2);
    requestAnimationFrame(() => { fb.style.transition = ""; fb.style.opacity = 1; });
    res.dataset.cur = JSON.stringify({ u: url, i: h.row * 5 + MX.ki });
    const hl = h.lab;
    $("#mResL").innerHTML = hl == null ? "" : `<span class="chip"><i style="background:${mixColor(K.senses, hl)}"></i>${pretty(hl)}</span>`;
    // verdict
    const k = MX.D.conds[MX.ki].slice(1);
    const giver = MX.band === "low" ? `the donor's frequencies up to k = ${k}` : `the donor's frequencies above k = ${k}`;
    let v;
    if (p.kind === "same") v = `Same-sense pair: <b>${pretty(hl)}</b>.`;
    else if (hl === sD) v = `<b style="color:var(--don)">${hl}</b>: follows the donor.`;
    else if (hl === sR) v = `<b style="color:var(--rec)">${hl}</b>: keeps the recipient's sense.`;
    else v = `<b>${pretty(hl)}</b>: neither sense.`;
    if (hl == null) v = "";                                        // hybrids without labels yet: no verdict
    $("#mVerdict").innerHTML = v; $("#mVerdict").style.display = v ? "" : "none";
    drawDisk(); drawArrows();
  }
  // arrows from Recipient to the outer ring and from Donor into the centre disk, laid out from the live positions
  function drawArrows() {
    const eq = $(".eq"), sv = $("#eqArr"); if (!eq || !sv || !MX.K) return;
    const E = zrect(eq), dk = zrect($("#mDisk"));
    if (!E.width || !dk.width) return;
    const cx = dk.left + dk.width / 2 - E.left, cy = dk.top + dk.height / 2 - E.top, R = dk.width / 2;
    const k = +MX.D.conds[MX.ki].slice(1), rin = Math.min(R, (k / MX.K.latent) * dk.width);
    const f = (v) => v.toFixed(1);
    const one = (id, toCentre) => {
      const s = zrect($(id));
      let sx, sy, dx, dy;
      if (s.right <= dk.left) { sx = s.right - E.left + 6; sy = s.top + s.height / 2 - E.top; dx = 1; dy = 0;
        // start level with the disk, so the curve never drops into the share line under it
        const lim = R * 0.55; sy = Math.max(s.top - E.top + 10, Math.min(s.bottom - E.top - 10, Math.max(cy - lim, Math.min(cy + lim, sy)))); }
      else { sx = s.left + s.width / 2 - E.left; sy = s.bottom - E.top + 4; dx = 0; dy = 1; }
      let ux = sx - cx, uy = sy - cy; const L = Math.hypot(ux, uy) || 1; ux /= L; uy /= L;
      // side by side: land on the disk's left side and come in level, so the curve stays clear of the text under the disk
      let hx = ux, hy = uy;
      if (dx === 1) { const t = (toCentre ? 1 : -1) * 0.42; ux = -Math.cos(t); uy = Math.sin(t); hx = -1; hy = 0; }
      // donor: stop just short of the centre disk; recipient: just short of the outer circle
      const dist = toCentre ? Math.min(R + 8, rin + 6) : R + 8;
      const ex = cx + ux * dist, ey = cy + uy * dist, span = Math.hypot(sx - ex, sy - ey);
      const c1x = sx + dx * span * 0.45, c1y = sy + dy * span * 0.45, c2x = ex + hx * span * 0.45, c2y = ey + hy * span * 0.45;
      const a = 0.5, h = 10;
      const h1x = ex + (hx * Math.cos(a) - hy * Math.sin(a)) * h, h1y = ey + (hx * Math.sin(a) + hy * Math.cos(a)) * h;
      const h2x = ex + (hx * Math.cos(-a) - hy * Math.sin(-a)) * h, h2y = ey + (hx * Math.sin(-a) + hy * Math.cos(-a)) * h;
      return `M${f(sx)} ${f(sy)} C${f(c1x)} ${f(c1y)} ${f(c2x)} ${f(c2y)} ${f(ex)} ${f(ey)} M${f(h1x)} ${f(h1y)} L${f(ex)} ${f(ey)} L${f(h2x)} ${f(h2y)}`;
    };
    const r = one("#sRec", false), d = one("#sDon", true);
    sv.innerHTML = `<path class="r" d="${r}"/><path class="d" d="${d}"/>`;
  }
  // coefficient share and disk
  function radius2(n, x) { const f = x < n / 2 ? x : x - n; return f * f; }
  function drawDisk() {
    const K = MX.K; if (!K) return;
    const n = K.latent, k = +MX.D.conds[MX.ki].slice(1), c = $("#mDisk"), g = c.getContext("2d");
    const img = g.createImageData(n, n);
    const don = hex(css("--don")), rec = hex(css("--rec")), bgc = hex(css("--bg"));
    let cnt = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      // centred display: shift
      const fx = x - n / 2, fy = y - n / 2;
      const inside = fx * fx + fy * fy <= k * k + 1e-6;
      if (inside) cnt++;
      const fromDon = MX.band === "low" ? inside : !inside;
      const col = fromDon ? don : mixc(rec, bgc, 0.65);
      const o = (y * n + x) * 4; img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const share = (MX.band === "low" ? cnt : n * n - cnt) / (n * n);
    $("#mShare").textContent = fmtPct(share);
    $("#mShareT").textContent = "from the donor";
  }
  function fmtPct(x) { const p = x * 100; return (p < 0.1 ? p.toFixed(2) : p < 10 ? p.toFixed(1) : p.toFixed(0)) + "%"; }
  function hex(s) { s = s.replace("#", ""); if (s.length === 3) s = s.split("").map((c) => c + c).join(""); return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)]; }
  function mixc(a, b, t) { return a.map((v, i) => Math.round(v * (1 - t) + b[i] * t)); }

  // ---------- noise illustration (seeded Gaussian + FFT) ----------
  const NZ = { cache: {} };
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function gauss(n, seed) {
    const key = n + ":" + seed; if (NZ.cache[key]) return NZ.cache[key];
    const r = rng(seed * 2654435761 + 12345), z = new Float64Array(n * n);
    for (let i = 0; i < n * n; i += 2) { const u = Math.max(r(), 1e-12), v = r(), m = Math.sqrt(-2 * Math.log(u)); z[i] = m * Math.cos(2 * Math.PI * v); if (i + 1 < n * n) z[i + 1] = m * Math.sin(2 * Math.PI * v); }
    return (NZ.cache[key] = z);
  }
  function fft1(re, im, inv) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = ((inv ? 2 : -2) * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let j = 0; j < len / 2; j++) { const ar = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci, ai = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr; re[i + j + len / 2] = re[i + j] - ar; im[i + j + len / 2] = im[i + j] - ai; re[i + j] += ar; im[i + j] += ai; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
    }
  }
  function fft2(re, im, n, inv) {
    const r = new Float64Array(n), i2 = new Float64Array(n);
    for (let y = 0; y < n; y++) { for (let x = 0; x < n; x++) { r[x] = re[y * n + x]; i2[x] = im[y * n + x]; } fft1(r, i2, inv); for (let x = 0; x < n; x++) { re[y * n + x] = r[x]; im[y * n + x] = i2[x]; } }
    for (let x = 0; x < n; x++) { for (let y = 0; y < n; y++) { r[y] = re[y * n + x]; i2[y] = im[y * n + x]; } fft1(r, i2, inv); for (let y = 0; y < n; y++) { re[y * n + x] = r[y]; im[y * n + x] = i2[y]; } }
    if (inv) { const s = n * n; for (let i = 0; i < s; i++) { re[i] /= s; im[i] /= s; } }
  }
  function band(z, n, k, low) {
    const re = Float64Array.from(z), im = new Float64Array(n * n);
    fft2(re, im, n, false);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const inside = radius2(n, x) + radius2(n, y) <= k * k + 1e-6; if (inside !== low) { re[y * n + x] = 0; im[y * n + x] = 0; } }
    fft2(re, im, n, true); return re;
  }
  function drawNoise() {
    const K = MX.K; if (!K) return;
    const n = K.latent, k = +MX.D.conds[MX.ki].slice(1), wh = [...K.key].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
    const zr = gauss(n, MX.R * 1009 + wh), zd = gauss(n, MX.Dn * 1009 + wh);
    const low = MX.band === "low";
    const diff = zd.map((v, i) => v - zr[i]);
    const bd = band(diff, n, k, low);
    const zh = zr.map((v, i) => v + bd[i]);
    const lp = $("#mLP").checked;
    const show = (id, z) => {
      const v = lp ? band(z, n, k, true) : z;
      let s = 0; for (let i = 0; i < v.length; i++) s += v[i] * v[i]; const sd = Math.sqrt(s / v.length) || 1;
      const g = $("#" + id).getContext("2d"), img = g.createImageData(n, n);
      for (let i = 0; i < n * n; i++) { const t = Math.max(0, Math.min(255, 128 + (v[i] / sd) * 48)); img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = t; img.data[i * 4 + 3] = 255; }
      g.putImageData(img, 0, 0);
      $("#" + id).style.imageRendering = lp ? "auto" : "pixelated";
    };
    show("nR", zr); show("nD", zd); show("nH", zh);
  }

  // =========================================================
  // ONION SKIN
  // =========================================================
  const ON = { D: null, F: null, i: 0, t: 0, play: null, auto: false };
  // the onion skin has no slider on the page; a detached input keeps the wipe position in step
  const OSL = document.createElement("input");
  function oInit(D) {
    // examples shown, in this order: FLUX.1 first (its track is the default), the SD1.5 family left out
    const ORDER = ["flux", "sd35", "pixart"];
    ON.D = { families: ORDER.map((id) => D.families.find((F) => F.id === id)).filter(Boolean) };

    OSL.addEventListener("input", (e) => { ON.auto = false; stopPlay(); oUnpeek(); ON.t = +e.target.value; oDraw(); });
    // drag across the image to peek: a wipe line shows the next model on its right
    const ov = $("#oView"); let pid = null;
    ON.mode = "fade";
    const ICON = { fade: '<svg viewBox="0 0 24 24"><circle cx="8.5" cy="12" r="6.5"/><circle cx="15.5" cy="12" r="6.5" opacity=".45"/></svg>', wipe: '<svg viewBox="0 0 24 24"><path d="M4 5h8v14H4z"/><path d="M12 5h8v14h-8" style="fill:none;stroke:var(--bg);stroke-width:2;stroke-linejoin:round"/><path d="M12 1.5v21" style="fill:none;stroke:var(--bg);stroke-width:2.2;stroke-linecap:round"/></svg>' };
    const setMode = (md) => { ON.mode = md; const w = md === "wipe"; ov.classList.toggle("wiping", w); OSL.hidden = false; ov.title = w ? "Drag across the image to move the wipe" : ""; ON.mT = w ? 1 : 0; oUnpeek(); if (w && !ON.play && ON.layers && ON.layers.length > 1) { const n = ON.layers.length; ON.pi = Math.max(0, Math.min(Math.floor(ON.t), n - 2)); ON.t = ON.pi + 0.5; OSL.value = ON.t; } oKick(); };
    setMode("wipe");
    const setPeek = (e) => {
      if (ON.pi == null) return; ON.moving = true; const r = ov.getBoundingClientRect(); const x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); ON.px = x;
      // turning points of this hold: moving right keeps the leftmost point as the reference, moving left the rightmost
      { const dx = x - (ON.pxL != null ? ON.pxL : x); if (dx > 0.004) { ON.xHi = x; ON.pxL = x; } else if (dx < -0.004) { ON.xLo = x; ON.pxL = x; } }
      if (x < 0.97) ON.arm = true;
      if (x > 0.03) ON.armL = true;
      // dragging the line all the way right moves on to the next pair of models, line back to the middle
      const n = ON.layers ? ON.layers.length : 0;
      // the line wraps around the square: off the right edge it reappears 5% in from the left, and the other way round; the end pairs are walls
      if (x >= 0.985 && ON.arm && n > 2 && ON.pi < n - 2) {
                  ON.arm = false; try { ov.releasePointerCapture(pid); } catch (z) {} pid = null; ON.moving = false; oSoften();
        ON.pi = ON.pi + 1; ON.t = ON.tT = ON.pi + 0.95; OSL.value = ON.t; oKick(); return;
      }
      // and all the way left steps back to the previous pair, line gliding in from the left
      // the first pair is a wall too
      if (x <= 0.015 && ON.armL && n > 2 && ON.pi > 0) {
                  ON.armL = false; try { ov.releasePointerCapture(pid); } catch (z) {} pid = null; ON.moving = false; oSoften();
        ON.pi = ON.pi - 1; ON.t = ON.tT = ON.pi + 0.05; OSL.value = ON.t; oKick(); return;
      }
      ON.tT = ON.pi + 1 - x; oKick();
    };
    ov.addEventListener("pointerdown", (e) => { if (e.button || ON.mode !== "wipe") return; const n = ON.layers ? ON.layers.length : 0; if (n < 2) return; pid = e.pointerId; try { ov.setPointerCapture(pid); } catch (x) {} ON.auto = false; stopPlay(); const t = Math.max(0, Math.min(n - 1, ON.t)); if (ON.pi == null) ON.pi = Math.min(Math.floor(t), n - 2); ON.arm = false; ON.armL = false; { const r0 = ov.getBoundingClientRect(); ON.x0 = ON.px = ON.pxL = ON.xLo = ON.xHi = Math.max(0, Math.min(1, (e.clientX - r0.left) / r0.width)); } setPeek(e); });
    ov.addEventListener("pointermove", (e) => { if (e.pointerId === pid) setPeek(e); });
    const pEnd = (e) => { if (e.pointerId === pid) { pid = null; clearTimeout(ON.mvT); ON.moving = false; oDraw(); } };
    ov.addEventListener("pointerup", pEnd); ov.addEventListener("pointercancel", pEnd);
    $("#oSurprise").onclick = () => { const n = oItems().length; let j = ON.i; while (n > 1 && j === ON.i) j = Math.floor(Math.random() * n); oPick(j); const b = $("#oStrip").querySelectorAll("button")[j]; if (b) b.scrollIntoView({ block: "nearest", behavior: RM ? "auto" : "smooth" }); };
    ON.i = Math.max(0, oItems().findIndex((it) => it.fam === "FLUX.1" && it.word === "track"));
    // size the square viewer so it plus the model names under it is as tall as the example list
    const oFit = () => { const L = $("#oStrip").parentElement, g = $(".ongrid"); if (!L || !g) return; if (matchMedia("(max-width: 820px)").matches) { g.style.removeProperty("--ov"); return; } const h = L.getBoundingClientRect().height - 38; if (h > 200) g.style.setProperty("--ov", Math.round(h) + "px"); };
    if (window.ResizeObserver) new ResizeObserver(oFit).observe($("#oStrip").parentElement);
    window.addEventListener("resize", oFit);
    oStrip();
  }
  function oItems() {
    // models left out of a family's slide (their images stay in the atlas, so columns keep their place)
    const HIDE = { sd35: ["SD3.5-L", "SD3.5-M (no T5)"] };
    return ON.D.families.flatMap((F) => { const cols = F.models.length, keep = F.models.map((_, j) => j).filter((j) => !(HIDE[F.id] || []).includes(F.models[j])), n = keep.length; return F.words.map((w, r) => ({ url: `onion/${F.id}.jpg`, cols, rows: F.words.length, idx: (j) => r * cols + keep[j], n, names: keep.map((j) => F.models[j]), labs: keep.map((j) => w.labs[j]), word: w.word, fam: F.name })); });
  }
  function oStrip() {
    const items = oItems(); const root = $("#oStrip"); root.innerHTML = ""; let s = null, fam = null;
    items.forEach((it, i) => {
      if (it.fam !== fam) { fam = it.fam; root.appendChild(el("div", { class: "ofam" }, fam)); s = root.appendChild(el("div", { class: "strip" })); }
      const b = el("button", { class: i === ON.i ? "on" : "", title: it.word });
      const im = el("div", { class: "im" }); bg(im, it.url, it.idx(0), it.cols, it.rows); b.appendChild(im);
      b.appendChild(el("div", { class: "w" }, it.word));
      b.onclick = () => oPick(i);
      s.appendChild(b);
    });
    oLoad();
  }
  function oPick(i) { stopPlay(); ON.i = i; $("#oStrip").querySelectorAll("button").forEach((c, j) => c.classList.toggle("on", j === i)); oLoad(); }
  function oLoad() {
    const it = oItems()[ON.i];
    const v = $("#oView"); v.innerHTML = "";
    // keep the wipe line where it was when switching examples; only the very first example opens at a random spot
    const L0 = ON.layers, pv = L0 && L0.length > 1 && ON.mode === "wipe" ? (ON.tT != null ? ON.tT : ON.t) - (ON.pi != null ? ON.pi : Math.max(0, Math.min(Math.floor(ON.t), L0.length - 2))) : null;
    const prevF = pv == null || isNaN(pv) ? null : Math.max(0, Math.min(1, pv));
    ON.layers = [];
    for (let j = 0; j < it.n; j++) { const d = el("div", { class: "ly" }); bg(d, it.url, it.idx(j), it.cols, it.rows); v.appendChild(d); ON.layers.push(d); }
    oUnpeek(); ON.pi = null; ON.m = ON.mT = ON.mode === "wipe" ? 1 : 0; ON.x = ON.xT = null; ON.tT = null; ON.wipe = el("div", { class: "wipe", "aria-hidden": "true" }); ON.wipe.hidden = true; ON.wipe.style.zIndex = it.n + 1; v.appendChild(ON.wipe);
    const sl = OSL; sl.max = it.n - 1;
    ON.t = 0; sl.value = 0;
    if (ON.mode === "wipe" && it.n > 1) { ON.pi = 0; ON.t = prevF != null ? prevF : 0.3 + Math.random() * 0.4; sl.value = ON.t; }
    const tk = $("#oTicks"); tk.innerHTML = "";
    it.names.forEach((nm, j) => {
      const d = el("div", { class: "tk", style: `left:${(j / (it.n - 1)) * 100}%` }, nm);
      d.onclick = () => {
        stopPlay();
        // wipe: the clicked model joins the comparison on its own side, and the line resets to the middle
        if (ON.mode === "wipe" && it.n > 1) {
          ON.auto = false; ON.tT = null;
          const i = ON.pi != null ? ON.pi : Math.max(0, Math.min(Math.floor(ON.t), it.n - 2));
          ON.pi = j > i + 1 ? j - 1 : j < i ? j : i;
          ON.t = ON.pi + 0.5; sl.value = ON.t; oDraw(); return;
        }
        oUnpeek(); ON.t = j; sl.value = j; oDraw();
      };
      tk.appendChild(d);
    });
    oDraw();
    
  }
  // one wipe amount m blends the crossfade into the wipe: the next model's left part fades out while its right part fills in, and the slider follows the wipe line
  function oUnpeek() { ON.pi = null; ON.tT = null; }
  // a snap to the next pair crossfades: a snapshot of the old view, line included, fades out over the new one
  function oSoften() {
    const v = $("#oView"); if (RM || !ON.layers || !v.animate) return;
    v.querySelectorAll(".oghost").forEach((g) => g.remove());
    const g = el("div", { class: "oghost", "aria-hidden": "true" });
    [...v.children].forEach((c) => g.appendChild(c.cloneNode(true)));
    v.appendChild(g);
    g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" }).onfinish = () => g.remove();
  }
  function oKick() {
    if (ON.af) return;
    let last = performance.now();
    const step = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; let busy = false;
      const mT = ON.mT || 0, m0 = ON.m || 0;
      ON.m = RM ? mT : m0 + (mT - m0) * (1 - Math.exp(-dt / 0.09));
      if (Math.abs(mT - ON.m) < 0.003) ON.m = mT; else busy = true;
      if (ON.tT != null) { ON.t = RM ? ON.tT : ON.t + (ON.tT - ON.t) * (1 - Math.exp(-dt / 0.06)); if (Math.abs(ON.tT - ON.t) < 0.001) ON.t = ON.tT; else busy = true; OSL.value = ON.t; }
      
      
      oDraw();
      ON.af = busy ? requestAnimationFrame(step) : null;
    };
    ON.af = requestAnimationFrame(step);
  }
  function oDraw() {
    if (!ON.layers) return;
    const n = ON.layers.length, t = Math.max(0, Math.min(n - 1, ON.t)), m = ON.m || 0;
    const i = ON.pi != null ? ON.pi : Math.max(0, Math.min(Math.floor(t), n - 2)), f = n > 1 ? Math.max(0, Math.min(1, t - i)) : 0;
    const x = ON.x != null ? ON.x : 1 - f, a = f * (1 - m), b = a + m, p = (x * 100).toFixed(2) + "%";
    ON.layers.forEach((L, j) => {
      L.style.zIndex = j; L.style.clipPath = "";
      let mk = "", o = 0;
      if (j === i) o = 1;
      else if (j === i + 1) { if (m > 0.002) { o = 1; mk = `linear-gradient(to right, rgba(0,0,0,${a.toFixed(3)}) ${p}, rgba(0,0,0,${b.toFixed(3)}) ${p})`; } else o = f; }
      L.style.opacity = o; L.style.maskImage = mk; L.style.webkitMaskImage = mk;
    });
    if (ON.wipe) { ON.wipe.hidden = m < 0.01 || f < 0.001 || f > 0.999; ON.wipe.style.opacity = m; ON.wipe.style.left = `calc(${p} - 1px)`; }
          const near = Math.round(t);
      $("#oTicks").classList.toggle("moving", !!ON.moving);
      $("#oTicks").querySelectorAll(".tk").forEach((d, j) => {
      d.classList.toggle("on", m > 0.5 && n > 1 ? j === i || j === i + 1 : j === near);
      // the model the line is giving more of the image grows, up to 1.3x when it fills the square
      // measured from where the drag started: dragging right grows the left model, dragging left grows the right one
      // measured from the hold's latest turning point: rightward from the leftmost point grows the left model,
      // leftward from the rightmost point grows the right one, so reversing hands the growth over smoothly
      const on = ON.moving && m > 0.5 && n > 1 && ON.px != null && ON.xLo != null;
      const sh = !on ? 0 : j === i ? Math.max(0, ON.px - ON.xLo) : j === i + 1 ? Math.max(0, ON.xHi - ON.px) : 0;
      // starts after 6% of the square, eases in, and reaches 1.6x by 40%
      const u = Math.max(0, Math.min(1, (sh - 0.06) / 0.34)), s = 1 + 0.6 * u * u * (3 - 2 * u);
      d.style.fontSize = s > 1.001 ? s.toFixed(3) + "rem" : "";
    });
  }
  function oDrawOld() {
    if (!ON.layers) return;
    const n = ON.layers.length, t = Math.max(0, Math.min(n - 1, ON.t));
    if (ON.peek != null && n > 1) {
      const a = Math.round(t), b = a < n - 1 ? a + 1 : a - 1, lo = Math.min(a, b), hi = Math.max(a, b);
      ON.layers.forEach((L, j) => { L.style.opacity = j === lo || j === hi ? 1 : 0; L.style.zIndex = j; L.style.clipPath = j === hi ? `inset(0 0 0 ${ON.peek * 100}%)` : ""; });
      if (ON.wipe) { ON.wipe.hidden = false; ON.wipe.style.left = `calc(${ON.peek * 100}% - 1px)`; }
      $("#oTicks").querySelectorAll(".tk").forEach((d, j) => d.classList.toggle("on", j === lo || j === hi));
      return;
    }
    if (ON.wipe) ON.wipe.hidden = true;
    const i = Math.min(Math.floor(t), n - 2), f = t - i;
    ON.layers.forEach((L, j) => { L.style.opacity = j === i ? 1 : j === i + 1 ? f : 0; L.style.zIndex = j; L.style.clipPath = ""; });
    const near = Math.round(t);
    $("#oTicks").querySelectorAll(".tk").forEach((d, j) => d.classList.toggle("on", j === near));
  }
  function startPlay() {
    if (ON.play) cancelAnimationFrame(ON.play);
    oUnpeek();
    const n = ON.layers.length; let dir = 1, last = performance.now(), hold = 0;
    
    const step = (now) => {
      const dt = (now - last) / 1000; last = now;
      if (hold > 0) hold -= dt;
      else {
        ON.t += dir * dt * 0.4;
        if (ON.t >= n - 1) { ON.t = n - 1; dir = -1; hold = 1.2; }
        if (ON.t <= 0 && dir < 0) { ON.t = 0; OSL.value = 0; oDraw(); stopPlay(); return; }
      }
      OSL.value = ON.t; oDraw();
      ON.play = requestAnimationFrame(step);
    };
    ON.play = requestAnimationFrame(step);
  }
  function stopPlay() { if (ON.play) cancelAnimationFrame(ON.play); ON.play = null; const b = $("#oPlay"); if (b) { b.innerHTML = '<svg viewBox="0 0 10 10"><path d="M2.5 1.2L9 5L2.5 8.8z"/></svg>'; b.setAttribute("aria-label", "Play"); } }

  // ---------- load ----------
  Promise.all(["collapse.json", "mix.json", "onion.json"].map((u) => fetch(PGB + u + '?v=202612170734').then((r) => r.json())))
    .then(([c, m, o]) => { cInit(c); mInit(m); oInit(o); })
    .catch((e) => { PG.appendChild(el("p", { class: "note" }, "Could not load data: " + e)); });
})();
