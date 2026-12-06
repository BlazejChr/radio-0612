/*
  RADIO 06.12 — logika doświadczenia.
  Treści: js/content.js. Dźwięk: js/audio.js.
  Etapy: intro → tuning ⇄ station → unknown → letter → finale
*/
(function () {
  "use strict";

  const C = window.RADIO_CONTENT;
  const $ = (id) => document.getElementById(id);
  const SVGNS = "http://www.w3.org/2000/svg";
  const mqReduce = matchMedia("(prefers-reduced-motion: reduce)");
  const mqFine = matchMedia("(hover: hover) and (pointer: fine)");
  const mqCoarse = matchMedia("(pointer: coarse)");
  const reduce = () => mqReduce.matches;
  const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
  const EASE_IN_OUT = "cubic-bezier(0.77, 0, 0.175, 1)";
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ---------- elementy ---------- */
  const room = $("room");
  const panel = $("panel");
  const controls = $("controls");
  const radioSvg = $("radioSvg");
  const dial = $("dial");
  const needle = $("needle");
  const knob = $("tuneKnob");
  const eyeGap = $("eyeGap");
  const mimi = $("mimi");
  const mimiHead = $("mimiHead");
  const mimiTail = $("mimiTail");
  const eyesOpen = $("eyesOpen");
  const pupils = $("pupils");
  const envelope = $("envelope");
  const soundBtn = $("soundBtn");
  const soundLabel = $("soundLabel");
  const letter = $("letter");
  const gift = $("gift");

  /* ---------- stan ---------- */
  const STORE = "radio-0612-v1";
  const F_MIN = 0, F_MAX = 25, X0 = 92, X1 = 508;
  const stations = C.stations;
  const audio = new window.RadioAudio();

  const saved = load();
  const state = {
    stage: "intro",
    freq: 0,
    found: new Set(saved.found || []),
    station: null,
    page: 0,
    dragging: false,
    glideRaf: 0,
    lastSignalBand: "none",
    soundOn: saved.soundOn !== false,
    unknownTimer: 0,
    jitterRaf: 0,
  };

  function load() {
    try { return JSON.parse(sessionStorage.getItem(STORE)) || {}; } catch (e) { return {}; }
  }
  function save(extra) {
    const data = Object.assign(load(), { found: [...state.found], soundOn: state.soundOn }, extra || {});
    try { sessionStorage.setItem(STORE, JSON.stringify(data)); } catch (e) { /* tryb prywatny */ }
  }

  /* ---------- pomocnicze DOM ---------- */
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function svgEl(tag, attrs, text) {
    const n = document.createElementNS(SVGNS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  }
  function button(label, variant, onClick) {
    const b = el("button", "btn" + (variant ? " btn--" + variant : ""), label);
    b.type = "button";
    b.addEventListener("click", onClick);
    return b;
  }
  function enter(els, stagger = 70, delay = 30) {
    els.forEach((n, i) => {
      n.classList.add("enter");
      setTimeout(() => requestAnimationFrame(() => n.classList.add("is-in")), delay + i * stagger);
    });
  }

  let swapToken = 0;
  async function swapPanel(buildPanel, buildControls, opts = {}) {
    const token = ++swapToken;
    const old = [...panel.children, ...controls.children];
    // wygaszane przyciski już nie reagują: szybkie podwójne kliknięcie nie przeskoczy strony
    old.forEach((n) => { n.inert = true; });
    if (old.length && !reduce()) {
      await Promise.all(old.map((n) => n.animate(
        [{ opacity: getComputedStyle(n).opacity, transform: "none" }, { opacity: 0, transform: "translateY(-6px)" }],
        { duration: 180, easing: EASE_OUT, fill: "forwards" }
      ).finished.catch(() => {})));
    }
    if (token !== swapToken) return false;
    panel.replaceChildren();
    controls.replaceChildren();
    if (buildPanel) buildPanel(panel);
    if (buildControls) buildControls(controls);
    panel.scrollTop = 0;
    if (opts.noEnter) return true;
    enter([...panel.children, ...controls.children].filter((n) => !("ownEnter" in n.dataset)), opts.stagger || 70);
    return true;
  }

  /* =========================================================
     SKALA, WSKAZÓWKA, MAGICZNE OKO, PRESETY
     ========================================================= */
  const fx = (f) => X0 + ((f - F_MIN) / (F_MAX - F_MIN)) * (X1 - X0);
  const xf = (x) => F_MIN + ((x - X0) / (X1 - X0)) * (F_MAX - F_MIN);
  const clampF = (f) => Math.min(F_MAX, Math.max(F_MIN, f));
  const fmt = (f) => (Math.round(f * 10) / 10).toFixed(1);

  function buildScale() {
    const g = $("scale");
    for (let f = 0.5; f <= F_MAX + 0.001; f += 0.5) {
      const x = fx(f);
      const major = Math.abs(f % 1) < 0.01;
      g.appendChild(svgEl("line", { x1: x, x2: x, y1: major ? 132 : 141, y2: 152, class: "scale-tick", "stroke-width": major ? 2 : 1.2 }));
      if (Math.abs(f % 5) < 0.01) g.appendChild(svgEl("text", { x, y: 174, "text-anchor": "middle", class: "scale-num" }, String(f)));
    }
    const names = $("dialNames");
    stations.forEach((s) => {
      const x = fx(s.freq);
      names.appendChild(svgEl("circle", { cx: x, cy: 159, r: 2.6, class: "dial-dot", "data-id": s.id }));
      // w prawej części skali nazwa idzie w lewo od kropki: nie wyjdzie poza szybkę i nie zleje się z sąsiadką
      const right = (s.freq - F_MIN) / (F_MAX - F_MIN) > 0.4;
      names.appendChild(svgEl("text", { x: right ? x - 8 : x + 8, y: 126, "text-anchor": right ? "end" : "start", class: "dial-name", "data-id": s.id }, s.dialName));
    });
  }

  const presets = [];
  function buildPresets() {
    const g = $("presets");
    const xs = [386, 444, 502], y = 214, w = 48, h = 54;
    stations.forEach((s, i) => {
      const k = svgEl("g", { class: "preset", tabindex: "0", role: "button", "data-i": i });
      k.appendChild(svgEl("rect", { x: xs[i] - 5, y: y - 18, width: w + 10, height: h + 30, fill: "transparent" }));
      k.appendChild(svgEl("rect", { class: "preset__ring", x: xs[i] - 4, y: y - 4, width: w + 8, height: h + 8, rx: 9 }));
      const body = svgEl("g", { class: "preset__body" });
      body.appendChild(svgEl("rect", { class: "preset__face", x: xs[i], y, width: w, height: h, rx: 7 }));
      body.appendChild(svgEl("circle", { class: "preset__lamp", cx: xs[i] + w / 2, cy: y + 14, r: 4.5 }));
      const label = svgEl("text", { class: "preset__label", x: xs[i] + w / 2, y: y + 42 }, "");
      body.appendChild(label);
      k.appendChild(body);
      g.appendChild(k);
      presets.push({ el: k, label, station: s });

      const press = () => {
        k.classList.add("is-pressed");
        setTimeout(() => k.classList.remove("is-pressed"), 140);
        onPreset(i);
      };
      k.addEventListener("click", press);
      k.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); press(); }
      });
    });
    refreshPresets();
  }

  function refreshPresets() {
    presets.forEach(({ el: k, label, station: s }) => {
      const found = state.found.has(s.id);
      k.classList.toggle("is-found", found);
      k.classList.toggle("is-current", state.stage === "station" && state.station === s);
      k.setAttribute("aria-disabled", found ? "false" : "true");
      k.setAttribute("aria-label", found ? `${C.ui.presetLabel} ${fmt(s.freq)} MHz: ${s.name}` : "Stacja jeszcze nieodkryta");
      label.textContent = found ? fmt(s.freq) : ""; // nieodkryty klawisz jest pusty, stan pokazuje lampka
    });
    document.querySelectorAll(".dial-name, .dial-dot").forEach((n) => {
      n.classList.toggle("is-found", state.found.has(n.getAttribute("data-id")));
    });
  }

  function setEye(signal) {
    const g = Math.max(6, 120 - 114 * signal);
    const r = 9.5;
    const a1 = ((-90 - g / 2) * Math.PI) / 180;
    const a2 = ((-90 + g / 2) * Math.PI) / 180;
    eyeGap.setAttribute("d", `M0 0 L${(r * Math.cos(a1)).toFixed(2)} ${(r * Math.sin(a1)).toFixed(2)} A${r} ${r} 0 ${g > 180 ? 1 : 0} 1 ${(r * Math.cos(a2)).toFixed(2)} ${(r * Math.sin(a2)).toFixed(2)}Z`);
  }

  function nearest(f) {
    let best = null, d = Infinity;
    stations.forEach((s) => {
      const dd = Math.abs(s.freq - f);
      if (dd < d) { d = dd; best = s; }
    });
    return { station: best, dist: d };
  }
  const signalOf = (d) => (d <= 0.1 ? 1 : Math.max(0, 1 - (d - 0.1) / 1.1));

  function renderNeedle() {
    const f = state.freq;
    needle.setAttribute("transform", `translate(${fx(f).toFixed(2)} 0)`);
    knob.setAttribute("transform", `rotate(${((f - F_MIN) * 28).toFixed(1)})`);
    dial.setAttribute("aria-valuenow", fmt(f));
    dial.setAttribute("aria-valuetext", `${fmt(f)} MHz`);
  }

  /* Wywoływane przy każdej zmianie częstotliwości */
  function onFreqChange() {
    renderNeedle();
    if (state.stage !== "tuning") return;
    const { station, dist } = nearest(state.freq);
    const s = signalOf(dist);
    setEye(s);
    audio.setChord(stations.indexOf(station));
    audio.setTuning(s, true);

    const rf = $("rf");
    if (rf) rf.textContent = fmt(state.freq);
    const band = s >= 0.8 ? "strong" : s >= 0.2 ? "weak" : "none";
    if (band !== state.lastSignalBand) {
      state.lastSignalBand = band;
      const rs = $("rs");
      if (rs) rs.textContent = C.ui.signal[band];
      if (band !== "none" && !reduce()) twitchEar();
    }
    // Mimi pomaga: nadstawia uszu i spogląda w stronę stacji
    const mood = s >= 0.95 ? "awake" : s >= 0.55 ? "peek" : s >= 0.18 ? "ears" : "sleep";
    setMood(mood);
    if (s >= 0.18) {
      const dir = Math.sign(station.freq - state.freq);
      setHead(`rotate(${dir * 5}deg)`);
    } else {
      setHead("");
    }
  }

  /* ---------- strojenie: przeciąganie, klawiatura, kółko ---------- */
  function freqFromEvent(e) {
    const pt = radioSvg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const p = pt.matrixTransform(radioSvg.getScreenCTM().inverse());
    return clampF(xf(p.x));
  }

  function canTune() { return state.stage === "tuning" || state.stage === "station"; }

  function beginTuneAction() {
    cancelGlide();
    clearTimeout(dwellTimer);
    if (state.stage === "station") enterTuning();
  }

  dial.addEventListener("pointerdown", (e) => {
    if (!canTune()) return;
    e.preventDefault();
    beginTuneAction();
    state.dragging = true;
    dial.setPointerCapture(e.pointerId);
    state.freq = freqFromEvent(e);
    onFreqChange();
  });
  dial.addEventListener("pointermove", (e) => {
    if (!state.dragging) return;
    state.freq = freqFromEvent(e);
    onFreqChange();
  });
  const endDrag = () => {
    if (!state.dragging) return;
    state.dragging = false;
    // palec zasłania wskazówkę i jest mniej precyzyjny: na dotyku stacja łapie z większej odległości
    trySnap(mqFine.matches ? 0.45 : 0.9);
  };
  dial.addEventListener("pointerup", endDrag);
  dial.addEventListener("pointercancel", endDrag);
  dial.addEventListener("lostpointercapture", endDrag);

  dial.addEventListener("keydown", (e) => {
    if (!canTune()) return;
    const steps = { ArrowLeft: -0.1, ArrowDown: -0.1, ArrowRight: 0.1, ArrowUp: 0.1, PageDown: -1, PageUp: 1 };
    let f = null;
    if (e.key in steps) f = state.freq + steps[e.key] * (e.shiftKey ? 10 : 1);
    else if (e.key === "Home") f = F_MIN;
    else if (e.key === "End") f = F_MAX;
    if (f == null) return;
    e.preventDefault();
    nudgeTo(f);
  });

  dial.addEventListener("wheel", (e) => {
    if (!canTune()) return;
    e.preventDefault();
    nudgeTo(state.freq + (e.deltaY > 0 || e.deltaX > 0 ? -0.1 : 0.1));
  }, { passive: false });

  function nudgeTo(f) {
    beginTuneAction();
    state.freq = Math.round(clampF(f) * 10) / 10;
    onFreqChange();
    scheduleDwell();
  }

  let dwellTimer = 0;
  function scheduleDwell() {
    clearTimeout(dwellTimer);
    dwellTimer = setTimeout(() => trySnap(0.15), 450);
  }

  function trySnap(radius) {
    if (state.stage !== "tuning") return;
    const { station, dist } = nearest(state.freq);
    if (dist <= radius) glideTo(station.freq, 360, "out", () => lock(station));
    else state.freq = Math.round(state.freq * 10) / 10, onFreqChange();
  }

  function cancelGlide() { cancelAnimationFrame(state.glideRaf); state.glideRaf = 0; }

  function glideTo(target, dur, curve, done) {
    cancelGlide();
    const from = state.freq;
    if (reduce() || dur <= 0 || Math.abs(target - from) < 0.001) {
      state.freq = target; onFreqChange(); done && done(); return;
    }
    const ease = curve === "inout"
      ? (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
      : (t) => 1 - Math.pow(1 - t, 4);
    const t0 = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - t0) / dur);
      state.freq = from + (target - from) * ease(t);
      onFreqChange();
      if (t < 1) state.glideRaf = requestAnimationFrame(step);
      else { state.glideRaf = 0; done && done(); }
    };
    state.glideRaf = requestAnimationFrame(step);
  }

  function onPreset(i) {
    const s = stations[i];
    audio.click();
    if (!state.found.has(s.id) || !canTune()) return;
    beginTuneAction();
    const dur = Math.min(900, 260 + Math.abs(s.freq - state.freq) * 40);
    glideTo(s.freq, dur, "inout", () => lock(s));
  }

  /* =========================================================
     MIMI
     ========================================================= */
  function setMood(m) { if (mimi.dataset.mood !== m) mimi.dataset.mood = m; }
  function setHead(t) { if (mimiHead.style.transform !== t) mimiHead.style.transform = t; }
  function twitchEar() {
    const ear = mimi.querySelector(Math.random() > 0.5 ? ".mimi__ear--l" : ".mimi__ear--r");
    const base = getComputedStyle(ear).transform;
    ear.animate([{ transform: base }, { transform: base + " rotate(-7deg)" }, { transform: base }], { duration: 260, easing: "ease-in-out" });
  }
  function flickTail() {
    if (reduce()) return;
    mimiTail.animate(
      [{ transform: "rotate(0deg)" }, { transform: "rotate(-8deg)" }, { transform: "rotate(3deg)" }, { transform: "rotate(0deg)" }],
      { duration: 1000, easing: "ease-in-out" }
    );
  }

  /* =========================================================
     ETAP 1 — INTRO
     ========================================================= */
  function renderIntro() {
    const resuming = state.found.size > 0 || !!saved.stage;
    setMood("sleep");
    const fast = resuming || reduce();
    const items = C.intro.map((line, i) => {
      const last = i === C.intro.length - 1;
      const m = line.match(/^([^:]+):\s*(.+)$/);
      if (m && !last) {
        const p = el("p", "n-pair");
        p.appendChild(el("span", "n-label", m[1]));
        const isDate = /^\d/.test(m[2]);
        p.appendChild(el("span", isDate ? "n-date" : "n-name" + (m[2].length > 14 ? " is-long" : ""), m[2]));
        return p;
      }
      return el("p", last ? "n-quote" : "n-status", line);
    });

    // pary „etykieta: wartość” stojące obok siebie łączymy w jeden wiersz (na telefonie obok siebie)
    for (let i = items.length - 1; i > 0; i--) {
      if (items[i].classList.contains("n-pair") && items[i - 1].classList.contains("n-pair")) {
        const row = items[i - 1].classList.contains("n-pairs") ? items[i - 1] : null;
        if (!row) {
          const g = el("div", "n-pairs");
          g.append(items[i - 1], items[i]);
          items.splice(i - 1, 2, g);
        }
      }
    }
    const startBtn = button(resuming ? C.ui.resume : C.ui.start, "primary", () => start(resuming));
    const timeline = (fast ? [200, 300, 400, 500, 600, 750] : [700, 2000, 3300, 5900, 7200]).slice(0, items.length).concat(fast ? 750 : 7200);
    const timers = [];
    // Cała treść od razu stoi na swoim miejscu (niewidoczna), więc nic nie przeskakuje.
    const all = [...items, startBtn];
    all.forEach((n, i) => {
      (i === items.length ? controls : panel).appendChild(n);
      (n.classList.contains("n-pairs") ? [...n.children] : [n]).forEach((c) => c.classList.add("intro-wait"));
      prepIntro(n);
    });
    const revealed = new Set();
    const show = (n, i) => {
      if (revealed.has(n) || state.stage !== "intro") return;
      revealed.add(n);
      if (n.classList.contains("n-pairs")) [...n.children].forEach((c, k) => revealIntro(c, fast, fast ? k * 120 : k * 1300));
      else revealIntro(n, fast, 0);
      if (i === 0) powerOn();
    };
    all.forEach((n, i) => timers.push(setTimeout(() => show(n, i), timeline[i])));

    // dotknięcie panelu przyspiesza intro
    const skip = (e) => {
      if (state.stage !== "intro") { room.removeEventListener("click", skip); return; }
      if (e && e.target.closest && e.target.closest("button")) return;
      if (performance.now() - unlockGestureAt < 800) return; // to dotknięcie włączyło muzykę
      timers.forEach(clearTimeout);
      all.forEach((n, i) => show(n, i));
      // pominięcie: wszystko, co jeszcze się animuje, od razu dochodzi do końca
      panel.getAnimations({ subtree: true }).forEach((a) => a.finish());
      room.removeEventListener("click", skip);
    };
    room.addEventListener("click", skip);
  }

  /* Otwarcie: dzielimy wartości na litery, a ostatnie zdanie na słowa (czytnik ekranu dostaje całość) */
  function splitInto(node, unit, cls) {
    const text = node.textContent;
    node.setAttribute("aria-label", text);
    node.textContent = "";
    const parts = unit === "word" ? text.split(/(\s+)/) : [...text];
    parts.forEach((part) => {
      if (/^\s+$/.test(part)) { node.appendChild(document.createTextNode(part)); return; }
      if (!part) return;
      const sp = el("span", cls, part);
      sp.setAttribute("aria-hidden", "true");
      node.appendChild(sp);
    });
  }
  function prepIntro(n) {
    if (reduce()) return;
    if (n.classList.contains("n-quote")) splitInto(n, "word", "w");
    n.querySelectorAll(".n-name, .n-date").forEach((v) => splitInto(v, "char", "ch"));
  }
  function revealIntro(n, fast, delay) {
    const done = () => n.classList.remove("intro-wait");
    if (reduce()) { setTimeout(done, delay); return; }
    const go = () => {
      done();
      if (fast) { n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350, easing: EASE_OUT, fill: "backwards" }); return; }
      if (n.classList.contains("n-status")) {
        // sygnał „łapie się” od lewej do prawej
        n.animate([
          { opacity: 0, clipPath: "inset(-10% 100% -10% 0)", filter: "blur(3px)" },
          { opacity: 1, clipPath: "inset(-10% 0% -10% 0)", filter: "blur(0)" },
        ], { duration: 1200, easing: EASE_OUT, fill: "backwards" });
      } else if (n.classList.contains("n-pair")) {
        const [label, value] = n.children;
        label.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 700, easing: EASE_OUT, fill: "backwards" });
        [...value.children].forEach((c, k) => c.animate([
          { opacity: 0, filter: "blur(8px)", transform: "translateY(.18em)" },
          { opacity: 1, filter: "blur(0)", transform: "none" },
        ], { duration: 900, delay: 250 + k * 85, easing: EASE_OUT, fill: "backwards" }));
      } else if (n.classList.contains("n-quote")) {
        let t = 0;
        [...n.querySelectorAll(".w")].forEach((w) => {
          w.animate([
            { opacity: 0, filter: "blur(7px)", transform: "translateY(.25em)" },
            { opacity: 1, filter: "blur(0)", transform: "none" },
          ], { duration: 800, delay: t, easing: EASE_OUT, fill: "backwards" });
          t += /[.,…]$/.test(w.textContent) ? 300 : 110;
        });
      } else {
        // przycisk
        n.animate([{ opacity: 0, transform: "translateY(10px) scale(.98)" }, { opacity: 1, transform: "none" }], { duration: 700, easing: EASE_OUT, fill: "backwards" });
      }
    };
    if (delay) setTimeout(go, delay); else go();
  }

  function powerOn() {
    room.dataset.power = "on";
    setEye(0.05);
  }

  function start(resuming) {
    if (state.soundOn) { audio.init(); audio.resume(); audio.setMuted(false); startCarols(); }
    audio.click();
    powerOn();
    const st = saved.stage;
    if (resuming && st === "finale") {
      state.stage = "finale";
      room.dataset.mood = "finale";
      setMood("awake");
      envelope.classList.add("is-out");
      envelope.style.opacity = 1;
      envelope.style.transform = ENV_FINAL;
      if (state.soundOn) audio.musicBox();
      openGift(true);
      return;
    }
    if (resuming && st === "letter") {
      openLetter(true);
      return;
    }
    enterTuning();
  }

  /* =========================================================
     ETAP 2 — STROJENIE I STACJE
     ========================================================= */
  function enterTuning() {
    state.stage = "tuning";
    audio.setMusicLevel(0.55); // kolędy grają dalej, ciszej pod szumem strojenia
    state.station = null;
    state.lastSignalBand = "";
    room.dataset.mood = "";
    refreshPresets();
    save({ stage: "tuning" });
    swapPanel((p) => {
      p.appendChild(el("h2", "t-title", C.ui.tuneTitle));
      const ro = el("p", "t-readout");
      ro.setAttribute("aria-hidden", "true");
      const rf = el("span", "t-freq", fmt(state.freq)); rf.id = "rf";
      ro.append(rf, el("span", "t-unit", "MHz"));
      p.appendChild(ro);
      const rs = el("p", "t-signal", ""); rs.id = "rs";
      p.appendChild(rs);
      p.appendChild(el("p", "t-help", (mqCoarse.matches ? C.ui.tuneHelpTouch : C.ui.tuneHelpPointer) + " " + C.cat.hint));
      const fd = el("p", "t-found");
      const lamps = el("span", "t-lamps");
      lamps.setAttribute("aria-hidden", "true");
      stations.forEach((s) => lamps.appendChild(el("span", "t-lamp" + (state.found.has(s.id) ? " on" : ""))));
      fd.append(lamps, el("span", "", `${C.ui.foundLabel}: ${state.found.size} z ${stations.length}`));
      p.appendChild(fd);
    }, (c) => {
      c.append(stepButton(-0.1, C.ui.tuneDown, "M15 5l-7 7 7 7"), stepButton(0.1, C.ui.tuneUp, "M9 5l7 7-7 7"));
    }).then(() => onFreqChange());
    onFreqChange();

    clearTimeout(state.unknownTimer);
    if (state.found.size === stations.length) {
      state.unknownTimer = setTimeout(() => { if (state.stage === "tuning" && !state.dragging) startUnknown(); }, 2600);
    }
  }

  function stepButton(delta, label, d) {
    const b = el("button", "btn btn--icon");
    b.type = "button";
    b.setAttribute("aria-label", label);
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    let hold = 0, rep = 0, repeated = false;
    const stop = () => { clearTimeout(hold); clearInterval(rep); };
    b.addEventListener("pointerdown", () => {
      repeated = false;
      hold = setTimeout(() => { rep = setInterval(() => { repeated = true; nudgeTo(state.freq + delta); }, 70); }, 380);
    });
    ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => b.addEventListener(ev, stop));
    b.addEventListener("click", () => { if (!repeated) nudgeTo(state.freq + delta); repeated = false; });
    return b;
  }

  function lock(s) {
    clearTimeout(state.unknownTimer);
    clearTimeout(dwellTimer);
    const isNew = !state.found.has(s.id);
    state.found.add(s.id);
    state.stage = "station";
    state.station = s;
    audio.setMusicLevel(0.85);
    state.page = 0;
    state.freq = s.freq;
    renderNeedle();
    setEye(1);
    save({ stage: "tuning" });
    refreshPresets();
    audio.station();
    audio.chime();
    setMood("awake");
    setHead("rotate(4deg)");
    flickTail();
    if (isNew) pulseLamp(s);
    renderStationPage();
  }

  function pulseLamp(s) {
    const k = presets.find((p) => p.station === s);
    if (!k || reduce()) return;
    k.el.querySelector(".preset__lamp").animate(
      [{ transform: "scale(1)" }, { transform: "scale(1.7)" }, { transform: "scale(1)" }],
      { duration: 700, easing: EASE_OUT }
    );
  }

  function renderStationPage() {
    const s = state.station;
    const i = state.page;
    const last = i === s.pages.length - 1;
    const page = s.pages[i];
    let typeTarget = null, memory = null, spoken = null;

    swapPanel((p) => {
      const head = el("p", "s-head");
      head.append(el("span", "s-freq", `${fmt(s.freq)} MHz`), el("span", "s-name", s.name));
      p.appendChild(head);
      if (s.pages.length > 1) p.appendChild(el("p", "s-progress", `${i + 1} / ${s.pages.length}`));
      if (s.style === "moments") {
        // wspomnienie to kartka wyciągana z albumu: tytuł i tekst wysuwają się razem
        memory = el("div", "s-memory");
        memory.dataset.ownEnter = "";
        memory.append(el("h2", "s-mtitle", page.title), el("p", "s-mtext", page.text));
        p.appendChild(memory);
      } else if (s.style === "future") {
        typeTarget = el("p", "s-future");
        typeTarget.setAttribute("aria-label", page);
        p.appendChild(typeTarget);
      } else {
        // zdanie wypowiadane powoli: słowo po słowie
        spoken = el("p", "s-text");
        spoken.dataset.ownEnter = "";
        spoken.setAttribute("aria-label", page);
        page.split(/(\s+)/).forEach((part) => {
          if (/^\s+$/.test(part)) spoken.appendChild(document.createTextNode(part));
          else if (part) { const w = el("span", "w", part); w.setAttribute("aria-hidden", "true"); spoken.appendChild(w); }
        });
        p.appendChild(spoken);
      }
    }, (c) => {
      if (i > 0) c.appendChild(button(C.ui.prev || "Wstecz", "quiet", prevPage));
      if (!last) c.appendChild(button(C.ui.next, "primary", nextPage));
      else c.appendChild(button(C.ui.backToTuning, "primary", afterStation));
    }, { stagger: 90 }).then((ok) => {
      if (!ok) return;
      if (typeTarget) typewrite(typeTarget, page);
      else if (memory) pullMemory(memory);
      else if (spoken) speakWords(spoken);
    });
  }

  function prevPage() {
    audio.click();
    state.page = Math.max(0, state.page - 1);
    renderStationPage();
  }

  function nextPage() {
    audio.click();
    state.page++;
    renderStationPage();
  }

  function afterStation() {
    audio.click();
    if (state.found.size === stations.length) startUnknown();
    else {
      // lekko odsuń wskazówkę, żeby nie złapać od razu tej samej stacji
      state.stage = "tuning";
      enterTuning();
      setMood("sleep");
      setHead("");
      glideTo(clampF(state.freq + (state.freq > 100 ? -2.2 : 2.2)), 600, "inout");
    }
  }

  function typewrite(node, text) {
    const controlsEls = [...controls.children];
    if (reduce()) { node.textContent = text; return; }
    controlsEls.forEach((b) => { b.style.visibility = "hidden"; });
    const caret = el("span", "caret");
    const textNode = document.createTextNode("");
    node.append(textNode, caret);
    let i = 0, stopped = false;
    const token = swapToken;
    const finish = () => {
      stopped = true;
      textNode.data = text;
      caret.remove();
      controlsEls.forEach((b) => { b.style.visibility = ""; enter([b], 0, 0); });
    };
    node.addEventListener("click", () => { if (!stopped) finish(); }, { once: true });
    (function tick() {
      if (stopped || token !== swapToken) return;
      i++;
      textNode.data = text.slice(0, i);
      if (i >= text.length) return setTimeout(finish, 250);
      const ch = text[i - 1];
      setTimeout(tick, ch === "." || ch === "," ? 220 : 32);
    })();
  }

  /* Przyciski czekają, aż tekst się pojawi; dotknięcie tekstu kończy animację od razu. */
  function holdControls(node, anims, onFinish) {
    const controlsEls = [...controls.children];
    controlsEls.forEach((b) => { b.style.visibility = "hidden"; });
    const token = swapToken;
    let done = false;
    const finish = () => {
      if (done || token !== swapToken) return;
      done = true;
      anims.forEach((a) => a.finish());
      if (onFinish) onFinish();
      controlsEls.forEach((b) => { b.style.visibility = ""; enter([b], 0, 0); });
    };
    node.addEventListener("click", finish, { once: true });
    Promise.all(anims.map((a) => a.finished.catch(() => {}))).then(finish);
  }

  /* 1.6: kartka wysuwa się z kieszeni albumu, od góry, i prostuje się na miejscu */
  function pullMemory(node) {
    if (reduce()) return;
    audio.rustle();
    const [title, text] = node.children;
    const anims = [
      node.animate([
        { clipPath: "inset(0 0 100% 0)", transform: "translateY(-22px) rotate(-1.8deg)" },
        { clipPath: "inset(0 0 -10% 0)", transform: "translateY(0) rotate(0deg)" },
      ], { duration: 1100, easing: EASE_OUT, fill: "backwards" }),
      title.animate([{ opacity: 0, letterSpacing: ".06em" }, { opacity: 1, letterSpacing: "0em" }], { duration: 900, easing: EASE_OUT, fill: "backwards" }),
      text.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 800, delay: 380, easing: EASE_OUT, fill: "backwards" }),
    ];
    holdControls(node, anims);
  }

  /* 21.1: słowa wyostrzają się z mgły jedno po drugim, w rytmie mówienia */
  function speakWords(node) {
    if (reduce()) return;
    let t = 120;
    const anims = [...node.querySelectorAll(".w")].map((w) => {
      const a = w.animate([
        { opacity: 0, filter: "blur(7px)", transform: "translateY(.28em)" },
        { opacity: 1, filter: "blur(0)", transform: "none" },
      ], { duration: 700, delay: t, easing: EASE_OUT, fill: "backwards" });
      // przecinek i kropka to oddech, jak w mówieniu na głos
      t += /[.,:;!?…]$/.test(w.textContent) ? 340 : 95;
      return a;
    });
    holdControls(node, anims);
  }

  /* =========================================================
     ETAP 3 — NIEZNANY SYGNAŁ
     ========================================================= */
  async function startUnknown() {
    if (state.stage === "unknown") return;
    clearTimeout(state.unknownTimer);
    state.stage = "unknown";
    state.station = null;
    refreshPresets();
    room.dataset.mood = "unknown";
    audio.unknown(true);
    setMood("alert");
    setHead("translate(4px, -8px) rotate(8deg)");
    flickTail();
    staticBurst(500);

    // wskazówka sama dryfuje na koniec skali i drży
    glideTo(6.12, reduce() ? 0 : 2600, "inout", startJitter);

    await swapPanel(() => {}, () => {}, { noEnter: true });
    const lines = C.unknownSignal;
    for (let i = 0; i < lines.length; i++) {
      await wait(i === 0 ? 900 : 1500);
      if (state.stage !== "unknown") return;
      const n = el("p", "u-line", lines[i]);
      panel.appendChild(n);
      enter([n], 0, 0);
      if (i === 1 || i === 3) staticBurst(350);
      if (i === 2) blink();
    }
    await wait(1200);
    if (state.stage !== "unknown") return;
    const code = el("p", "u-code", C.meta.broadcastDate);
    code.setAttribute("aria-label", `Częstotliwość ${C.meta.broadcastDate}`);
    panel.appendChild(code);
    enter([code], 0, 0);
    setEye(1);
    await wait(700);
    const b = button(C.ui.connect, "primary", connect);
    controls.appendChild(b);
    enter([b], 0, 0);
  }

  function staticBurst(ms) {
    audio.burst();
    if (reduce()) return;
    room.classList.add("is-static");
    setTimeout(() => room.classList.remove("is-static"), ms);
  }

  function startJitter() {
    if (reduce()) return;
    const base = state.freq;
    const t0 = performance.now();
    const step = (now) => {
      if (state.stage !== "unknown") return;
      const t = (now - t0) / 1000;
      state.freq = base + Math.sin(t * 9) * 0.06 + Math.sin(t * 23) * 0.04;
      renderNeedle();
      setEye(0.6 + 0.4 * Math.abs(Math.sin(t * 3.1)));
      state.jitterRaf = requestAnimationFrame(step);
    };
    state.jitterRaf = requestAnimationFrame(step);
  }

  async function connect() {
    controls.replaceChildren();
    staticBurst(900);
    await wait(380);
    audio.burst();
    await wait(700);
    cancelAnimationFrame(state.jitterRaf);
    audio.unknown(false);
    openLetter(false);
  }

  /* =========================================================
     ETAP 4 — OSTATNIA TRANSMISJA
     ========================================================= */
  let letterTimers = [];
  function openLetter(instant) {
    state.stage = "letter";
    save({ stage: "letter" });
    room.dataset.mood = "letter";
    setMood("sleep");
    setHead("");
    audio.quiet(0.6);
    if (state.soundOn) audio.musicBox();
    swapPanel(() => {}, () => {}, { noEnter: true });

    const L = C.letter;
    $("letterHeading").textContent = L.heading;
    const body = $("letterBody");
    body.replaceChildren();
    const parts = [el("p", "letter__greet", L.greeting)]
      .concat(L.paragraphs.map((t) => el("p", "letter__p", t)))
      .concat([el("p", "letter__closing", L.closing), el("p", "letter__sig", L.signature)]);
    parts.forEach((n) => { n.classList.add("reveal"); body.appendChild(n); });

    const actions = $("letterActions");
    actions.replaceChildren();
    const done = () => {
      letterTimers.forEach(clearTimeout);
      parts.forEach((n) => n.classList.add("is-in"));
      actions.replaceChildren();
      const b = button(C.ui.afterLetter, "primary", toFinale);
      actions.appendChild(b);
      enter([b], 0, 60);
      // po odsłonięciu na żywo pokazujemy przycisk; przy ponownym czytaniu list zaczyna się od góry
      if (!instant) setTimeout(() => b.scrollIntoView({ block: "nearest", behavior: reduce() ? "auto" : "smooth" }), 120);
      else letter.scrollTop = 0;
    };
    const skip = button(C.ui.skipReveal, "quiet", done);
    actions.appendChild(skip);

    letter.hidden = false;
    gift.hidden = true;
    setUiHidden(true);
    const sheet = $("letterSheet");
    letter.scrollTop = 0;
    if (!reduce()) {
      letter.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: EASE_OUT });
      sheet.animate([{ opacity: 0, transform: "translateY(28px)" }, { opacity: 1, transform: "none" }], { duration: 900, easing: EASE_OUT, delay: 150, fill: "backwards" });
    }
    sheet.focus({ preventScroll: true });

    if (instant) { done(); return; }
    let t = 900;
    parts.forEach((n, i) => {
      letterTimers.push(setTimeout(() => {
        n.classList.add("is-in");
        const r = n.getBoundingClientRect();
        if (r.bottom > innerHeight - 40) n.scrollIntoView({ block: "end", behavior: reduce() ? "auto" : "smooth" });
      }, t));
      t += i === 0 ? 1300 : n.classList.contains("letter__p") ? Math.min(4200, 1600 + n.textContent.length * 12) : 1400;
    });
    letterTimers.push(setTimeout(done, t + 400));
  }

  /* =========================================================
     ETAP 5 — NIESPODZIANKA
     ========================================================= */
  const ENV_FINAL = "translate(-122px, 314px) rotate(-8deg) scale(1.7)";
  const uiBox = $("ui");
  const setUiHidden = (h) => { if (h) uiBox.setAttribute("inert", ""); else uiBox.removeAttribute("inert"); };

  async function toFinale() {
    audio.click();
    state.stage = "finale";
    save({ stage: "finale" });
    if (!reduce()) await letter.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: EASE_OUT }).finished;
    letter.hidden = true;
    setUiHidden(false);
    room.dataset.mood = "finale";
    setMood("awake");
    setHead("rotate(-3deg)");

    // Mimi wysuwa kopertę spod łapek
    envelope.classList.add("is-out");
    const paws = mimi.querySelector(".mimi__paws");
    if (reduce()) {
      envelope.style.opacity = 1;
      envelope.style.transform = ENV_FINAL;
    } else {
      paws.animate([{ transform: "none" }, { transform: "translate(-6px, 2px)" }, { transform: "none" }], { duration: 700, easing: "ease-in-out", delay: 300 });
      const a = envelope.animate(
        [
          { opacity: 0, transform: "translate(0px, -4px) rotate(0deg)", easing: "ease-out" },
          { opacity: 1, transform: "translate(0px, 14px) rotate(0deg)", offset: 0.3, easing: "cubic-bezier(.5,0,.9,.6)" },
          { opacity: 1, transform: "translate(-112px, 318px) rotate(-11deg) scale(1.7)", offset: 0.78, easing: "ease-out" },
          { opacity: 1, transform: "translate(-120px, 310px) rotate(-7deg) scale(1.7)", offset: 0.88, easing: "ease-in-out" },
          { opacity: 1, transform: ENV_FINAL },
        ],
        { duration: 1500, delay: 350, fill: "forwards" }
      );
      a.finished.then(() => { try { a.commitStyles(); a.cancel(); } catch (e) {} });
    }
    audio.bell(1046.5, 0.9, 0.1, 1.5);

    await swapPanel((p) => {
      p.appendChild(el("p", "f-line", C.finale.catLine));
    }, (c) => {
      c.appendChild(button(C.ui.openEnvelope, "primary", openGift));
    });
  }
  envelope.addEventListener("click", () => { if (state.stage === "finale" && gift.hidden) openGift(); });

  async function openGift(instant) {
    if (instant !== true) audio.click();
    setUiHidden(true);
    const T = C.finale.ticket;
    $("ticketTitle").textContent = T.title;
    $("ticketDate").textContent = T.date;
    $("ticketDetails").textContent = T.details;
    $("ticketWho").textContent = T.who;
    $("ticketStub").textContent = T.stub;
    const closing = $("giftClosing");
    closing.replaceChildren();
    const closingEls = C.finale.closingLines.map((line) => el("p", "enter", line));
    const again = el("div", "gift__again");
    again.append(button(C.ui.rereadLetter, "quiet", () => { gift.hidden = true; openLetter(true); }), button(C.ui.restart, "quiet", restart));
    closingEls.push(again);
    closingEls.forEach((n) => { n.classList.add("enter"); n.setAttribute("inert", ""); closing.appendChild(n); });
    gift.classList.remove("is-open", "flap-open");

    const env = $("giftEnvelope");
    const wrap = $("ticketWrap");
    const flap = env.querySelector(".gift__env-flap");
    const shell = [env.querySelector(".gift__env-back"), env.querySelector(".gift__env-front"), flap];
    gift.hidden = false;
    env.removeAttribute("aria-hidden");

    const SHELL_DOWN = "translateY(72px)";
    const finalState = () => {
      gift.classList.add("is-open");
      shell.forEach((s) => { s.getAnimations().forEach((a) => a.cancel()); s.style.transform = SHELL_DOWN + (s === flap ? " rotateX(180deg)" : ""); s.style.opacity = s === flap ? 0 : 1; });
      wrap.getAnimations().forEach((a) => a.cancel());
      wrap.style.transform = "translateY(-6%)";
    };
    shell.forEach((s) => { s.style.transform = ""; s.style.opacity = ""; });
    wrap.style.transform = "";
    wrap.style.opacity = reduce() || instant === true ? "" : "0"; // zamknięta koperta niczego nie pokazuje

    if (reduce() || instant === true) {
      finalState();
    } else {
      gift.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: EASE_OUT });
      await env.animate([{ opacity: 0, transform: "translateY(26px) scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 700, easing: EASE_OUT }).finished;
      await wait(250);
      // 1. klapka się otwiera; w połowie obrotu chowa się za tylną ścianką
      const fl = flap.animate([{ transform: "rotateX(0deg)" }, { transform: "rotateX(180deg)" }], { duration: 700, easing: EASE_IN_OUT, fill: "forwards" });
      setTimeout(() => {
        gift.classList.add("flap-open");
        // bilet staje się widoczny dopiero, gdy klapka odsłoni wnętrze koperty
        wrap.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: EASE_OUT, fill: "forwards" }).finished.then((a) => { wrap.style.opacity = ""; });
      }, 350);
      await fl.finished;
      audio.bell(1318.5, 0, 0.08, 1.4);
      // 2. bilet wysuwa się w górę, cały czas ZA przednią ścianką,
      //    a koperta zjeżdża w dół: razem bilet wychodzi w całości ponad krawędź
      const OUT_UP = "translateY(-58%) scale(.94)", SHELL_OUT = "translateY(52%)";
      const shellOut = shell.map((s) => s.animate(
        [{ transform: "translateY(0)" + (s === flap ? " rotateX(180deg)" : "") }, { transform: SHELL_OUT + (s === flap ? " rotateX(180deg)" : "") }],
        { duration: 900, easing: EASE_IN_OUT, fill: "forwards" }));
      await wrap.animate([{ transform: "translateY(6%) scale(.94)" }, { transform: OUT_UP }], { duration: 900, easing: EASE_IN_OUT, fill: "forwards" }).finished;
      shellOut.forEach((a) => a.commitStyles?.());
      // 3. dopiero teraz bilet jest nad kopertą: przechodzi na wierzch i opada przed nią
      gift.classList.add("is-open");
      shell.forEach((s) => s.animate(
        [{ opacity: 1, transform: SHELL_OUT + (s === flap ? " rotateX(180deg)" : "") }, { opacity: s === flap ? 0 : 1, transform: SHELL_DOWN + (s === flap ? " rotateX(180deg)" : "") }],
        { duration: 800, easing: EASE_IN_OUT, fill: "forwards" }));
      await wrap.animate([{ transform: OUT_UP }, { transform: "translateY(-6%)" }], { duration: 800, easing: EASE_IN_OUT, fill: "forwards" }).finished;
      finalState();
    }

    await wait(reduce() || instant === true ? 0 : 700);
    // miejsce na zakończenie jest zarezerwowane od początku — bilet nie skacze
    const reveal = (n) => { n.removeAttribute("inert"); n.classList.add("is-in"); };
    for (const n of closingEls) {
      reveal(n);
      if (instant !== true) await wait(reduce() ? 300 : 1500);
    }
  }

  function restart() {
    audio.stopMusicBox();
    try { sessionStorage.removeItem(STORE); } catch (e) {}
    save({ stage: null, found: [] });
    location.reload();
  }

  /* =========================================================
     DŹWIĘK
     ========================================================= */
  /* Kolędy od pierwszej chwili. Przeglądarki nie pozwalają grać, zanim osoba
     dotknie strony, więc próbujemy od razu, a jeśli się nie da, muzyka rusza
     przy pierwszym dotknięciu w dowolnym miejscu. */
  function startCarols() {
    if (!state.soundOn || !audio.ready || audio.musicPlaying) return;
    if (state.stage === "unknown" || state.stage === "letter" || state.stage === "finale") return;
    audio.setMusicLevel(state.stage === "intro" ? 1 : 0.55, 0.01);
    audio.music(["jingle", "wish", "silent"]);
  }
  let unlockedViaButton = 0;
  let unlockGestureAt = -1e9; // dotknięcie, które dopiero włączyło muzykę, nie przewija otwarcia
  function audioRunning() { return audio.ctx && audio.ctx.state === "running"; }
  function renderWaiting() {
    const waiting = state.soundOn && !audioRunning();
    soundBtn.classList.toggle("is-waiting", waiting);
    if (waiting) soundLabel.textContent = C.ui.tapForMusic;
    else renderSound();
  }
  function initAutoMusic() {
    if (!state.soundOn) return;
    try { audio.init(); } catch (e) { return; }
    if (!audio.ready) return;
    audio.ctx.addEventListener("statechange", () => { if (audioRunning()) startCarols(); renderWaiting(); });
    audio.resume();
    if (audioRunning()) startCarols();
    renderWaiting();
    const unlock = (e) => {
      if (!state.soundOn) return;
      if (!audioRunning()) {
        unlockGestureAt = performance.now();
        if (soundBtn.contains(e.target)) unlockedViaButton = unlockGestureAt;
      }
      audio.ctx.resume().then(() => { startCarols(); renderWaiting(); }).catch(() => {});
      if (audioRunning()) ["pointerup", "touchend", "keydown", "click"].forEach((t) => document.removeEventListener(t, unlock, true));
    };
    ["pointerup", "touchend", "keydown", "click"].forEach((t) => document.addEventListener(t, unlock, true));
  }

  function renderSound() {
    soundBtn.setAttribute("aria-pressed", String(state.soundOn));
    soundLabel.textContent = state.soundOn ? C.ui.soundOn : C.ui.soundOff;
    soundBtn.classList.remove("is-waiting");
    soundBtn.setAttribute("aria-label", state.soundOn ? C.ui.soundOn : C.ui.soundOff);
  }
  soundBtn.addEventListener("click", () => {
    // dotknięcie podpowiedzi „Dotknij, aby włączyć muzykę” włącza muzykę, a nie ją wycisza
    if (performance.now() - unlockedViaButton < 1500) { unlockedViaButton = 0; return; }
    state.soundOn = !state.soundOn;
    save();
    renderSound();
    if (state.soundOn) {
      audio.init(); audio.resume(); audio.setMuted(false);
      if (state.stage === "intro") startCarols();
      else if (state.stage === "tuning") { startCarols(); onFreqChange(); }
      else if (state.stage === "station") { startCarols(); audio.station(); }
      else if (state.stage === "unknown") audio.unknown(true);
      else if (state.stage === "letter" || state.stage === "finale") audio.musicBox();
    } else {
      audio.setMuted(!state.soundOn);
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (!audio.ctx) return;
    // przy zamykaniu karty Promise jest odrzucany — to oczekiwane
    if (document.hidden) audio.ctx.suspend().catch(() => {});
    else if (state.soundOn) audio.ctx.resume().catch(() => {});
  });

  /* =========================================================
     ATMOSFERA: ŚNIEG, LAMPKI, PARALAKSA
     ========================================================= */
  function initSnow() {
    const canvas = $("snow");
    const ctx = canvas.getContext("2d");
    let w = 0, h = 0, flakes = [], raf = 0, last = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    function resize() {
      const r = canvas.getBoundingClientRect();
      w = Math.max(1, r.width); h = Math.max(1, r.height);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.max(24, Math.min(160, Math.round((w * h) / 900)));
      flakes = Array.from({ length: n }, () => spawn(true));
      if (reduce()) draw(0);
    }
    function spawn(anywhere) {
      const z = Math.random();
      return {
        x: Math.random() * w,
        y: anywhere ? Math.random() * h : -6,
        r: 0.6 + z * 1.9,
        vy: 8 + z * 22,
        sway: 4 + Math.random() * 10,
        ph: Math.random() * Math.PI * 2,
        a: 0.35 + z * 0.6,
      };
    }
    function draw(dt) {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#fff";
      for (const f of flakes) {
        if (dt) {
          f.y += f.vy * dt;
          f.ph += dt * 0.9;
          if (f.y > h + 4) Object.assign(f, spawn(false));
        }
        ctx.globalAlpha = f.a;
        ctx.beginPath();
        ctx.arc(f.x + Math.sin(f.ph) * f.sway, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    // Śnieg zmienia się w każdej klatce, a przeglądarka musi wtedy przeliczyć papierowe warstwy nad nim.
    // Wolno opadające płatki wyglądają tak samo przy ~30 kl./s; na słabym sprzęcie schodzimy do ~15.
    let step = 1000 / 30, slow = 0, prev = 0;
    function loop(now) {
      raf = requestAnimationFrame(loop);
      if (prev) {
        const gap = now - prev;
        slow = gap > 45 ? slow + 1 : Math.max(0, slow - 1);
        // słaby sprzęt: śnieg rzadziej, a samo dekoracyjne mruganie lampek i gwiazd staje
        if (slow > 40 && !room.classList.contains("lowfps")) { step = 1000 / 15; room.classList.add("lowfps"); }
      }
      prev = now;
      if (last && now - last < step - 4) return;
      const dt = Math.min(0.1, (now - (last || now)) / 1000);
      last = now;
      draw(dt);
    }
    function run() {
      cancelAnimationFrame(raf);
      last = 0; prev = 0;
      if (reduce() || document.hidden) { draw(0); return; }
      raf = requestAnimationFrame(loop);
    }
    new ResizeObserver(resize).observe(canvas);
    resize();
    run();
    document.addEventListener("visibilitychange", run);
    mqReduce.addEventListener("change", run);
  }

  /* Ściana to jeden arkusz papieru z wyciętym łukiem okna.
     Cień krawędzi wycięcia pada na świat za oknem: stąd głębia dioramy. */
  function drawWall() {
    const svg = $("wall"), win = $("window");
    const pad = 28;
    const W = room.clientWidth + pad * 2, H = room.clientHeight + pad * 2;
    const k = win.offsetWidth / 380;
    const ox = win.offsetLeft + pad, oy = win.offsetTop + pad;
    const X = (v) => (ox + v * k).toFixed(1), Y = (v) => (oy + v * k).toFixed(1);
    const r = (118 * k).toFixed(1);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const hole = `M${X(72)} ${Y(362)} V${Y(160)} A${r} ${r} 0 0 1 ${X(308)} ${Y(160)} V${Y(362)}Z`;
    const wall = `M0 0 H${W} V${H} H0Z ${hole}`;
    const hx0 = ox + 72 * k, hx1 = ox + 308 * k, hy0 = oy + 42 * k, hy1 = oy + 362 * k;
    svg.innerHTML = `
      <defs>
        <pattern id="wallpaper" width="56" height="64" patternUnits="userSpaceOnUse">
          <rect width="56" height="64" fill="#ecc3c8"/>
          <rect x="46" width="2" height="64" fill="#e2b0b8"/><rect x="52" width="2" height="64" fill="#e2b0b8"/>
          <path d="M22 26 c-3 -4 -8 -1 -5 3 l5 5 l5 -5 c3 -4 -2 -7 -5 -3z" fill="#f4d6da"/>
        </pattern>
        <filter id="wallShadow" filterUnits="userSpaceOnUse" x="${(hx0 - 30).toFixed(1)}" y="${(hy0 - 30).toFixed(1)}" width="${(hx1 - hx0 + 60).toFixed(1)}" height="${(hy1 - hy0 + 60).toFixed(1)}" color-interpolation-filters="sRGB">
          <feGaussianBlur stdDeviation="6"/>
        </filter>
        <clipPath id="wallHole"><path d="${hole}"/></clipPath>
      </defs>
      <path fill-rule="evenodd" fill="url(#wallpaper)" d="${wall}"/>
      <!-- cień ściany widać tylko w otworze okna: liczony wyłącznie tam, a nie na całym ekranie -->
      <g clip-path="url(#wallHole)">
        <path fill-rule="evenodd" fill="#2a0f20" fill-opacity=".55" filter="url(#wallShadow)" transform="translate(0 5)" d="${wall}"/>
      </g>`;
  }

  /* Gwiazdy jak dziurki przekłute szpilką w czarnym kartonie */
  function drawStars() {
    const svg = $("stars");
    const r = svg.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    svg.setAttribute("viewBox", `0 0 ${w.toFixed(0)} ${h.toFixed(0)}`);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    let html = "";
    const n = Math.round((w * h) / 1400);
    for (let i = 0; i < n; i++) {
      const x = rnd() * w, y = rnd() * h * 0.62, s = 0.6 + rnd() * 1.4;
      html += `<circle class="star${i % 4 === 0 ? " tw" : ""}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${s.toFixed(2)}" style="animation-delay:${(-rnd() * 3.8).toFixed(2)}s"/>`;
    }
    // papierowy księżyc
    const mx = w * 0.7, my = h * 0.2, mr = Math.min(w, h) * 0.075;
    html += `<g filter="url(#ps)"><circle cx="${mx}" cy="${my}" r="${mr}" fill="#fbecc9"/><circle cx="${mx + mr * 0.45}" cy="${my - mr * 0.2}" r="${mr * 0.86}" fill="#3a2850"/></g>`;
    svg.innerHTML = html;
  }

  function drawGarland() {
    const svg = $("garland");
    const w = Math.max(320, room.clientWidth);
    const h = svg.getBoundingClientRect().height || 100;
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    svg.replaceChildren();
    const layer = svgEl("g", { filter: "url(#ps)" });
    const portrait = w < h * 6 && room.clientWidth < room.clientHeight;
    const anchors = portrait ? [-10, w * 0.5, w + 10] : [-10, w * 0.34, w * 0.68, w + 10];
    const colors = ["#ffd27a", "#f6a9bb", "#fff0d6", "#ffd27a", "#f6a9bb"];
    const top = 4;
    let bulbIndex = 0;
    const gap = portrait ? 30 : 48;
    for (let i = 0; i < anchors.length - 1; i++) {
      const x0 = anchors[i], x1 = anchors[i + 1];
      const sag = h * (i % 2 ? 0.5 : 0.62);
      const cx = (x0 + x1) / 2, cy = 2 * sag - top;
      layer.appendChild(svgEl("path", { d: `M${x0} ${top} Q${cx} ${cy} ${x1} ${top}`, class: "gwire" }));
      const n = Math.max(3, Math.round((x1 - x0) / gap));
      for (let k = 1; k < n; k++) {
        const t = k / n;
        const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
        const y = (1 - t) * (1 - t) * top + 2 * (1 - t) * t * cy + t * t * top;
        const dx = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx);
        const dy = 2 * (1 - t) * (cy - top) + 2 * t * (top - cy);
        const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
        const col = colors[bulbIndex % colors.length];
        const g = svgEl("g", { class: "gbulb" + (bulbIndex % 3 === 0 ? " tw" : ""), transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(ang).toFixed(1)})` });
        g.appendChild(svgEl("circle", { class: "ghalo", cx: 0, cy: 9, r: 11, fill: col }));
        g.appendChild(svgEl("rect", { x: -2.6, y: 0, width: 5.2, height: 5, rx: 1, fill: "#5a3a2c" }));
        g.appendChild(svgEl("ellipse", { cx: 0, cy: 10, rx: 4, ry: 6, fill: col }));
        if (bulbIndex % 3 === 0) g.style.animationDelay = `${(-Math.random() * 4.8).toFixed(2)}s`;
        layer.appendChild(g);
        bulbIndex++;
      }
    }
    svg.appendChild(layer);
  }

  function initParallax() {
    const layers = [...document.querySelectorAll(".layer")].map((n) => ({ n, d: parseFloat(n.dataset.depth) || 0 }));
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
    function frame() {
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      // bliższe warstwy przesuwają się bardziej: tak działa głębia pudełka-dioramy
      layers.forEach(({ n, d }) => { n.style.transform = `translate3d(${(-cx * d * 26).toFixed(2)}px, ${(-cy * d * 14).toFixed(2)}px, 0)`; });
      // źrenice Mimi podążają za kursorem
      pupils.style.transform = `translate(${(cx * 5).toFixed(2)}px, ${(cy * 3).toFixed(2)}px)`;
      if (Math.abs(tx - cx) > 0.001 || Math.abs(ty - cy) > 0.001) raf = requestAnimationFrame(frame);
      else raf = 0;
    }
    window.addEventListener("pointermove", (e) => {
      // podczas przeciągania wskazówki scena stoi w miejscu, inaczej radio „ucieka” spod kursora
      if (!mqFine.matches || reduce() || e.pointerType !== "mouse" || e.buttons) return;
      tx = e.clientX / innerWidth - 0.5;
      ty = e.clientY / innerHeight - 0.5;
      if (!raf) raf = requestAnimationFrame(frame);
    }, { passive: true });
    // wciśnięcie zatrzymuje scenę dokładnie tam, gdzie jest
    window.addEventListener("pointerdown", () => { tx = cx; ty = cy; }, { passive: true });
    // telefon: delikatne przechylenie (Android; iOS wymaga zgody, której nie wymuszamy)
    let base = null;
    window.addEventListener("deviceorientation", (e) => {
      if (reduce() || e.gamma == null || mqFine.matches) return;
      if (!base) base = { g: e.gamma, b: e.beta };
      tx = Math.max(-0.5, Math.min(0.5, (e.gamma - base.g) / 40));
      ty = Math.max(-0.5, Math.min(0.5, (e.beta - base.b) / 50));
      if (!raf) raf = requestAnimationFrame(frame);
    });
  }

  /* =========================================================
     MIMI NA ŻYWO: głaskanie, mruganie, podglądanie
     ========================================================= */
  function blink(slow) {
    if (reduce()) return;
    const m = mimi.dataset.mood;
    if (m !== "awake" && m !== "alert") return;
    eyesOpen.animate(
      slow
        ? [{ transform: "scaleY(1)" }, { transform: "scaleY(.08)", offset: .3 }, { transform: "scaleY(.08)", offset: .65 }, { transform: "scaleY(1)" }]
        : [{ transform: "scaleY(1)" }, { transform: "scaleY(.1)", offset: .45 }, { transform: "scaleY(1)" }],
      { duration: slow ? 1100 : 170, easing: "ease-in-out" });
  }
  function popHeart() {
    if (reduce()) return;
    const g = svgEl("g", { class: "mimi__heart", filter: "url(#ps)" });
    g.appendChild(svgEl("path", { d: "M0 12 C -28 -12 -20 -36 0 -20 C 20 -36 28 -12 0 12Z", fill: "#c2395a", stroke: "#fbf0e4", "stroke-width": 4, "stroke-linejoin": "round" }));
    const x = 196 + Math.random() * 30;
    g.setAttribute("transform", `translate(${x} -112)`);
    mimi.appendChild(g);
    g.animate([
      { transform: `translate(${x}px, -100px) scale(.5) rotate(-8deg)`, opacity: 0 },
      { transform: `translate(${x - 6}px, -130px) scale(1.1) rotate(4deg)`, opacity: 1, offset: .2 },
      { transform: `translate(${x + 4}px, -170px) scale(1) rotate(-4deg)`, opacity: 1, offset: .6 },
      { transform: `translate(${x + 12}px, -205px) scale(.9) rotate(6deg)`, opacity: 0 },
    ], { duration: 1900, easing: "ease-out" }).finished.then(() => g.remove());
  }
  let petBusy = false;
  function petMimi(e) {
    if (e && e.target.closest && e.target.closest("#envelope")) return; // koperta ma własne kliknięcie
    if (petBusy) return;
    petBusy = true;
    setTimeout(() => { petBusy = false; }, 1300);
    const prev = mimi.dataset.mood;
    const asleep = prev === "sleep" || prev === "ears" || prev === "peek";
    if (state.soundOn) { audio.init(); audio.resume(); }
    if (asleep) {
      // obudzona: uszy w górę, ogon, miau, mrugnięcie, a potem znowu drzemka
      setMood("awake");
      twitchEar();
      flickTail();
      audio.meow();
      setTimeout(() => blink(false), 650);
      setTimeout(() => { if (mimi.dataset.mood === "awake") setMood(prev); }, 2800);
    } else {
      // już nie śpi: powolne kocie mrugnięcie, mruczenie i serduszko
      blink(true);
      audio.purr();
      popHeart();
      setTimeout(popHeart, 380);
    }
  }
  function initMimiLife() {
    mimi.setAttribute("tabindex", "0");
    mimi.setAttribute("role", "button");
    mimi.setAttribute("aria-label", "Pogłaszcz Mimi");
    mimi.addEventListener("click", petMimi);
    mimi.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); petMimi(e); } });
    // kursor nad śpiącą Mimi: uchyla jedno oko
    mimi.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse" && mimi.dataset.mood === "sleep") setMood("peek"); });
    mimi.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse" && mimi.dataset.mood === "peek" && state.stage !== "tuning") setMood("sleep"); });
    // samo mruganie co kilka sekund, gdy ma otwarte oczy
    (function idle() { setTimeout(() => { if (!document.hidden) blink(false); idle(); }, 2600 + Math.random() * 3800); })();
    // na telefonie patrzy tam, gdzie dotkniesz
    window.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" || reduce()) return;
      const dx = Math.max(-1, Math.min(1, (e.clientX / innerWidth - 0.5) * 2));
      const dy = Math.max(-1, Math.min(1, (e.clientY / innerHeight - 0.5) * 2));
      pupils.style.transform = `translate(${(dx * 3).toFixed(1)}px, ${(dy * 2).toFixed(1)}px)`;
    }, { passive: true });
  }

  /* =========================================================
     START
     ========================================================= */
  function boot() {
    buildScale();
    buildPresets();
    renderNeedle();
    setEye(0);
    renderSound();
    drawGarland();
    drawWall();
    drawStars();
    initSnow();
    new ResizeObserver(() => { drawWall(); drawStars(); }).observe($("window"));
    initParallax();
    initMimiLife();
    // polskie znaki w kroju szeryfowym są potrzebne dopiero na stacjach: plik dociągamy w tle,
    // bez preloadu, który Firefox zgłasza jako nieużyty na pierwszym ekranie
    if (document.fonts && document.fonts.load) setTimeout(() => document.fonts.load('400 1em "Brygada 1918"', "ąęłśżźćń").catch(() => {}), 1200);
    // scena nigdy nie może się przewinąć (np. przy fokusie elementu SVG)
    room.addEventListener("scroll", () => { if (room.scrollTop || room.scrollLeft) room.scrollTo(0, 0); });
    let rt = 0;
    window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { drawGarland(); drawWall(); drawStars(); }, 120); });
    initAutoMusic();
    renderIntro();
  }

  if (document.fonts && document.fonts.ready) document.fonts.ready.then(boot);
  else boot();
})();
