const SXB = "explorer/";
{
  const $ = (s) => document.querySelector(s),
    $$ = (s) => [...document.querySelectorAll(s)];
  const PAL = {
    dark: {
      GC: ["#ff8a4c", "#7ea6e8", "#f2c14e", "#4cc0bd", "#d08ac4", "#7cc8e8", "#93c47d"],
      CC: ["#9fb6e0", "#f0a070", "#a9cc7f", "#c9a07a", "#b3a6e6"],
      VC: ["#ff8a4c", "#7ea6e8", "#f2c14e", "#4cc0bd", "#d08ac4", "#7cc8e8", "#93c47d", "#9fb6e0", "#c9a07a", "#b3a6e6"],
    },
    light: {
      GC: ["#e8692e", "#2f5d9e", "#d9a21b", "#1f8a8a", "#9c4f8f", "#4aa3c9", "#5f9a4e"],
      CC: ["#34507e", "#b5542a", "#6f8f45", "#8a5a3a", "#7a6ab3"],
      VC: ["#e8692e", "#2f5d9e", "#d9a21b", "#1f8a8a", "#9c4f8f", "#4aa3c9", "#5f9a4e", "#34507e", "#8a5a3a", "#7a6ab3"],
    },
  };
  const GC = [],
    CC = [],
    VC = [];
  let THM = {};
  function readTheme() {
    const cs = getComputedStyle(document.getElementById("sx")),
      v = (k) => cs.getPropertyValue(k).trim(),
      mode = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    THM = {
      mode,
      bg: v("--bg"),
      ink: v("--ink"),
      mute: v("--mute"),
      line: v("--line"),
      acc: v("--acc"),
      stage: v("--stage"),
      shadow: v("--shadow"),
      grid: v("--grid"),
      dim: v("--dim"),
      dim2: v("--dim2"),
      onc: v("--onc"),
      matHi: v("--mat-hi"),
      muteRGB: v("--mute-rgb"),
    };
    for (const [A, k] of [
      [GC, "GC"],
      [CC, "CC"],
      [VC, "VC"],
    ])
      A.splice(0, A.length, ...PAL[mode][k]);
  }
  readTheme();
  const NUM = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];
  const KEYS = [
    ["sd15-turkey", "SD1.5", "turkey"],
    ["sd15-crane", "SD1.5", "crane"],
    ["sd15-bass", "SD1.5", "bass"],
    ["sd15-trunk", "SD1.5", "trunk"],
    ["sd15-cobbler", "SD1.5", "cobbler"],
    ["sdxl-mustang", "SDXL", "mustang"],
    ["sdxl-bass", "SDXL", "bass"],
    ["sdxl-cobbler", "SDXL", "cobbler"],
    ["sdxl-track", "SDXL", "track"],
    ["sdxl-trunk", "SDXL", "trunk"],
    ["sd35m-pitcher", "SD3.5-M", "pitcher"],
    ["sd35m-trunk", "SD3.5-M", "trunk"],
    ["sd35m-cape", "SD3.5-M", "cape"],
    ["sd35m-jordan", "SD3.5-M", "jordan"],
    ["sd35m-apple", "SD3.5-M", "apple"],
    ["flux-pitcher", "FLUX-schnell", "pitcher"],
    ["flux-cape", "FLUX-schnell", "cape"],
    ["flux-chip", "FLUX-schnell", "chip"],
    ["flux-trunk", "FLUX-schnell", "trunk"],
    ["flux-pitch", "FLUX-schnell", "pitch"],
  ];
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  // ------------------------------------------------------------------ loading
  let bytes = {};
  async function getBlob(url, onp) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(url + " " + r.status);
    const tot = +r.headers.get("content-length") || 0;
    if (!r.body) return r.blob();
    const rd = r.body.getReader(),
      parts = [];
    let got = 0;
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      parts.push(value);
      got += value.length;
      onp(got, tot);
    }
    return new Blob(parts);
  }
  function img(u) {
    return new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = no;
      i.src = u;
    });
  }
  function prog(k) {
    return (g, t) => {
      bytes[k] = [g, t];
      let G = 0,
        T = 0;
      for (const v of Object.values(bytes)) {
        G += v[0];
        T += v[1];
      }
      $("#loading").textContent = `Loading… ${(G / 1048576).toFixed(1)} of ${T ? (T / 1048576).toFixed(1) : "?"} MB`;
    };
  }
  const cache = {};
  async function getKey(key) {
    if (cache[key]) return cache[key];
    bytes = {};
    const [d, pb, wb] = await Promise.all([
      fetch(`${SXB}data_${key}.json?v=202612170734`).then((r) => {
        if (!r.ok) throw new Error("data " + r.status);
        return r.json();
      }),
      getBlob(`${SXB}pool_${key}.jpg`, prog("p" + key)),
      getBlob(`${SXB}walk_${key}.jpg`, prog("w" + key)),
    ]);
    const PU = URL.createObjectURL(pb),
      WU = URL.createObjectURL(wb);
    const [pa, wa] = await Promise.all([img(PU), img(WU)]);
    return (cache[key] = { key, D: d, PU, WU, PA: pa, WA: wa });
  }

  // ------------------------------------------------------------------ helpers bound to one word-model
  // small views draw from the 192-px atlases; large ones fetch the full-size image on demand (fallback: the atlas)
  const HI = new Map();
  function hiImg(url, redraw) {
    let h = HI.get(url);
    if (!h) {
      h = { img: new Image(), ok: false, cbs: new Set() };
      HI.set(url, h);
      h.img.onload = () => {
        h.ok = true;
        const c = [...h.cbs];
        h.cbs.clear();
        requestAnimationFrame(() => c.forEach((f) => f()));
      };
      h.img.src = url;
    }
    if (!h.ok && redraw) h.cbs.add(redraw);
    return h.ok ? h.img : null;
  }
  function kit(C) {
    const D = C.D;
    const rows = (a) => (a === "p" ? Math.ceil(D.seeds.length / D.atlas.cols) : Math.max(1, Math.ceil(D.atlas.nwalk / D.atlas.cols)));
    const HG = D.hc ? D.hc.grid : 0,
      HC = D.hc ? D.hc.cell : 0;
    const hiURL = (a, i) =>
      !D.hi
        ? null
        : HG
          ? `${SXB}hc/${C.key}/${a}${Math.floor(i / (HG * HG))}.jpg`
          : a === "p"
            ? `${SXB}hi/${C.key}/${D.seeds[i]}.jpg`
            : `${SXB}hi/${C.key}/walk/${D.wnames[i]}.jpg`;
    const sub = (i) => {
      const j = i % (HG * HG);
      return [j % HG, Math.floor(j / HG)];
    };
    const pos = (a, i) => {
      const c = D.atlas.cols,
        r = rows(a),
        x = i % c,
        y = Math.floor(i / c);
      return [`${c * 100}% ${r * 100}%`, `${c > 1 ? (x / (c - 1)) * 100 : 0}% ${r > 1 ? (y / (r - 1)) * 100 : 0}%`];
    };
    return {
      bg(a, i) {
        const [sz, ps] = pos(a, i);
        return `background-image:url(${a === "p" ? C.PU : C.WU});background-size:${sz};background-position:${ps}`;
      },
      pre(a, i) {
        const u = hiURL(a, i);
        if (u) hiImg(u);
      },
      bgHi(a, i) {
        const u = hiURL(a, i);
        if (!u) return this.bg(a, i);
        const [sz, ps] = pos(a, i);
        return `background-image:url(${u}),url(${a === "p" ? C.PU : C.WU});background-size:${HG ? `${HG * 100}% ${HG * 100}%` : "cover"},${sz};background-position:${HG ? (([x, y]) => `${(x / (HG - 1)) * 100}% ${(y / (HG - 1)) * 100}%`)(sub(i)) : "center"},${ps}`;
      },
      draw(ctx, a, i, x, y, w, redraw) {
        const u = w * (devicePixelRatio || 1) > 200 ? hiURL(a, i) : null;
        if (u) {
          const im = hiImg(u, redraw);
          if (im) {
            if (HG) {
              const [sx, sy] = sub(i);
              ctx.drawImage(im, sx * HC, sy * HC, HC, HC, x, y, w, w);
            } else ctx.drawImage(im, x, y, w, w);
            return;
          }
        }
        const c = D.atlas.cell,
          cl = D.atlas.cols;
        ctx.drawImage(a === "p" ? C.PA : C.WA, (i % cl) * c, Math.floor(i / cl) * c, c, c, x, y, w, w);
      },
    };
  }
  function sx(el) {
    if (!el || el.parentElement.classList.contains("sx")) return;
    const w = document.createElement("div");
    w.className = "sx";
    el.before(w);
    w.append(el);
    const mk = (d) => {
      const b = document.createElement("button");
      b.className = "sxb sx" + d;
      b.type = "button";
      b.setAttribute("aria-label", d === "L" ? "Scroll left" : "Scroll right");
      b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d === "L" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"}"/></svg>`;
      b.onclick = () => el.scrollBy({ left: (d === "L" ? -1 : 1) * el.clientWidth * 0.8, behavior: RM ? "auto" : "smooth" });
      w.append(b);
      return b;
    };
    const L = mk("L"),
      R = mk("R"),
      up = () => {
        const m = el.scrollWidth - el.clientWidth;
        L.hidden = el.scrollLeft <= 2;
        R.hidden = el.scrollLeft >= m - 2;
      };
    el.addEventListener("scroll", up, { passive: true });
    new ResizeObserver(up).observe(el);
    new MutationObserver(up).observe(el, { childList: true, subtree: true });
    up();
  }
  function gridBg(c, w, h) {
    c.fillStyle = THM.stage;
    c.fillRect(0, 0, w, h);
    const s = Math.max(24, Math.min(w, h) / 16);
    c.beginPath();
    for (let x = s; x < w; x += s) {
      c.moveTo(Math.round(x) + 0.5, 0);
      c.lineTo(Math.round(x) + 0.5, h);
    }
    for (let y = s; y < h; y += s) {
      c.moveTo(0, Math.round(y) + 0.5);
      c.lineTo(w, Math.round(y) + 0.5);
    }
    c.strokeStyle = THM.grid;
    c.lineWidth = 1;
    c.stroke();
  }
  function fit(cv) {
    const r = cv.getBoundingClientRect(),
      d = devicePixelRatio || 1;
    cv.width = Math.max(1, r.width * d);
    cv.height = Math.max(1, r.height * d);
    const x = cv.getContext("2d");
    x.setTransform(d, 0, 0, d, 0, 0);
    return [x, r.width, r.height];
  }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)) : ctx.rect(x, y, w, h);
  }
  function segs(id, fn) {
    $$(id + " button").forEach(
      (b) =>
        (b.onclick = () => {
          $$(id + " button").forEach((x) => x.setAttribute("aria-pressed", x === b));
          fn(b.dataset.v);
        })
    );
  }
  function pressed(id, v) {
    $$(id + " button").forEach((x) => x.setAttribute("aria-pressed", x.dataset.v === String(v)));
  }
  function bigTile(ctx, K, i, x, y, W, H, z, col, redraw) {
    const X = Math.max(4, Math.min(W - z - 4, x - z / 2)),
      Y = Math.max(4, Math.min(H - z - 4, y - z / 2));
    ctx.save();
    ctx.shadowColor = THM.shadow;
    ctx.shadowBlur = 24;
    rr(ctx, X, Y, z, z, z * 0.08);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.restore();
    ctx.save();
    rr(ctx, X + 4, Y + 4, z - 8, z - 8, z * 0.06);
    ctx.clip();
    K.draw(ctx, "p", i, X + 4, Y + 4, z - 8, redraw);
    ctx.restore();
  }

  // ------------------------------------------------------------------ 1. how the groups form (one fixed word-model)
  let exTear = null,
    exStep = 0;
  function explainer(C) {
    if (exTear) exTear();
    let xdead = false;
    const XAC = new AbortController(),
      xsig = { signal: XAC.signal };
    const D = C.D,
      K = kit(C),
      N = D.seeds.length,
      lab = D.lab,
      KG = D.names.length,
      P = D.lay.tsne,
      ST = D.stages,
      ord = D.order,
      VI = (() => {
        const b = {};
        ST.view.forEach((v, j) => {
          if (b[v] === undefined || ST.mcs[j] > ST.mcs[b[v]]) b[v] = j;
        });
        return Object.values(b).sort((a, c) => a - c);
      })(),
      NV = VI.length;
    const rank = new Array(N);
    ord.forEach((i, k) => (rank[i] = k));
    let fmode = "img";
    const AG = new Uint16Array(N * N);
    VI.forEach((v) => {
      const L = ST.labels[v],
        by = {};
      L.forEach((l, i) => {
        if (l >= 0) (by[l] = by[l] || []).push(i);
      });
      for (const m of Object.values(by)) for (const i of m) for (const j of m) AG[i * N + j]++;
    });
    for (let i = 0; i < N; i++) AG[i * N + i] = NV;
    const fc = $("#fcan");
    let fctx,
      FW,
      FH,
      fstep = Math.min(exStep, 2),
      vote = 0,
      vtimer = 0,
      floorT = 0,
      coHover = (() => {
        const a = Math.floor(Math.random() * N);
        let b = Math.floor(Math.random() * (N - 1));
        if (b >= a) b++;
        return [a, b];
      })();
    const consCol = ST.cons.map((c) => {
      if (c.length < 5) return null;
      const cnt = new Array(KG).fill(0);
      c.forEach((i) => cnt[lab[i]]++);
      return cnt.indexOf(Math.max(...cnt));
    });
    const big = consCol.reduce((b, c, j) => (c !== null && (b < 0 || ST.cons[j].length > ST.cons[b].length) ? j : b), -1);
    const largest = consCol[big] != null ? consCol[big] : 0;
    const consOf = new Array(N);
    ST.cons.forEach((c, j) => c.forEach((i) => (consOf[i] = j)));
    const nGroups = ST.cons.filter((c) => c.length >= 5).length;
    let mview = "post",
      mshow = false;
    let mt = 1,
      mraf = 0,
      mtimer = 0;
    const PJ = new Array(N);
    for (let i = 0; i < N; i++) {
      const j = consOf[i];
      PJ[i] = ST.cons[j] && ST.cons[j].length >= 5 ? j : big;
    }
    const preIds = [...new Set(PJ)],
      preCol = (j) => VC[preIds.indexOf(j) % VC.length];
    const bands = [];
    for (let g = 0; g < KG; g++) {
      const js = preIds.filter((j) => consCol[j] === g).sort((a, b) => ST.cons[b].length - ST.cons[a].length);
      if (js.length) bands.push({ g, js, mem: js.map((j) => ord.filter((i) => PJ[i] === j)) });
    }
    const mix = (a, b, t) => {
      const p = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
      const A = p(a),
        B = p(b);
      return `rgb(${A.map((v, k) => Math.round(v + (B[k] - v) * t)).join(",")})`;
    };
    function mdraw() {
      gridBg(fctx, FW, FH);
      const pad = 18,
        rpad = 40;
      let best = null;
      for (let c = 4; c <= 40; c++) {
        let rows = 0,
          gs = 0;
        bands.forEach((b) => {
          b.mem.forEach((m) => (rows += Math.ceil(m.length / c)));
          gs += b.js.length - 1;
        });
        const z = Math.min((FW - pad - rpad) / c, (FH - 2 * pad) / (rows + (bands.length - 1) * 0.9 + gs * 1.4));
        if (!best || z > best.z) best = { c, z };
      }
      const { c, z } = best,
        t = mt;
      let Ht = 0;
      bands.forEach((b, k) => {
        if (k) Ht += 0.9 * z;
        b.mem.forEach((m, q) => {
          if (q) Ht += 1.4 * z * (1 - t);
          Ht += Math.ceil(m.length / c) * z;
        });
      });
      let y = (FH - Ht) / 2;
      const x0 = pad + (FW - pad - rpad - c * z) / 2,
        xr = x0 + c * z;
      bands.forEach((b, k) => {
        if (k) y += 0.9 * z;
        const boxes = [];
        b.mem.forEach((m, q) => {
          if (q) y += 1.4 * z * (1 - t);
          const r = Math.ceil(m.length / c),
            col = b.js.length > 1 ? mix(preCol(b.js[q]), GC[b.g], t) : GC[b.g];
          m.forEach((i, n) => {
            const x = x0 + (n % c) * z,
              yy = y + Math.floor(n / c) * z;
            fctx.save();
            rr(fctx, x + 1, yy + 1, z - 2, z - 2, z * 0.14);
            fctx.fillStyle = col;
            fctx.fill();
            fctx.clip();
            K.draw(fctx, "p", i, x + 3, yy + 3, z - 6, fdraw);
            fctx.restore();
          });
          boxes.push([y, y + r * z, col]);
          y += r * z;
        });
        if (b.js.length > 1 && t < 1) {
          fctx.globalAlpha = 1 - t;
          boxes.forEach(([a, e, col]) => {
            rr(fctx, x0 - 3, a - 3, c * z + 6, e - a + 6, 8);
            fctx.strokeStyle = col;
            fctx.lineWidth = 2.5;
            fctx.stroke();
          });
          const mids = boxes.map(([a, e]) => (a + e) / 2),
            bx = xr + 16;
          fctx.strokeStyle = THM.ink;
          fctx.lineWidth = 2;
          fctx.beginPath();
          mids.forEach((m) => {
            fctx.moveTo(xr + 5, m);
            fctx.lineTo(bx, m);
          });
          fctx.moveTo(bx, mids[0]);
          fctx.lineTo(bx, mids[mids.length - 1]);
          fctx.stroke();
          const cm = (mids[0] + mids[mids.length - 1]) / 2;
          fctx.beginPath();
          fctx.moveTo(bx, cm);
          fctx.lineTo(bx + 12, cm);
          fctx.stroke();
          fctx.beginPath();
          fctx.arc(bx + 16, cm, 5, 0, 7);
          fctx.fillStyle = THM.ink;
          fctx.fill();
          fctx.globalAlpha = 1;
        }
        if (b.js.length === 1 || t > 0) {
          fctx.globalAlpha = b.js.length > 1 ? t : 1;
          rr(fctx, x0 - 3, boxes[0][0] - 3, c * z + 6, boxes[boxes.length - 1][1] - boxes[0][0] + 6, 8);
          fctx.strokeStyle = GC[b.g];
          fctx.lineWidth = 2.5;
          fctx.stroke();
          fctx.globalAlpha = 1;
        }
      });
    }
    function mgo(v) {
      mview = v;
      cancelAnimationFrame(mraf);
      pressed("#mvSeg", v);
      const tg = v === "post" ? 1 : 0;
      const st = () => {
        mraf = 0;
        if (xdead) return;
        mt += (tg - mt) * (RM ? 1 : 0.1);
        if (Math.abs(tg - mt) < 0.01) mt = tg;
        fdraw();
        if (mt !== tg) mraf = requestAnimationFrame(st);
      };
      st();
    }
    const fpos = (i) => {
      const pad = 18,
        top = fstep === 1 ? pad : 60;
      if (fmode === "img") {
        const c = Math.ceil(Math.sqrt(N)),
          r = Math.ceil(N / c),
          k = rank[i],
          cw = (FW - 2 * pad) / c,
          ch = (FH - pad - top) / r;
        return [pad + ((k % c) + 0.5) * cw, top + (Math.floor(k / c) + 0.5) * ch, Math.min(cw, ch) * 0.92];
      }
      return [pad + P[i][0] * (FW - 2 * pad), top + P[i][1] * (FH - pad - top), 0];
    };
    function dots(colFn, dim) {
      gridBg(fctx, FW, FH);
      for (let i = 0; i < N; i++) {
        const [x, y, z] = fpos(i),
          col = colFn(i);
        if (z) {
          fctx.save();
          if (dim && dim(i)) fctx.globalAlpha = 0.4;
          rr(fctx, x - z / 2, y - z / 2, z, z, z * 0.14);
          fctx.fillStyle = col;
          fctx.fill();
          fctx.clip();
          K.draw(fctx, "p", i, x - z / 2 + 2.5, y - z / 2 + 2.5, z - 5, fdraw);
          fctx.restore();
        } else {
          fctx.beginPath();
          fctx.arc(x, y, Math.max(4, FW / 90), 0, 7);
          fctx.fillStyle = col;
          fctx.fill();
        }
      }
    }
    const vname = (v) => {
      let m = v.match(/^(Sc|S)_(\w+?)_(\w+)$/);
      if (m) {
        const ly = { up1: "Late-layer features", mid: "Mid-layer features", hyper: "Mid + late-layer features" }[m[2]] || m[2];
        const st =
          D.model === "sd15"
            ? { native: "image as drawn", flip: "image + its mirror", all: "7 variations of the image" }
            : { native: "matched by position", flip: "matched by position, mirror too", all: "matched anywhere in the image" };
        return `${ly} · ${st[m[3]] || m[3]}`;
      }
      m = v.match(/^([jds])(\d+)\/c$/);
      if (m) return `The word’s own features · layer ${+m[2]}`;
      return v;
    };
    function fdraw() {
      if (!fctx || xdead) return;
      if (fstep === 0) {
        const L = ST.labels[VI[vote]];
        dots(
          (i) => (L[i] < 0 ? THM.dim : VC[L[i] % VC.length]),
          (i) => L[i] < 0
        );
      } else if (fstep === 1) {
        fctx.fillStyle = THM.stage;
        fctx.fillRect(0, 0, FW, FH);
        const pad = 26,
          Sz = Math.min(FW, FH) - pad - 8,
          c = Sz / N;
        for (let a = 0; a < N; a++)
          for (let b = 0; b < N; b++) {
            const v = AG[ord[a] * N + ord[b]] / NV;
            fctx.fillStyle = `rgba(255,${Math.round(240 - 130 * v)},${Math.round(200 - 160 * v)},${v * 0.95 + 0.02})`;
            fctx.fillRect(pad + b * c, pad + a * c, c + 0.6, c + 0.6);
          }
        let k = 0;
        for (let g = 0; g < KG; g++) {
          const n = D.sizes[g];
          fctx.fillStyle = GC[g];
          fctx.fillRect(pad + k * c, pad - 10, n * c, 6);
          fctx.fillRect(pad - 10, pad + k * c, 6, n * c);
          fctx.strokeStyle = GC[g];
          fctx.lineWidth = 1.5;
          fctx.strokeRect(pad + k * c, pad + k * c, n * c, n * c);
          k += n;
        }
        if (coHover) {
          const [a, b] = coHover;
          fctx.strokeStyle = THM.ink;
          fctx.lineWidth = 2;
          fctx.strokeRect(pad + b * c - 2, pad + a * c - 2, c + 4, c + 4);
        }
      } else if (fstep === 2 && mshow) mdraw();
      else if (fstep === 2) {
        dots((i) => {
          const c = consCol[consOf[i]];
          if (c !== null) return GC[c];
          return floorT >= 1 ? GC[largest] : THM.dim2;
        });
        if (floorT < 1)
          ST.rest.forEach((i) => {
            const [x, y, z] = fpos(i);
            fctx.beginPath();
            z ? rr(fctx, x - z / 2 - 3, y - z / 2 - 3, z + 6, z + 6, z * 0.18) : fctx.arc(x, y, Math.max(9, FW / 45), 0, 7);
            fctx.strokeStyle = THM.ink;
            fctx.lineWidth = 2;
            fctx.stroke();
          });
      }
    }
    const DESC = [
      `A view is one place in ${D.meta.label}’s network where we read its features of each image. Each of the ${NV} views clusters all ${N} images once, on its own; dimmed images fit no cluster in that view, so they cast no vote there.`,
      `How often each pair of images lands in the same cluster across the ${NV} views, sorted by final group. Bright means always together. Hover a cell to see the pair.`,
      "Images that land together rarely get split apart, and what stays together forms a group. Then, strays (circled) join the largest group. Finally, a merge check asks how alike two groups are compared with how alike each is inside itself. Groups that look nearly as alike as their own members get merged into one sense.",
    ];
    function pairView() {
      const B = $("#pairBox");
      if (!B || !coHover) return;
      const [a, b] = coHover,
        i = ord[a],
        j = ord[b];
      const k = AG[i * N + j];
      B.innerHTML = `<div class="big">${Math.round((k / NV) * 100)}%</div><p>${i === j ? "An image always agrees with itself." : `These two images share a cluster in ${k} of ${NV} views.`}</p><div class="pairv"><i style="${K.bgHi("p", i)};border-color:${GC[lab[i]]}"></i><i style="${K.bgHi("p", j)};border-color:${GC[lab[j]]}"></i></div>`;
    }
    function ftext() {
      const T = $("#stepTxt");
      $("#stepDesc").textContent = DESC[fstep];
      if (fstep === 0) {
        T.innerHTML = '<div class="lab" style="margin-top:14px">This view</div><h3 id="vname" style="margin-top:2px"></h3>';
        setCnt();
      } else if (fstep === 1) {
        T.innerHTML = '<div id="pairBox"></div>';
        pairView();
      } else {
        const fl = `<h3>${nGroups} groups, ${ST.rest.length} strays</h3><button class="btn" id="floorB"><span class="fl"><span${floorT >= 1 ? ' class="h"' : ""}>Apply the floor</span><span${floorT >= 1 ? "" : ' class="h"'}>Undo the floor</span></span></button>`;
        const R = D.stats;
        let hi = 0;
        for (let a = 0; a < KG; a++) for (const b in R[a].R) if (R[a].R[b] >= 0.6) hi++;
        T.innerHTML =
          fl +
          `<h3 style="margin-top:22px">Merge check: ${nGroups > KG ? `${nGroups} groups → ${KG}` : "no merge here"}</h3><div class="seg" id="mvSeg"${nGroups > KG ? "" : " hidden"}><button data-v="floor" aria-pressed="${!mshow}">Groups</button><button data-v="pre" aria-pressed="${mshow && mview === "pre"}">Before merge</button><button data-v="post" aria-pressed="${mshow && mview === "post"}">After merge</button></div><div id="rmat" style="grid-template-columns:repeat(${KG + 1},minmax(0,1fr))"></div>`;
        let h = "<div></div>" + D.names.map((n, g) => `<div style="background:${GC[g]};color:${THM.onc}" title="${esc(n)}">g${g}</div>`).join("");
        for (let a = 0; a < KG; a++) {
          h += `<div style="background:${GC[a]};color:${THM.onc}" title="${esc(D.names[a])}">g${a}</div>`;
          for (let b = 0; b < KG; b++) {
            const v = a === b ? null : R[a].R[b];
            h +=
              a === b
                ? `<div style="background:${THM.stage}">–</div>`
                : v === undefined
                  ? `<div style="background:${THM.stage}">n/a</div>`
                  : `<div style="background:rgba(${THM.muteRGB},${Math.max(0.08, v)});color:${v > 0.45 ? THM.matHi : THM.ink}">${v.toFixed(2)}</div>`;
          }
        }
        $("#rmat").innerHTML = h;
        $("#floorB").onclick = () => {
          floorT = floorT >= 1 ? 0 : 1;
          fdraw();
          ftext();
        };
        segs("#mvSeg", (v) => {
          mshow = v !== "floor";
          $("#fmode").hidden = mshow;
          if (mshow) mgo(v);
          else fdraw();
        });
        const ks = [...Array(KG).keys()],
          na = ks.some((a) => ks.some((b) => a !== b && R[a].R[b] === undefined));
        if (na)
          T.insertAdjacentHTML(
            "beforeend",
            '<p class="mute" style="margin-top:12px">n/a means R can’t be computed: one of the two groups has almost no similarity within itself (often a group made mostly of strays), so there’s nothing to compare against.</p>'
          );
      }
    }
    function setCnt() {
      $("#fcnt").textContent = `${vote + 1} / ${NV}`;
      const h = $("#vname");
      if (h) h.textContent = vname(ST.view[VI[vote]]);
    }
    function icon(on) {
      $("#fplay .ic").innerHTML = on
        ? '<svg viewBox="0 0 10 10"><path d="M2 1.5h2.2v7H2zM5.8 1.5H8v7H5.8z"/></svg>'
        : '<svg viewBox="0 0 10 10"><path d="M2.5 1.2L9 5L2.5 8.8z"/></svg>';
      $("#fplay").setAttribute("aria-label", on ? "Pause the votes" : "Play the votes");
    }
    function playV() {
      stopV();
      vtimer = setInterval(
        () => {
          vote = (vote + 1) % NV;
          fdraw();
          setCnt();
        },
        RM ? 1400 : 420
      );
      icon(true);
    }
    function stopV() {
      clearInterval(vtimer);
      vtimer = 0;
      icon(false);
    }
    setCnt();
    icon(false);
    if (fstep === 0 && !RM) playV();
    $("#fplay").onclick = () => {
      vtimer ? stopV() : playV();
    };
    const fm = $("#fmode");
    const fset = () => fm.setAttribute("aria-checked", fmode === "img");
    fmode = fstep === 2 ? "feat" : "img";
    fset();
    fm.onclick = () => {
      fmode = fmode === "img" ? "feat" : "img";
      fset();
      fdraw();
    };
    pressed("#stepSeg", String(fstep));
    $("#fov").hidden = fstep !== 0;
    $("#fmode").hidden = fstep === 1;
    segs("#stepSeg", (v) => {
      fstep = exStep = +v;
      fmode = fstep === 2 ? "feat" : "img";
      fset();
      clearTimeout(mtimer);
      cancelAnimationFrame(mraf);
      mshow = false;
      if (fstep !== 0) stopV();
      else if (!vtimer && !RM) playV();
      $("#fov").hidden = fstep !== 0;
      $("#fmode").hidden = fstep === 1;
      fdraw();
      ftext();
    });
    [fctx, FW, FH] = fit(fc);
    const xro = new ResizeObserver(() => {
      [fctx, FW, FH] = fit(fc);
      fdraw();
    });
    xro.observe(fc);
    const coPick = (e) => {
      if (fstep !== 1) return;
      const r = fc.getBoundingClientRect(),
        pad = 26,
        Sz = Math.min(FW, FH) - pad - 8,
        c = Sz / N;
      const b = Math.floor((e.clientX - r.left - pad) / c),
        a = Math.floor((e.clientY - r.top - pad) / c);
      if (!(a >= 0 && b >= 0 && a < N && b < N)) return;
      if (a === coHover[0] && b === coHover[1]) return;
      coHover = [a, b];
      fdraw();
      pairView();
    };
    fc.addEventListener("pointermove", coPick, xsig);
    fc.addEventListener("pointerdown", coPick, xsig);
    fdraw();
    ftext();
    exTear = () => {
      xdead = true;
      XAC.abort();
      xro.disconnect();
      stopV();
      clearTimeout(mtimer);
      cancelAnimationFrame(mraf);
    };
  }

  // ------------------------------------------------------------------ 2. one word-model: map, CLIP, steps, steering
  let teardown = null;
  function start(C) {
    if (teardown) teardown();
    let dead = false;
    const AC = new AbortController(),
      sig = { signal: AC.signal },
      obs = [],
      timers = [];
    const D = C.D,
      K = kit(C),
      N = D.seeds.length,
      lab = D.lab,
      KG = D.names.length,
      M = D.meta,
      S = D.forming.length - 1;
    $("#h1").textContent = `${NUM[KG] || KG} things ${M.label} means by “${D.word}”`;
    $("#loading").textContent = "";
    $("#legLab").textContent = `Our ${(NUM[KG] || String(KG)).toLowerCase()} groups*`;
    $("#tpara").textContent =
      "The model’s feature readout until mid-sampling. The curves show the AUC of a probe trained to tell each group’s images apart from all the others, i.e. how well that group can be read at each step.";

    // ---------------- the map
    const cv = $("#map");
    let ctx, W, H;
    const cur = [],
      tgt = [];
    let layout = "tsne",
      colour = "ours",
      focus = -1,
      hover = -1,
      settle = 0,
      anim = 0,
      dots = 0,
      dotsT = 0;
    const view = { cx: 0.5, cy: 0.5, z: 1 },
      vt = { cx: 0.5, cy: 0.5, z: 1 };
    pressed("#laySeg", "tsne");
    pressed("#colSeg", "ours");
    $("#mdot").setAttribute("aria-checked", "false");
    const grid = (() => {
      const o = D.order,
        c = Math.ceil(Math.sqrt(N * 1.25)),
        r = Math.ceil(N / c),
        p = [];
      o.forEach((i, k) => {
        p[i] = [((k % c) + 0.5) / c, (Math.floor(k / c) + 0.5) / r];
      });
      return p;
    })();
    const posOf = () => (layout === "grid" ? grid : D.lay[layout]);
    const colOf = (i) => (colour === "ours" ? GC[lab[i]] : CC[D.clip[colour][i]]);
    const tsize = () => Math.max(28, Math.min(64, W / 15));
    const PADF = () => tsize() * 0.6 + 6;
    function scr(q) {
      const px = PADF(),
        bx = px + q[0] * (W - 2 * px),
        by = px + q[1] * (H - 2 * px),
        cx = px + view.cx * (W - 2 * px),
        cy = px + view.cy * (H - 2 * px);
      return [(bx - cx) * view.z + W / 2, (by - cy) * view.z + H / 2];
    }
    function unscr(x, y) {
      const px = PADF();
      return [view.cx + (x - W / 2) / view.z / (W - 2 * px), view.cy + (y - H / 2) / view.z / (H - 2 * px)];
    }
    function setTargets() {
      const P = posOf();
      for (let i = 0; i < N; i++) tgt[i] = P[i];
      settle = 0;
      if (focus >= 0) zoomTo(focus, true);
      kick();
    }
    function zoomTo(g, keep, ai) {
      if (g < 0) {
        vt.cx = 0.5;
        vt.cy = 0.5;
        vt.z = 1;
      } else {
        const P = posOf(),
          mem = [...Array(N).keys()].filter((i) => lab[i] === g);
        const med = (k) => {
            const v = mem.map((i) => P[i][k]).sort((a, b) => a - b);
            return v[Math.floor(v.length / 2)];
          },
          mx = med(0),
          my = med(1);
        const dist = mem.map((i) => Math.hypot(P[i][0] - mx, P[i][1] - my)),
          cut = [...dist].sort((a, b) => a - b)[Math.min(dist.length - 1, Math.max(2, Math.ceil(dist.length * 0.85) - 1))];
        let x0 = 1,
          x1 = 0,
          y0 = 1,
          y1 = 0;
        mem.forEach((i, j) => {
          if (dist[j] > cut) return;
          x0 = Math.min(x0, P[i][0]);
          x1 = Math.max(x1, P[i][0]);
          y0 = Math.min(y0, P[i][1]);
          y1 = Math.max(y1, P[i][1]);
        });
        const bw = Math.max(0.06, x1 - x0),
          bh = Math.max(0.06, y1 - y0);
        vt.cx = (x0 + x1) / 2;
        vt.cy = (y0 + y1) / 2;
        vt.z = Math.max(1, Math.min(6, 0.72 / Math.max(bw, bh)));
        if (ai != null && ai >= 0 && P[ai]) {
          vt.cx += (P[ai][0] - vt.cx) * 0.5;
          vt.cy += (P[ai][1] - vt.cy) * 0.5;
        }
      }
      if (!keep) focus = g;
      legend();
      kick();
    }
    function kick() {
      if (!anim && !dead) anim = requestAnimationFrame(frame);
    }
    function frame() {
      anim = 0;
      if (dead) return;
      let moving = false;
      const k = RM ? 1 : 0.14;
      for (let i = 0; i < N; i++) {
        const c = cur[i],
          t = tgt[i];
        c[0] += (t[0] - c[0]) * k;
        c[1] += (t[1] - c[1]) * k;
        if (Math.abs(t[0] - c[0]) + Math.abs(t[1] - c[1]) > 0.0008) moving = true;
        else {
          c[0] = t[0];
          c[1] = t[1];
        }
      }
      for (const key of ["cx", "cy", "z"]) {
        const d = vt[key] - view[key];
        if (Math.abs(d) > (key === "z" ? 0.002 : 0.0003)) {
          view[key] += d * (RM ? 1 : 0.16);
          moving = true;
        } else view[key] = vt[key];
      }
      const dd = dotsT - dots;
      if (Math.abs(dd) > 0.01) {
        dots += dd * (RM ? 1 : 0.18);
        moving = true;
      } else dots = dotsT;
      settle = moving ? Math.max(0, settle - 0.2) : Math.min(1, settle + 0.08);
      cv.classList.toggle("zoomed", view.z > 1.02);
      $("#zoomOut").style.display = vt.z > 1.02 ? "block" : "none";
      $("#zhint").style.opacity = vt.z > 1.02 ? 0 : 1;
      render();
      if (moving || settle < 1) kick();
    }
    function render() {
      if (dead || !ctx) return;
      gridBg(ctx, W, H);
      const zs = Math.min(3.2, Math.sqrt(view.z)),
        s = tsize() * zs,
        dr = Math.max(5, Math.min(9, W / 110)) * Math.min(1.6, Math.sqrt(view.z));
      if (colour === "ours" && (layout === "tsne" || layout === "pca" || layout === "clip") && settle > 0) {
        const Ct = D.cont[layout] || {};
        for (const g in Ct) {
          const al = focus >= 0 && +g !== focus ? 0.25 : 1;
          for (const lv of ["0.8", "0.5"])
            for (const poly of Ct[g][lv] || []) {
              ctx.beginPath();
              poly.forEach((q, j) => {
                const [x, y] = scr(q);
                j ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
              });
              ctx.closePath();
              ctx.globalAlpha = settle * al * (lv === "0.8" ? 0.1 : 0.16);
              ctx.fillStyle = GC[g];
              ctx.fill();
              ctx.globalAlpha = settle * al * (lv === "0.8" ? 0.35 : 0.7);
              ctx.strokeStyle = GC[g];
              ctx.lineWidth = lv === "0.8" ? 1 : 1.8;
              ctx.stroke();
            }
        }
        ctx.globalAlpha = 1;
      }
      const ord = [...Array(N).keys()].sort((a, b) => (focus >= 0 && lab[a] === focus) - (focus >= 0 && lab[b] === focus));
      for (const i of ord) {
        if (i === hover) continue;
        const [x, y] = scr(cur[i]);
        if (x < -s || y < -s || x > W + s || y > H + s) continue;
        ctx.globalAlpha = focus >= 0 && lab[i] !== focus ? 0.25 : 1;
        const z = s + (2 * dr - s) * dots;
        ctx.save();
        rr(ctx, x - z / 2, y - z / 2, z, z, z * (0.16 + 0.34 * dots));
        ctx.fillStyle = colOf(i);
        ctx.fill();
        if (dots < 0.98) {
          ctx.clip();
          ctx.globalAlpha *= 1 - dots;
          K.draw(ctx, "p", i, x - z / 2 + 3 * (1 - dots), y - z / 2 + 3 * (1 - dots), z - 6 * (1 - dots), render);
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      if (hover >= 0) {
        const [x, y] = scr(cur[hover]);
        bigTile(ctx, K, hover, x, y, W, H, Math.max(140, s * 2.6), colOf(hover), render);
      }
    }
    const ro = new ResizeObserver(() => {
      [ctx, W, H] = fit(cv);
      render();
    });
    ro.observe(cv);
    obs.push(ro);
    for (let i = 0; i < N; i++) {
      cur.push([Math.random() * 0.9 + 0.05, Math.random() * 0.9 + 0.05]);
      tgt.push(cur[i]);
    }
    [ctx, W, H] = fit(cv);
    render();
    timers.push(
      setTimeout(
        () => {
          if (!dead) setTargets();
        },
        RM ? 0 : 450
      )
    );
    let drag = null,
      moved = false;
    function pick(e) {
      const r = cv.getBoundingClientRect(),
        mx = e.clientX - r.left,
        my = e.clientY - r.top;
      const s = Math.max(2 * Math.max(5, W / 110), tsize() * Math.min(3.2, Math.sqrt(view.z)) * (1 - dots));
      let b = -1,
        bd = s * s * 0.36;
      for (let i = 0; i < N; i++) {
        const [x, y] = scr(cur[i]);
        const d = (x - mx) ** 2 + (y - my) ** 2;
        if (d < bd) {
          bd = d;
          b = i;
        }
      }
      return b;
    }
    cv.addEventListener(
      "pointerdown",
      (e) => {
        drag = { x: e.clientX, y: e.clientY, cx: vt.cx, cy: vt.cy };
        moved = false;
      },
      sig
    );
    cv.addEventListener(
      "pointermove",
      (e) => {
        if (drag && e.buttons && vt.z > 1.02) {
          const dx = e.clientX - drag.x,
            dy = e.clientY - drag.y;
          if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
          if (moved) {
            const px = PADF();
            vt.cx = view.cx = drag.cx - dx / view.z / (W - 2 * px);
            vt.cy = view.cy = drag.cy - dy / view.z / (H - 2 * px);
            hover = -1;
            render();
            return;
          }
        }
        const b = pick(e);
        if (b !== hover) {
          hover = b;
          render();
        }
      },
      sig
    );
    addEventListener(
      "pointerup",
      () => {
        drag = null;
      },
      sig
    );
    cv.addEventListener(
      "pointerleave",
      () => {
        hover = -1;
        render();
      },
      sig
    );
    cv.addEventListener(
      "click",
      () => {
        if (moved) return;
        if (hover >= 0) zoomTo(lab[hover] === focus && vt.z > 1.02 ? -1 : lab[hover], false, hover);
        else if (vt.z > 1.02 || focus >= 0) zoomTo(-1);
      },
      sig
    );
    cv.addEventListener(
      "wheel",
      (e) => {
        if (!(e.ctrlKey || e.metaKey) && vt.z <= 1.02) return;
        e.preventDefault();
        const r = cv.getBoundingClientRect(),
          [qx, qy] = unscr(e.clientX - r.left, e.clientY - r.top);
        const f = Math.exp(-e.deltaY * 0.007),
          z = Math.max(1, Math.min(8, vt.z * f));
        vt.cx = qx - ((qx - view.cx) * view.z) / z;
        vt.cy = qy - ((qy - view.cy) * view.z) / z;
        if (z <= 1.02) {
          vt.cx = 0.5;
          vt.cy = 0.5;
        }
        vt.z = z;
        view.cx = vt.cx;
        view.cy = vt.cy;
        view.z = z;
        kick();
      },
      { passive: false, signal: AC.signal }
    );
    $("#zoomOut").onclick = () => zoomTo(-1);
    function legend() {
      $("#legend").innerHTML = D.names
        .map((n, g) => {
          const rep = D.order.find((i) => lab[i] === g);
          return `<button class="chip" data-g="${g}" aria-pressed="${focus === g}"><i style="${K.bg("p", rep)};outline:3px solid ${GC[g]}"></i><b>${esc(n)}</b><span>${D.sizes[g]}</span></button>`;
        })
        .join("");
      $$("#legend .chip").forEach(
        (b) =>
          (b.onclick = () => {
            const g = +b.dataset.g;
            zoomTo(focus === g ? -1 : g);
          })
      );
    }
    legend();
    segs("#laySeg", (v) => {
      layout = v;
      setTargets();
    });
    segs("#colSeg", (v) => {
      colour = v;
      render();
    });
    $("#mdot").onclick = () => {
      dotsT = dotsT ? 0 : 1;
      $("#mdot").setAttribute("aria-checked", dotsT === 1);
      kick();
    };

    // ---------------- CLIP vs ours
    function clipView(Kc) {
      const L = D.clip[Kc];
      let h = "";
      for (let c = 0; c < +Kc; c++) {
        const mem = D.order.filter((i) => L[i] === c);
        const cnt = new Array(KG).fill(0);
        mem.forEach((i) => cnt[lab[i]]++);
        h += `<div class="crow"><div><b style="color:${CC[c]}">Cluster ${c + 1}</b> <span class="mute">· ${mem.length}</span><div class="bar">${cnt.map((n, g) => (n ? `<span style="width:${(n / mem.length) * 100}%;background:${GC[g]}" title="${esc(D.names[g])}: ${n}"></span>` : "")).join("")}</div></div>
      <div class="strip">${mem.map((i) => `<i style="${K.bg("p", i)};border-color:${GC[lab[i]]}"></i>`).join("")}</div></div>`;
      }
      $("#crows").innerHTML = h;
      $$("#crows .strip").forEach(sx);
    }
    pressed("#kSeg", "5");
    segs("#kSeg", clipView);
    clipView("5");

    // ---------------- over sampling steps
    const tc = $("#tcan");
    let tctx,
      TW,
      TH,
      tcur = D.forming[0].pts.map((p) => [...p]),
      tgo = 0,
      tt = 0,
      traf = 0,
      thov = -1;
    $("#tstep").max = S;
    const tz = () => Math.max(16, Math.min(34, TW / 20));
    const tv = { cx: 0.5, cy: 0.5, z: 1 },
      tvt = { cx: 0.5, cy: 0.5, z: 1 };
    let tdot = false,
      tdt = 0,
      tdtT = 0,
      tdrag = null,
      tmoved = false;
    const tpos = (i) => {
      const z = tz(),
        bx = z + tcur[i][0] * (TW - 2 * z),
        by = z + tcur[i][1] * (TH - 2 * z);
      return [(bx - z - tv.cx * (TW - 2 * z)) * tv.z + TW / 2, (by - z - tv.cy * (TH - 2 * z)) * tv.z + TH / 2];
    };
    const ts = () => {
      const a = tz() * 1.15 * Math.min(3.2, Math.sqrt(tv.z)),
        b = 2 * Math.max(3, Math.min(5, TW / 120)) * Math.min(1.6, Math.sqrt(tv.z));
      return a + (b - a) * tdt;
    };
    function tkick() {
      if (!traf && !dead) traf = requestAnimationFrame(tanim);
    }
    function tzoomTo(g, ai) {
      if (g < 0) {
        tvt.cx = 0.5;
        tvt.cy = 0.5;
        tvt.z = 1;
      } else {
        const mem = [...Array(N).keys()].filter((i) => lab[i] === g),
          P = D.forming[tt].pts;
        const med = (k) => {
            const v = mem.map((i) => P[i][k]).sort((a, b) => a - b);
            return v[Math.floor(v.length / 2)];
          },
          mx = med(0),
          my = med(1);
        const dist = mem.map((i) => Math.hypot(P[i][0] - mx, P[i][1] - my)),
          cut = [...dist].sort((a, b) => a - b)[Math.min(dist.length - 1, Math.max(2, Math.ceil(dist.length * 0.85) - 1))];
        let x0 = 1,
          x1 = 0,
          y0 = 1,
          y1 = 0;
        mem.forEach((i, j) => {
          if (dist[j] > cut) return;
          x0 = Math.min(x0, P[i][0]);
          x1 = Math.max(x1, P[i][0]);
          y0 = Math.min(y0, P[i][1]);
          y1 = Math.max(y1, P[i][1]);
        });
        const bw = Math.max(0.06, x1 - x0),
          bh = Math.max(0.06, y1 - y0);
        tvt.cx = (x0 + x1) / 2;
        tvt.cy = (y0 + y1) / 2;
        tvt.z = Math.max(1, Math.min(6, 0.72 / Math.max(bw, bh)));
        if (ai != null && ai >= 0 && P[ai]) {
          tvt.cx += (P[ai][0] - tvt.cx) * 0.5;
          tvt.cy += (P[ai][1] - tvt.cy) * 0.5;
        }
      }
      tkick();
    }
    function tregions() {
      for (let g = 0; g < KG; g++) {
        const Q = [];
        for (let i = 0; i < N; i++) if (lab[i] === g) Q.push(tpos(i));
        if (Q.length < 3) continue;
        const mx = Q.reduce((s, q) => s + q[0], 0) / Q.length,
          my = Q.reduce((s, q) => s + q[1], 0) / Q.length;
        let a = 0,
          b = 0,
          c = 0;
        Q.forEach((q) => {
          a += (q[0] - mx) ** 2;
          b += (q[0] - mx) * (q[1] - my);
          c += (q[1] - my) ** 2;
        });
        a /= Q.length - 1;
        b /= Q.length - 1;
        c /= Q.length - 1;
        const tr = (a + c) / 2,
          dt = Math.sqrt(((a - c) / 2) ** 2 + b * b),
          l1 = tr + dt,
          l2 = Math.max(tr - dt, 0),
          ang = 0.5 * Math.atan2(2 * b, a - c);
        for (const [k, fa, sa, lw, dash] of [
          [1.794, 0.1, 0.35, 1, [6, 5]],
          [1.177, 0.16, 0.7, 1.8, []],
        ]) {
          tctx.beginPath();
          tctx.ellipse(mx, my, Math.max(6, k * Math.sqrt(l1)), Math.max(6, k * Math.sqrt(l2)), ang, 0, 2 * Math.PI);
          tctx.globalAlpha = fa;
          tctx.fillStyle = GC[g];
          tctx.fill();
          tctx.globalAlpha = sa;
          tctx.strokeStyle = GC[g];
          tctx.lineWidth = lw;
          tctx.setLineDash(dash);
          tctx.stroke();
          tctx.setLineDash([]);
        }
      }
      tctx.globalAlpha = 1;
    }
    function tdraw() {
      if (dead || !tctx) return;
      gridBg(tctx, TW, TH);
      const z = tz(),
        s = ts();
      tregions();
      const zm = tvt.z > 1.02;
      $("#tZoomOut").hidden = !zm;
      $("#thint").style.opacity = zm ? 0 : 1;
      tc.style.cursor = zm ? "grab" : "zoom-in";
      for (let i = 0; i < N; i++) {
        const [x, y] = tpos(i);
        if (x < -s || y < -s || x > TW + s || y > TH + s) continue;
        tctx.save();
        rr(tctx, x - s / 2, y - s / 2, s, s, Math.max(4 * (1 - tdt), s * 0.5 * tdt));
        tctx.fillStyle = GC[lab[i]];
        tctx.fill();
        if (tdt < 0.98) {
          tctx.clip();
          tctx.globalAlpha = 1 - tdt;
          const p = 2 * (1 - tdt);
          K.draw(tctx, "p", i, x - s / 2 + p, y - s / 2 + p, s - 2 * p, tdraw);
        }
        tctx.restore();
      }
    }
    function tanim() {
      traf = 0;
      if (dead) return;
      const T = D.forming[tt].pts;
      let mv = false;
      for (let i = 0; i < N; i++)
        for (const k of [0, 1]) {
          const d = T[i][k] - tcur[i][k];
          tcur[i][k] += RM ? d : d * 0.12;
          if (Math.abs(d) > 0.001) mv = true;
        }
      for (const k of ["cx", "cy", "z"]) {
        const d = tvt[k] - tv[k];
        if (Math.abs(d) > (k === "z" ? 0.002 : 0.0003)) {
          tv[k] += RM ? d : d * 0.16;
          mv = true;
        } else tv[k] = tvt[k];
      }
      {
        const dd = tdtT - tdt;
        if (Math.abs(dd) > 0.01) {
          tdt += RM ? dd : dd * 0.18;
          mv = true;
        } else tdt = tdtT;
      }
      tdraw();
      if (mv) traf = requestAnimationFrame(tanim);
    }
    function setT(s) {
      tt = s;
      $("#tstep").value = s;
      $("#stepLab").textContent = `Step ${D.forming[s].step} of ${M.steps}`;
      curves();
      if (!traf) traf = requestAnimationFrame(tanim);
    }
    function tIcon(on) {
      const b = $("#tplay");
      b.innerHTML = on
        ? '<svg viewBox="0 0 10 10"><path d="M2 1.5h2.2v7H2zM5.8 1.5H8v7H5.8z"/></svg>'
        : '<svg viewBox="0 0 10 10"><path d="M2.5 1.2L9 5L2.5 8.8z"/></svg>';
      b.setAttribute("aria-label", on ? "Pause the steps" : "Play the steps");
    }
    function stopT() {
      clearInterval(tgo);
      tgo = 0;
      tIcon(false);
    }
    stopT();
    $("#tstep").oninput = (e) => {
      stopT();
      setT(+e.target.value);
    };
    $("#tplay").onclick = () => {
      if (tgo) {
        stopT();
        return;
      }
      tIcon(true);
      if (tt >= S) setT(0);
      tgo = setInterval(
        () => {
          if (dead || tt >= S) {
            stopT();
            return;
          }
          setT(tt + 1);
        },
        RM ? 1200 : 650
      );
    };
    [tctx, TW, TH] = fit(tc);
    const tro = new ResizeObserver(() => {
      [tctx, TW, TH] = fit(tc);
      tdraw();
    });
    tro.observe(tc);
    obs.push(tro);
    $("#tdot").setAttribute("aria-checked", "false");
    $("#tdot").onclick = () => {
      tdot = !tdot;
      tdtT = tdot ? 1 : 0;
      $("#tdot").setAttribute("aria-checked", tdot);
      tkick();
    };
    $("#tZoomOut").onclick = () => tzoomTo(-1);
    tc.addEventListener(
      "pointerdown",
      (e) => {
        tdrag = { x: e.clientX, y: e.clientY, cx: tvt.cx, cy: tvt.cy };
        tmoved = false;
      },
      sig
    );
    addEventListener(
      "pointerup",
      () => {
        tdrag = null;
      },
      sig
    );
    tc.addEventListener(
      "click",
      () => {
        if (tmoved) return;
        if (thov >= 0) tzoomTo(tvt.z > 1.02 && Math.abs(tvt.z - 1) > 0.02 && thov >= 0 && tc.dataset.g == String(lab[thov]) ? -1 : lab[thov], thov);
        else if (tvt.z > 1.02) tzoomTo(-1);
        tc.dataset.g = tvt.z > 1.02 && thov >= 0 ? lab[thov] : "";
      },
      sig
    );
    tc.addEventListener(
      "wheel",
      (e) => {
        if (!(e.ctrlKey || e.metaKey) && tvt.z <= 1.02) return;
        e.preventDefault();
        const r = tc.getBoundingClientRect(),
          z0 = tz(),
          qx = tv.cx + (e.clientX - r.left - TW / 2) / tv.z / (TW - 2 * z0),
          qy = tv.cy + (e.clientY - r.top - TH / 2) / tv.z / (TH - 2 * z0);
        const nz = Math.max(1, Math.min(8, tvt.z * Math.exp(-e.deltaY * 0.007)));
        tvt.cx = qx - ((qx - tv.cx) * tv.z) / nz;
        tvt.cy = qy - ((qy - tv.cy) * tv.z) / nz;
        if (nz <= 1.02) {
          tvt.cx = 0.5;
          tvt.cy = 0.5;
        }
        tvt.z = nz;
        tv.cx = tvt.cx;
        tv.cy = tvt.cy;
        tv.z = nz;
        tdraw();
      },
      { passive: false, signal: AC.signal }
    );
    tc.addEventListener(
      "pointermove",
      (e) => {
        if (tdrag && e.buttons && tvt.z > 1.02) {
          const dx = e.clientX - tdrag.x,
            dy = e.clientY - tdrag.y;
          if (Math.abs(dx) + Math.abs(dy) > 4) tmoved = true;
          if (tmoved) {
            const z0 = tz();
            tvt.cx = tv.cx = tdrag.cx - dx / tv.z / (TW - 2 * z0);
            tvt.cy = tv.cy = tdrag.cy - dy / tv.z / (TH - 2 * z0);
            thov = -1;
            tdraw();
            return;
          }
        }
        const r = tc.getBoundingClientRect(),
          mx = e.clientX - r.left,
          my = e.clientY - r.top,
          z = Math.max(16, ts());
        let b = -1,
          bd = z * z * 0.36;
        for (let i = 0; i < N; i++) {
          const [x, y] = tpos(i);
          const d = (x - mx) ** 2 + (y - my) ** 2;
          if (d < bd) {
            bd = d;
            b = i;
          }
        }
        if (b !== thov) {
          thov = b;
          tdraw();
        }
      },
      sig
    );
    tc.addEventListener(
      "pointerleave",
      () => {
        if (thov >= 0) {
          thov = -1;
          tdraw();
        }
      },
      sig
    );
    function curves() {
      if (dead) return;
      const sv = $("#curves"),
        w = sv.clientWidth || 400,
        h = 260,
        L = 34,
        B = 28,
        Tp = 10;
      const X = (s) => L + (s / S) * (w - L - 12),
        Y = (a) => Tp + (1 - (a - 0.5) / 0.5) * (h - Tp - B);
      let g = `<line x1="${L}" x2="${w - 12}" y1="${Y(0.9)}" y2="${Y(0.9)}" stroke="${THM.mute}" stroke-dasharray="4 4" stroke-width="1"/>`;
      for (const a of [0.5, 0.75, 0.9, 1]) g += `<text x="${L - 6}" y="${Y(a) + 4}" fill="${THM.mute}" font-size="13" text-anchor="end">${a}</text>`;
      g += `<text x="${L}" y="${h - 6}" fill="${THM.mute}" font-size="13">step 0</text><text x="${w - 12}" y="${h - 6}" fill="${THM.mute}" font-size="13" text-anchor="end">step ${D.forming[S].step}</text>`;
      g += `<line x1="${X(tt)}" x2="${X(tt)}" y1="${Tp}" y2="${h - B}" stroke="${THM.acc}" stroke-width="2"/>`;
      for (const k in D.targets) {
        const t = D.targets[k],
          c = t.curve.slice(0, S + 1);
        g += `<polyline fill="none" stroke="${GC[k]}" stroke-width="2.5" points="${c.map((a, s) => X(s) + "," + Y(Math.max(0.5, a))).join(" ")}"/>`;
      }
      sv.innerHTML = g;
    }
    const cro = new ResizeObserver(curves);
    cro.observe($("#curves"));
    obs.push(cro);
    setT(0);
    {
      const tio = new IntersectionObserver(
        (es) => {
          if (es.some((e) => e.isIntersecting)) {
            tio.disconnect();
            if (!RM && !dead && !tgo && tt === 0) $("#tplay").click();
          }
        },
        { threshold: 0.5 }
      );
      tio.observe(tc);
      obs.push(tio);
    }

    // ---------------- steering
    const W_ = D.walks,
      byKey = {};
    W_.forEach((w) => (byKey[w.s + "_" + w.tg] = w));
    let seed = null,
      target = null,
      fi = 0,
      wtimer = 0,
      flip = false,
      wVis = false,
      wPend = false;
    {
      const wio = new IntersectionObserver(
        (es) => {
          wVis = es[es.length - 1].isIntersecting;
          if (wVis && wPend && !dead) {
            wPend = false;
            playW(1);
          }
        },
        { threshold: 0.5 }
      );
      wio.observe($("#viewer"));
      obs.push(wio);
    }
    const walkOf = (i, g) => byKey[D.seeds[i] + "_" + g];
    const firstTarget = (i) => {
      const g = lab[i];
      const o = [...Array(KG).keys()].filter((x) => x !== g && walkOf(i, x));
      return o.length ? o[o.length - 1] : null;
    };
    {
      const allS = Object.values(D.sources).flat(),
        okS = allS.filter((i) => firstTarget(i) !== null),
        poolS = okS.length ? okS : allS;
      seed = poolS[Math.floor(Math.random() * poolS.length)];
    }
    target = firstTarget(seed);
    function pickSeed(i) {
      seed = i;
      if (target === lab[i] || !walkOf(seed, target)) target = firstTarget(i);
      renderPick();
      flower();
      walkView();
    }
    function renderPick() {
      let h = "";
      for (let g = 0; g < KG; g++) {
        if (!(D.sources[g] || []).length) continue;
        h +=
          `<div class="pg"><div class="prow" style="color:${GC[g]}">${esc(D.names[g])}</div><div class="pb">` +
          (D.sources[g] || [])
            .map(
              (i) =>
                `<button data-i="${i}" aria-pressed="${i === seed}" aria-label="start from this ${esc(D.names[g])} image" style="${K.bg("p", i)};border-color:${GC[g]}"></button>`
            )
            .join("") +
          "</div></div>";
      }
      $("#pick").innerHTML = h;
      $$("#pick button").forEach((b) => (b.onclick = () => pickSeed(+b.dataset.i)));
    }
    function flower() {
      const g0 = lab[seed],
        others = [...Array(KG).keys()].filter((g) => g !== g0 && walkOf(seed, g)),
        n = Math.max(1, others.length),
        gap = 3,
        cs = 26,
        ps = Math.min(32, (100 - (n - 1) * gap) / n),
        tot = n * ps + (n - 1) * gap,
        hh = 7,
        Hb = Math.max(cs, tot),
        H = hh + Hb,
        cx0 = 1,
        cy0 = hh + (Hb - cs) / 2,
        px = 100 - ps - 1;
      $("#flower").style.aspectRatio = `100/${H}`;
      let sv = `<svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true"><defs>${others.map((g) => `<marker id="ah${g}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="3.6" markerHeight="3.6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${GC[g]}"/></marker>`).join("")}</defs>`;
      let h = `<div class="fh" style="left:${cx0}%;top:${((cy0 - hh) / H) * 100}%;width:${cs}%;height:${(hh / H) * 100}%">Source</div>`;
      others.forEach((g, k) => {
        const y = hh + (Hb - tot) / 2 + k * (ps + gap),
          x1 = cx0 + cs + 1.5,
          y1 = hh + Hb / 2,
          xm = x1 + 1.5,
          x2 = px - 2.5,
          y2 = y + ps / 2;
        sv += `<polyline points="${x1},${y1} ${xm},${y1} ${xm},${y2} ${x2},${y2}" fill="none" stroke="${GC[g]}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" marker-end="url(#ah${g})"/>`;
        h += `<div class="fn" style="left:${xm}%;top:${(y2 / H) * 100}%;width:${x2 - xm}%;color:${GC[g]}">${k === 0 ? '<span class="ft">Target</span>' : ""}${esc(D.names[g])}</div>`;
        const w = walkOf(seed, g),
          f = w.fr[w.fr.length - 1];
        h += `<button class="p" data-g="${g}" aria-pressed="${g === target}" aria-label="walk toward ${esc(D.names[g])}" title="${esc(D.names[g])}" style="${K.bgHi(f.a, f.i)};left:${px}%;top:${(y / H) * 100}%;width:${ps}%;height:${(ps / H) * 100}%;border-color:${GC[g]}"></button>`;
      });
      sv += "</svg>";
      $("#flower").innerHTML =
        sv +
        `<div class="c" style="${K.bgHi("p", seed)};left:${cx0}%;top:${(cy0 / H) * 100}%;width:${cs}%;height:${(cs / H) * 100}%;border-color:${GC[g0]}"></div>` +
        h;
      $$("#flower .p").forEach(
        (b) =>
          (b.onclick = () => {
            target = +b.dataset.g;
            flower();
            walkView();
          })
      );
    }
    const fname = (f, long) =>
      f.tag === "k0"
        ? long
          ? "before"
          : "before"
        : f.tag === "final"
          ? long
            ? `after ${f.n} push${f.n > 1 ? "es" : ""}`
            : "final"
          : `${f.n} push${f.n > 1 ? "es" : ""}`;
    function walkView() {
      stopW();
      const w = walkOf(seed, target);
      if (!w) return;
      fi = 0;
      w.fr.forEach((f) => K.pre(f.a, f.i));
      $("#va").setAttribute("style", K.bgHi("p", seed));
      $("#vb").style.opacity = 0;
      flip = false;
      $("#film").innerHTML = w.fr
        .map(
          (f, k) =>
            `<button data-k="${k}" aria-pressed="${k === 0}"><i style="${K.bg(f.a, f.i)};border-color:${f.tag === "final" ? GC[target] : "transparent"}"></i>${fname(f)}</button>`
        )
        .join("");
      $$("#film button").forEach(
        (b) =>
          (b.onclick = () => {
            stopW();
            show(+b.dataset.k);
          })
      );
      show(0, true);
      smap();
      if (!RM) {
        if (wVis) playW(1);
        else wPend = true;
      }
    }
    function show(k, instant) {
      const w = walkOf(seed, target);
      fi = k;
      const f = w.fr[k],
        a = $("#va"),
        b = $("#vb");
      if (instant) {
        a.setAttribute("style", K.bgHi(f.a, f.i));
        b.style.opacity = 0;
        flip = false;
      } else {
        const top = flip ? a : b,
          bot = flip ? b : a;
        top.setAttribute("style", K.bgHi(f.a, f.i) + ";opacity:0");
        requestAnimationFrame(() => {
          top.style.opacity = 1;
          bot.style.opacity = 0;
        });
        flip = !flip;
      }
      $("#vcap").textContent = fname(f, true);
      $$("#film button").forEach((x) => x.setAttribute("aria-pressed", +x.dataset.k === k));
      gauge();
      smapDot();
    }
    function wIcon(on) {
      const b = $("#wplay");
      b.innerHTML = on
        ? '<svg viewBox="0 0 10 10"><path d="M2 1.5h2.2v7H2zM5.8 1.5H8v7H5.8z"/></svg>'
        : '<svg viewBox="0 0 10 10"><path d="M2.5 1.2L9 5L2.5 8.8z"/></svg>';
      b.setAttribute("aria-label", on ? "Pause the walk" : "Play the walk");
    }
    function stopW() {
      clearInterval(wtimer);
      wtimer = 0;
      wPend = false;
      wIcon(false);
    }
    function playW(times = Infinity) {
      stopW();
      const w = walkOf(seed, target);
      if (!w) return;
      wIcon(true);
      let hold = 0,
        done = 0;
      wtimer = setInterval(
        () => {
          if (dead) {
            stopW();
            return;
          }
          const n = w.fr.length - 1;
          if (fi >= n) {
            if (hold === 0 && ++done >= times) {
              stopW();
              return;
            }
            if (hold++ < 1) return;
            hold = 0;
            show(0);
          } else show(fi + 1);
        },
        RM ? 1500 : 1100
      );
    }
    $("#wplay").onclick = () => {
      wtimer ? stopW() : playW();
    };
    function gauge() {
      if (dead) return;
      const sv = $("#gauge"),
        w = sv.clientWidth || 400,
        wk = walkOf(seed, target);
      if (!wk) return;
      const lo = -2,
        hi = 2,
        X = (v) => 14 + ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * (w - 28);
      let g = `<rect x="14" y="36" width="${w - 28}" height="8" rx="4" fill="${THM.line}"/><rect x="${X(0)}" y="36" width="${X(hi) - X(0)}" height="8" rx="4" fill="${GC[target]}" opacity=".35"/>`;
      g += `<line x1="${X(0)}" x2="${X(0)}" y1="26" y2="54" stroke="${THM.ink}" stroke-width="2"/><text x="${X(0) - 6}" y="22" fill="${THM.ink}" font-size="13" text-anchor="end">boundary</text>`;
      g += `<line x1="${X(0.5)}" x2="${X(0.5)}" y1="30" y2="50" stroke="${THM.acc}" stroke-width="2" stroke-dasharray="3 2"/><text x="${X(0.5) + 6}" y="22" fill="${THM.acc}" font-size="13">stop</text>`;
      g += `<text x="14" y="70" fill="${GC[lab[seed]]}" font-size="13">${esc(D.names[lab[seed]])}</text><text x="${w - 14}" y="70" fill="${GC[target]}" font-size="13" text-anchor="end">${esc(D.names[target])}</text>`;
      g += `<polyline fill="none" stroke="${THM.ink}" stroke-width="1.5" opacity=".5" points="${wk.fr.map((f) => X(f.dd) + ",40").join(" ")}"/>`;
      wk.fr.forEach((f, k) => {
        g += `<circle cx="${X(f.dd)}" cy="40" r="${k === fi ? 9 : 5}" fill="${k === fi ? GC[target] : THM.ink}" stroke="${THM.bg}" stroke-width="2"/>`;
      });
      sv.innerHTML = g;
    }
    const gro = new ResizeObserver(() => {
      gauge();
    });
    gro.observe($("#gauge"));
    obs.push(gro);
    // the walk on its own exact plane: x = distance past the boundary (in units of the target's mean distance), y = source-to-target direction
    let SM = null;
    function smap() {
      const sv = $("#smap"),
        box = $("#smapBox");
      const T2 = D.st2 && D.st2.targets[target],
        rec = T2 && T2.src[lab[seed]];
      if (!rec) {
        sv.style.display = "none";
        SM = null;
        return;
      }
      sv.style.display = "";
      const g0 = lab[seed],
        pts = rec.p,
        idx = rec.i,
        mine = rec.paths[String(D.seeds[seed])] || [],
        eps = D.st2.eps;
      const all = pts.concat(...Object.values(rec.paths));
      let x0 = Math.min(0, ...all.map((p) => p[0])),
        x1 = Math.max(eps, ...all.map((p) => p[0])),
        y0 = Math.min(...all.map((p) => p[1])),
        y1 = Math.max(...all.map((p) => p[1]));
      const span = Math.max(x1 - x0, y1 - y0) * 1.16,
        cx = (x0 + x1) / 2,
        cy = (y0 + y1) / 2,
        sc = 1 / span;
      const T = (p) => [0.5 + (p[0] - cx) * sc, 0.5 - (p[1] - cy) * sc];
      SM = { T, mine };
      let g = "";
      for (const gg of [g0, target]) {
        const Q = pts.filter((_, j) => lab[idx[j]] === gg).map(T);
        if (Q.length < 3) continue;
        const mx = Q.reduce((s, q) => s + q[0], 0) / Q.length,
          my = Q.reduce((s, q) => s + q[1], 0) / Q.length;
        let a = 0,
          b = 0,
          c = 0;
        Q.forEach((q) => {
          a += (q[0] - mx) ** 2;
          b += (q[0] - mx) * (q[1] - my);
          c += (q[1] - my) ** 2;
        });
        a /= Q.length - 1;
        b /= Q.length - 1;
        c /= Q.length - 1;
        const tr = (a + c) / 2,
          dt = Math.sqrt(((a - c) / 2) ** 2 + b * b),
          l1 = tr + dt,
          l2 = Math.max(tr - dt, 0),
          ang = Math.abs(b) < 1e-12 ? (a >= c ? 0 : 90) : (Math.atan2(l1 - a, b) * 180) / Math.PI;
        for (const k of [1, 2])
          g += `<ellipse cx="${mx}" cy="${my}" rx="${k * Math.sqrt(l1)}" ry="${k * Math.sqrt(l2)}" transform="rotate(${ang} ${mx} ${my})" fill="${GC[gg]}" fill-opacity="${k === 1 ? 0.12 : 0}" stroke="${GC[gg]}" stroke-width=".004" stroke-dasharray="${k === 2 ? ".012 .009" : ""}" opacity=".9"/>`;
        g += `<text x="${mx}" y="${my - 2 * Math.sqrt(l2) - 0.02}" fill="${GC[gg]}" font-size=".035" text-anchor="middle" font-family="Roboto,sans-serif" paint-order="stroke" stroke="${THM.stage}" stroke-width=".01" stroke-linejoin="round">${esc(D.names[gg])}</text>`;
      }
      const [bx] = T([0, 0]),
        [ex] = T([eps, 0]);
      g += `<line x1="${bx}" x2="${bx}" y1="0" y2="1" stroke="${THM.ink}" stroke-width=".006"/><text x="${bx - 0.012}" y=".05" fill="${THM.ink}" font-size=".032" text-anchor="end" font-family="Roboto,sans-serif" paint-order="stroke" stroke="${THM.stage}" stroke-width=".01">boundary</text>`;
      pts.forEach((p, j) => {
        const q = T(p),
          gg = lab[idx[j]];
        g += `<circle cx="${q[0]}" cy="${q[1]}" r=".009" fill="${GC[gg]}" opacity=".8"/>`;
      });
      for (const s in rec.paths) {
        if (+s === D.seeds[seed]) continue;
        g += `<polyline fill="none" stroke="${THM.ink}" stroke-width=".003" opacity=".22" points="${rec.paths[s].map((p) => T(p).join(",")).join(" ")}"/>`;
      }
      if (mine.length) {
        const Q = mine.map(T);
        g += `<polyline fill="none" stroke="${THM.ink}" stroke-width=".008" stroke-linejoin="round" points="${Q.map((q) => q.join(",")).join(" ")}"/>`;
        Q.forEach((q) => (g += `<circle cx="${q[0]}" cy="${q[1]}" r=".012" fill="${THM.stage}" stroke="${THM.ink}" stroke-width=".005"/>`));
        g += `<circle id="sdot" r=".024" fill="${GC[target]}" stroke="${THM.ink}" stroke-width=".006" cx="${Q[0][0]}" cy="${Q[0][1]}"/>`;
      }
      sv.innerHTML = g;
    }
    function smapDot() {
      const d = $("#sdot");
      if (!SM || !d || !SM.mine.length) return;
      const q = SM.T(SM.mine[Math.min(fi, SM.mine.length - 1)]);
      d.setAttribute("cx", q[0]);
      d.setAttribute("cy", q[1]);
    }
    renderPick();
    flower();
    walkView();
    {
      const P = $("#pick"),
        s = $("#pick button[aria-pressed=true]");
      if (s) P.scrollLeft += s.getBoundingClientRect().left - P.getBoundingClientRect().left - P.clientWidth / 2 + s.offsetWidth / 2;
    }

    teardown = () => {
      dead = true;
      AC.abort();
      obs.forEach((o) => o.disconnect());
      timers.forEach(clearTimeout);
      stopT();
      clearInterval(wtimer);
      if (anim) cancelAnimationFrame(anim);
      if (traf) cancelAnimationFrame(traf);
    };
  }

  // ------------------------------------------------------------------ wiring
  const MODELS = [...new Set(KEYS.map((k) => k[1]))];
  let curM = null;
  sx($("#pick"));
  sx($("#film"));
  function syncSel(key) {
    const k = KEYS.find((x) => x[0] === key);
    curM = k[1];
    $("#mSeg").innerHTML = MODELS.map((m) => `<button data-v="${esc(m)}" aria-pressed="${m === curM}">${esc(m)}</button>`).join("");
    $("#wSeg").innerHTML = KEYS.filter((x) => x[1] === curM)
      .map((x) => `<button data-v="${x[0]}" aria-pressed="${x[0] === key}">${esc(x[2])}</button>`)
      .join("");
    $$("#mSeg button").forEach(
      (b) =>
        (b.onclick = () => {
          if (b.dataset.v !== curM) go(KEYS.find((x) => x[1] === b.dataset.v)[0]);
        })
    );
    $$("#wSeg button").forEach((b) => (b.onclick = () => go(b.dataset.v)));
  }
  function go(k) {
    load(k);
  }

  let loading = null;
  new MutationObserver(() => {
    readTheme();
    if (loading) load(loading);
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  async function load(key) {
    if (!KEYS.some((k) => k[0] === key)) key = KEYS[0][0];
    syncSel(key);
    loading = key;
    try {
      const C = await getKey(key);
      if (loading !== key) return;
      try {
        explainer(C);
      } catch (e) {
        $("#stepTxt").textContent = "Could not load: " + e.message;
      }
      start(C);
    } catch (e) {
      $("#loading").textContent = "Could not load: " + e.message;
    }
  }
  addEventListener("hashchange", () => {
    const h = location.hash.slice(1);
    if (KEYS.some((k) => k[0] === h)) load(h);
  });
  $("#rnd").onclick = () => {
    const o = KEYS.filter((k) => k[0] !== loading);
    if (o.length) go(o[Math.floor(Math.random() * o.length)][0]);
  };
  {
    const bar = $("#wmBar"),
      chk = () => bar.classList.toggle("stuck", bar.getBoundingClientRect().top <= 0.5);
    addEventListener("scroll", chk, { passive: true });
    addEventListener("resize", chk);
    chk();
  }
  load(location.hash.slice(1));
}
