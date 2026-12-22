// One lane's chart (body data-cat): road easy/tempo/race/long, trail trail-daily/ultra/mountain-ultra/mountain/fell.
(function () {
  const key = document.body.dataset.cat;
  const cat = CATS.find(c => c.key === key);
  const main = document.getElementById("main");
  const top = cat.ranking.slice(0, D.chartSize);
  const under = cat.ranking.slice(D.chartSize);
  const w = cat.weights;
  const weighting = Object.entries(w).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${PARTS[k].label} ${v}%`).join(" · ");

  const notIn = Object.entries(D.shoes)
    .filter(([, v]) => !v.excluded && !v.shoe.untested && v.notIn[key])
    .map(([id, v]) => ({ id, v, why: v.notIn[key] }));
  // Shoes RunRepeat hasn't lab-tested: tracked and priced here, ranked once a review lands.
  const untested = Object.entries(D.shoes)
    .filter(([, v]) => v.shoe.untested && v.shoe.discipline === cat.discipline && v.shoe.categoryHints.includes(key))
    .map(([id, v]) => ({ id, v }));
  const excludedCount = Object.values(D.shoes).filter(v => v.excluded && v.shoe.discipline === cat.discipline).length;
  // Lanes that bend a hard rule say so up front.
  const ruleNote = cat.discipline === "road" ? "" : !cat.foamRules
    ? `${cat.requireSuperfoam ? "Superfoam required" : "Foam rules waived"}${cat.minForefootSa ? ` · forefoot SA ${cat.minForefootSa}+` : " · no SA floor"}`
    : `Foam rules apply · forefoot SA ${cat.minForefootSa}+`;
  document.title = `${cat.label} top ${D.chartSize} · Foam Rules`;

  main.innerHTML = `
  <section class="hero"><div class="wrap">
    <p class="eyebrow">The ${esc(cat.label)} chart · week ${weekNo(D.week)} · ${esc(fmtDate(D.generated))}</p>
    <div class="hero-grid">
      <h1 class="title cond"><span class="out">${esc(cat.label)}</span> <span class="nw">Top ${D.chartSize}</span></h1>
      <div class="hero-facts">
        <div>${cat.ranking.length} eligible shoe${cat.ranking.length === 1 ? "" : "s"}</div>
        <div>Price scale <b>${gbp(cat.priceScale.best)}</b> = 100 · <b>${gbp(cat.priceScale.worst)}</b> = 0</div>
        <div>${D.previousWeek ? `vs week ${weekNo(D.previousWeek)}` : "<b>First chart</b>"}</div>
        ${ruleNote ? `<div><b>${esc(ruleNote)}</b></div>` : ""}
      </div>
    </div>
    <p class="lede">${esc(cat.blurb)}</p>
    <p class="eyebrow" style="margin-top:14px">Scored on ${esc(weighting)}</p>
  </div></section>

  <section class="sec" style="padding-top:0"><div class="wrap">
    <ol class="chart" aria-label="${esc(cat.label)} top ${D.chartSize}">
      ${Array.from({ length: D.chartSize }, (_, i) => top[i] ? row(top[i]) : vacant(i + 1)).join("")}
    </ol>
  </div></section>

  ${under.length ? `<section class="sec"><div class="wrap">
    <div class="sec-head"><h2>Bubbling under</h2><p>Eligible and scored, outside the top ${D.chartSize}. The price beside each is what it would take to break in.</p></div>
    <ol class="list">${under.map(e => `<li><span class="n">#${e.pos}</span>
      <span class="nm"><a href="${link(e.shoe)}">${esc(shoeOf(e.shoe).shoe.brand)} ${esc(shoeOf(e.shoe).shoe.model)}</a></span>
      <span class="r">${e.score.toFixed(1)} · ${gbp(e.price)}${e.target.forChart != null ? ` · in at ${gbp(e.target.forChart)}` : ""}</span></li>`).join("")}</ol>
  </div></section>` : ""}

  ${untested.length ? `<section class="sec"><div class="wrap">
    <div class="sec-head"><h2>Not lab-tested yet</h2><p>Shoes worth a look that RunRepeat hasn't reviewed. Prices are tracked; they join the chart when the lab numbers do, never on guesses.</p></div>
    <ol class="list">${untested.map(n => `<li><span class="n">—</span>
      <span class="nm"><a href="${link(n.id)}">${esc(n.v.shoe.brand)} ${esc(n.v.shoe.model)}</a></span>
      <span class="r">${n.v.price.current != null ? gbp(n.v.price.current) : "No price yet"}</span></li>`).join("")}</ol>
  </div></section>` : ""}

  <section class="sec"><div class="wrap">
    <div class="sec-head"><h2>Not in this chart</h2><p>${cat.discipline === "road" ? `Shoes that pass every hard rule but don't fit ${esc(cat.label.toLowerCase())} running.` : `${DISC[cat.discipline]} shoes charted elsewhere: the wrong kind of running, or a rule this lane keeps.`} ${excludedCount} more are <a href="excluded.html">excluded outright</a>.</p></div>
    ${notIn.length ? `<ol class="list">${notIn.map(n => `<li><span class="n">—</span>
      <span class="nm"><a href="${link(n.id)}">${esc(n.v.shoe.brand)} ${esc(n.v.shoe.model)}</a></span>
      <span class="r">${esc(n.why)}</span></li>`).join("")}</ol>` : `<p class="empty">Every eligible shoe is in this chart</p>`}
  </div></section>`;

  function row(e) {
    const v = shoeOf(e.shoe), s = v.shoe, p = v.price;
    const no1 = e.pos === 1;
    const priceLine = e.priceSource === "unknown"
      ? `<div class="was">${esc(s.rrpNote || "No UK RRP on file")}</div><div class="target">Scored as full price until a UK price is logged</div>`
      : `<div class="was">${e.priceSource === "rrp" ? "UK RRP · no reading yet" : `${s.rrpGbp ? `RRP <s>${gbp(s.rrpGbp)}</s>` : "RRP n/a"}${p.offRrpPct > 0 ? ` · ${p.offRrpPct}% off` : ""}`}</div>
         ${p.retailer && e.priceSource === "reading" ? `<div class="was">${esc(p.retailer)} · ${esc(shortDate(p.currentDate))}</div>` : ""}`;
    const target = no1 ? `<div class="target">Holds #1 this week</div>`
      : e.target.forNumberOne != null ? `<div class="target">At <b>${gbp(e.target.forNumberOne)}</b> it goes #1</div>`
      : `<div class="target">No price takes it to&nbsp;#1</div>`;
    const parts = e.parts.filter(x => x.weight > 0);
    return `<li class="row${no1 ? " no1" : ""}">
      <div class="pos" aria-label="Position ${e.pos}">${e.pos}</div>
      <div class="move">${chip(e)}${e.reason ? `<small>${esc(e.reason)}</small>` : ""}</div>
      <div class="info">
        <div class="brand-l">${esc(s.brand)}</div>
        <a class="model" href="${link(e.shoe)}">${esc(s.model)}</a>
        <div class="foam">${esc(mainFoam(s))}</div>
        <div class="badges">${e.badges.map(badge).join("")}${favBadge(s)}</div>
      </div>
      <div class="score">
        <span class="n">${e.score.toFixed(1)}</span><span class="of"> / 100</span>
        <div class="bar" aria-hidden="true"><i style="width:${e.score}%"></i></div>
        <div class="cov">${e.coverage < 1 ? `Data for ${Math.round(e.coverage * 100)}% of the weighting` : "Full data"}</div>
      </div>
      <div class="price">
        <div class="now${e.price == null ? " unknown" : ""}">${e.price == null ? "£ ?" : gbp(e.price)}</div>
        ${priceLine}${target}${buyLink(p)}
      </div>
      <details class="why"><summary>Why #${e.pos}</summary>
        <div class="parts">${parts.map(x => `<div class="p${x.share ? "" : " off"}">
          <div class="k"><span>${PARTS[x.key].label}</span><span>${x.share ? Math.round(x.share * 100) + "%" : "no data"}</span></div>
          <div class="bar" aria-hidden="true"><i style="width:${x.score ?? 0}%"></i></div>
          <div class="k"><span>${x.raw != null ? esc(PARTS[x.key].fmt(x.raw)) : "—"}</span><span>${x.score != null ? Math.round(x.score) + "/100" : ""}</span></div>
        </div>`).join("")}</div>
        <p class="cov" style="margin-top:10px">Fit: ${esc(e.fitSource)}. Lab parts scale from the worst to the best shoe in this chart; price is absolute (${gbp(cat.priceScale.best)} = 100, ${gbp(cat.priceScale.worst)} = 0).</p>
      </details>
    </li>`;
  }

  function vacant(pos) {
    return `<li class="row vacant"><div class="pos">${pos}</div>
      <div class="what">Vacant · no fifth shoe qualifies for ${esc(cat.label)} yet</div></li>`;
  }
})();
