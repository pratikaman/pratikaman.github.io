// Puts pen strokes on the page. Every word lives in index.html; without this file the page still reads fine.
(() => {
  const { GLYPHS, jitter, sampleLine, ellipsePoints, mulberry32, randomSeed } = drawably;
  const $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NS = "http://www.w3.org/2000/svg";
  const again = []; // everything S draws again

  // ---- pen basics ----
  const make = (tag, attrs = {}) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };
  const sheet = (box, cls) => make("svg", { viewBox: box, class: `ink ${cls}`, "aria-hidden": "true" });
  const f = (n) => n.toFixed(2);
  // a smooth line through a list of points, the way drawably joins them
  function curve(p) {
    let d = `M${f(p[0][0])} ${f(p[0][1])}`;
    for (let i = 1; i < p.length - 1; i++) d += `Q${f(p[i][0])} ${f(p[i][1])} ${f((p[i][0] + p[i + 1][0]) / 2)} ${f((p[i][1] + p[i + 1][1]) / 2)}`;
    const e = p[p.length - 1];
    return d + `L${f(e[0])} ${f(e[1])}`;
  }
  // three wobbles of the same strokes, flipped by drawably's own CSS
  function boil(svg, strokes, amount, width) {
    svg.classList.add("drawably-svg-frames");
    strokes.forEach((pts, k) => {
      for (let i = 0; i < 3; i++) {
        const p = make("path", { d: curve(jitter(pts, mulberry32(k * 97 + i * 7919), amount)), class: "drawably-boil", "stroke-width": width });
        p.dataset.i = i;
        svg.append(p);
      }
    });
  }

  // ---- the name: written stroke by stroke, then it simmers ----
  const PEN = 84, SIDE = 70, STEP = 60;
  function letters(text, seed) {
    const rand = mulberry32(seed), out = [];
    let x = 0;
    for (const ch of text) {
      const g = GLYPHS[ch];
      if (!g) { x += 260; continue; }
      for (const s of g.strokes) {
        const pts = s.kind === "line" ? sampleLine(s.x1, s.y1, s.x2, s.y2, STEP)
          : s.kind === "arc" ? ellipsePoints(s.cx, s.cy, s.rx, s.ry, s.a0, s.a1, Math.max(4, Math.ceil(Math.abs(s.a1 - s.a0) * (s.rx + s.ry) / 2 / STEP)))
          : ellipsePoints(s.cx, s.cy, s.rx, s.ry, Math.PI / 4, Math.PI * 2.25, Math.ceil(Math.PI * (s.rx + s.ry) / STEP));
        out.push(jitter(pts, rand, 13).map(([a, b]) => [a + x + SIDE + PEN / 2, 760 - b]));
      }
      x += g.w + PEN + SIDE * 2;
    }
    return { strokes: out, width: x };
  }
  const h1 = $("#name");
  let run = 0;
  async function writeName(animate) {
    const me = ++run, text = h1.textContent.trim().replace(/\s+/g, " ");
    h1.querySelector(".name-ink")?.remove();
    const { strokes, width } = letters(text, randomSeed());
    if (!strokes.length) { h1.classList.remove("inked"); return; }
    const svg = sheet(`0 0 ${width} 1000`, "name-ink");
    h1.prepend(svg);
    h1.classList.add("inked");
    if (animate && !calm && document.visibilityState === "visible") {
      let at = 250;
      const moves = strokes.map((pts) => {
        let len = 0;
        for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        const p = make("path", { d: curve(pts), pathLength: 1, "stroke-width": 72, "stroke-dasharray": "1 2", opacity: 0 });
        svg.append(p);
        const time = 34 + len * 0.085;
        p.animate([{ opacity: 1 }, { opacity: 1 }], { delay: at, duration: 1, fill: "forwards" });
        const a = p.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { delay: at, duration: time, fill: "both", easing: "ease-out" });
        at += time + 14;
        return a.finished;
      });
      await Promise.all(moves).catch(() => {});
      if (me !== run) return;
      svg.textContent = "";
    }
    boil(svg, strokes, calm ? 0 : 5, 72);
  }
  h1.addEventListener("pointerenter", () => { if (!editing()) writeName(false); });
  again.push(() => writeName(false));

  // ---- any SVG path, traced by hand ----
  const tracer = make("svg", { width: 0, height: 0, style: "position:absolute" });
  const probe = make("path");
  tracer.append(probe);
  document.body.append(tracer);
  const traced = new Map();
  function trace(d) {
    if (!traced.has(d)) traced.set(d, d.split(/(?=M)/).map((part) => {
      probe.setAttribute("d", part);
      const len = probe.getTotalLength(), n = Math.max(2, Math.round(len / 4.5));
      return Array.from({ length: n + 1 }, (_, i) => { const p = probe.getPointAtLength((len * i) / n); return [p.x, p.y]; });
    }));
    return traced.get(d);
  }
  function doodle(svg, d, alive, width = 2) {
    const rand = mulberry32(randomSeed());
    svg.textContent = "";
    for (const pts of trace(d)) {
      if (alive && !calm) boil(svg, [jitter(pts, rand, 0.7)], 0.35, width);
      else svg.append(make("path", { d: curve(jitter(pts, rand, 0.7)), "stroke-width": width }));
    }
  }
  const SCRIBBLE = "M8 40L20 14L22 50L34 12L36 52L48 14L50 48L58 26";
  for (const li of $$(".apps > li")) {
    const d = li.dataset.draw || SCRIBBLE, svg = sheet("0 0 64 64", "doodle");
    li.prepend(svg);
    doodle(svg, d, false);
    li.addEventListener("pointerenter", () => doodle(svg, d, true));
    li.addEventListener("pointerleave", () => doodle(svg, d, false));
    again.push(() => doodle(svg, d, false));
  }

  // ---- Schrödinger's cat: awake or asleep, decided each time someone looks ----
  const BOX = "M16 48H72V82H16Z M16 48L5 39 M72 48L83 39 M38 56C38 68 50 68 50 56 M44 54V76";
  const HEAD = "M29 48V30L26 14L36 21C41 19 47 19 52 21L62 14L59 30V48 M42 38L44 40L46 38 M31 37L22 35 M31 40L22 42 M57 37L66 35 M57 40L66 42";
  const AWAKE = " M38 30v3 M50 30v3", ASLEEP = " M35 32C37 34 39 34 41 32 M47 32C49 34 51 34 53 32 M68 20H74L68 27H74 M77 7H86L77 17H86";
  const cat = sheet("0 0 88 88", "cat-ink");
  $("#cat").append(cat);
  const look = () => doodle(cat, BOX + " " + HEAD + (Math.random() < 0.5 ? AWAKE : ASLEEP), true, 2.2);
  look();
  $("#cat").addEventListener("pointerenter", look);
  again.push(look);

  // ---- dividers: a new one-dimensional random walk each time ----
  for (const hr of $$(".walk")) {
    const draw = () => {
      const w = hr.offsetWidth, h = hr.offsetHeight, step = 7;
      if (!w) return;
      const svg = sheet(`0 0 ${w} ${h}`, "walk-ink"), pts = [[2, h / 2]];
      for (let x = 2, y = h / 2; x < w - step; ) {
        y += (Math.random() < 0.5 ? -1 : 1) * 4;
        if (y < 4) y += 8;
        if (y > h - 4) y -= 8;
        x += step;
        pts.push([x, y]);
      }
      svg.append(make("path", { d: "M" + jitter(pts, Math.random, 0.7).map((p) => p.map(f).join(" ")).join("L"), "stroke-width": 1.8 }));
      hr.replaceChildren(svg);
    };
    draw();
    let width = hr.offsetWidth;
    new ResizeObserver(() => { if (hr.offsetWidth !== width) { width = hr.offsetWidth; draw(); } }).observe(hr);
    again.push(draw);
  }

  // ---- crossed out: the pen goes through each one the first time you scroll there ----
  function crossOut() {
    const marks = $$("s.tag").map((el) => {
      const svg = make("svg", { class: "ink strike", "aria-hidden": "true" });
      el.append(svg);
      let pts;
      const draw = () => {
        const w = el.offsetWidth, h = el.offsetHeight, tilt = 2 + Math.random() * 4;
        svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
        svg.textContent = "";
        pts = jitter(sampleLine(-4, h / 2 + tilt, w + 4, h / 2 - tilt, 9), Math.random, 1.1);
        boil(svg, [pts], calm ? 0 : 0.3, 2.4);
      };
      draw();
      let width = el.offsetWidth;
      new ResizeObserver(() => { if (el.offsetWidth !== width) { width = el.offsetWidth; draw(); } }).observe(el);
      again.push(draw);
      return svg;
    });
    if (calm || !marks.length) return;
    marks.forEach((svg) => svg.classList.add("waiting"));
    let free = 0; // one pen: a row waits until the row before it is done
    const seen = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        seen.unobserve(target);
        const now = performance.now(), row = [...target.querySelectorAll(".strike")], start = Math.max(now + 350, free), step = Math.min(190, 1900 / row.length);
        free = start + row.length * step + 200;
        row.forEach((svg, i) => setTimeout(() => {
          svg.classList.remove("waiting");
          for (const p of svg.children) {
            p.setAttribute("pathLength", 1);
            p.animate([{ strokeDasharray: "1 2", strokeDashoffset: 1 }, { strokeDasharray: "1 2", strokeDashoffset: 0 }], { duration: 170, easing: "ease-out" });
          }
        }, start - now + i * step));
      }
    }, { rootMargin: "0px 0px -18% 0px" });
    new Set(marks.map((svg) => svg.closest("dd"))).forEach((row) => seen.observe(row));
  }
  for (const el of $$(".aside-arrow")) {
    const svg = sheet("0 0 64 64", ""), draw = () => doodle(svg, "M58 50C34 54 16 42 16 12 M5 25L16 11L28 23", false, 3.6);
    el.append(svg);
    draw();
    again.push(draw);
  }

  // ---- controls and marks, all from drawably ----
  const keep = (sketch) => { again.push(() => sketch.resketch()); return sketch; };
  let editing = () => document.body.contentEditable === "true";
  function dress() {
    $$(".btn").forEach((el) => keep(drawably.drawablyButton(el, { variant: el.dataset.variant })));
    $$(".radio").forEach((el) => keep(drawably.drawablyRadio(el)));
    $$(".tag").forEach((el) => keep(drawably.drawablyBadge(el, { width: 1.6 })));
    $$(".dashes").forEach((el) => keep(drawably.drawablyList(el, { marker: "dash", width: 1.8 })));
    $$(".checks").forEach((el) => keep(drawably.drawablyList(el, { marker: "check", width: 1.8 })));
    $$(".mark").forEach((el) => keep(drawably.drawablyHighlight(el)));
    $$(".under").forEach((el) => keep(drawably.drawablyUnderline(el, { width: 1.8 })));
    $$(".loop").forEach((el) => keep(drawably.drawablyCircle(el, { width: 1.8 })));
    $$(".apps em").forEach((el) => keep(drawably.drawablyUnderline(el, { width: 1.4 })));
    $$(".hint kbd").forEach((el) => keep(drawably.drawablyKbd(el, { width: 1.6 })));
    if (getComputedStyle($("#hi")).display !== "none") keep(drawably.drawablyArrow($("#hi"), $("#email")));
  }

  // ---- pen or pencil ----
  $$(".inks input").forEach((i) => i.addEventListener("change", () => { document.documentElement.dataset.ink = i.value; }));

  // ---- where you are on the page ----
  const links = $$(".toc a");
  let here = null, line = null;
  function mark() {
    const y = innerHeight * 0.35;
    let now = null;
    for (const a of links) if (document.querySelector(a.hash).getBoundingClientRect().top < y) now = a;
    if (innerHeight + scrollY >= document.body.scrollHeight - 4) now = links[links.length - 1];
    if (now === here) return;
    line?.destroy();
    here?.removeAttribute("aria-current");
    here = now;
    line = now && drawably.drawablyUnderline(now, { width: 1.8 });
    now?.setAttribute("aria-current", "true");
  }

  // ---- edit the page in place, with the browser's own contenteditable ----
  const btn = $("#editToggle");
  const label = document.createElement("span");
  label.textContent = btn.textContent;
  btn.replaceChildren(label);
  function setEditing(on) {
    document.body.contentEditable = on ? "true" : "false";
    document.body.spellcheck = false;
    document.body.classList.toggle("editing", on);
    label.textContent = on ? "Done, or press Esc" : "Edit this page";
    btn.setAttribute("aria-pressed", String(on));
    btn.title = on ? "Stop editing" : "Make this page editable";
    if (!on) { getSelection().removeAllRanges(); writeName(true); }
  }
  btn.addEventListener("click", () => setEditing(!editing()));

  // ---- doodle on the page with a stylus, while fingers still scroll ----
  // Doodles stay in the visitor's own browser. Each hangs off the section it was drawn on, so it moves with that section when a tablet turns.
  const root = document.documentElement, doodleBtn = $("#doodleToggle"), undoBtn = $("#doodleUndo"), clearBtn = $("#doodleClear"), doodleNote = $("#doodleNote");
  const doodleLabel = document.createElement("span");
  doodleLabel.textContent = doodleBtn.textContent;
  doodleBtn.replaceChildren(doodleLabel);
  const homes = $$(".hero, section").map((el) => { const svg = sheet("0 0 1 1", "doodles"); el.append(svg); return { id: el.id, el, svg }; });
  let doodles = [], wiped = null, live = null; // live is the stroke under the pen; wiped lets Undo bring back a Clear
  const doodling = () => root.classList.contains("doodling");
  const onTools = (e) => e.target instanceof Element && e.target.closest(".tools");

  // points are [x, y, width]; a new path starts wherever the pen presses harder or softer
  function inkIn(g, p) {
    const mid = (i) => `${f((p[i][0] + p[i + 1][0]) / 2)} ${f((p[i][1] + p[i + 1][1]) / 2)}`, runs = [];
    p.forEach(([x, y, w], i) => {
      if (!i || w !== p[i - 1][2]) runs.push({ w, d: "M" + (i ? mid(i - 1) : `${f(x)} ${f(y)}`) });
      runs[runs.length - 1].d += `Q${f(x)} ${f(y)} ${i < p.length - 1 ? mid(i) : `${f(x + 0.1)} ${f(y)}`}`;
    });
    g.replaceChildren(...runs.map(({ w, d }) => make("path", { d, "stroke-width": f(w) })));
  }
  function hang(id, pts) {
    const home = homes.find((h) => h.id === id), g = make("g");
    home.svg.append(g);
    if (pts.length) inkIn(g, pts);
    return { id, home, g, pts };
  }
  function keepDoodles() {
    undoBtn.disabled = !doodles.length && !wiped;
    clearBtn.disabled = !doodles.length;
    try { localStorage.setItem("doodles", JSON.stringify(doodles.map(({ id, pts }) => [id, pts.map((p) => p.map((n) => +n.toFixed(1)))]))); } catch {} // full or blocked: they last until reload
  }
  function undo() {
    if (wiped) { doodles = wiped; wiped = null; doodles.forEach(({ home, g }) => home.svg.append(g)); }
    else doodles.pop()?.g.remove();
    keepDoodles();
  }
  function clear() {
    if (!doodles.length) return;
    wiped = doodles;
    doodles = [];
    wiped.forEach(({ g }) => g.remove());
    keepDoodles();
  }

  function addPoint(e) {
    const { left, top } = live.home.el.getBoundingClientRect(), x = e.clientX - left, y = e.clientY - top, last = live.pts[live.pts.length - 1];
    if (last && Math.hypot(x - last[0], y - last[1]) < 1.2) return;
    live.force += ((e.pressure || 0.5) - live.force) * (last ? 0.35 : 1);
    live.pts.push([x, y, Math.round((1.4 + 2.8 * live.force) * 5) / 5]);
  }
  // Windows pens send no touch events for holdPage to cancel, so there CSS stops the scroll while the pen is near.
  // Nowhere else: a pen hovering over an iPad must not stop a finger from scrolling.
  const windows = /Windows/.test(navigator.userAgent);
  document.addEventListener("pointerover", (e) => { if (e.pointerType === "pen") { root.classList.add("has-pen"); root.classList.toggle("pen-near", windows); } });
  root.addEventListener("pointerleave", (e) => { if (e.pointerType === "pen") root.classList.remove("pen-near"); });
  document.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "pen" || e.button !== 0 || live || !doodling() || onTools(e)) return;
    e.preventDefault();
    try { root.setPointerCapture(e.pointerId); } catch {}
    const home = homes.findLast((h) => h.el.getBoundingClientRect().top <= e.clientY) || homes[0];
    live = { ...hang(home.id, []), pointer: e.pointerId, force: 0, frame: 0 };
    addPoint(e);
    inkIn(live.g, live.pts);
  });
  document.addEventListener("pointermove", (e) => {
    if (e.pointerId !== live?.pointer) return;
    const all = e.getCoalescedEvents?.() || [];
    (all.length ? all : [e]).forEach(addPoint);
    live.frame ||= requestAnimationFrame(() => { live.frame = 0; inkIn(live.g, live.pts); });
  });
  function lift(e) {
    if (e.pointerId !== live?.pointer) return;
    const { id, home, g, pts, frame } = live;
    cancelAnimationFrame(frame);
    live = null;
    if (e.type === "pointercancel") { g.remove(); return; } // the system took the pen for a gesture of its own
    inkIn(g, pts);
    doodles.push({ id, home, g, pts });
    wiped = null;
    doodleNote.textContent = "";
    keepDoodles();
  }
  document.addEventListener("pointerup", lift);
  document.addEventListener("pointercancel", lift);
  // a pen that lands on a link draws on it instead of opening it
  document.addEventListener("click", (e) => { if (doodling() && e.pointerType === "pen" && !onTools(e)) { e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener("dragstart", (e) => { if (doodling()) e.preventDefault(); });
  // CSS cannot tell a pen from a finger, so the pen's touches are cancelled here to stop them scrolling.
  // Safari names them "stylus"; elsewhere the pointer event has already begun a stroke.
  const holdPage = (e) => { if ((live || [...e.changedTouches].some((t) => t.touchType === "stylus")) && e.cancelable && !onTools(e)) e.preventDefault(); };

  function setDoodling(on) {
    root.classList.toggle("doodling", on);
    doodleLabel.textContent = on ? "Done" : "Doodle";
    doodleBtn.setAttribute("aria-pressed", String(on));
    doodleBtn.title = on ? "Stop drawing" : "Draw on this page with your pen";
    doodleNote.textContent = on ? "Your pen draws, your finger scrolls" : "";
    for (const type of ["touchstart", "touchmove"]) document[on ? "addEventListener" : "removeEventListener"](type, holdPage, { passive: false });
  }
  doodleBtn.addEventListener("click", () => setDoodling(!doodling()));
  undoBtn.addEventListener("click", undo);
  clearBtn.addEventListener("click", clear);
  try { for (const [id, pts] of JSON.parse(localStorage.getItem("doodles")) || []) if (pts.length && homes.some((h) => h.id === id)) doodles.push(hang(id, pts)); } catch {}
  if (doodles.length) root.classList.add("has-pen"); // old doodles can always be cleared, whatever the screen size
  keepDoodles();

  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && editing()) { setEditing(false); btn.focus(); return; }
    if (e.key === "Escape" && doodling()) { setDoodling(false); return; }
    if (e.key.toLowerCase() === "z" && (e.metaKey || e.ctrlKey) && doodling()) { e.preventDefault(); undo(); return; }
    if (e.key.toLowerCase() !== "s" || e.metaKey || e.ctrlKey || e.altKey || editing()) return;
    again.forEach((draw) => draw());
  });

  // measure only once the pen font is in
  document.fonts.load('18px "Drawably Pen"').catch(() => {}).then(() => {
    dress();
    crossOut();
    $$(".tools button").forEach((el) => keep(drawably.drawablyButton(el)));
    writeName(true);
    mark();
    addEventListener("scroll", mark, { passive: true });
    addEventListener("resize", mark);
  });
})();
