// Desktop behavior: icons, windows, the Screen Saver tab, downloads and the
// full-screen preview.
(function () {
  const C = window.RS_CONFIG || {};
  const I = window.RS_ICONS;
  const savers = RS.savers;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const coarse = matchMedia("(pointer: coarse)").matches;
  const store = {
    get(k, d) { try { const v = localStorage.getItem("rs." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("rs." + k, JSON.stringify(v)); } catch (e) {} },
  };
  const bundleOf = (s) => s.file.replace(/\.zip$/, ".saver");
  const urlOf = (file) => (C.downloadBase ? C.downloadBase.replace(/\/?$/, "/") + encodeURIComponent(file) : "");

  // Visit and download counts (GoatCounter, no cookies). Off while the code is empty.
  if (C.goatcounter) {
    const gc = document.createElement("script");
    gc.async = true;
    gc.src = "https://gc.zgo.at/count.js";
    gc.dataset.goatcounter = `https://${encodeURIComponent(C.goatcounter)}.goatcounter.com/count`;
    document.head.appendChild(gc);
  }
  const track = (path, title) => {
    try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path, title, event: true }); } catch (e) {}
  };

  // Hide the "Open Anyway" help once builds are notarized.
  if (!C.unsigned) $$("[data-unsigned]").forEach((el) => el.remove());
  // No donation link: hide every mention of the Tip Jar.
  if (!C.donateUrl) $$("[data-tip]").forEach((el) => el.remove());
  if (C.sourceUrl) {
    for (const id of ["about-source", "readme-source"]) {
      $("#" + id).hidden = false;
      const a = $("#" + id + "-link"); a.href = C.sourceUrl; a.textContent = C.sourceUrl.replace(/^https?:\/\//, "");
    }
  }

  // ---------- static icons ----------
  $("#start-icon").innerHTML = I.start;
  $("#tray-icon").innerHTML = I.speaker;
  $("#mac-icon").innerHTML = I.box;
  $("#about-icon").innerHTML = I.display;
  $("#tip-icon").innerHTML = I.tipjar;
  $$(".win").forEach((w) => {
    const tb = $(".titlebar", w);
    tb.insertAdjacentHTML("afterbegin", I[w.dataset.icon] || "");
  });

  // ---------- windows ----------
  let z = 10;
  const tasks = $("#tasks");
  function focusWin(w) {
    $$(".win").forEach((o) => o.classList.toggle("active", o === w));
    if (!w.classList.contains("dialog")) w.style.zIndex = ++z;
    else w.style.zIndex = 500 + ++z;
    renderTasks();
  }
  function openWin(w) {
    w.hidden = false;
    focusWin(w);
    if (w.id === "props") syncPreview();
  }
  function closeWin(w) {
    w.hidden = true;
    w.classList.remove("active");
    const next = $$(".win").filter((o) => !o.hidden).sort((a, b) => (+b.style.zIndex || 0) - (+a.style.zIndex || 0))[0];
    if (next) focusWin(next); else renderTasks();
    if (w.id === "props") syncPreview();
  }
  function renderTasks() {
    tasks.innerHTML = "";
    $$(".win").filter((w) => !w.hidden).forEach((w) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn task" + (w.classList.contains("active") ? " pressed" : "");
      b.innerHTML = (I[w.dataset.icon] || "") + `<span>${w.dataset.task}</span>`;
      b.onclick = () => focusWin(w);
      tasks.appendChild(b);
    });
  }
  $$(".win").forEach((w) => {
    w.addEventListener("pointerdown", () => { if (!w.classList.contains("active")) focusWin(w); });
    $$("[data-close]", w).forEach((b) => b.addEventListener("click", () => closeWin(w)));
    // drag by the title bar (desktop layout only)
    const tb = $(".titlebar", w);
    tb.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button") || matchMedia("(max-width: 720px), (max-height: 520px)").matches) return;
      const r = w.getBoundingClientRect();
      const ox = e.clientX - r.left, oy = e.clientY - r.top;
      w.style.transform = "none"; w.style.left = r.left + "px"; w.style.top = r.top + "px";
      tb.setPointerCapture(e.pointerId);
      const move = (ev) => {
        const maxX = innerWidth - 40, maxY = innerHeight - 50;
        w.style.left = Math.min(maxX, Math.max(40 - r.width, ev.clientX - ox)) + "px";
        w.style.top = Math.min(maxY, Math.max(0, ev.clientY - oy)) + "px";
      };
      const up = () => { tb.removeEventListener("pointermove", move); tb.removeEventListener("pointerup", up); };
      tb.addEventListener("pointermove", move);
      tb.addEventListener("pointerup", up);
    });
  });
  $$("[data-open-readme]").forEach((b) => b.addEventListener("click", () => openWin($("#readme"))));
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !$("#fullsaver").hidden) return;
    if (!$("#startmenu").hidden) return toggleStart(false);
    const top = $$(".dialog").find((d) => !d.hidden);
    if (top) closeWin(top);
  });

  // ---------- desktop icons ----------
  const iconList = [
    { label: "Display Properties", icon: I.display, open: () => { selectTab("t-ss"); openWin($("#props")); } },
    { label: "Read Me", icon: I.readme, open: () => openWin($("#readme")) },
    { label: "All 7 Savers", icon: I.box, open: () => openDownload(null) },
    ...(C.donateUrl ? [{ label: "Tip Jar", icon: I.tipjar, open: () => openTip() }] : []),
    ...savers.map((s) => ({ label: s.name, icon: I[s.id], open: () => openDownload(s) })),
  ];
  const iconsEl = $("#icons");
  iconList.forEach((it) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "icon";
    b.innerHTML = it.icon + `<span>${it.label}</span>`;
    b.title = coarse ? "" : "Double-click to open";
    b.addEventListener("click", () => {
      $$(".icon").forEach((o) => o.classList.toggle("sel", o === b));
      if (coarse) it.open();
    });
    b.addEventListener("dblclick", () => it.open());
    b.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); it.open(); } });
    iconsEl.appendChild(b);
  });
  $("#desktop").addEventListener("pointerdown", (e) => {
    if (!e.target.closest(".icon")) $$(".icon").forEach((o) => o.classList.remove("sel"));
  });

  // ---------- tabs ----------
  function selectTab(id) {
    $$(".tab").forEach((t) => {
      const on = t.id === id;
      t.setAttribute("aria-selected", on);
      t.tabIndex = on ? 0 : -1;
      $("#" + t.getAttribute("aria-controls")).hidden = !on;
    });
    syncPreview();
  }
  $$(".tab").forEach((t, i, all) => {
    t.addEventListener("click", () => selectTab(t.id));
    t.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!d) return;
      const n = all[(i + d + all.length) % all.length]; selectTab(n.id); n.focus();
    });
  });

  // ---------- background colors ----------
  const COLORS = [["Teal", "#008080"], ["Midnight", "#000040"], ["Black", "#000000"], ["Plum", "#5a2a5a"], ["Pine", "#1f4f2f"], ["Slate", "#3a6ea5"], ["Rust", "#7a3a1a"], ["Storm", "#585868"]];
  let desk = store.get("desk", "#008080");
  const sw = $("#swatches");
  const paintDesk = () => {
    document.documentElement.style.setProperty("--desk", desk);
    $$(".swatch", sw).forEach((b) => b.setAttribute("aria-pressed", b.dataset.c === desk));
  };
  COLORS.forEach(([n, c]) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "swatch"; b.dataset.c = c;
    b.innerHTML = `<i style="background:${c}"></i>${n}`;
    b.onclick = () => { desk = c; store.set("desk", c); paintDesk(); };
    sw.appendChild(b);
  });
  paintDesk();

  // ---------- screen saver tab ----------
  const sel = $("#ss-select");
  savers.forEach((s) => sel.add(new Option(s.name, s.id)));
  const startId = store.get("saver", "flowerbox");
  sel.value = savers.some((s) => s.id === startId) ? startId : savers[0].id;
  const current = () => savers.find((s) => s.id === sel.value);
  let mini = null, miniId = null;
  function syncPreview() {
    const want = !$("#props").hidden && !$("#tab-ss").hidden && $("#fullsaver").hidden && !document.hidden;
    if (want && miniId !== sel.value) {
      if (mini) mini.stop();
      mini = RS.run(current(), $("#mini"), { preview: true });
      miniId = sel.value;
    } else if (!want && mini) {
      mini.stop(); mini = null; miniId = null;
    }
    $("#dl-one").textContent = "Download";
  }
  sel.addEventListener("change", () => { store.set("saver", sel.value); syncPreview(); });
  document.addEventListener("visibilitychange", syncPreview);
  $("#ss-preview").addEventListener("click", () => startFull(current()));
  $("#ss-settings").addEventListener("click", () => {
    const s = current();
    $("#setup-title").textContent = s.name + " Setup";
    $("#setup-name").textContent = s.name;
    $("#setup-blurb").textContent = s.blurb;
    $("#setup-icon").innerHTML = I[s.id];
    openWin($("#setup"));
  });
  $("#dl-one").addEventListener("click", () => openDownload(current()));
  $("#dl-all").addEventListener("click", () => openDownload(null));
  $("#ok").addEventListener("click", () => { applyIdle(); closeWin($("#props")); });
  $("#apply").addEventListener("click", () => { applyIdle(); $("#apply").disabled = true; });

  // ---------- idle start ----------
  const idleOn = $("#idle-on"), idleMin = $("#idle-min");
  idleOn.checked = store.get("idleOn", false);
  idleMin.value = store.get("idleMin", 1);
  [idleOn, idleMin].forEach((el) => el.addEventListener("input", () => { $("#apply").disabled = false; }));
  let idleTimer = 0;
  function applyIdle() {
    const m = Math.min(60, Math.max(1, parseInt(idleMin.value, 10) || 1));
    idleMin.value = m;
    store.set("idleOn", idleOn.checked); store.set("idleMin", m);
    armIdle();
  }
  function armIdle() {
    clearTimeout(idleTimer);
    if (!idleOn.checked || !$("#fullsaver").hidden) return;
    idleTimer = setTimeout(() => startFull(current(), true), (parseInt(idleMin.value, 10) || 1) * 60000);
  }
  ["pointermove", "pointerdown", "keydown", "wheel", "touchstart"].forEach((ev) =>
    addEventListener(ev, () => { if ($("#fullsaver").hidden) armIdle(); }, { passive: true }));
  armIdle();

  // ---------- full-screen saver ----------
  const full = $("#fullsaver"), hint = $("#full-hint");
  let fullRun = null, fullStart = 0, startXY = null;
  function startFull(s, fromIdle) {
    if (fullRun) return;
    if (!fromIdle) track("preview/" + s.id, "Preview " + s.name);
    full.hidden = false;
    syncPreview();
    toggleStart(false);
    fullRun = RS.run(s, full, {});
    full.appendChild(hint);
    fullStart = performance.now(); startXY = null;
    hint.style.opacity = fromIdle ? 0 : 1;
    setTimeout(() => { hint.style.opacity = 0; }, 2200);
    if (!fromIdle && full.requestFullscreen) full.requestFullscreen().catch(() => {});
  }
  function endFull() {
    if (!fullRun) return;
    fullRun.stop(); fullRun = null;
    full.hidden = true;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    syncPreview();
    armIdle();
  }
  const settle = () => performance.now() - fullStart > 700;
  full.addEventListener("pointermove", (e) => {
    if (!settle()) return;
    if (!startXY) { startXY = [e.clientX, e.clientY]; return; }
    if (Math.hypot(e.clientX - startXY[0], e.clientY - startXY[1]) > 12) endFull();
  });
  full.addEventListener("pointerdown", () => { if (settle()) endFull(); });
  addEventListener("keydown", (e) => { if (fullRun && settle()) { e.preventDefault(); endFull(); } });
  document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && fullRun && settle()) endFull(); });

  // ---------- download dialog ----------
  let dlSaver = null;
  function openDownload(s) {
    dlSaver = s;
    const file = s ? s.file : C.allInOne || "Retro-Savers.dmg";
    const what = s ? bundleOf(s) : "All 7 screen savers";
    $("#dl-icon").innerHTML = s ? I[s.id] : I.box;
    $("#dl-file").textContent = s ? `${s.name} (${file})` : `${what} (${file})`;
    $("#dl-blurb").textContent = s ? s.blurb : "3D Maze, 3D Pipes, 3D Flying Objects, Flowerbox, Mystify, Starfield and Aurora in one disk image.";
    const steps = s
      ? [`Find ${file} in your Downloads folder and double-click it to unzip it. (Some browsers unzip it for you.)`, `Double-click ${bundleOf(s)} and click Install.`, `Choose ${s.name} in System Settings > Screen Saver.`]
      : [`Find ${file} in your Downloads folder and double-click it to open it.`, "Double-click each saver you want and click Install.", "Choose one in System Settings > Screen Saver."];
    $("#dl-steps").innerHTML = steps.map((t) => `<li>${t}</li>`).join("");
    const x = $("#dl-xattr");
    if (x) x.textContent = `xattr -dr com.apple.quarantine ~/Downloads/${s ? bundleOf(s) : file}`;
    const url = urlOf(file);
    const save = $("#dl-save");
    $("#dl-pending").hidden = !!url;
    if (url) { save.href = url; save.removeAttribute("aria-disabled"); save.style.color = ""; }
    else { save.removeAttribute("href"); save.setAttribute("aria-disabled", "true"); save.style.color = "var(--shadow)"; }
    $("#dl-preview").textContent = s ? "Preview" : "Preview all";
    openWin($("#dl"));
    save.focus();
  }
  $("#dl-preview").addEventListener("click", () => {
    if (dlSaver) { sel.value = dlSaver.id; store.set("saver", dlSaver.id); }
    closeWin($("#dl"));
    selectTab("t-ss");
    openWin($("#props"));
    if (dlSaver) startFull(dlSaver);
  });
  $("#dl-save").addEventListener("click", (e) => {
    if (!urlOf("x")) { e.preventDefault(); return; }
    const file = dlSaver ? dlSaver.file : C.allInOne || "Retro-Savers.dmg";
    track("download/" + file, "Download " + (dlSaver ? dlSaver.name : "all 7"));
  });
  $("#tip-go").addEventListener("click", () => { if (C.donateUrl) track("tip-jar", "Tip Jar click"); });

  // ---------- tip jar ----------
  function openTip() {
    const go = $("#tip-go");
    $("#tip-pending").hidden = !!C.donateUrl;
    if (C.donateUrl) { go.href = C.donateUrl; go.removeAttribute("aria-disabled"); go.style.color = ""; }
    else { go.removeAttribute("href"); go.setAttribute("aria-disabled", "true"); go.style.color = "var(--shadow)"; }
    openWin($("#tip"));
  }
  $$("[data-open-tip]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); closeWin($("#dl")); openTip(); }));

  // ---------- start menu ----------
  const sm = $("#startmenu"), startBtn = $("#start");
  const items = $("#sm-items");
  const addItem = (icon, label, fn, small) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "sm-item" + (small ? " small" : ""); b.setAttribute("role", "menuitem");
    b.innerHTML = icon + `<span>${label}</span>`;
    b.onclick = () => { toggleStart(false); fn(); };
    items.appendChild(b);
  };
  items.insertAdjacentHTML("beforeend", '<div class="sm-label">Preview</div>');
  savers.forEach((s) => addItem(I[s.id], s.name, () => { sel.value = s.id; store.set("saver", s.id); syncPreview(); startFull(s); }, true));
  items.insertAdjacentHTML("beforeend", '<div class="sm-sep"></div>');
  addItem(I.display, "Display Properties", () => { selectTab("t-ss"); openWin($("#props")); });
  addItem(I.box, "Download all 7", () => openDownload(null));
  addItem(I.readme, "Read Me", () => openWin($("#readme")));
  if (C.donateUrl) addItem(I.tipjar, "Tip Jar", () => openTip());
  function toggleStart(on) {
    on = on == null ? sm.hidden : on;
    sm.hidden = !on;
    startBtn.classList.toggle("pressed", on);
    startBtn.setAttribute("aria-expanded", on);
    if (on) sm.style.zIndex = 900;
  }
  startBtn.addEventListener("click", (e) => { e.stopPropagation(); toggleStart(); });
  document.addEventListener("pointerdown", (e) => { if (!sm.hidden && !e.target.closest("#startmenu, #start")) toggleStart(false); });

  // ---------- clock ----------
  const clock = $("#clock");
  const tick = () => { clock.textContent = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); };
  tick(); setInterval(tick, 10000);

  // ---------- go ----------
  selectTab("t-ss");
  openWin($("#props"));
  // On a large screen, open Display Properties in the middle of the free desktop,
  // to the right of the icons, until someone drags it.
  const props = $("#props");
  let propsMoved = false;
  props.querySelector(".titlebar").addEventListener("pointerdown", () => { propsMoved = true; });
  const placeProps = () => {
    if (propsMoved || matchMedia("(max-width: 720px), (max-height: 520px)").matches) return;
    const desk = $("#desktop").getBoundingClientRect();
    const icons = $("#icons").getBoundingClientRect();
    const r = props.getBoundingClientRect();
    const minX = icons.right - desk.left + 24;
    const x = Math.max(minX, Math.round((desk.width - r.width) / 2));
    const y = Math.max(8, Math.round((desk.height - r.height) / 2));
    props.style.left = Math.min(x, Math.max(minX, desk.width - r.width - 8)) + "px";
    props.style.top = y + "px";
  };
  placeProps();
  addEventListener("resize", placeProps);
})();
