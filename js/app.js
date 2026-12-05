// Under the Brightest Skies: charts, maps and scroll steps. AI-assisted (Claude).
(function () {
"use strict";
const RM = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const C = { sky: "#030408", rule: "#1D2130", star: "#EEE8D8", haze: "#A7ADC6", muted: "#858CA9", glow: "#F2A33C", sodium: "#d57c11", teal: "#2da892", lav: "#9978cf", off: "#12141D", sat: "#8A90AB" };
const D = window.EQ_DATA, TOPO = window.TRACT_TOPO, M = D.meta;
function size(el) { const r = el.getBoundingClientRect(); return { w: Math.max(10, r.width), h: Math.max(10, r.height) }; }
const tip = d3.select("#tooltip");
function showTip(html, x, y) {
  tip.html(html).classed("on", true);
  const n = tip.node(), tw = n.offsetWidth, th = n.offsetHeight;
  let left = x + 14, top = y - th - 12;
  if (left + tw > window.innerWidth - 8) left = x - tw - 14;
  if (left < 8) left = 8;
  if (top < 48) top = y + 18;
  tip.style("left", left + "px").style("top", top + "px");
}
function hideTip() { tip.classed("on", false); }
// A step change redraws the chart, which removes the mark under the pointer before it can report the pointer leaving. Scrolling clears the tooltip instead.
window.addEventListener("scroll", hideTip, { passive: true });
const fs = px => (window.innerWidth > 1500 ? Math.round(px * 2.6) / 2 : window.innerWidth > 820 ? Math.round(px * 2.25) / 2 : px) + "px";   // chart text, one step larger on wide screens to match the styles
const fmtInt = d3.format(","), f1 = d => d.toFixed(1), fmtK = d => "$" + Math.round(d / 1000) + "K" + (d >= 250000 ? "+" : ""), pctUp = (a, b) => "+" + Math.round((b / a - 1) * 100) + "%";

/* ---------------- Data ---------------- */
const TR = D.tracts.map(r => { const o = {}; D.cols.forEach((c, j) => { o[c] = r[j]; }); o.maj = o.poc != null && o.poc >= 0.5; return o; });
const byId = new Map(TR.map(d => [d.id, d])), USED = TR.filter(d => d.fifth != null);
const tractsObj = TOPO.objects.tracts, feats = topojson.feature(TOPO, tractsObj).features;
feats.forEach(f => { f.d = byId.get(f.id); });
const featById = new Map(feats.map(f => [f.id, f]));
const countyMesh = topojson.mesh(TOPO, tractsObj, (a, b) => a !== b && a.properties.c !== b.properties.c);
const isLow = g => byId.get(g.id).fifth === 0;
const lowMesh = topojson.mesh(TOPO, tractsObj, (a, b) => (a === b ? isLow(a) : isLow(a) !== isLow(b)));
const roadsGeo = { type: "MultiLineString", coordinates: D.roads };
const mags = D.stars.mags, countStars = m => d3.bisectRight(mags, m), NAT = 6.0;
const FIFTH = ["Lowest-income fifth", "Second fifth", "Middle fifth", "Fourth fifth", "Highest-income fifth"];
const incRamp = d3.scaleSequential(d3.interpolateRgbBasis(["#1f5a51", "#2b8f7e", "#5cc4ae", "#d3f6ec"])).domain([30000, 200000]).clamp(true);
const bvColor = d3.scaleLinear().domain([-0.3, 0, 0.6, 1.0, 1.7]).range(["#9db9ff", "#cddaff", "#fff6ec", "#ffdcae", "#ffb37a"]).clamp(true);
const p75 = d3.quantile(USED.map(d => d.l24).sort(d3.ascending), 0.75);
const groups = D.groups.slice().sort((a, b) => b.l24 - a.l24), gTop = groups[0], gBot = groups[groups.length - 1], F5 = D.fifths;
const shortG = g => g.label.replace(", not Hispanic", "");
const F = {
  nTracts: M.n_tracts, pop: f1(M.metro.pop / 1e6), lowIn: M.low_fifth_in_brightest40[0], lowN: M.low_fifth_in_brightest40[1],
  topG: shortG(gTop), botG: shortG(gBot), ratio: f1(gTop.l24 / gBot.l24), sTop: countStars(gTop.m24), sBot: countStars(gBot.m24), sNat: fmtInt(countStars(NAT)), sMetro: countStars(M.metro.m24),
  corner: USED.filter(d => d.fifth === 0 && d.l24 >= p75).length, f0b: f1(F5[0].l24), f4b: f1(F5[4].l24), ratioInc: f1(F5[0].l24 / F5[4].l24),
  pctAbove: Math.round(100 * d3.sum(TR.filter(d => d.l24 > 5.8), d => d.pop) / d3.sum(TR, d => d.pop)),
  nDrop: M.n_tracts - M.n_used, fitN: fmtInt(M.fit.n), fitR2: Math.round(M.fit.r2 * 100)
};
document.querySelectorAll("[data-f]").forEach(el => { el.textContent = F[el.dataset.f]; });
function tractTip(d, ev, what) {
  const b = `Brightness ${f1(d.l24)}`, v = d.inc == null || what === "light" ? b : what === "income" ? `Income ${fmtK(d.inc)}` : `${b}, income ${fmtK(d.inc)}`;
  showTip(`<div class="t-h">Tract ${d.name}, ${d.county} County</div><div>${v}</div>`, ev.clientX, ev.clientY);
}

/* ---------------- Real map: satellite lights under Census tracts ---------------- */
const BB = D.img.bbox, VIEW = { type: "MultiPoint", coordinates: [[-105.36, 39.5], [-104.6, 40.08]] };
const CITY = [["Denver", -104.9903, 39.7392, 1], ["Boulder", -105.2705, 40.015, 1], ["Aurora", -104.8319, 39.7294, 1], ["Airport", -104.6737, 39.8561, 1], ["Lakewood", -105.0814, 39.7047, 2], ["Arvada", -105.0875, 39.8028, 2], ["Thornton", -104.9719, 39.868, 2], ["Golden", -105.2211, 39.7555, 2], ["Littleton", -105.0166, 39.6133, 2], ["Highlands Ranch", -104.9689, 39.5539, 2], ["Parker", -104.7614, 39.5186, 2], ["Brighton", -104.8205, 39.9853, 2], ["Broomfield", -105.0867, 39.9205, 2]];
function TractMap(el, opts) {
  const wrap = d3.select(el).append("div").attr("class", "map-wrap");
  const svg = wrap.append("svg").attr("role", "img").attr("aria-label", opts.label);
  const img = svg.append("image").attr("href", D.img.src).attr("preserveAspectRatio", "none");
  const gT = svg.append("g"), gB = svg.append("g").attr("pointer-events", "none"), gO = svg.append("g").attr("pointer-events", "none"), gH = svg.append("g").attr("pointer-events", "none"), gL = svg.append("g").attr("pointer-events", "none");
  let path, w = 0;
  const api = {
    mode: opts.mode || "light", low: false, hot: null, pin: null, dim: () => false,
    render() {
      const s = size(el); w = s.w; const pad = Math.max(10, w * 0.06);
      const proj = d3.geoMercator().fitExtent([[pad, pad], [w - pad, s.h - pad]], VIEW); path = d3.geoPath(proj);
      const p0 = proj([BB[0], BB[3]]), p1 = proj([BB[2], BB[1]]);
      img.attr("x", p0[0]).attr("y", p0[1]).attr("width", p1[0] - p0[0]).attr("height", p1[1] - p0[1]);
      gT.selectAll("path").data(feats, f => f.id).join("path").attr("class", "t").attr("d", path).style("pointer-events", "all").style("cursor", opts.card ? "pointer" : null)
        .on("click", (ev, f) => { if (!opts.card) return; api.pin = api.pin === f.id ? null : f.id; opts.card(api.pin ? f.d : null); api.paintHot(); })
        .on("pointerenter", (ev, f) => { api.hot = f.id; if (opts.onHover) opts.onHover(f.id); if (!opts.card) tractTip(f.d, ev, api.mode === "group" ? "both" : api.mode); api.paintHot(); })
        .on("pointermove", (ev, f) => { if (!opts.card) tractTip(f.d, ev, api.mode === "group" ? "both" : api.mode); })
        .on("pointerleave", () => { api.hot = null; if (opts.onHover) opts.onHover(null); hideTip(); api.paintHot(); });
      gB.selectAll("path.c").data([countyMesh]).join("path").attr("class", "c").attr("d", path).attr("fill", "none").attr("stroke", "rgba(167,173,198,0.34)").attr("stroke-width", 1);
      gB.selectAll("path.r").data([roadsGeo]).join("path").attr("class", "r").attr("d", path).attr("fill", "none").attr("stroke", "rgba(238,232,216,0.42)").attr("stroke-width", w < 520 ? 0.7 : 1).attr("stroke-linejoin", "round");
      gO.selectAll("path").data([lowMesh]).join("path").attr("d", path).attr("fill", "none").attr("stroke", C.star).attr("stroke-width", 1.4).attr("stroke-linejoin", "round");
      const labs = CITY.filter(c => c[3] === 1 || (w >= 560 && !opts.small));
      gL.selectAll("g").data(labs, c => c[0]).join(enter => { const g = enter.append("g"); g.append("circle").attr("r", c => c[3] === 1 ? 2.5 : 1.8).attr("fill", c => c[3] === 1 ? C.star : C.haze).attr("stroke", C.sky).attr("stroke-width", 1.5); g.append("text").attr("class", c => c[3] === 1 ? "lbl-strong halo" : "lbl halo").style("font-size", c => c[3] === 1 ? fs(13) : fs(11.5)).style("stroke-width", c => c[3] === 1 ? null : "2.5px").attr("x", 7).attr("y", 4).text(c => c[0]); return g; })
        .attr("transform", c => { const p = proj([c[1], c[2]]); return `translate(${p[0]},${p[1]})`; });
      const lg = gL.selectAll("g").nodes(); lg.forEach(n => { const t = n.querySelector("text"); t.setAttribute("x", 7); t.setAttribute("text-anchor", "start"); });
      lg.forEach(a => lg.forEach(b => { if (a === b || a.__data__[1] > b.__data__[1]) return; const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); if (ra.width && ra.right > rb.left - 2 && ra.left < rb.right && ra.bottom > rb.top && ra.top < rb.bottom) { const t = a.querySelector("text"); t.setAttribute("x", -7); t.setAttribute("text-anchor", "end"); } }));
      api.paint();
    },
    paint() {
      const m = api.mode;
      img.attr("opacity", m === "light" ? 1 : 0.22);
      gT.selectAll("path")
        .attr("fill", f => { const d = f.d; if (m === "light") return "transparent"; if (m === "income") return d.inc == null ? C.off : incRamp(d.inc); return d.fifth == null || api.dim(d) ? C.off : d.maj ? C.lav : C.teal; })
        .attr("fill-opacity", f => (m === "light" ? 1 : m === "income" ? 0.94 : f.d.fifth == null || api.dim(f.d) ? 0.6 : 0.92))
        .attr("stroke", m === "light" ? "rgba(238,232,216,0.07)" : C.sky).attr("stroke-width", 0.5);
      gO.attr("opacity", api.low ? 1 : 0);
      api.paintHot();
    },
    paintHot() {
      const marks = [api.pin && { id: api.pin, pin: true }, api.hot && api.hot !== api.pin && { id: api.hot }].filter(Boolean);
      gH.selectAll("path").data(marks, d => (d.pin ? "p" : "h") + d.id).join("path").attr("d", d => path(featById.get(d.id))).attr("fill", "none").attr("stroke", d => d.pin ? C.glow : C.star).attr("stroke-width", d => d.pin ? 2.5 : 2).attr("stroke-linejoin", "round");
    }
  };
  api.render();
  return api;
}

/* ---------------- 1. What the reviews found: pooled results, dot and whisker ---------------- */
// Numbers as reported in each review's abstract. Every row compares high with low exposure. Depression: satellite-measured outdoor light, odds ratio 1.10 (1.04 to 1.17), Deprato et al. 2025.
const EV = [
  { label: "Sleep problems", est: 1.19, lo: 1.11, hi: 1.29, cmp: "most vs. least outdoor light", src: "Xu et al. 2023, review of 7 studies", grp: "mind" },
  { label: "Depression", est: 1.10, lo: 1.04, hi: 1.17, cmp: "most vs. least outdoor light", src: "Deprato et al. 2025, review of 19 studies", grp: "mind" },
  { label: "Obesity", est: 1.23, lo: 1.14, hi: 1.32, cmp: "most vs. least light, indoors and out", src: "Xu et al. 2024, 9 studies", grp: "body", note: "Mixes indoor and outdoor light" },
  { label: "Breast cancer", est: 1.12, lo: 1.06, hi: 1.18, cmp: "most vs. least outdoor light", src: "Lai et al. 2021, review of 14 studies", grp: "body" }
];
const pct = v => "+" + Math.round((v - 1) * 100) + "%";
function Forest(el) {
  const svg = d3.select(el).append("svg").attr("role", "img").attr("aria-label", "Dot and whisker chart of pooled study results. Sleep problems, depression, obesity and breast cancer are each more common under more light at night.");
  let step = 0;
  function render() {
    const { w, h } = size(el); svg.attr("width", w).attr("height", h); svg.selectAll("*").remove();
    const narrow = w < 560, m = { t: 18, r: narrow ? 44 : 64, b: 30, l: narrow ? 4 : Math.min(270, Math.max(240, w * 0.33)) }, iw = w - m.l - m.r, n = EV.length;
    const rowH = Math.min(narrow ? 70 : 150, (h - m.t - m.b) / n), big = rowH > 110, x = d3.scaleLinear().domain([0.96, 1.6]).range([0, iw]), g = svg.append("g").attr("transform", `translate(${m.l},${m.t + Math.max(0, (h - m.t - m.b - n * rowH) / 2)})`);
    [1, 1.25, 1.5].forEach(t => {
      g.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", t === 1 ? -6 : 0).attr("y2", n * rowH).attr("stroke", t === 1 ? C.star : C.rule).attr("stroke-width", t === 1 ? 1.5 : 1);
      g.append("text").attr("x", x(t)).attr("y", n * rowH + (big ? 24 : 18)).attr("text-anchor", "middle").style("font-size", fs(big ? 13.5 : 12)).attr("fill", C.muted).text(t === 1 ? "Same" : pct(t));
    });
    const gPlate = g.append("g"), plate = t => { const b = t.node().getBBox(); gPlate.append("rect").attr("x", b.x - 4).attr("y", b.y - 1).attr("width", b.width + 8).attr("height", b.height + 2).attr("fill", C.sky); };   // drawn above the gridlines and below the rows
    EV.forEach((d, i) => {
      const mind = d.grp === "mind", hot = step === 3 ? !mind : mind, col = step === 0 ? C.sat : step === 1 ? C.star : hot ? C.sodium : C.sat;   // step 3 (the fourth card) turns the highlight to obesity and breast cancer
      const cy = i * rowH + (narrow ? rowH * 0.66 : rowH / 2), row = g.append("g").attr("opacity", step === 0 ? 0.6 : step === 1 || hot ? 1 : 0.45);
      if (narrow) { const t = row.append("text").attr("class", "lbl-strong halo").attr("x", 0).attr("y", cy - 20).text(d.label); if (d.per) t.append("tspan").attr("class", "lbl").attr("font-weight", 400).text(", " + d.cmp); if (step >= 3 && d.note) t.append("tspan").attr("class", "lbl").attr("font-weight", 400).text(", " + d.note.toLowerCase()); }
      else { row.append("text").attr("class", "lbl-strong").attr("x", -16).attr("y", d.per ? cy - 2 : cy + 5).attr("text-anchor", "end").style("font-size", fs(big ? 16 : 14)).text(d.label); if (d.per) row.append("text").attr("class", "lbl").attr("x", -16).attr("y", cy + 15).attr("text-anchor", "end").style("font-size", fs(12)).text(d.cmp); }
      row.append("line").attr("x1", x(d.lo)).attr("x2", x(d.hi)).attr("y1", cy).attr("y2", cy).attr("stroke", col).attr("stroke-width", big ? 3.5 : 2.5).attr("stroke-linecap", "round");
      if (d.per) row.append("rect").attr("x", x(d.est) - 6).attr("y", cy - 6).attr("width", 12).attr("height", 12).attr("transform", `rotate(45 ${x(d.est)} ${cy})`).attr("fill", col).attr("stroke", C.sky).attr("stroke-width", 2);
      else row.append("circle").attr("cx", x(d.est)).attr("cy", cy).attr("r", big ? 10 : 7).attr("fill", col).attr("stroke", C.sky).attr("stroke-width", 2);
      plate(row.append("text").attr("class", "lbl-strong halo").attr("x", x(d.hi) + (big ? 14 : 10)).attr("y", cy + (big ? 6 : 5)).style("font-size", fs(big ? 16 : 14)).text(pct(d.est)));
      if (step >= 3 && d.note && !narrow) plate(g.append("text").attr("class", "lbl halo").attr("x", x(d.est)).attr("y", cy - 16).attr("text-anchor", "middle").attr("fill", step === 3 ? C.glow : C.haze).text(d.note));
      row.append("rect").attr("x", -m.l).attr("y", i * rowH).attr("width", w).attr("height", rowH).attr("fill", "transparent")
        .on("pointerenter pointermove", ev => showTip(`<div class="t-h">${d.label}</div><div>${pct(d.est)}, range ${pct(d.lo)} to ${pct(d.hi)}</div>`, ev.clientX, ev.clientY)).on("pointerleave", hideTip);
    });
  }
  render();
  return { resize: render, setStep(i) { step = i; render(); } };
}
const forest = Forest(document.getElementById("forest"));

/* ---------------- 2. Map with two views ---------------- */
/* Detail card for the chapter 2 map: one tract's numbers, pinned by a click */
const rankOf = new Map(TR.filter(d => d.l24 != null).sort((a, b) => b.l24 - a.l24).map((d, i) => [d.id, i + 1]));
const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
const cardEl = d3.select("#map1").append("div").attr("class", "tcard").attr("id", "tcard");
function showCard(d) {
  if (!d) { cardEl.classed("on", false).html(`<p class="tcard-hint">Select a tract to see its numbers</p>`); return; }
  const mix = D.groups.map(g => ({ label: shortG(g), v: d[g.key] })).filter(m => m.v != null).sort((a, b) => b.v - a.v);
  cardEl.classed("on", false).html(`<button type="button" class="tcard-x">Close</button><p class="tcard-h">Tract ${d.name}, ${d.county} County</p>` +
    `<dl><dt>Brightness</dt><dd>${f1(d.l24)}, ${ord(rankOf.get(d.id))} brightest of ${rankOf.size}</dd>` + (d.inc != null ? `<dt>Income</dt><dd>${fmtK(d.inc)}</dd>` : "") + `<dt>Stars</dt><dd>About ${countStars(d.m24)} (estimate)</dd></dl>` +
    (mix.length ? `<div class="mix">` + mix.map(m => `<span>${m.label}</span><i style="width:${Math.round(m.v * 100)}%"></i><b>${Math.round(m.v * 100)}%</b>`).join("") + `</div>` : `<p class="none">No residents counted</p>`));
  void cardEl.node().offsetWidth; cardEl.classed("on", true);
  cardEl.select(".tcard-x").on("click", closeCard);
}
function closeCard() { map1.pin = null; showCard(null); map1.paintHot(); }
window.addEventListener("keydown", ev => { if (ev.key === "Escape" && map1.pin) closeCard(); });
const map1 = TractMap(document.getElementById("map1"), { card: showCard, label: "Map of the Denver area. Satellite night lights for 2024, or Census tracts colored by household income, with highways and city names." });
const vL = d3.select("#v-light"), vI = d3.select("#v-inc"), lowT = document.getElementById("low-toggle"), leg = d3.select("#map-legend");
function apply1() {
  const light = map1.mode === "light";
  vL.attr("aria-pressed", light); vI.attr("aria-pressed", !light); lowT.checked = map1.low; map1.paint();
  const stops = light ? ["#030408", "#6b3609", "#d57c11", "#F2A33C", "#fffdf5"] : ["#1f5a51", "#2b8f7e", "#5cc4ae", "#d3f6ec"];
  leg.html(`<span class="legend-ramp">${light ? "Dark" : "$30K"} <i style="background:linear-gradient(90deg, ${stops.join(",")})"></i> ${light ? "Bright" : "$200K or more"}</span>`);
}
vL.on("click", () => { map1.mode = "light"; apply1(); }); vI.on("click", () => { map1.mode = "income"; apply1(); });
lowT.addEventListener("change", () => { map1.low = lowT.checked; apply1(); });
apply1();

/* ---------------- Sky windows: every star in the southern view down to a limiting magnitude ---------------- */
const WIN = { az0: 78, az1: 282, alt0: -2, alt1: 91 };
let winId = 0;
// mBase set: stars at or brighter than mBase (the ones every row can see) are drawn dim, and the stars only this row keeps are drawn brighter and larger
function skyWindow(g, x, y, ww, hh, mlim, glow, mBase, kz) {
  const id = "win" + (++winId);
  g.append("clipPath").attr("id", id).append("rect").attr("x", x).attr("y", y).attr("width", ww).attr("height", hh).attr("rx", 5);
  const lg = g.append("linearGradient").attr("id", id + "g").attr("x1", 0).attr("x2", 0).attr("y1", 0).attr("y2", 1);
  lg.append("stop").attr("offset", 0).attr("stop-color", d3.interpolateRgb("#04050a", "#15172a")(glow)); lg.append("stop").attr("offset", 1).attr("stop-color", d3.interpolateRgb("#06070d", "#4d3421")(glow));
  const gg = g.append("g").attr("clip-path", `url(#${id})`);
  gg.append("rect").attr("x", x).attr("y", y).attr("width", ww).attr("height", hh).attr("fill", `url(#${id}g)`);
  const gHalo = gg.append("g").attr("filter", "url(#star-soft)"), k = kz || Math.max(0.6, Math.min(1.15, hh / 90));
  let drawn = 0;
  for (const s of D.stars.all) {
    if (s[2] > mlim + 1e-9) continue;
    const sx = x + (s[0] - WIN.az0) / (WIN.az1 - WIN.az0) * ww, sy = y + (WIN.alt1 - s[1]) / (WIN.alt1 - WIN.alt0) * hh;
    const shared = mBase != null && s[2] <= mBase + 1e-9, kept = mBase != null && !shared, v = Math.max(0.45, Math.min(1, (mlim - s[2]) / 0.3));
    const r = k * (0.45 + 0.42 * Math.max(0, 5.2 - s[2])) * (kept ? 1.9 : 1), col = shared ? C.sat : bvColor(s[3]), a = shared ? 0.42 : kept ? 1 : v * (0.5 + 0.5 * Math.min(1, (6 - s[2]) / 4));
    drawn++;
    if (kept || (!shared && s[2] < 3.2)) gHalo.append("circle").attr("class", kept ? "kept" : null).attr("cx", sx).attr("cy", sy).attr("r", r * 2.3).attr("fill", col).attr("opacity", 0.55 * a);
    gg.append("circle").attr("class", kept ? "kept" : null).attr("cx", sx).attr("cy", sy).attr("r", r).attr("fill", col).attr("opacity", a);
  }
  g.append("rect").attr("x", x + 0.5).attr("y", y + 0.5).attr("width", ww - 1).attr("height", hh - 1).attr("rx", 5).attr("fill", "none").attr("stroke", "rgba(167,173,198,0.22)");
  return drawn;
}
const glowOf = l => Math.max(0, Math.min(1, Math.sqrt(l / 60)));
// rows: { label, m (limiting magnitude), v (brightness now), v0 (brightness before, optional), natural, hi ("a" | "b" | null) }
function SkyRows(el, cfg) {
  const svg = d3.select(el).append("svg").attr("role", "img").attr("aria-label", cfg.label);
  let step = 0, zoomI = null, lastType = "mouse";
  function render() {
    const { w, h } = size(el); svg.attr("width", w).attr("height", h); svg.selectAll("*").remove(); winId = cfg.idBase;
    svg.append("filter").attr("id", "star-soft").attr("x", "-50%").attr("y", "-50%").attr("width", "200%").attr("height", "200%").append("feGaussianBlur").attr("stdDeviation", 1.6);
    const rows = cfg.rows, n = rows.length, narrow = w < 560, bot = 24, top = narrow ? 20 : 26, rowH = narrow ? Math.min(46, (h - bot - top) / n) : Math.min(128, (h - bot - top) / n), hh = Math.max(26, rowH - (narrow ? 8 : 14));
    const ww = Math.min(hh * 2.5, w * (narrow ? 0.44 : 0.4)), x0 = ww + (narrow ? 10 : 18), mR = narrow ? 8 : 86, iw = w - x0 - mR;
    const x = d3.scaleLinear().domain([0, cfg.max]).range([0, iw]), barY = narrow ? 21 : hh / 2 + 2, hiOn = step >= 1, refM = d3.max(rows.filter(r => !r.natural), r => r.m), baseM = d3.min(rows.filter(r => !r.natural), r => r.m);
    const root = svg.append("g").attr("transform", `translate(0,${top})`);
    svg.append("text").attr("class", "lbl-strong").attr("x", 0).attr("y", top - (narrow ? 7 : 10)).text(narrow ? "Stars seen" : "Stars they can still see");
    svg.append("text").attr("class", "lbl-strong").attr("x", x0).attr("y", top - (narrow ? 7 : 10)).text(narrow ? "Night brightness" : "How bright the night is where they live");
    const y0b = rows.findIndex(r => !r.natural) * rowH, gAx = root.append("g").attr("transform", `translate(${x0},0)`);
    gAx.append("text").attr("class", "chart-note").attr("x", 0).attr("y", n * rowH + 12).text(narrow ? "Brightness (nW/cm²/sr)" : "Satellite brightness (nW/cm²/sr)");
    if (cfg.avg != null) { const bb = narrow ? 8 : Math.min(12, hh * 0.2); gAx.append("line").attr("x1", x(cfg.avg)).attr("x2", x(cfg.avg)).attr("y1", y0b + barY - 4).attr("y2", (n - 1) * rowH + barY + bb + 4).attr("stroke", "#3A4058").attr("stroke-width", 1); }
    if (cfg.avg != null) gAx.append("text").attr("class", "lbl halo").attr("x", x(cfg.avg) + (narrow ? 0 : 6)).attr("y", narrow ? y0b - 4 : y0b + barY - 12).attr("text-anchor", narrow ? "middle" : "start").text((narrow ? "Metro " : "Metro average ") + f1(cfg.avg));
    // The enlarged window: the same stars, drawn bigger over the row
    zoomI = null;
    const zoom = (i, lostRef) => {
      svg.selectAll("g.zoom").remove(); zoomI = i; if (i == null) return;
      const r = rows[i], f = Math.min(narrow ? 4 : 2.3, (w - 4) / ww), W2 = ww * f, H2 = hh * f, cy0 = i * rowH + hh / 2, zy = Math.max(2 - top, Math.min(h - top - H2 - 2, cy0 - H2 / 2));
      const gz = root.append("g").attr("class", "zoom").attr("pointer-events", "none");
      gz.append("rect").attr("x", 1).attr("y", zy).attr("width", W2).attr("height", H2).attr("rx", 5).attr("fill", C.sky).attr("stroke", C.sky).attr("stroke-width", 12);
      skyWindow(gz, 1, zy, W2, H2, r.m, r.natural ? 0 : glowOf(r.v), lostRef, Math.max(0.6, Math.min(1.15, hh / 90)) * f * 0.8);
      gz.append("text").attr("class", "lbl-strong halo").attr("x", 13).attr("y", zy + 22).text(r.label).append("tspan").attr("class", "lbl").attr("font-weight", 400).text(`, about ${fmtInt(countStars(r.m))} stars`);
      if (!RM) { gz.style("transform-box", "fill-box").style("transform-origin", `0% ${Math.round(100 * (cy0 - zy) / H2)}%`); gz.node().animate([{ opacity: 0, transform: `scale(${(1 / f).toFixed(3)})` }, { opacity: 1, transform: "scale(1)" }], { duration: 200, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }); }
    };
    rows.forEach((r, i) => {
      const y = i * rowH, g = root.append("g").attr("transform", `translate(0,${y})`), hi = hiOn && r.hi, colr = !hiOn || !cfg.highlight ? C.sat : hi === "a" ? C.sodium : hi === "b" ? C.teal : C.sat;
      const lostRef = hiOn && !r.natural ? baseM : null;
      skyWindow(g, 0, 0, ww, hh, r.m, r.natural ? 0 : glowOf(r.v), lostRef);
      g.append("rect").attr("width", ww).attr("height", hh).attr("fill", "transparent").style("cursor", "zoom-in")
        .on("pointerdown", ev => { lastType = ev.pointerType; })
        .on("pointerenter", ev => { if (ev.pointerType === "mouse") zoom(i, lostRef); })
        .on("pointerleave", ev => { if (ev.pointerType === "mouse") zoom(null); })
        .on("click", () => { if (lastType !== "mouse") zoom(zoomI === i ? null : i, lostRef); });
      const gr = g.append("g").attr("transform", `translate(${x0},0)`).attr("opacity", hiOn && cfg.highlight && !hi && !r.natural ? 0.75 : 1);
      const stars = `About ${fmtInt(countStars(r.m))} stars`, lab = gr.append("text").attr("class", "lbl-strong halo").attr("y", barY - (narrow ? 7 : 12)).text(r.label);
      if (narrow && r.label.length <= 20) lab.append("tspan").attr("class", "lbl").attr("font-weight", 400).text(", " + stars.toLowerCase());
      if (narrow) { const avail = w - x0 - 4; let L = lab.node().getComputedTextLength(); if (L > avail && !lab.select("tspan").empty()) { lab.select("tspan").remove(); L = lab.node().getComputedTextLength(); } if (L > avail) lab.style("font-size", Math.max(10, 13 * avail / L) + "px"); }
      if (r.natural) { if (!narrow) gr.append("text").attr("class", "lbl").attr("y", barY + 10).text(`${stars}. No artificial light`); return; }
      if (r.v0 == null) {
        const xe = x(r.v), b = narrow ? 8 : Math.min(12, hh * 0.2);
        gr.append("path").attr("d", `M0 ${barY}H${xe - 3}Q${xe} ${barY} ${xe} ${barY + 3}V${barY + b - 3}Q${xe} ${barY + b} ${xe - 3} ${barY + b}H0Z`).attr("fill", C.sodium);
        const xa0 = cfg.avg != null ? x(cfg.avg) : -99;
        gr.append("text").attr("class", "lbl-strong halo").attr("x", xa0 > xe - 2 && xa0 < xe + 46 ? xa0 + 7 : xe + 7).attr("y", barY + b - 1).text(f1(r.v));
        if (cfg.avg != null && (x(cfg.avg) < xe || i === rows.findIndex(q => !q.natural))) { const xa = x(cfg.avg), first = i === rows.findIndex(q => !q.natural); gr.append("line").attr("x1", xa).attr("x2", xa).attr("y1", barY - (first && !narrow ? 20 : 4)).attr("y2", barY + b + 4).attr("stroke", C.sky).attr("stroke-width", 4); gr.append("line").attr("x1", xa).attr("x2", xa).attr("y1", barY - (first && !narrow ? 20 : 4)).attr("y2", barY + b + 4).attr("stroke", C.star).attr("stroke-width", 1.5); }
        if (!narrow) { const lostN = countStars(refM) - countStars(r.m), st = gr.append("text").attr("class", "lbl halo").attr("y", barY + b + 17).text(stars); if (hiOn && lostN > 0) st.append("tspan").attr("fill", C.star).attr("font-weight", 700).text(r.hi === "a" ? `, ${lostN} fewer than ${cfg.refName}` : `, ${lostN} fewer`); }
      } else {
        const cy = barY + (narrow ? 8 : 5);
        gr.append("line").attr("x1", x(r.v0)).attr("x2", x(r.v)).attr("y1", cy).attr("y2", cy).attr("stroke", colr).attr("stroke-width", 3);
        gr.append("circle").attr("cx", x(r.v0)).attr("cy", cy).attr("r", 5).attr("fill", C.sky).attr("stroke", colr).attr("stroke-width", 2);
        gr.append("circle").attr("cx", x(r.v)).attr("cy", cy).attr("r", 5.5).attr("fill", colr).attr("stroke", C.sky).attr("stroke-width", 1.5);
        gr.append("text").attr("class", "lbl-strong").attr("x", x(r.v) + 11).attr("y", cy + 4).text(`${f1(r.v)}  ${pctUp(r.v0, r.v)}`);
        gr.append("text").attr("class", "lbl").attr("x", x(r.v0) - 10).attr("y", cy + 4).attr("text-anchor", "end").text(f1(r.v0));
        if (!narrow) gr.append("text").attr("class", "lbl").attr("y", cy + 24).text(`${stars}, ${countStars(r.m0)} in 2014`);
      }
    });
    if (hiOn && cfg.annot && !narrow) {
      const ia = rows.findIndex(r => r.hi === "a"), ib = rows.findIndex(r => r.hi === "b"), ya = ia * rowH + barY + 6, yb = ib * rowH + barY + 6, bx = x0 + iw + 34;
      root.append("path").attr("d", `M${bx - 8} ${ya}H${bx}V${yb}H${bx - 8}`).attr("fill", "none").attr("stroke", C.glow).attr("stroke-width", 2);
      root.append("text").attr("class", "lbl-strong").attr("x", bx + 8).attr("y", (ya + yb) / 2 + 5).attr("font-size", 16).text(cfg.annot);
    }
  }
  render();
  const fadeIn = (nodes, ms) => { if (!RM) nodes.forEach(n => n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: "cubic-bezier(0.23, 1, 0.32, 1)" })); };
  return { resize: render, setStep(i) { const was = step; step = i; render(); if (was === 0 && i >= 1) fadeIn(svg.selectAll("circle.kept").nodes(), 420); }, setCfg(c) { const ch = c !== cfg; cfg = c; svg.attr("aria-label", c.label); render(); if (ch) fadeIn([svg.node()], 240); } };
}
const natRow = { label: "Natural dark sky", m: NAT, natural: true };
const cfgGroup = {
  label: `Sky windows and bars by group. ${shortG(gTop)} residents live where it is brightest, ${F.ratio} times the level for ${shortG(gBot)} residents.`, idBase: 0, max: Math.ceil(F5[0].l24 / 10) * 10 + 5, avg: M.metro.l24, highlight: true, annot: F.ratio + "×", refName: shortG(gBot) + " residents",
  rows: [natRow].concat(groups.map((g, i) => ({ label: shortG(g), m: g.m24, v: g.l24, hi: i === 0 ? "a" : i === groups.length - 1 ? "b" : null, note: `${fmtInt(g.pop)} residents.` })))
};
const cfgIncome = {
  label: `Sky windows and bars by tract income. The lowest-income fifth is ${F.ratioInc} times as bright as the highest.`, idBase: 0, max: cfgGroup.max, avg: M.metro.l24, highlight: true, annot: F.ratioInc + "×", refName: "the highest-income fifth",
  rows: [natRow].concat(F5.map(f => ({ label: FIFTH[f.k], m: f.m24, v: f.l24, hi: f.k === 0 ? "a" : f.k === 4 ? "b" : null, note: `${f.n} tracts, incomes ${fmtK(f.inc_lo)} to ${fmtK(f.inc_hi)}.` })))
};
showCard(null);
const groupRows = SkyRows(document.getElementById("groups"), cfgGroup);
const wG = d3.select("#w-group"), wI = d3.select("#w-income"); let who = "group";
function setWho(k) { who = k; wG.attr("aria-pressed", k === "group"); wI.attr("aria-pressed", k === "income"); groupRows.setCfg(k === "group" ? cfgGroup : cfgIncome); }
wG.on("click", () => setWho("group")); wI.on("click", () => setWho("income"));

/* ---------------- 4. Scatter linked to the map ---------------- */
function Linked(scEl, mapEl) {
  const f = { a: true, b: true }; let sel = null, hot = null, x, y, iw, ih, m;
  const svg = d3.select(scEl).append("svg").attr("role", "img").attr("aria-label", "Scatterplot of tract income against night brightness. Brightness falls as income rises.");
  const g = svg.append("g"), gX = g.append("g").attr("class", "axis"), gY = g.append("g").attr("class", "axis"), gHalo = g.append("g").attr("pointer-events", "none").style("mix-blend-mode", "screen"), gBrush = g.append("g"), gDots = g.append("g");
  const xt = svg.append("text").attr("class", "lbl"), yt = svg.append("text").attr("class", "lbl"), cnt = d3.select("#sel-count"), cA = d3.select("#chip-a"), cB = d3.select("#chip-b");
  const shown = d => (d.maj ? f.a : f.b), col = d => (d.maj ? C.lav : C.teal), active = d => shown(d) && (!sel || sel.has(d.id));
  const map = TractMap(mapEl, { label: "Map of the Denver area linked to the scatterplot. Selected tracts are colored.", mode: "group", small: true, onHover: id => { hot = id; paint(true); } });
  const brush = d3.brush().on("start brush end", ev => {
    if (!ev.selection) { sel = null; paint(); return; }
    const [[x0, y0], [x1, y1]] = ev.selection;
    sel = new Set(USED.filter(d => shown(d) && x(d.inc) >= x0 && x(d.inc) <= x1 && y(d.l24) >= y0 && y(d.l24) <= y1).map(d => d.id)); paint();
  });
  const haloR = d => 2 + 1.5 * Math.sqrt(d.l24);
  function render() {
    const { w, h } = size(scEl); m = { t: 30, r: 16, b: 44, l: 40 }; iw = w - m.l - m.r; ih = h - m.t - m.b;
    svg.attr("width", w).attr("height", h); g.attr("transform", `translate(${m.l},${m.t})`);
    x = d3.scaleLinear().domain([15000, 258000]).range([0, iw]); y = d3.scaleSqrt().domain([0, 200]).range([ih, 0]);
    gX.attr("transform", `translate(0,${ih})`).call(d3.axisBottom(x).tickValues(iw < 340 ? [50000, 150000, 250000] : [50000, 100000, 150000, 200000, 250000]).tickFormat(fmtK).tickSize(0).tickPadding(10)).call(s => s.select(".domain").remove());
    gY.call(d3.axisLeft(y).tickValues(ih < 200 ? [0, 25, 100, 200] : [0, 10, 25, 50, 100, 200]).tickSize(-iw).tickPadding(8)).call(s => s.select(".domain").remove()).call(s => s.selectAll(".tick line").attr("stroke", C.rule));
    xt.attr("x", m.l + iw).attr("y", h - 6).attr("text-anchor", "end").text("Median household income"); yt.attr("x", m.l - 8).attr("y", 16).text("Night brightness (nW/cm²/sr)");
    gHalo.selectAll("circle").data(USED, d => d.id).join("circle").attr("cx", d => x(d.inc)).attr("cy", d => y(d.l24)).attr("r", haloR).attr("fill", col);
    brush.extent([[0, 0], [iw, ih]]); gBrush.call(brush).call(brush.move, null);
    gBrush.selectAll(".selection").attr("fill", C.star).attr("fill-opacity", 0.06).attr("stroke", C.star).attr("stroke-opacity", 0.5);
    gDots.selectAll("circle").data(USED, d => d.id).join("circle").attr("cx", d => x(d.inc)).attr("cy", d => y(d.l24)).attr("fill", d => d.maj ? C.lav : C.sky).attr("stroke", C.sky).attr("stroke-width", d => d.maj ? 1 : 1.5)
      .on("pointerenter", (ev, d) => { hot = d.id; map.hot = d.id; tractTip(d, ev, "both"); paint(); }).on("pointermove", (ev, d) => tractTip(d, ev, "both")).on("pointerleave", () => { hot = null; map.hot = null; hideTip(); paint(); });
    map.render(); paint();
  }
  function paint(fromMap) {
    gDots.selectAll("circle").attr("opacity", d => !shown(d) ? 0 : active(d) ? 0.95 : 0.16).style("pointer-events", d => shown(d) ? null : "none").attr("r", d => hot === d.id ? 7 : d.maj ? 3 : 3.2).attr("stroke", d => hot === d.id ? C.star : d.maj ? C.sky : C.teal);
    gHalo.selectAll("circle").attr("opacity", d => active(d) ? 0.075 : 0);
    gDots.selectAll("circle").filter(d => hot === d.id).raise();
    map.dim = d => !active(d);
    if (fromMap) map.paintHot(); else { map.hot = hot; map.paint(); }
    const n = USED.filter(active).length; cnt.text(sel ? `${n} tracts selected` : `${n} tracts`);
    cA.attr("aria-pressed", f.a); cB.attr("aria-pressed", f.b);
  }
  function clear() { gBrush.call(brush.move, null); sel = null; }
  cA.on("click", () => { f.a = !f.a; clear(); paint(); }); cB.on("click", () => { f.b = !f.b; clear(); paint(); });
  render();
  return {
    resize: render, count: () => cnt.text(),
    setStep(i) {
      clear(); f.a = true; f.b = i !== 2;
      if (i === 1) (RM ? gBrush : gBrush.transition().duration(700).ease(d3.easeCubicInOut)).call(brush.move, [[x(15000), y(200)], [x(M.cuts[0]), y(p75)]]);
      paint();
    }
  };
}
const linked = Linked(document.getElementById("scatter"), document.getElementById("map3"));

/* ---------------- Ending sky: a natural night brightens to Denver today, then the lights switch off ---------------- */
(function () {
  const wrap = document.getElementById("endsky-wrap"), cv = document.getElementById("endsky");
  if (!wrap || !cv) return;
  const ctx = cv.getContext("2d"), hudN = document.getElementById("es-count"), hudL = document.getElementById("es-label");
  const head = document.getElementById("end-h"), peak = document.getElementById("end-bright"), last = wrap.querySelector("p.last");
  const MD = M.metro.m24, GD = glowOf(M.metro.l24), COS = Math.cos(42 * Math.PI / 180), HZ = 0.86, rnd = d3.randomLcg(0.2026113);
  // Skyline and its lit windows are drawn for illustration; the stars and the glow follow the story's estimate
  const bld = [], win = [];
  for (let x = 0; x < 1;) {
    const w = 0.012 + rnd() * 0.026, near = Math.max(0, 1 - Math.abs(x - 0.56) / 0.22), h = 0.025 + rnd() * 0.05 + near * near * (0.05 + rnd() * 0.11);
    bld.push([x, w, h]);
    for (let wy = 0.008; wy < h - 0.006; wy += 0.011) for (let wx = 0.003; wx < w - 0.004; wx += 0.0055) if (rnd() < 0.42) win.push([x + wx, wy, rnd()]);
    x += w + (rnd() < 0.3 ? 0.004 + rnd() * 0.02 : 0.0015);
  }
  const lamps = d3.range(0, 1, 0.016).map(x => [x + rnd() * 0.01, rnd()]);
  let W = 0, H = 0, DPR = 1, p = 0, offA = 0, goal = 0, raf = 0, anim = false, drawnP = -1;
  const ease = t => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t;
  function resize() { DPR = Math.min(1.5, window.devicePixelRatio || 1); const r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); draw(); }
  function draw() {
    if (!W) return;
    const e = ease(p), lim = lerp(lerp(NAT, MD, e), NAT, offA), gl = lerp(GD * e, 0, offA), hz = H * HZ;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, W, H); ctx.globalAlpha = 1;
    const sky = ctx.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, "#030408"); sky.addColorStop(1, d3.interpolateRgb("#06070d", "#5a3a1f")(gl));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, hz + 2);
    const sc = Math.max(W / (160 * COS), hz / 50), k = Math.max(0.8, Math.min(1.5, sc / 12));
    for (const st of D.stars.band) {
      const v = Math.max(0, Math.min(1, (lim - st[2]) / 0.3)); if (v <= 0) continue;
      const x = W / 2 + (st[0] - 180) * COS * sc, y = hz - (st[1] - 17) * sc; if (x < -6 || x > W + 6 || y < -6 || y > hz) continue;
      const r = k * (0.45 + 0.42 * Math.max(0, 5.2 - st[2])), a = v * (0.5 + 0.5 * Math.min(1, (6 - st[2]) / 4));
      ctx.fillStyle = bvColor(st[3]);
      if (st[2] < 2) { ctx.globalAlpha = a * 0.22; ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, 6.2832); ctx.fill(); }
      ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (gl > 0.01) { const g2 = ctx.createLinearGradient(0, hz * 0.45, 0, hz); g2.addColorStop(0, "rgba(213,124,17,0)"); g2.addColorStop(1, "rgba(213,124,17," + (0.38 * gl).toFixed(3) + ")"); ctx.fillStyle = g2; ctx.fillRect(0, hz * 0.45, W, hz * 0.55 + 2); }
    ctx.fillStyle = "#05060a"; ctx.fillRect(0, hz, W, H - hz);
    for (const [x, w, h] of bld) ctx.fillRect(x * W, hz - h * H, w * W + 0.5, h * H + 1);
    const lit = u => u < e && u >= offA;
    ctx.fillStyle = "#f6c77a"; for (const [x, y, u] of win) if (lit(u)) ctx.fillRect(x * W, hz - y * H - 2, 2, 2.4);
    ctx.fillStyle = "#ffae45"; for (const [x, u] of lamps) if (lit(u)) { ctx.beginPath(); ctx.arc(x * W, hz + 3, 1.3, 0, 6.2832); ctx.fill(); }
    hudN.textContent = "About " + fmtInt(countStars(lim)) + " stars";
    hudL.textContent = offA > 0.5 ? "Lights off. A natural night" : e < 0.03 ? "A natural night" : e > 0.97 ? "Denver today, by this story's estimate" : "Adding the city's light";
  }
  function update() {
    const vh = window.innerHeight, a = head.getBoundingClientRect().top, b = peak.getBoundingClientRect().bottom;
    p = Math.max(0, Math.min(1, (vh * 0.55 - a) / Math.max(1, b - a)));
    const t = last.getBoundingClientRect().top < vh * 0.62 ? 1 : 0;
    if (RM) { if (t !== goal || p !== drawnP) { offA = t; goal = t; drawnP = p; draw(); } return; }
    if (t !== goal) {
      goal = t; cancelAnimationFrame(raf); const from = offA; let t0 = null;
      anim = true;
      const tick = now => { if (t0 == null) t0 = now; const u = Math.min(1, (now - t0) / 1800), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; offA = from + (goal - from) * e; drawnP = p; draw(); if (u < 1) raf = requestAnimationFrame(tick); else anim = false; };
      raf = requestAnimationFrame(tick);
    }
    if (!anim && p !== drawnP) { drawnP = p; draw(); }
  }
  let busy = false;
  window.addEventListener("scroll", () => { if (busy) return; busy = true; requestAnimationFrame(() => { busy = false; const r = wrap.getBoundingClientRect(); if (r.top < window.innerHeight * 1.5 && r.bottom > -window.innerHeight * 0.5) update(); }); }, { passive: true });
  window.addEventListener("resize", () => { resize(); update(); });
  resize(); update();
  window.__endsky = { state: () => ({ p, offA, stars: countStars(lerp(lerp(NAT, MD, ease(p)), NAT, offA)) }) };
})();

/* ---------------- Tables, scroll wiring ---------------- */
function table(el, cols, rows) {
  const box = document.querySelector(el); box.setAttribute("tabindex", "0"); box.setAttribute("role", "region"); let head = box.previousElementSibling; while (head && head.tagName !== "H4") head = head.previousElementSibling;
  box.setAttribute("aria-label", "Data table, " + (head ? head.textContent : "") + ", " + cols[0].toLowerCase());
  const t = d3.select(el).append("table");
  t.append("thead").append("tr").selectAll("th").data(cols).join("th").attr("class", (c, i) => i ? "num" : null).text(c => c);
  t.append("tbody").selectAll("tr").data(rows).join("tr").selectAll("td").data(r => r).join("td").attr("class", (c, i) => i ? "num" : null).text(c => c);
}
table("#t-ch1", ["Problem", "How much more common", "Range (95%)", "Comparison", "Review"], EV.map(d => [d.label, pct(d.est), `${pct(d.lo)} to ${pct(d.hi)}`, d.cmp, d.src]));
const byCounty = d3.groups(TR, d => d.county).map(([c, a]) => { const pop = d3.sum(a, d => d.pop), wm = k => d3.sum(a, d => d.pop * d[k]) / pop; return [c + " County", fmtInt(pop), f1(wm("l14")), f1(wm("l24")), Math.round(100 * d3.sum(a.filter(d => d.l24 > 5.8), d => d.pop) / pop) + "%"]; }).sort((a, b) => a[0].localeCompare(b[0]));
table("#t-ch2", ["County", "Residents", "Brightness 2014 (nW/cm²/sr)", "Brightness 2024 (nW/cm²/sr)", "Residents in tracts above 5.8"], byCounty.concat([["Metro", fmtInt(M.metro.pop), f1(M.metro.l14), f1(M.metro.l24), F.pctAbove + "%"]]));
const usedT = TR.filter(d => d.fifth != null), top40 = new Set(usedT.slice().sort((a, b) => b.l24 - a.l24).slice(0, Math.round(0.4 * usedT.length)).map(d => d.id));
table("#t-ch4", ["Tracts by income", "Tracts", "Among the brightest 40%", "Mostly residents of color", "Brightness 2024 (nW/cm²/sr)"], F5.map(f => { const a = usedT.filter(d => d.fifth === f.k); return [FIFTH[f.k], a.length, a.filter(d => top40.has(d.id)).length, a.filter(d => d.maj).length, f1(f.l24)]; }));
table("#t-ch3", ["Group", "Residents", "Brightness 2024 (nW/cm²/sr)", "Stars visible (estimate)"], [["Natural dark sky", "", "", fmtInt(countStars(NAT))]].concat(groups.map(g => [shortG(g), fmtInt(g.pop), f1(g.l24), countStars(g.m24)])).concat([["Metro average", fmtInt(M.metro.pop), f1(M.metro.l24), countStars(M.metro.m24)]]));
table("#t-ch3b", ["Tracts by income", "Income range", "Residents", "Brightness 2024 (nW/cm²/sr)", "Stars visible (estimate)"], F5.map(f => [FIFTH[f.k], `${fmtK(f.inc_lo)} to ${fmtK(f.inc_hi)}`, fmtInt(f.pop), f1(f.l24), countStars(f.m24)]));
const handlers = {
  ch1: forest.setStep,
  ch2: i => { Object.assign(map1, [{ mode: "light", low: false }, { mode: "light", low: false }, { mode: "income", low: false }, { mode: "light", low: true }][i]); apply1(); },
  ch3: i => { const k = i === 2 ? "income" : "group"; if (k !== who) setWho(k); groupRows.setStep(i === 0 ? 0 : 1); },
  ch4: linked.setStep
};
const order = ["ch1", "ch2", "ch3", "ch4"], navLinks = new Map(order.map(id => [id, document.querySelector(`.topnav a[href="#${id}"]`)]));
function setNav(id) { navLinks.forEach((a, k) => a.setAttribute("aria-current", String(k === id))); }
const scrollers = order.map(id => {
  const s = scrollama();
  s.setup({ step: `#${id} .step`, offset: window.matchMedia("(max-width: 820px)").matches ? 0.8 : 0.62 }).onStepEnter(({ element, index }) => { d3.selectAll(`#${id} .step`).classed("is-active", function () { return this === element; }); setNav(id); handlers[id](index); });
  d3.select(`#${id} .step`).classed("is-active", true); return s;
});
const pImgs = RM ? [] : Array.from(document.querySelectorAll("[data-parallax]"));
function parallax() { const vh = window.innerHeight; for (const im of pImgs) { const r = im.parentNode.getBoundingClientRect(); if (r.bottom < -50 || r.top > vh + 50) continue; const p = Math.max(-1, Math.min(1, (r.top + r.height / 2 - vh / 2) / vh)); im.style.transform = `translate3d(0,${(-p * 5).toFixed(2)}%,0)`; } }
parallax();
const progress = document.getElementById("progress"); let ticking = false;
window.addEventListener("scroll", () => { if (ticking) return; ticking = true; requestAnimationFrame(() => { const max = document.documentElement.scrollHeight - window.innerHeight; progress.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`; if (window.scrollY < document.getElementById("ch1").offsetTop - window.innerHeight * 0.5 || window.scrollY > document.getElementById("endsky-wrap").offsetTop - window.innerHeight * 0.5) setNav(null); parallax(); ticking = false; }); }, { passive: true });
let rt, lastW = window.innerWidth;
window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { if (window.innerWidth === lastW && window.innerWidth < 820) return; lastW = window.innerWidth; forest.resize(); map1.render(); groupRows.resize(); linked.resize(); scrollers.forEach(s => s.resize()); }, 150); });
window.__eq = { F, M, map1, linked, groups, F5, countStars, USED, forest, setWho, ready: true };
})();
