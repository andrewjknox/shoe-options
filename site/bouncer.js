// For those in the know: Kicks Like A Mule, "The Bouncer" (1992).
// Hover (or tap) the door: the mule turns, kicks, and the bouncer leaves in a high arc.
(function () {
  const door = document.getElementById("door");
  if (!door) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const BOUNCER = `<svg class="the-bouncer" viewBox="0 0 42 60" aria-hidden="true">
    <path d="M19.5 9 L29.5 9 L31 15 L18.5 15 Z" fill="var(--ink)"/>
    <path d="M18.5 13.5 Q25 11.5 31.5 13 Q37 14.5 36.5 22 L35 46 L15.5 46 Q13 33 14.5 21 Q15.5 15 18.5 13.5 Z" fill="var(--ink)"/>
    <path d="M20 15 L23.5 25.5" stroke="var(--paper)" stroke-width=".7" stroke-linecap="round"/>
    <path d="M24 21.5 L4 20" stroke="var(--ink)" stroke-width="5.4" stroke-linecap="round"/>
    <path d="M11.4 17.7 L11 23.1" stroke="var(--lime)" stroke-width="2.4"/>
    <path d="M1.2 20.6 L1.2 11.4 Q1.2 9.2 3.2 9.2 Q5.2 9.2 5.2 11.4 L5.2 15.2 Q7.5 14.3 8.1 16.4 L6.2 20.4 Q5.2 22.2 3.2 22.2 Q1.2 22.2 1.2 20.6 Z" fill="var(--ink)"/>
    <path d="M19.2 6.2 Q19.2 1.4 24.6 1.4 Q30.2 1.4 30.2 7 Q30.2 11.2 27 12.6 L21.2 12.6 Q18.6 12.2 18.4 9.6 L17.2 8.6 Z" fill="var(--ink)"/>
    <rect x="18.4" y="5" width="5.4" height="2.3" rx="1" fill="var(--lime)"/>
    <path d="M29.2 8.6 q2.8 2 1.3 6.6" stroke="var(--lime)" stroke-width="1" fill="none"/>
    <rect x="18" y="45" width="12.5" height="11.5" fill="var(--ink)"/>
    <rect x="13" y="55.5" width="17.5" height="4.2" rx="1.6" fill="var(--ink)"/>
  </svg>`;

  const MULE = `<svg viewBox="0 0 60 46" aria-hidden="true">
    <path d="M13.5 20 Q5 20.5 5.5 32" stroke="var(--ink)" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <g class="kick">
      <rect x="11.5" y="25" width="4" height="20" rx="1" fill="var(--ink)"/>
      <rect x="17.5" y="25" width="4" height="20" rx="1" fill="var(--ink)"/>
    </g>
    <rect x="33" y="27" width="4" height="18" rx="1" fill="var(--ink)"/>
    <rect x="39" y="27" width="4" height="18" rx="1" fill="var(--ink)"/>
    <ellipse cx="27" cy="24" rx="17.5" ry="9.5" fill="var(--ink)"/>
    <path d="M37 19 L45.5 7.5 L51 11 L44.5 26 Z" fill="var(--ink)"/>
    <ellipse cx="52" cy="13" rx="7.8" ry="4.6" transform="rotate(25 52 13)" fill="var(--ink)"/>
    <ellipse cx="46.2" cy="3.4" rx="1.9" ry="5.6" transform="rotate(-18 46.2 3.4)" fill="var(--ink)"/>
    <ellipse cx="49.6" cy="3.6" rx="1.9" ry="5.6" transform="rotate(12 49.6 3.6)" fill="var(--ink)"/>
    <circle cx="51.2" cy="10.6" r="1.1" fill="var(--lime)"/>
  </svg>`;

  door.innerHTML = `
    <button class="kicks-like-a-mule" type="button" aria-label="Kicks like a mule">${MULE}</button>${BOUNCER}`;

  const mule = door.querySelector(".kicks-like-a-mule");
  const kick = door.querySelector(".kick");
  const bouncer = door.querySelector(".the-bouncer");
  let busy = false;

  const wait = ms => new Promise(r => setTimeout(r, ms));
  const play = (el, frames, opts) => el.animate(frames, { fill: "forwards", ...opts }).finished;

  async function go() {
    if (busy || still) return;
    busy = true;

    // Turn round: back legs to the door.
    await play(mule, [{ transform: "scaleX(1)" }, { transform: "scaleX(-1)" }], { duration: 320, easing: "ease-in-out" });
    // Wind up, then kick.
    await play(kick, [{ transform: "rotate(0deg)" }, { transform: "rotate(-14deg)" }], { duration: 140, easing: "ease-out" });
    const strike = play(kick, [{ transform: "rotate(-14deg)" }, { transform: "rotate(78deg)" }], { duration: 110, easing: "ease-in" });
    await strike;
    launch();
    await wait(260);
    play(kick, [{ transform: "rotate(78deg)" }, { transform: "rotate(0deg)" }], { duration: 300, easing: "ease-out" });

    await wait(1400);

    // Turn back, and the bouncer drops back on the door.
    await play(mule, [{ transform: "scaleX(-1)" }, { transform: "scaleX(1)" }], { duration: 320, easing: "ease-in-out" });
    bouncer.style.visibility = "";
    await play(bouncer, [
      { transform: "translateY(-120vh)" },
      { transform: "translateY(0)", offset: .7, easing: "ease-out" },
      { transform: "translateY(-12%)", offset: .85, easing: "ease-in" },
      { transform: "translateY(0)" }
    ], { duration: 700, easing: "ease-in", fill: "none" });
    busy = false;
  }

  // The flight: a fixed copy on a parabola, so it can leave the screen without making it scroll.
  function launch() {
    const r = bouncer.getBoundingClientRect();
    const fly = document.createElement("div");
    fly.className = "flyer";
    fly.style.width = r.width + "px";
    fly.style.height = r.height + "px";
    fly.innerHTML = BOUNCER;
    document.body.appendChild(fly);
    bouncer.style.visibility = "hidden";

    const dx = innerWidth - r.left + r.width * 2;        // clear the right edge
    const rise = Math.min(r.top + r.height, innerHeight * .45) + 40; // apex near (or past) the top
    const frames = [];
    const n = 36;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = r.left + dx * t;
      const y = r.top - 4 * rise * t * (1 - t) + (t > .5 ? (t - .5) * (t - .5) * 4 * innerHeight * .6 : 0);
      frames.push({ transform: `translate(${x}px, ${y}px) rotate(${t * 900}deg)` });
    }
    fly.animate(frames, { duration: 1300, easing: "linear" }).finished.then(() => fly.remove());
  }

  // The whole door is the trigger; the mule stays a button for keyboards (its click bubbles up).
  door.addEventListener("mouseenter", go);
  door.addEventListener("click", go);
})();
