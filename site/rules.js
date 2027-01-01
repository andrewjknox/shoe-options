// The method: hard rules, weights and scales, read from the same config the pipeline used.
(function () {
  const main = document.getElementById("main");
  const r = D.rules;
  const keys = Object.keys(PARTS);
  const road = c => c.discipline === "road", trail = c => c.discipline === "trail";
  const foam = c => c.foamRules, superfoam = c => c.foamRules || c.requireSuperfoam;
  // The hard rules. holds(lane) says where a rule applies; a tab shows the rules that hold in any of its lanes.
  // sa(lane) is the lane's own number, put in the heading when every lane it holds in shares it.
  const RULES = [
    { holds: superfoam, head: () => "Main foam is PEBA, TPEE or A-TPU.",
      text: `The foam under the foot must be ${r.allowedMainFoams.map(chem).join(", ")}. Foam names are reused across chemistries, so each model is checked, not the brand name.` },
    { holds: foam, head: () => "No EVA, TPU or eTPU layer anywhere in the stack.",
      text: `EVA dies quickly at ${D.runner.weightKg} kg. Original Boost is eTPU and is out.` },
    { holds: foam, head: () => "An EVA frame is fine.",
      text: "A cradle or sidewall around good foam is allowed (the Hurricane’s PWRRUN frame), as long as the foam under the foot passes rule 1." },
    { holds: road, head: () => "Stable enough.",
      text: `RunRepeat stability under ${r.veryUnstableBelow} is out everywhere. Under ${r.unstableBelow} is out of the training charts and a warning in Race. A few shoes RunRepeat calls very unstable are excluded by hand.` },
    { holds: c => c.minForefootSa > 0, sa: c => c.minForefootSa,
      head: n => n ? `Forefoot shock absorption ${n} SA or more.` : "Enough forefoot shock absorption.",
      text: `A midfoot/forefoot striker at ${D.runner.weightKg} kg lands on the forefoot numbers, not the heel.` },
    { holds: trail, head: () => "No carbon plate.",
      text: "Rock plates and Pebax plates are fine. A plate the review doesn’t mention is marked <span class=\"stamp unverified\">Unchecked</span> until it’s confirmed." },
  ];
  const rule = (x, cs) => {
    const on = cs.filter(x.holds);
    const nums = x.sa ? [...new Set(on.map(x.sa))] : [];
    const only = on.length < cs.length
      ? `<p class="where">Only ${on.map(c => `${esc(c.label)}${nums.length > 1 ? ` ${x.sa(c)} SA` : ""}`).join(" · ")}</p>` : "";
    return `<li><div><b>${x.head(nums.length === 1 ? nums[0] : null)}</b><p>${x.text}</p>${only}</div></li>`;
  };
  const priceLine = ([best, worst]) => `${gbp(best)} or less = 100, ${gbp(worst)} or more = 0`;

  main.innerHTML = `
  <section class="hero"><div class="wrap">
    <p class="eyebrow">How the charts are made</p>
    <h1 class="title cond">The <span class="out">Rules</span></h1>
    <p class="lede">Hard rules decide who’s allowed in. Then a weighted score per chart decides the order, and price is part of the score, so the same shoe climbs as it gets cheaper.</p>
  </div></section>`;

  discTabs(main, (d, panel) => {
    const cs = catsIn(d), ks = keys.filter(k => cs.some(c => c.weights[k]));
    // Price scales actually used by this discipline's lanes, e.g. training £100–£220 and race £120–£250.
    const scales = [...new Map(cs.map(c => [`${c.priceScale.best}-${c.priceScale.worst}`, c])).values()];
    panel.innerHTML = `
  <section class="sec prose"><div class="wrap">
    <div class="sec-head"><h2>Hard rules</h2><p>Fail one and a shoe never appears in a top ${D.chartSize}.</p></div>
    <ol>${RULES.filter(x => cs.some(x.holds)).map(x => rule(x, cs)).join("")}</ol>
    <p class="note">A rule that can’t be checked yet (a missing lab number) is marked <span class="stamp unverified">Unchecked</span>: the shoe stays in, flagged, until the number is filled in.</p>
  </div></section>

  <section class="sec"><div class="wrap">
    <div class="sec-head"><h2>Weights</h2><p>Each part is scored 0–100, then weighted. These come straight from <code>data/config.json</code>.</p></div>
    <div class="table-scroll"><table>
      <thead><tr><th>Part</th>${cs.map(c => `<th class="num"><a href="${c.key}.html">${esc(c.label)}</a></th>`).join("")}</tr></thead>
      <tbody>${ks.map(k => `<tr><td>${PARTS[k].label}</td>${cs.map(c => `<td class="num">${c.weights[k] ? `<span${c.weights[k] >= 25 ? ' class="mark"' : ""}>${c.weights[k]}%</span>` : "—"}</td>`).join("")}</tr>`).join("")}</tbody>
    </table></div>
  </div></section>

  <section class="sec prose"><div class="wrap">
    <div class="sec-head"><h2>Scales</h2></div>
    <h3>Lab numbers</h3>
    <p>Linear between the worst and best eligible shoe in that chart: the best scores 100, the worst 0. Lighter is better for weight${d === "trail" ? "; more traction, deeper lugs and more torsional rigidity score higher, and in Fell a lower forefoot stack scores higher (ground feel)" : ""}. A missing number drops that part and re-weights the rest; the chart shows how much of the weighting had data.</p>
    <h3>Price</h3>
    <p>Absolute pounds, not discount percentage: what you’d actually pay. ${scales.length === 1 ? priceLine([scales[0].priceScale.best, scales[0].priceScale.worst]) : scales.map(c => { const lanes = cs.filter(o => o.priceScale.best === c.priceScale.best && o.priceScale.worst === c.priceScale.worst); return `${lanes.map(o => esc(o.label)).join(", ")}: ${priceLine([c.priceScale.best, c.priceScale.worst])}`; }).join(". ")}. With no reading, a UK RRP stands in; with no UK price at all the price part scores 0, so an unknown price never flatters a shoe.</p>
    <h3>Category fit</h3>
    <p>A shoe is scored in a chart only when RunRepeat rates it for that kind of running: ${cs.map(c => `<b>${esc(c.label)}</b> ${c.fit === "hint" ? "goes by the catalogue’s tags" : `needs a ${esc(c.fit === "daily" ? "daily running" : c.fit)} score of ${c.minFit} or more`}`).join(", ")}.${d === "road" ? " Long also scores the forefoot rocker." : ""} Until a shoe has a RunRepeat score, the catalogue’s category hints stand in.</p>
  </div></section>`;
  });

  main.insertAdjacentHTML("beforeend", `
  <section class="sec"><div class="wrap">
    <div class="sec-head"><h2>Reading the chart</h2><p>Weekly snapshots, compared with the week before.</p></div>
    <ol class="list">
      <li><span class="n"><span class="chip up">▲3</span></span><span class="nm">Up three places</span><span class="r">Big moves say why: “Price £200 → £103”</span></li>
      <li><span class="n"><span class="chip down">▼2</span></span><span class="nm">Down two places</span><span class="r"></span></li>
      <li><span class="n"><span class="chip same">=</span></span><span class="nm">No change</span><span class="r"></span></li>
      <li><span class="n"><span class="chip new">NEW</span></span><span class="nm">Not in last week’s top ${D.chartSize}</span><span class="r">“Replaces the Speed 5”</span></li>
      <li><span class="n"><span class="chip re">RE</span></span><span class="nm">Back after dropping out</span><span class="r"></span></li>
    </ol>
    <div class="table-scroll" style="margin-top:22px"><table class="key"><tbody>${Object.entries(BADGES).map(([k, [, , tip]]) => `<tr><td>${badge(k)}</td><td>${esc(tip)}</td></tr>`).join("")}</tbody></table></div>
  </div></section>`);
})();
