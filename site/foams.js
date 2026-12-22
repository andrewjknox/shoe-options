// Foam reference: every foam in RunRepeat's foams guide, by brand, with the chemistry families on top.
// Display only: data/foams.json → pipeline → data.js. The verdicts never feed the charts.
(function () {
  const main = document.getElementById("main");
  const g = D.foamGuide;
  if (!g) { main.innerHTML = `<section class="hero"><div class="wrap"><h1 class="title cond">Foams</h1><p class="lede">No foam guide in this build.</p></div></section>`; return; }
  const V = { in: ["pass", "In"], out: ["fail", "Out"], varies: ["warn", "Depends"], unclear: ["unverified", "Unclear"] };
  const stamp = v => `<span class="stamp ${V[v][0]}">${V[v][1]}</span>`;
  const tierOrder = { premium: 0, standard: 1 };
  const foams = [...g.foams].sort((a, b) => a.brand.localeCompare(b.brand, "en", { sensitivity: "base" })
    || tierOrder[a.tier] - tierOrder[b.tier] || a.foam.localeCompare(b.foam, "en", { sensitivity: "base" }));
  const brands = [...new Set(foams.map(f => f.brand))];
  const count = v => foams.filter(f => f.verdict === v).length;
  const date = s => new Date(s + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

  main.innerHTML = `
  <section class="hero"><div class="wrap">
    <p class="eyebrow">${foams.length} foams · ${brands.length} brands</p>
    <h1 class="title cond">The <span class="out">Foams</span></h1>
    <p class="lede">What each brand’s foam is actually made of. The name on the box doesn’t tell you: the same name can hide a superfoam in one shoe and EVA in the next. ${count("in")} of these get past the door.</p>
  </div></section>

  <section class="sec"><div class="wrap">
    <div class="sec-head"><h2>The families</h2><p><b>In</b> means the chemistry passes the main-foam rule (${D.rules.allowedMainFoams.map(chem).join(", ")}). A blend that contains EVA counts as EVA.</p></div>
    <div class="table-scroll"><table class="families stack-m">
      <thead><tr><th>Family</th><th>Gets in?</th><th>Overview</th></tr></thead>
      <tbody>${g.families.map(f => `<tr class="${f.verdict}">
        <td class="fam">${esc(f.family)}</td>
        <td class="vd">${stamp(f.verdict)}</td>
        <td class="ov">${esc(f.overview)}</td>
      </tr>`).join("")}</tbody>
    </table></div>
  </div></section>

  <section class="sec"><div class="wrap">
    <div class="sec-head"><h2>By brand</h2><p>Premium foams first within each brand. <b>Depends</b>: some versions pass and some don’t, so each shoe is checked on its own.</p></div>
    <div class="table-scroll"><table class="foams stack-m">
      <thead><tr><th>Brand</th><th>Foam</th><th>Chemistry</th><th>Gets in?</th><th>Overview</th></tr></thead>
      <tbody>${foams.map((f, i) => {
        const first = i === 0 || foams[i - 1].brand !== f.brand;
        return `<tr class="${first ? "first" : ""}" id="${foamSlug(f.brand, f.foam, f.years)}">
        <td class="br">${first ? esc(f.brand) : ""}</td>
        <td class="fm">${esc(f.foam)}${f.years ? ` <span class="yr">${esc(f.years)}</span>` : ""}${f.tier === "premium" ? ` <span class="tier">Premium</span>` : ""}</td>
        <td class="ch">${esc(f.chemistry)}</td>
        <td class="vd">${stamp(f.verdict)}</td>
        <td class="ov">${f.overview ? esc(f.overview) : '<span class="na">Only in the guide’s summary table.</span>'}</td>
      </tr>`; }).join("")}</tbody>
    </table></div>
    <p class="note">Chemistry and lab figures from <a href="${esc(g.source.url)}">${esc(g.source.title)}</a> (updated ${date(g.source.updated)}, read ${date(g.source.read)}), summarised in our words. A shoe’s own review wins where the two disagree.</p>
  </div></section>`;
  // Arriving from a shoe page: the rows are drawn by script, so jump to the anchor once they exist.
  if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ block: "center" });
})();
