// Shared helpers, header, ticker and footer. Data comes from data.js (window.SHOES),
// written by the C# pipeline. Nothing here scores anything: it only displays.
const D = window.SHOES;
const CATS = D.categories;
// Road and trail are separate charts. Which one you're looking at follows the page (a lane, a shoe),
// otherwise the last one picked on the home page.
const DISC = { road: "Road", trail: "Trail" };
const catsIn = d => CATS.filter(c => c.discipline === d);
const DISC_KEY = "foamrules.discipline";
const savedDisc = () => { try { const d = localStorage.getItem(DISC_KEY); return DISC[d] ? d : "road"; } catch { return "road"; } };
const saveDisc = d => { try { localStorage.setItem(DISC_KEY, d); } catch { /* private mode */ } };
const pageDisc = () => {
  const cat = CATS.find(c => c.key === document.body.dataset.cat);
  if (cat) return cat.discipline;
  const id = new URLSearchParams(location.search).get("id");
  if (id && D.shoes[id]) return D.shoes[id].shoe.discipline;
  if (DISC[location.hash.slice(1)]) return location.hash.slice(1);
  return savedDisc();
};
// A Road | Trail tab bar and its panel, appended to host. onShow(d) fills the panel.
// Starts on the page's discipline (hash, else the last one picked); a pick is remembered.
function discTabs(host, onShow) {
  host.insertAdjacentHTML("beforeend", `
  <div class="wrap"><div class="disc-tabs" role="tablist" aria-label="Road or trail">${Object.entries(DISC).map(([k, l]) =>
    `<button type="button" role="tab" id="tab-${k}" aria-controls="disc-panel" data-disc="${k}">${l}</button>`).join("")}</div></div>
  <div id="disc-panel" role="tabpanel"></div>`);
  const tabs = [...host.querySelectorAll(".disc-tabs [role=tab]")];
  const panel = document.getElementById("disc-panel");
  const show = (d, picked) => {
    if (picked) saveDisc(d);
    if (location.hash && location.hash.slice(1) !== d) history.replaceState(null, "", location.pathname + location.search);
    tabs.forEach(t => { const on = t.dataset.disc === d; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; });
    panel.setAttribute("aria-labelledby", `tab-${d}`);
    onShow(d, panel);
  };
  tabs.forEach(t => {
    t.addEventListener("click", () => show(t.dataset.disc, true));
    t.addEventListener("keydown", e => {
      const i = tabs.indexOf(t), j = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
      if (j == null) return;
      const n = tabs[(j + tabs.length) % tabs.length];
      n.focus(); show(n.dataset.disc, true);
    });
  });
  addEventListener("hashchange", () => { if (DISC[location.hash.slice(1)]) show(location.hash.slice(1), true); });
  show(pageDisc(), false);
}
// The forefoot SA floor a discipline's foam-ruled lanes apply (trail lanes set their own).
const saFloor = d => Math.max(0, ...catsIn(d).filter(c => c.foamRules).map(c => c.minForefootSa));
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const gbp = v => v == null ? "£?" : "£" + (Number.isInteger(v) ? v : v.toFixed(2));
const shoeOf = id => D.shoes[id];
const link = id => `shoe.html?id=${encodeURIComponent(id)}`;
const weekNo = w => w ? +w.split("-W")[1] : null;
const fmtDate = iso => new Date(iso + "T12:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const shortDate = iso => new Date(iso + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const CHEM = { ATPU: "A-TPU", ETPU: "eTPU" };
const chem = c => CHEM[c] || c;

// ---- Foam reference links ---------------------------------------------------
// Each row on foams.html has an id from foamSlug. foamHref finds the row for a shoe's
// foam layer: same brand, and the layer's name is the foam's name plus at most a
// version or a layer word ("DNA Flash v2", "FF Blast+ lower layer"). Anything vaguer
// ("Midsole", "CMEVA") stays unlinked rather than pointing somewhere wrong.
const foamNorm = s => String(s).toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9²+]/g, "");
const foamSlug = (brand, foam, years) => [brand, foam, years].filter(Boolean).join("-").toLowerCase()
  .replace(/²/g, "2").replace(/\+/g, "-plus").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const FOAM_REST = /^(v\d+|\d+(\.\d+)?|frame|layer|foam|(lower|upper|top|bottom|second|main)layer)?$/;
function foamHref(brand, name) {
  const g = D.foamGuide;
  if (!g) return null;
  const b = foamNorm(brand), n = foamNorm(name).replace(new RegExp("^" + b), "");
  let best = null;
  for (const f of g.foams) {
    if (foamNorm(f.brand) !== b) continue;
    const k = foamNorm(f.foam);
    if (k && ((n.startsWith(k) && FOAM_REST.test(n.slice(k.length))) || n + "foam" === k) && (!best || k.length > foamNorm(best.foam).length)) best = f;
  }
  return best ? `foams.html#${foamSlug(best.brand, best.foam, best.years)}` : null;
}

const PARTS = {
  sa:         { label: "Forefoot SA",   fmt: v => `${v} SA` },
  energy:     { label: "Energy return", fmt: v => `${v}%` },
  weight:     { label: "Weight",        fmt: v => `${v} g` },
  stability:  { label: "Stability",     fmt: v => `${v}` },
  durability: { label: "Durability",    fmt: v => `${v}/5` },
  rocker:     { label: "Rocker",        fmt: v => `${v} cm²` },
  traction:   { label: "Traction",      fmt: v => `${v}` },
  lugs:       { label: "Lug depth",     fmt: v => `${v} mm` },
  rigidity:   { label: "Torsional rigidity", fmt: v => `${v} Nm` },
  lowStack:   { label: "Ground feel",   fmt: v => `${v} mm stack` },
  terrain:    { label: "RunRepeat terrain score", fmt: v => `${v}` },
  price:      { label: "Price",         fmt: v => gbp(v) },
};

const BADGES = {
  "good-deal":         ["deal", "Good deal", `At least ${D.badges.goodDealBelowMedianPct}% under its ${D.badges.medianWindowDays}-day median`],
  "lowest-seen":       ["low", "Lowest seen", "At or below every earlier day in the stored price history"],
  "rrp-assumed":       ["gap", "RRP, no reading", "No price reading yet: scored at its UK RRP"],
  "no-price":          ["alert", "No UK price", "No UK price logged: scored as if £220+ until one is"],
  "data-gaps":         ["gap", "Data gaps", "Some lab numbers are missing: those parts are left out and the rest re-weighted"],
  "thin-data":         ["alert", "Thin data", "Lab numbers cover too little of the weighting: ranked below the shoes with fuller data"],
  "unverified":        ["gap", "Rule unverified", "A hard rule couldn't be checked yet (missing lab number)"],
  "stability-warning": ["warn", "Stability warning", `RunRepeat stability under ${D.rules.unstableBelow}`],
};
const badge = code => { const [cls, txt, tip] = BADGES[code] || ["gap", code, ""]; return `<span class="badge ${cls}" title="${esc(tip)}">${esc(txt)}</span>`; };
const favBadge = s => s.favourite ? `<span class="badge fav" title="${esc(s.favourite)}">♥ ${s.favourite.startsWith("Lightstrike") ? "Fav foam" : s.favourite === "Your latest buy" ? "Just bought" : s.favourite.startsWith("Your") || s.favourite.startsWith("One of your") ? "Your pick" : "Fav line"}</span>` : "";

const mainFoam = s => s.foam.filter(f => f.role === "main").map(f => `${f.name} · ${chem(f.chemistry)}`).join(" + ")
  + s.foam.filter(f => f.role !== "main").map(f => ` + ${f.name} (${chem(f.chemistry)} ${f.role})`).join("");

function chip(e) {
  if (!e.move) return "";
  return `<span class="chip ${e.moveKind}" title="${e.moveKind === "new" ? "Not in the previous top " + D.chartSize : e.moveKind === "re" ? "Back after dropping out" : ""}">${esc(e.move)}</span>`;
}

// The retailer behind the current best price, opened in a new tab.
const buyLink = (p, cls = "buy") => p && p.url && p.currentSource === "reading"
  ? `<a class="${cls}" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">Buy at ${esc(p.retailer)} <span aria-hidden="true">↗</span><span class="skip"> (opens in a new tab)</span></a>` : "";

// ---- Header, ticker, footer ------------------------------------------------
function tickerItems() {
  return `<span>Chart week <b>${weekNo(D.week)}</b> · ${D.week.slice(0, 4)}</span>
      <span>Published <b>${esc(fmtDate(D.generated))}</b></span>
      <span>${D.previousWeek ? `Previous chart <b>W${weekNo(D.previousWeek)}</b>` : "<b>First chart</b>: every entry is new"}</span>
      <span>Runner <b>${D.runner.weightKg} kg · ${D.runner.heightCm} cm · ${esc(D.runner.strike)}</b></span>
      <span>Road &amp; trail · <b>UK prices${D.runner.shoeSizeUk ? ` · size ${D.runner.shoeSizeUk}` : ""}</b></span>`;
}

// The ticker scrolls on its own whenever it's wider than the screen (always on a phone).
// Hold a finger (or the mouse, or keyboard focus) on it to pause. Reduced motion: it stays still and swipeable.
function ticker(el) {
  const wrap = el.querySelector(".wrap"), grp = el.querySelector(".grp");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const fit = () => {
    el.classList.remove("moving");
    const move = !still.matches && grp.scrollWidth > wrap.clientWidth;
    el.classList.toggle("moving", move);
    el.tabIndex = move ? 0 : -1;
    if (move) el.style.setProperty("--dur", `${Math.round(grp.offsetWidth / 45)}s`); // ~45 px a second
  };
  const pause = on => el.classList.toggle("paused", on);
  el.addEventListener("pointerdown", () => pause(true));
  ["pointerup", "pointercancel", "pointerleave"].forEach(t => el.addEventListener(t, () => pause(false)));
  el.addEventListener("focus", () => pause(true));
  el.addEventListener("blur", () => pause(false));
  el.addEventListener("contextmenu", e => { if (el.classList.contains("moving")) e.preventDefault(); });
  addEventListener("resize", fit);
  still.addEventListener("change", fit);
  document.fonts?.ready.then(fit);
  fit();
}

(function chrome() {
  const here = location.pathname.split("/").pop() || "index.html";
  // Road and Trail head the menu; each opens a sub-menu of its lanes. The discipline
  // you're in (lane page, shoe page or home tab) is marked as current.
  const inDisc = document.body.dataset.cat || new URLSearchParams(location.search).get("id") || here === "index.html";
  const disc = inDisc ? pageDisc() : null;
  const drop = d => `<div class="drop${d === disc ? " cur" : ""}" data-disc="${d}">
      <a class="top-link" href="index.html#${d}">${DISC[d]}</a><button class="caret" type="button" aria-expanded="false" aria-controls="sub-${d}" aria-label="${DISC[d]} charts"></button>
      <div class="sub" id="sub-${d}">${catsIn(d).map(c => `<a href="${c.key}.html"${`${c.key}.html` === here ? ' aria-current="page"' : ""}>${esc(c.label)}</a>`).join("")}</div>
    </div>`;
  const pages = [["rules.html", "Rules"], ["foams.html", "Foams"]];
  const head = document.createElement("header");
  head.innerHTML = `
    <a class="skip" href="#main">Skip to the chart</a>
    <div class="top"><div class="wrap">
      <a class="brand" href="index.html">Foam <span>Rules</span></a>
      <button class="burger" type="button" aria-expanded="false" aria-controls="site-nav"><i aria-hidden="true"></i>Menu</button>
      <nav class="nav" id="site-nav" aria-label="Pages">${Object.keys(DISC).map(drop).join("")}<span class="sep" aria-hidden="true"></span>${pages.map(([h, l]) => `<a class="small" href="${h}"${h === here ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</nav>
    </div></div>
    <div class="ticker" role="note" aria-label="Chart facts"><div class="wrap"><div class="track">
      <div class="grp">${tickerItems()}</div><div class="grp" aria-hidden="true">${tickerItems()}</div>
    </div></div></div>`;
  document.body.prepend(head);
  ticker(head.querySelector(".ticker"));
  const burger = head.querySelector(".burger"), menu = head.querySelector(".nav");
  const setOpen = open => { burger.setAttribute("aria-expanded", open); menu.classList.toggle("open", open); };
  burger.addEventListener("click", () => setOpen(burger.getAttribute("aria-expanded") !== "true"));
  const drops = [...menu.querySelectorAll(".drop")];
  const setDrop = (dr, open) => { dr.classList.toggle("open", open); dr.querySelector(".caret").setAttribute("aria-expanded", open); };
  drops.forEach(dr => dr.querySelector(".caret").addEventListener("click", () => {
    const open = !dr.classList.contains("open");
    drops.forEach(o => setDrop(o, o === dr && open));
  }));
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    const dr = drops.find(o => o.classList.contains("open") || o.contains(document.activeElement));
    if (dr) { setDrop(dr, false); dr.classList.add("shut"); dr.querySelector(".caret").focus(); return; }
    if (menu.classList.contains("open")) { setOpen(false); burger.focus(); }
  });
  drops.forEach(dr => dr.addEventListener("mouseleave", () => dr.classList.remove("shut")));
  drops.forEach(dr => dr.addEventListener("focusout", e => { if (!dr.contains(e.relatedTarget)) { setDrop(dr, false); dr.classList.remove("shut"); } }));
  document.addEventListener("click", e => {
    drops.forEach(dr => { if (!dr.contains(e.target)) setDrop(dr, false); });
    if (menu.classList.contains("open") && !head.querySelector(".top").contains(e.target)) setOpen(false);
  });
  matchMedia("(min-width: 761px)").addEventListener("change", e => { if (e.matches) setOpen(false); });
  const foot = document.createElement("footer");
  foot.className = "foot-bar";
  foot.innerHTML = `<div class="wrap"><span>Lab data: RunRepeat · Prices: UK retailers</span><span>Built ${esc(D.generated)} · ${D.weeks.length} chart${D.weeks.length === 1 ? "" : "s"} on file</span></div>`;
  document.body.append(foot);
})();

// ---- History chart (one series, ink only) -----------------------------------
// points: [{ x: "YYYY-MM-DD" | week index, y, tip }]. invert: rank charts (1 at the top).
function historyChart(el, points, { invert = false, yMin, yMax, refs = [], yFmt = v => v, xFmt = v => v, height = 220, minRange = 0 } = {}) {
  if (!points.length) { el.innerHTML = `<p class="empty">No history yet</p>`; return; }
  const W = Math.max(320, Math.round(el.clientWidth || 640)), H = height, m = { t: 18, r: 18, b: 30, l: 46 };
  const xs = points.map(p => p.t);
  let x0 = Math.min(...xs), x1 = Math.max(...xs);
  if (x0 === x1) { x0 -= 1; x1 += 1; }
  const ys = points.map(p => p.y).concat(refs.map(r => r.y));
  let lo = yMin ?? Math.min(...ys), hi = yMax ?? Math.max(...ys);
  if (hi - lo < Math.max(minRange, 1e-9)) { const mid = (lo + hi) / 2, half = Math.max(minRange, 20) / 2; lo = mid - half; hi = mid + half; }
  const pad = (hi - lo) * 0.08;
  if (yMin == null) lo -= pad; if (yMax == null) hi += pad;
  const X = t => m.l + (t - x0) / (x1 - x0) * (W - m.l - m.r);
  const Y = v => invert ? m.t + (v - lo) / (hi - lo) * (H - m.t - m.b) : H - m.b - (v - lo) / (hi - lo) * (H - m.t - m.b);
  const ticks = invert ? Array.from({ length: hi - lo + 1 }, (_, i) => lo + i) : niceTicks(lo, hi, 4);
  const path = points.map((p, i) => `${i ? "L" : "M"}${X(p.t).toFixed(1)},${Y(p.y).toFixed(1)}`).join("");
  const step = !invert; // prices hold until the next reading: draw as steps
  const stepPath = step ? points.map((p, i) => i ? `H${X(p.t).toFixed(1)}V${Y(p.y).toFixed(1)}` : `M${X(p.t).toFixed(1)},${Y(p.y).toFixed(1)}`).join("") : path;
  el.classList.add("hist");
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(el.dataset.label || "History")}">
    <g class="grid">${ticks.map(v => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}"/>`).join("")}</g>
    <g class="axis">${ticks.map(v => `<text x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end">${esc(yFmt(v))}</text>`).join("")}
      <text x="${X(points[0].t)}" y="${H - 8}" text-anchor="${points.at(-1).t !== points[0].t ? "start" : "middle"}">${esc(xFmt(points[0]))}</text>
      ${points.at(-1).t !== points[0].t ? `<text x="${X(points.at(-1).t)}" y="${H - 8}" text-anchor="end">${esc(xFmt(points.at(-1)))}</text>` : ""}</g>
    ${refs.map(r => `<line class="ref" x1="${m.l}" x2="${W - m.r}" y1="${Y(r.y)}" y2="${Y(r.y)}"/><text class="ref-l" x="${W - m.r}" y="${Y(r.y) - 6}" text-anchor="end">${esc(r.label)}</text>`).join("")}
    <path class="line" d="${stepPath}"/>
    ${points.map(p => `<circle class="dot" r="5" cx="${X(p.t)}" cy="${Y(p.y)}"/>`).join("")}
    <line class="cross" y1="${m.t}" y2="${H - m.b}" x1="0" x2="0" visibility="hidden"/>
    <rect class="hit" x="${m.l}" y="0" width="${W - m.l - m.r}" height="${H}"/>
  </svg><div class="tip" hidden></div>`;
  const svg = el.querySelector("svg"), tip = el.querySelector(".tip"), cross = el.querySelector(".cross");
  const show = clientX => {
    const r = svg.getBoundingClientRect(), sx = (clientX - r.left) / r.width * W;
    const p = points.reduce((a, b) => Math.abs(X(b.t) - sx) < Math.abs(X(a.t) - sx) ? b : a);
    cross.setAttribute("x1", X(p.t)); cross.setAttribute("x2", X(p.t)); cross.setAttribute("visibility", "visible");
    tip.hidden = false; tip.innerHTML = p.tip;
    tip.style.left = `${X(p.t) / W * r.width}px`; tip.style.top = `${Y(p.y) / H * r.height}px`;
  };
  const hide = () => { tip.hidden = true; cross.setAttribute("visibility", "hidden"); };
  svg.addEventListener("pointermove", e => show(e.clientX));
  svg.addEventListener("pointerleave", hide);
}
function niceTicks(lo, hi, n) {
  const raw = (hi - lo) / n, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map(s => s * mag).find(s => s >= raw);
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) out.push(+v.toFixed(6));
  return out;
}
