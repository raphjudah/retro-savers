// Original pixel-style icons, drawn as small SVGs (32x32 grid).
(function () {
  const svg = (body, vb = "0 0 32 32") =>
    `<svg viewBox="${vb}" shape-rendering="crispEdges" aria-hidden="true">${body}</svg>`;
  // a little CRT monitor; `screen` is drawn inside x 5..26, y 4..20
  const monitor = (screen, bg = "#000") => svg(`
    <rect x="2" y="1" width="28" height="23" fill="#c0c0c0"/>
    <rect x="2" y="1" width="28" height="1" fill="#fff"/><rect x="2" y="1" width="1" height="23" fill="#fff"/>
    <rect x="29" y="1" width="1" height="23" fill="#000"/><rect x="2" y="23" width="28" height="1" fill="#000"/>
    <rect x="28" y="2" width="1" height="21" fill="#808080"/><rect x="3" y="22" width="26" height="1" fill="#808080"/>
    <rect x="4" y="3" width="24" height="1" fill="#808080"/><rect x="4" y="3" width="1" height="18" fill="#808080"/>
    <rect x="5" y="4" width="22" height="17" fill="${bg}"/>
    <svg x="5" y="4" width="22" height="17" viewBox="0 0 22 17" overflow="hidden">${screen}</svg>
    <rect x="24" y="21" width="2" height="1" fill="#2c2"/>
    <rect x="11" y="24" width="10" height="3" fill="#c0c0c0"/><rect x="11" y="26" width="10" height="1" fill="#808080"/>
    <rect x="7" y="27" width="18" height="3" fill="#c0c0c0"/><rect x="7" y="27" width="18" height="1" fill="#fff"/>
    <rect x="7" y="29" width="18" height="1" fill="#000"/>`);

  const dots = (pts, c = "#fff") => pts.map(([x, y, s = 1]) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="${c}"/>`).join("");
  const I = {};
  I.starfield = monitor(dots([[10,8],[12,9],[9,10],[11,7],[14,5],[5,4],[16,12,2],[3,13,2],[18,3,2],[6,9],[15,8],[7,13],[13,11],[19,9,2],[2,6],[10,14]]));
  I.mystify = monitor(`<path d="M2 3 L15 1 L19 12 L5 14Z" fill="none" stroke="#b7a6ff" stroke-width="1"/><path d="M3 5 L14 3 L17 11 L6 12Z" fill="none" stroke="#b7a6ff" stroke-width="1"/><path d="M9 9 L20 6 L18 16 L4 15Z" fill="none" stroke="#7fd6b4" stroke-width="1"/>`);
  I.pipes = monitor(`<rect x="2" y="5" width="10" height="3" fill="#d02020"/><rect x="2" y="5" width="10" height="1" fill="#ff8080"/><rect x="10" y="5" width="3" height="10" fill="#d02020"/><rect x="10" y="5" width="1" height="10" fill="#ff8080"/>
    <rect x="9" y="4" width="5" height="5" fill="#e03030" rx="0"/><rect x="10" y="4" width="2" height="2" fill="#ffb0b0"/>
    <rect x="13" y="12" width="8" height="3" fill="#2050e0"/><rect x="13" y="12" width="8" height="1" fill="#8aa8ff"/><rect x="15" y="1" width="3" height="11" fill="#20b040"/><rect x="15" y="1" width="1" height="11" fill="#90f0a0"/>`);
  I.flowerbox = monitor(`<path d="M11 2 L18 5 L11 8 L4 5Z" fill="#f0d020"/><path d="M4 5 L11 8 L11 15 L4 12Z" fill="#e02828"/><path d="M18 5 L11 8 L11 15 L18 12Z" fill="#3050f0"/><rect x="6" y="7" width="2" height="2" fill="#ff8a8a"/>`);
  I.aurora = monitor(`<rect x="0" y="4" width="22" height="7" fill="#0d3b3a"/><rect x="2" y="3" width="1" height="9" fill="#2fb59a"/><rect x="5" y="4" width="2" height="8" fill="#1f8f78"/><rect x="8" y="2" width="1" height="10" fill="#5be0d0"/><rect x="11" y="4" width="2" height="8" fill="#25a08a"/><rect x="14" y="3" width="1" height="9" fill="#3cc7b0"/><rect x="17" y="5" width="2" height="7" fill="#1d7f9a"/><rect x="20" y="4" width="1" height="8" fill="#2fb59a"/><rect x="0" y="12" width="22" height="2" fill="#0a1e5a"/>`, "#000");
  I.flyingobjects = monitor(`<path d="M6 3 L11 4 L11 8 L6 7Z" fill="#e8402a"/><path d="M12 4 L17 3 L17 7 L12 8Z" fill="#3fb34a"/><path d="M6 8 L11 9 L11 13 L6 12Z" fill="#2f6fe0"/><path d="M12 9 L17 8 L17 12 L12 13Z" fill="#f5c518"/>`);
  I.maze = monitor(`<rect x="0" y="0" width="22" height="17" fill="#d8d8d8"/><path d="M0 0 L7 5 L7 12 L0 17Z" fill="#8a1a1a"/><path d="M22 0 L15 5 L15 12 L22 17Z" fill="#8a1a1a"/><rect x="7" y="5" width="8" height="7" fill="#a42222"/><path d="M0 17 L7 12 L15 12 L22 17Z" fill="#b07a35"/><path d="M1 4 L6 7 M1 9 L6 10 M16 7 L21 4 M16 10 L21 9 M7 8 H15" stroke="#ddd" stroke-width="1"/>`, "#000");
  I.display = monitor(`<rect width="22" height="17" fill="#008080"/><rect x="2" y="2" width="3" height="3" fill="#ff0"/><rect x="2" y="7" width="3" height="3" fill="#fff"/><rect x="8" y="3" width="12" height="10" fill="#c0c0c0"/><rect x="8" y="3" width="12" height="2" fill="#000080"/><rect x="0" y="15" width="22" height="2" fill="#c0c0c0"/>`);
  I.readme = svg(`
    <rect x="6" y="2" width="20" height="28" fill="#fff"/><rect x="6" y="2" width="20" height="1" fill="#000"/><rect x="6" y="2" width="1" height="28" fill="#000"/>
    <rect x="25" y="2" width="1" height="28" fill="#000"/><rect x="6" y="29" width="20" height="1" fill="#000"/>
    <rect x="9" y="7" width="14" height="1" fill="#000080"/><rect x="9" y="10" width="12" height="1" fill="#808080"/><rect x="9" y="13" width="14" height="1" fill="#808080"/>
    <rect x="9" y="16" width="10" height="1" fill="#808080"/><rect x="9" y="19" width="13" height="1" fill="#808080"/><rect x="9" y="22" width="9" height="1" fill="#808080"/>
    <rect x="4" y="4" width="4" height="2" fill="#808080"/><rect x="4" y="9" width="4" height="2" fill="#808080"/><rect x="4" y="14" width="4" height="2" fill="#808080"/><rect x="4" y="19" width="4" height="2" fill="#808080"/><rect x="4" y="24" width="4" height="2" fill="#808080"/>`);
  I.box = svg(`
    <path d="M3 10 L16 5 L29 10 L16 15Z" fill="#e7c27a"/><path d="M3 10 L16 15 L16 30 L3 25Z" fill="#c9974a"/><path d="M29 10 L16 15 L16 30 L29 25Z" fill="#a8762e"/>
    <path d="M3 10 L16 15 L16 30 L3 25Z M29 10 L16 15 L16 30 L29 25Z M3 10 L16 5 L29 10" fill="none" stroke="#5a3a10" stroke-width="1"/>
    <rect x="18" y="1" width="11" height="11" fill="#2a2a7a"/><rect x="20" y="1" width="7" height="4" fill="#d0d0d0"/><rect x="20" y="7" width="7" height="5" fill="#fff"/><rect x="18" y="1" width="11" height="1" fill="#000"/>
    <rect x="6" y="17" width="7" height="2" fill="#fff"/>`);
  I.start = svg(`<rect x="1" y="1" width="16" height="11" fill="#c0c0c0"/><rect x="1" y="1" width="16" height="1" fill="#fff"/><rect x="1" y="11" width="16" height="1" fill="#000"/><rect x="16" y="1" width="1" height="11" fill="#000"/><rect x="3" y="3" width="12" height="7" fill="#008080"/><rect x="4" y="4" width="2" height="1" fill="#fff"/><rect x="9" y="6" width="1" height="1" fill="#fff"/><rect x="12" y="4" width="1" height="1" fill="#fff"/><rect x="6" y="8" width="1" height="1" fill="#fff"/><rect x="6" y="12" width="6" height="2" fill="#808080"/><rect x="4" y="14" width="10" height="2" fill="#c0c0c0"/><rect x="4" y="15" width="10" height="1" fill="#000"/>`, "0 0 18 16");
  I.speaker = svg(`<rect x="2" y="6" width="4" height="5" fill="#ccc" stroke="#000"/><path d="M6 6 L10 2 L10 15 L6 11Z" fill="#ccc" stroke="#000"/><path d="M12 5 Q14 8.5 12 12" fill="none" stroke="#000"/>`, "0 0 16 17");
  I.info = svg(`<circle cx="16" cy="16" r="13" fill="#fff" stroke="#000080" stroke-width="2"/><rect x="14" y="13" width="4" height="11" fill="#000080"/><rect x="14" y="7" width="4" height="4" fill="#000080"/>`);
  I.dlfloppy = svg(`<rect x="4" y="4" width="24" height="24" fill="#202060"/><rect x="9" y="4" width="14" height="9" fill="#c8c8c8"/><rect x="17" y="6" width="3" height="5" fill="#202060"/><rect x="8" y="17" width="16" height="11" fill="#fff"/><rect x="10" y="20" width="12" height="1" fill="#888"/><rect x="10" y="23" width="9" height="1" fill="#888"/>`);
  I.tipjar = svg(`
    <rect x="9" y="3" width="14" height="3" fill="#8a5a2b"/><rect x="9" y="3" width="14" height="1" fill="#c08a50"/>
    <path d="M8 7 H24 V9 L26 12 V28 Q26 30 24 30 H8 Q6 30 6 28 V12 L8 9Z" fill="#cfe8f0" stroke="#3a5a6a" stroke-width="1"/>
    <rect x="8" y="11" width="2" height="15" fill="#fff"/>
    <ellipse cx="14" cy="26" rx="4" ry="1.6" fill="#e0b020" stroke="#806010" stroke-width="0.6"/>
    <ellipse cx="19" cy="24.5" rx="4" ry="1.6" fill="#f0c830" stroke="#806010" stroke-width="0.6"/>
    <ellipse cx="15" cy="22.5" rx="4" ry="1.6" fill="#e8bc28" stroke="#806010" stroke-width="0.6"/>
    <rect x="11" y="15" width="10" height="5" fill="#fff" stroke="#3a5a6a" stroke-width="0.6"/>
    <rect x="13" y="17" width="6" height="1" fill="#c03030"/>`);
  window.RS_ICONS = I;
})();
