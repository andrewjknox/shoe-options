// Home: a Road | Trail tab, then that discipline's charts at a glance, deals and the price watch.
// Road first; the last tab picked is remembered.
(function () {
  const main = document.getElementById("main");
  const LEDE = {
    road: `The five best road shoes in each lane for one ${D.runner.weightKg} kg ${esc(D.runner.strike)} runner. Lab numbers from RunRepeat meet the best UK price. A shoe climbs when it gets cheaper; it never gets in by being cheap if its foam breaks the rules.`,
    trail: `Off-road the ground does more of the cushioning. Daily trail miles on paths, gravel and grass keep the foam rules. In the mountains and on the fell, grip, precision and durability matter more than foam, so each shoe is scored on RunRepeat’s rating for that terrain.`,
  };
  let disc = pageDisc();

  main.innerHTML = `
  <section class="hero"><div class="wrap">
    <p class="eyebrow" id="eyebrow"></p>
    <div class="hero-grid stack-facts">
      <h1 class="title">Foam<br><span class="out">Rules</span></h1>
      <p class="strap"><span class="no">EVA?</span> Your foam’s not down,<br>you’re not coming in.<span class="door" id="door"></span></p>
      <div class="hero-facts" id="facts"></div>
    </div>
    <p class="lede" id="lede"></p>
  </div></section>
  <div class="wrap"><div class="disc-tabs" role="tablist" aria-label="Road or trail">${Object.entries(DISC).map(([k, l]) =>
    `<button type="button" role="tab" id="tab-${k}" aria-controls="disc-panel" data-disc="${k}">${l}</button>`).join("")}</div></div>
  <div id="disc-panel" role="tabpanel"></div>`;

  const tabs = [...main.querySelectorAll(".disc-tabs [role=tab]")];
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
  show(disc, false);

  function show(d, picked) {
    disc = d;
    if (picked) saveDisc(d);
    if (location.hash && location.hash.slice(1) !== d) history.replaceState(null, "", location.pathname + location.search);
    tabs.forEach(t => { const on = t.dataset.disc === d; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; });
    document.getElementById("disc-panel").setAttribute("aria-labelledby", `tab-${d}`);
    // The header nav lists the lanes of one discipline: rebuild its lane links to match.
    const nav = document.getElementById("site-nav"), other = d === "road" ? "trail" : "road";
    nav.querySelectorAll("a.lane, a.switch").forEach(a => a.remove());
    const charts = nav.querySelector('a[href="index.html"]');
    charts.insertAdjacentHTML("afterend", catsIn(d).map(c => `<a class="lane" href="${c.key}.html">${esc(c.label)}</a>`).join("")
      + `<a class="switch" href="index.html#${other}">${DISC[other]} →</a>`);
    render(d);
  }

  function render(disc) {
  const cats = catsIn(disc);
  const mine = Object.values(D.shoes).filter(v => v.shoe.discipline === disc);
  const all = cats.flatMap(c => c.ranking.map(e => ({ ...e, cat: c })));
  const charted = all.filter(e => e.pos <= D.chartSize);
  const deals = [...new Map(charted.filter(e => e.badges.some(b => b === "good-deal" || b === "lowest-seen")).map(e => [e.shoe, e])).values()];
  const watch = all.filter(e => e.target.forNumberOne != null && e.price != null)
    .map(e => ({ ...e, gap: e.price - e.target.forNumberOne }))
    .sort((a, b) => a.gap - b.gap);
  const gaps = mine.filter(v => !v.excluded && v.checks.some(c => c.status === "unverified")).length;
  const noPrice = mine.filter(v => !v.excluded && v.price.currentSource === "unknown").length;
  const eligible = mine.filter(v => !v.excluded).length;
  const excluded = mine.length - eligible;

  document.getElementById("eyebrow").textContent = `${DISC[disc]} shoe charts · week ${weekNo(D.week)} · ${fmtDate(D.generated)}`;
  document.getElementById("facts").innerHTML = `
        <div><b>${eligible}</b> ${DISC[disc].toLowerCase()} shoes eligible</div>
        <div><b>${excluded}</b> excluded by the rules</div>
        <div><b>${cats.length}</b> charts · top ${D.chartSize}</div>`;
  document.getElementById("lede").innerHTML = LEDE[disc];

  document.getElementById("disc-panel").innerHTML = `
  <section class="sec"><div class="wrap">
    <div class="boards${cats.length === 5 ? " five" : ""}">${cats.map(board).join("")}</div>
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
      <div class="tile"><div class="v">${mine.filter(v => !v.excluded && v.priceHistory.length === 0).length}</div><div class="l">With no price reading at all</div></div>
    </div>
  </div></section>` : ""}`;
  }

  function board(c) {
    const top = c.ranking.slice(0, D.chartSize);
    return `<article class="board">
      <h2 style="--word:${Math.max(...c.label.split(" ").map(w => w.length))}"><a href="${c.key}.html"><span class="out">${esc(c.label)}</span></a></h2>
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
