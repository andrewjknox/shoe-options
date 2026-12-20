// The method: hard rules, weights and scales, read from the same config the pipeline used.
(function () {
  const main = document.getElementById("main");
  const r = D.rules;
  const keys = Object.keys(PARTS);
  main.innerHTML = `
  <section class="hero"><div class="wrap">
    <p class="eyebrow">How the charts are made</p>
    <h1 class="title cond">The <span class="out">Rules</span></h1>
    <p class="lede">Five hard rules decide who’s allowed in. Then a weighted score per chart decides the order, and price is part of the score, so the same shoe climbs as it gets cheaper.</p>
  </div></section>

  <section class="sec prose"><div class="wrap">
    <div class="sec-head"><h2>Hard rules</h2><p>Fail one and a shoe never appears in a top ${D.chartSize}.</p></div>
    <ol>
      <li><div><b>Main foam is PEBA, TPEE or A-TPU.</b><p>The foam under the foot must be ${r.allowedMainFoams.map(chem).join(", ")}. Foam names are reused across chemistries, so each model is checked, not the brand name.</p></div></li>
      <li><div><b>No EVA, TPU or eTPU layer anywhere in the stack.</b><p>EVA dies quickly at ${D.runner.weightKg} kg. Original Boost is eTPU and is out.</p></div></li>
      <li><div><b>An EVA frame is fine.</b><p>A cradle or sidewall around good foam is allowed (the Hurricane’s PWRRUN frame), as long as the foam under the foot passes rule 1.</p></div></li>
      <li><div><b>Stable enough.</b><p>RunRepeat stability under ${r.veryUnstableBelow} is out everywhere. Under ${r.unstableBelow} is out of the training charts and a warning in Race. A few shoes RunRepeat calls very unstable are excluded by hand.</p></div></li>
      <li><div><b>Forefoot shock absorption ${r.minForefootSa} SA or more.</b><p>A midfoot/forefoot striker at ${D.runner.weightKg} kg lands on the forefoot numbers, not the heel.</p></div></li>
    </ol>
    <p class="note">A rule that can’t be checked yet (a missing lab number) is marked <span class="stamp unverified">Unchecked</span>: the shoe stays in, flagged, until the number is filled in.</p>
  </div></section>

  <section class="sec"><div class="wrap">
    <div class="sec-head"><h2>Weights</h2><p>Each part is scored 0–100, then weighted. These come straight from <code>data/config.json</code>.</p></div>
    <div class="table-scroll"><table>
      <thead><tr><th>Part</th>${CATS.map(c => `<th class="num"><a href="${c.key}.html">${esc(c.label)}</a></th>`).join("")}</tr></thead>
      <tbody>${keys.map(k => `<tr><td>${PARTS[k].label}</td>${CATS.map(c => `<td class="num">${c.weights[k] ? `<span${c.weights[k] >= 25 ? ' class="mark"' : ""}>${c.weights[k]}%</span>` : "—"}</td>`).join("")}</tr>`).join("")}</tbody>
    </table></div>
  </div></section>

  <section class="sec prose"><div class="wrap">
    <div class="sec-head"><h2>Scales</h2></div>
    <h3>Lab numbers</h3>
    <p>Linear between the worst and best eligible shoe in that chart: the best scores 100, the worst 0. Lighter is better for weight. A missing number drops that part and re-weights the rest; the chart shows how much of the weighting had data.</p>
    <h3>Price</h3>
    <p>Absolute pounds, not discount percentage: what you’d actually pay. Training charts: ${gbp(D.priceScales.training.best)} or less = 100, ${gbp(D.priceScales.training.worst)} or more = 0. Race: ${gbp(D.priceScales.race.best)} = 100, ${gbp(D.priceScales.race.worst)} = 0. With no reading, a UK RRP stands in; with no UK price at all the price part scores 0, so an unknown price never flatters a shoe.</p>
    <h3>Category fit</h3>
    <p>A shoe is scored in a chart when RunRepeat’s matching sub-score (daily, tempo, race) is ${r.minCategoryFit} or more. Long uses the daily score plus the rocker. Until a sub-score is recorded, the catalogue’s category hints stand in.</p>
  </div></section>

  <section class="sec"><div class="wrap">
    <div class="sec-head"><h2>Reading the chart</h2><p>Weekly snapshots, compared with the week before.</p></div>
    <ol class="list">
      <li><span class="n"><span class="chip up">▲3</span></span><span class="nm">Up three places</span><span class="r">Big moves say why: “Price £200 → £103”</span></li>
      <li><span class="n"><span class="chip down">▼2</span></span><span class="nm">Down two places</span><span class="r"></span></li>
      <li><span class="n"><span class="chip same">=</span></span><span class="nm">No change</span><span class="r"></span></li>
      <li><span class="n"><span class="chip new">NEW</span></span><span class="nm">Not in last week’s top ${D.chartSize}</span><span class="r">“Replaces the Speed 5”</span></li>
      <li><span class="n"><span class="chip re">RE</span></span><span class="nm">Back after dropping out</span><span class="r"></span></li>
    </ol>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:22px">${Object.keys(BADGES).map(b => `<span title="">${badge(b)}</span>`).join("")}</div>
    <div class="table-scroll" style="margin-top:12px"><table><tbody>${Object.entries(BADGES).map(([k, [, t, tip]]) => `<tr><td>${esc(t)}</td><td>${esc(tip)}</td></tr>`).join("")}</tbody></table></div>
  </div></section>`;
})();
