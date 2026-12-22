// One shoe: placings, hard-rule checks, foam stack, lab numbers, price and rank history.
(function () {
  const id = new URLSearchParams(location.search).get("id");
  const v = shoeOf(id);
  const main = document.getElementById("main");
  if (!v) { main.innerHTML = `<section class="hero"><div class="wrap"><h1 class="title">Not<br><span class="out">found</span></h1><p class="lede">No shoe called “${esc(id)}”. <a href="index.html">Back to the charts</a>.</p></div></section>`; return; }
  const s = v.shoe, p = v.price, L = s.lab;
  document.title = `${s.brand} ${s.model} · Foam Rules`;
  const RULE = { foam: "Main foam", layers: "Layers", stability: "Stability", "forefoot-sa": "Forefoot SA", superseded: "Superseded", manual: "Manual", plate: "Plate" };

  // Three states per chart: in the top 5 (lime), scored but outside it (outlined number),
  // or not in that chart at all (says so, with the reason).
  const trail = s.discipline === "trail", lanes = catsIn(s.discipline);
  const placings = lanes.map(c => {
    const e = c.ranking.find(r => r.shoe === id);
    const charted = e && e.pos <= D.chartSize;
    const state = v.excluded ? "Excluded" : charted ? `Top ${D.chartSize}` : e ? `Outside top ${D.chartSize}` : "Not in this chart";
    const big = e && !v.excluded
      ? `<div class="pp${charted ? "" : " out"}">#${e.pos}</div>`
      : `<div class="pp none">${v.excluded ? "Excluded" : "Not in<br>this chart"}</div>`;
    const detail = v.excluded ? "Fails a hard rule"
      : e ? `${e.score.toFixed(1)} / 100 · #${e.pos} of ${c.ranking.length}${!charted && e.target.forChart != null ? ` · in at ${gbp(e.target.forChart)}` : ""}`
      : (v.notIn[c.key] || "Not scored");
    return `<a class="placing${charted ? " charted" : ""}" href="${c.key}.html" style="text-decoration:none">
      <div class="cat"><span>${esc(c.label)}</span>${e ? `<span class="st">${esc(state)}</span>` : ""}</div>
      ${big}
      <small>${esc(detail)}</small>
      ${e && e.move && charted ? `<small style="margin-top:6px">${chip(e)} ${esc(e.reason || "")}</small>` : ""}
    </a>`;
  }).join("");

  const tile = (val, unit, label, hi) => `<div class="tile${hi ? " hi" : ""}"><div class="v${val == null ? " na" : ""}">${val == null ? "—" : val.html ?? esc(val)}${val != null && unit ? `<small>${unit}</small>` : ""}</div><div class="l">${esc(label)}</div></div>`;
  // £129.99 → £129 with the pence set small, so prices fit their tile.
  const money = v => v == null ? null : { html: Number.isInteger(v) ? `£${v}` : `£${Math.trunc(v)}<span class="p">.${v.toFixed(2).split(".")[1]}</span>` };
  const floor = saFloor(s.discipline);
  const saOk = L.forefootSa != null && L.forefootSa >= floor;
  // Not excluded, yet a rule fails: only a lane that waives that rule (Fell) takes it.
  const waivedBy = lanes.filter(c => !(v.notIn || {})[c.key] && (!c.foamRules || c.minForefootSa < floor)).map(c => c.label);
  const bentRules = !v.excluded && v.checks.some(c => c.status === "fail");

  main.innerHTML = `
  <section class="hero"><div class="wrap">
    <p class="eyebrow">${esc(s.brand)} · ${DISC[s.discipline]} · ${v.excluded ? "Excluded" : s.untested ? "Not lab-tested yet" : "Eligible"}</p>
    <div class="hero-grid">
      <h1 class="title" style="font-size:clamp(44px,8vw,120px);font-variation-settings:'wdth' 100">${esc(s.model)}</h1>
      <div class="hero-facts">
        <div>Now <b>${p.current == null ? "no UK price" : gbp(p.current)}</b>${p.currentSource === "rrp" ? " (RRP)" : ""}</div>
        <div>RRP <b>${s.rrpGbp ? gbp(s.rrpGbp) : esc(s.rrpNote || "n/a")}</b></div>
        ${buyLink(p, "buy big")}
        ${s.url ? `<div><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">RunRepeat review ↗</a></div>` : ""}
      </div>
    </div>
    <div class="badges" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:18px">${favBadge(s)}${p.goodDeal ? badge("good-deal") : ""}${p.lowestSeen ? badge("lowest-seen") : ""}</div>
    ${s.favourite ? `<p class="note">${esc(s.favourite)}</p>` : ""}
    ${(s.notes || []).map(n => `<p class="note">${esc(n)}</p>`).join("")}
  </div></section>

  <section class="sec" style="padding-top:0"><div class="wrap">${v.excluded
    ? `<a class="excluded-banner" href="excluded.html"><span class="eyebrow">Never charted</span><b>Excluded</b><span>${v.checks.filter(c => c.status === "fail").map(c => esc(c.detail)).join(" · ")}</span></a>`
    : `<div class="placings" style="--n:${lanes.length}">${placings}</div>`}</div></section>

  <section class="sec"><div class="wrap split">
    <div>
      <div class="sec-head"><h2>Hard rules</h2></div>
      <ol class="checks">${v.checks.map(c => `<li><span class="stamp ${c.status}">${c.status === "unverified" ? "Unchecked" : c.status}</span><span class="rn">${esc(RULE[c.rule] || c.rule)}</span><span>${esc(c.detail)}</span></li>`).join("")}</ol>
      ${v.excluded ? `<p class="note">Excluded shoes never enter a chart, whatever the price or lab numbers.</p>` : ""}
      ${bentRules ? `<p class="note">These are the ${esc(lanes.filter(c => c.foamRules).map(c => c.label).join(" and "))} lane’s rules. ${esc(waivedBy.join(", ").replace(/, ([^,]*)$/, " and $1"))} don’t use them, so it can chart there.</p>` : ""}
    </div>
    <div>
      <div class="sec-head"><h2>Foam stack</h2></div>
      ${s.foam.length ? `<div class="stack">
        <div class="foot">Foot</div>
        ${[...s.foam].sort((a, b) => order(a) - order(b)).map(f => {
          const ok = f.role === "main" ? D.rules.allowedMainFoams.includes(f.chemistry)
            : f.role === "frame" ? D.rules.allowedFrameFoams.includes(f.chemistry) || !D.rules.bannedLayerFoams.includes(f.chemistry)
            : !D.rules.bannedLayerFoams.includes(f.chemistry);
          return `<div class="layer ${f.role === "frame" ? "frame" : ok ? "ok" : "bad"}"><span><b>${(h => h ? `<a href="${h}" title="What ${esc(f.name.replace(/\s*\(.*?\)/g, ""))} is made of">${esc(f.name)}</a>` : esc(f.name))(foamHref(v.shoe.brand, f.name))}</b><br>${esc(f.role)}${f.note ? " · " + esc(f.note) : ""}</span><span>${esc(chem(f.chemistry))}</span></div>`;
        }).join("")}
        <div class="sole" aria-hidden="true"></div><div class="foot">${trail ? "Trail" : "Road"}</div>
      </div>` : `<p class="empty">Foam not recorded</p>`}
    </div>
  </div></section>

  <section class="sec"><div class="wrap">
    <div class="sec-head"><h2>Lab numbers</h2><p>${esc(s.labSource || "RunRepeat’s lab")}. A dash is a number not yet confirmed: it’s left out of the score, not guessed.</p></div>
    <div class="tiles lab-t">
      ${tile(L.forefootSa, "SA", `Forefoot shock absorption · floor ${floor}`, saOk)}
      ${tile(L.forefootEnergyReturnPct, "%", "Forefoot energy return")}
      ${tile(L.weightG, "g", "Weight")}
      ${trail ? tile(L.torsionalRigidityNm, "Nm", "Torsional rigidity") : tile(L.stability, "", "Stability score")}
      ${tile(L.heelSa, "SA", "Heel shock absorption")}
      ${tile(L.forefootStackMm, "mm", "Forefoot stack")}
      ${tile(L.heelStackMm, "mm", "Heel stack")}
      ${trail ? `${tile(L.forefootTraction, "", "Forefoot traction")}
      ${tile(L.lugDepthMm, "mm", "Lug depth")}
      ${tile(L.gravel, "", "Gravel")}
      ${tile(L.versatile, "", "Versatile")}
      ${tile(L.technical, "", "Technical")}`
      : `${tile(L.daily, "", "Daily running")}
      ${tile(L.tempo, "", "Tempo")}
      ${tile(L.race, "", "Race")}`}
      ${tile(L.forefootRockerAreaCm2, "cm²", "Forefoot rocker area")}
      ${tile(s.durability.outsoleWearMm, "mm", "Outsole wear")}
      ${tile(s.durability.toebox, "/5", "Toebox durability")}
      ${tile(s.durability.heelPadding, "/5", "Heel padding durability")}
    </div>
  </div></section>

  <section class="sec"><div class="wrap">
    <div class="sec-head"><h2>Price history</h2><p>Every reading is kept: the history is what tells a real discount from the usual price.</p></div>
    <div class="tiles price-t" style="margin-bottom:24px">
      ${tile(money(p.current), "", p.currentSource === "rrp" ? "Now (RRP, no reading)" : "Now", p.goodDeal || p.lowestSeen)}
      ${tile(money(p.lowest), "", "Lowest seen")}
      ${tile(money(p.median), "", `${D.badges.medianWindowDays}-day median`)}
      ${tile(money(s.rrpGbp || null), "", "UK RRP")}
      ${tile(p.offRrpPct ? p.offRrpPct : null, "%", "Off RRP")}
      ${tile(p.readings, "", "Readings")}
    </div>
    <p class="eyebrow" style="margin-bottom:8px">Best price each day</p>
    <div id="price-chart" data-label="Best price each day for ${esc(s.model)}"></div>
    ${v.priceHistory.length ? `<div class="table-scroll" style="margin-top:20px"><table class="readings">
      <thead><tr><th>Date</th><th>Retailer</th><th>Size</th><th class="num">Price</th><th>Note</th></tr></thead>
      <tbody>${[...v.priceHistory].reverse().map(r => `<tr><td class="d">${esc(shortDate(r.date))}</td><td>${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.retailer)}</a>` : esc(r.retailer)}</td><td class="sz">${r.size ? "UK " + esc(r.size) : "—"}</td><td class="num">${gbp(r.gbp)}</td><td class="rnote">${r.size ? `<span class="m-size">UK ${esc(r.size)} · </span>` : ""}${esc(r.note ?? "")}</td></tr>`).join("")}</tbody>
    </table></div>` : ""}
  </div></section>

  <section class="sec"><div class="wrap">
    <div class="sec-head"><h2>Chart history</h2><p>Its position each week, in every chart it has been scored in.</p></div>
    <div class="split" id="rank-charts"></div>
  </div></section>`;

  function order(f) { return { layer: 0, main: 1, frame: 2 }[f.role] ?? 3; }

  const toT = iso => new Date(iso + "T12:00:00").getTime() / 864e5;
  const pc = document.getElementById("price-chart");
  if (v.priceHistory.length) {
    // One point per day: the best price that day (what you'd actually pay). The table lists every reading.
    const daily = Object.values(v.priceHistory.reduce((acc, r) => {
      const d = acc[r.date] ??= { date: r.date, best: r, n: 0 };
      d.n++; if (r.gbp < d.best.gbp) d.best = r; return acc;
    }, {})).sort((a, b) => a.date.localeCompare(b.date));
    historyChart(pc, daily.map(d => ({ t: toT(d.date), y: d.best.gbp, date: d.date,
      tip: `${esc(shortDate(d.date))} · <b>${gbp(d.best.gbp)}</b> · ${esc(d.best.retailer)}${d.n > 1 ? ` · best of ${d.n}` : ""}` })), {
      yFmt: v => "£" + v, xFmt: p => shortDate(p.date), minRange: 40,
      refs: s.rrpGbp ? [{ y: s.rrpGbp, label: `RRP ${gbp(s.rrpGbp)}` }] : [],
    });
  } else pc.innerHTML = `<p class="empty">No price readings yet${p.currentSource === "rrp" ? " · scored at its UK RRP for now" : ""}</p>`;

  const rc = document.getElementById("rank-charts");
  const series = lanes.map(c => ({ c, pts: v.rankHistory[c.key] || [] })).filter(x => x.pts.length);
  rc.innerHTML = series.length ? series.map(x => `<div><p class="eyebrow" style="margin-bottom:8px">${esc(x.c.label)}</p><div id="rank-${x.c.key}" data-label="${esc(x.c.label)} position by week"></div></div>`).join("")
    : `<p class="empty">${v.excluded ? "Excluded: never charted" : "Not scored in any chart yet"}</p>`;
  series.forEach(x => {
    const maxPos = Math.max(D.chartSize, ...x.pts.map(p => p.pos));
    historyChart(document.getElementById(`rank-${x.c.key}`), x.pts.map(p => ({ t: D.weeks.indexOf(p.week), y: p.pos, week: p.week, tip: `W${weekNo(p.week)} · <b>#${p.pos}</b> · ${p.score.toFixed(1)}` })), {
      invert: true, yMin: 1, yMax: maxPos, yFmt: v => "#" + v, xFmt: p => "W" + weekNo(p.week), height: 180,
      refs: maxPos > D.chartSize ? [{ y: D.chartSize + 0.5, label: `top ${D.chartSize}` }] : [],
    });
  });
})();
