// Every shoe the hard rules keep out, with the rule that caught it. Kept in the data
// so an old or unsuitable shoe can never drift back in by accident.
(function () {
  const main = document.getElementById("main");
  const RULE = { foam: "Main foam", layers: "EVA / TPU layer", stability: "Unstable", "forefoot-sa": "Forefoot SA", superseded: "Superseded", manual: "Manual", plate: "Carbon plate" };
  const out = Object.entries(D.shoes).filter(([, v]) => v.excluded)
    .map(([id, v]) => ({ id, v, fails: v.checks.filter(c => c.status === "fail") }))
    .sort((a, b) => a.v.shoe.discipline.localeCompare(b.v.shoe.discipline) || (a.fails[0].rule).localeCompare(b.fails[0].rule) || a.v.shoe.brand.localeCompare(b.v.shoe.brand));
  main.innerHTML = `
  <section class="hero"><div class="wrap">
    <p class="eyebrow">${out.length} shoes · never charted</p>
    <h1 class="title cond">Ex<span class="out">cluded</span></h1>
    <p class="lede">Shoes that break a hard rule. Price and lab numbers move a shoe up and down the charts; they never let one of these in. Most are caught by the data itself (an EVA layer, a forefoot SA under ${saFloor("road")} on the road or ${saFloor("trail")} on the trail); a few are judgement calls from RunRepeat’s reviews.</p>
  </div></section>
  <section class="sec"><div class="wrap"><div class="table-scroll"><table class="stack-m">
    <thead><tr><th>Shoe</th><th></th><th>Rule</th><th>Why</th></tr></thead>
    <tbody>${out.map(o => `<tr>
      <td class="nm"><a href="${link(o.id)}" style="font-family:var(--display);font-weight:800;text-transform:uppercase;font-size:16px">${esc(o.v.shoe.brand)} ${esc(o.v.shoe.model)}</a></td>
      <td class="mono" style="font-family:var(--mono);font-size:12px;text-transform:uppercase;letter-spacing:.08em">${DISC[o.v.shoe.discipline]}</td>
      <td class="st">${o.fails.map(f => `<span class="stamp fail" style="margin:0 4px 4px 0">${esc(RULE[f.rule] || f.rule)}</span>`).join("")}</td>
      <td>${o.fails.map(f => esc(f.detail)).join("<br>")}${o.v.shoe.supersededBy && shoeOf(o.v.shoe.supersededBy) ? ` · see the <a href="${link(o.v.shoe.supersededBy)}">${esc(shoeOf(o.v.shoe.supersededBy).shoe.model)}</a>` : ""}</td>
    </tr>`).join("")}</tbody>
  </table></div></div></section>`;
})();
