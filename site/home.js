// Home: the four charts at a glance, then deals and the price watch.
(function () {
  const main = document.getElementById("main");
  const all = CATS.flatMap(c => c.ranking.map(e => ({ ...e, cat: c })));
  const charted = all.filter(e => e.pos <= D.chartSize);
  const deals = [...new Map(charted.filter(e => e.badges.some(b => b === "good-deal" || b === "lowest-seen")).map(e => [e.shoe, e])).values()];
  const watch = all.filter(e => e.target.forNumberOne != null && e.price != null)
    .map(e => ({ ...e, gap: e.price - e.target.forNumberOne }))
    .sort((a, b) => a.gap - b.gap);
  const gaps = Object.values(D.shoes).filter(v => !v.excluded && v.checks.some(c => c.status === "unverified")).length;
  const noPrice = Object.values(D.shoes).filter(v => !v.excluded && v.price.currentSource === "unknown").length;
  const eligible = Object.values(D.shoes).filter(v => !v.excluded).length;
  const excluded = Object.values(D.shoes).length - eligible;

  main.innerHTML = `
  <section class="hero"><div class="wrap">
    <p class="eyebrow">Road shoe chart · week ${weekNo(D.week)} · ${esc(fmtDate(D.generated))}</p>
    <div class="hero-grid stack-facts">
      <h1 class="title">Foam<br><span class="out">Rules</span></h1>
      <p class="strap"><span class="no">EVA?</span> Your foam’s not down,<br>you’re not coming in.<span class="door" id="door"></span></p>
      <div class="hero-facts">
        <div><b>${eligible}</b> shoes eligible</div>
        <div><b>${excluded}</b> excluded by the rules</div>
        <div><b>${CATS.length}</b> charts · top ${D.chartSize}</div>
      </div>
    </div>
    <p class="lede">The five best road shoes in each lane for one ${D.runner.weightKg} kg ${esc(D.runner.strike)} runner. Lab numbers from RunRepeat meet the best UK price. A shoe climbs when it gets cheaper; it never gets in by being cheap if its foam breaks the rules.</p>
  </div></section>

  <section class="sec" style="padding-top:0"><div class="wrap">
    <div class="boards">${CATS.map(board).join("")}</div>
  </div></section>

  <section class="sec"><div class="wrap">
    <div class="sec-head"><h2>Price watch</h2><p>What each shoe would have to cost to take #1 in its chart, everything else held. Closest first.</p></div>
    ${watch.length ? `<div class="table-scroll"><table class="watch">
      <thead><tr><th>Shoe</th><th>Chart</th><th class="num">Now</th><th class="num">#1 at</th><th class="num">Gap</th></tr></thead>
      <tbody>${watch.map(e => `<tr><td class="nm"><a href="${link(e.shoe)}">${esc(shoeOf(e.shoe).shoe.brand)} ${esc(shoeOf(e.shoe).shoe.model)}</a></td>
        <td class="ct"><a href="${e.cat.key}.html">${esc(e.cat.label)}</a> #${e.pos}</td>
        <td class="num now">${gbp(e.price)}${e.priceSource === "rrp" ? " RRP" : ""}</td>
        <td class="num at"><span class="mark">${gbp(e.target.forNumberOne)}</span></td>
        <td class="num gap">−${gbp(Math.round(e.gap))}</td></tr>`).join("")}</tbody></table></div>`
      : `<p class="empty">Nothing priced can reach #1 yet</p>`}
  </div></section>

  <section class="sec"><div class="wrap">
    <div class="sec-head"><h2>Deals this week</h2><p>“Good deal” means ${D.badges.goodDealBelowMedianPct}% or more under the shoe’s own ${D.badges.medianWindowDays}-day median; “lowest seen” means at or below every earlier day’s price on record.</p></div>
    ${deals.length ? `<ol class="list">${deals.map(e => `<li><span class="n">${gbp(e.price)}</span><span class="nm"><a href="${link(e.shoe)}">${esc(shoeOf(e.shoe).shoe.brand)} ${esc(shoeOf(e.shoe).shoe.model)}</a></span><span class="r">${e.badges.filter(b => b === "good-deal" || b === "lowest-seen").map(badge).join(" ")}</span></li>`).join("")}</ol>`
      : `<p class="empty">No deals flagged yet · the badges need price history, and the first readings were logged ${esc(fmtDate(D.generated))}</p>`}
  </div></section>

  ${gaps || noPrice ? `<section class="sec"><div class="wrap">
    <div class="sec-head"><h2>Data to fill</h2><p>The chart is only as good as its numbers. Gaps are left out of the score, never guessed.</p></div>
    <div class="tiles">
      <div class="tile"><div class="v">${gaps}</div><div class="l">Eligible shoes with a rule unverified</div></div>
      <div class="tile"><div class="v">${noPrice}</div><div class="l">Eligible shoes with no UK price</div></div>
      <div class="tile"><div class="v">${Object.values(D.shoes).filter(v => !v.excluded && v.priceHistory.length === 0).length}</div><div class="l">With no price reading at all</div></div>
    </div>
  </div></section>` : ""}`;

  function board(c) {
    const top = c.ranking.slice(0, D.chartSize);
    return `<article class="board">
      <h2><a href="${c.key}.html"><span class="out">${esc(c.label)}</span></a></h2>
      <p class="blurb">${esc(c.blurb)}</p>
      <ol>${Array.from({ length: D.chartSize }, (_, i) => {
        const e = top[i];
        if (!e) return `<li><span class="bp" style="color:var(--hair)">${i + 1}</span><span class="vac">Vacant</span><span></span></li>`;
        const s = shoeOf(e.shoe).shoe;
        return `<li><span class="bp">${e.pos}</span>
          <span class="bn"><a href="${link(e.shoe)}">${esc(s.model)}</a><small>${esc(s.brand)} · ${e.score.toFixed(1)}</small></span>
          <span class="bc">${chip(e)}<div>${gbp(e.price)}</div>${buyLink(shoeOf(e.shoe).price, "buy-sm")}</span></li>`;
      }).join("")}</ol>
      <a class="more" href="${c.key}.html">Full ${esc(c.label.toLowerCase())} chart →</a>
    </article>`;
  }
})();
