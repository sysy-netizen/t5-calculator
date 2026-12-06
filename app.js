(function () {
  const form = document.getElementById("form");
  const picker = document.getElementById("picker");
  const shapeNameEl = document.getElementById("shapeName");
  const lenW = document.getElementById("lenW");
  const lenH = document.getElementById("lenH");
  const fieldW = document.getElementById("fieldW");
  const fieldH = document.getElementById("fieldH");
  const errorEl = document.getElementById("error");
  const result = document.getElementById("result");

  // Rectangle sides, clockwise. dim: which input gives its length.
  const SIDES = [
    { name: "위쪽 변", dim: "W" },
    { name: "오른쪽 변", dim: "H" },
    { name: "아래쪽 변", dim: "W" },
    { name: "왼쪽 변", dim: "H" },
  ];
  const SHAPE_NAMES = { 1: "일(—)자", 2: "ㄱ자", 3: "ㄷ자", 4: "ㅁ자" };
  const selected = new Set([0]);

  // ---------- side picker ----------
  const PK = { x1: 50, y1: 40, x2: 270, y2: 180 };
  const PICK_GEO = [
    [PK.x1, PK.y1, PK.x2, PK.y1, 160, PK.y1 - 16, "가로"],
    [PK.x2, PK.y1, PK.x2, PK.y2, PK.x2 + 26, 114, "세로"],
    [PK.x2, PK.y2, PK.x1, PK.y2, 160, PK.y2 + 26, "가로"],
    [PK.x1, PK.y2, PK.x1, PK.y1, PK.x1 - 26, 114, "세로"],
  ];

  function buildPicker() {
    const parts = PICK_GEO.map(
      ([x1, y1, x2, y2, tx, ty, label], i) =>
        `<g class="side" data-i="${i}" role="checkbox" tabindex="0" aria-label="${SIDES[i].name}">` +
        `<line class="hit" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" />` +
        `<line class="edge" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" />` +
        `<line class="bar" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" />` +
        `<text x="${tx}" y="${ty}" text-anchor="middle">${label}</text></g>`
    );
    picker.innerHTML = `<svg viewBox="0 0 320 220" aria-label="설치할 변 선택">${parts.join("")}</svg>`;
    picker.querySelectorAll(".side").forEach((g) => {
      const toggle = () => {
        const i = Number(g.dataset.i);
        if (selected.has(i)) selected.delete(i);
        else selected.add(i);
        update();
      };
      g.addEventListener("click", toggle);
      g.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toggle();
        }
      });
    });
  }

  function isConnected() {
    const n = selected.size;
    if (n === 2) {
      const [a, b] = [...selected];
      return Math.abs(a - b) !== 2;
    }
    return n > 0;
  }

  // Sides in wiring order. Power enters at the start of the first one.
  function chainOrder() {
    if (selected.size === 4) return [0, 1, 2, 3];
    const start = [...selected].find((i) => !selected.has((i + 3) % 4));
    const order = [];
    for (let i = start; selected.has(i) && order.length < 4; i = (i + 1) % 4) order.push(i);
    return order;
  }

  function update() {
    const ok = isConnected();
    picker.querySelectorAll(".side").forEach((g) => {
      const on = selected.has(Number(g.dataset.i));
      g.classList.toggle("on", on && ok);
      g.classList.toggle("bad", on && !ok);
      g.setAttribute("aria-checked", String(on));
    });
    if (!selected.size) {
      shapeNameEl.textContent = "설치할 변을 선택해 주세요.";
      shapeNameEl.style.color = "#71717a";
    } else if (!ok) {
      shapeNameEl.textContent = "전원이 한 곳이라 서로 이어진 변만 선택할 수 있습니다.";
      shapeNameEl.style.color = "#dc2626";
    } else {
      shapeNameEl.textContent = `선택한 형상: ${SHAPE_NAMES[selected.size]}`;
      shapeNameEl.style.color = "";
    }
    const dims = new Set([...selected].map((i) => SIDES[i].dim));
    fieldW.hidden = !dims.has("W");
    fieldH.hidden = !dims.has("H");
    result.hidden = true;
    errorEl.hidden = true;
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    let r;
    if (!selected.size) r = { error: "설치할 변을 하나 이상 선택해 주세요." };
    else if (!isConnected()) r = { error: "서로 이어진 변만 선택할 수 있습니다." };
    else {
      const W = Number(lenW.value);
      const H = Number(lenH.value);
      const order = chainOrder();
      const lengths = order.map((i) => (SIDES[i].dim === "W" ? W : H));
      r = T5Calc.calculate(lengths, order.map((i) => SIDES[i].name));
      if (!r.error) {
        r.order = order;
        r.W = fieldW.hidden ? 0 : W;
        r.H = fieldH.hidden ? 0 : H;
      }
    }
    if (r.error) {
      errorEl.textContent = r.error;
      errorEl.hidden = false;
      result.hidden = true;
      return;
    }
    errorEl.hidden = true;
    render(r);
    result.hidden = false;
  });

  function render(r) {
    document.getElementById("diagram").innerHTML = drawSvg(r);
    fillRows("tubeRows", r.tubeCount);
    fillRows("connRows", r.connCount);
    const tubes = Object.values(r.tubeCount).reduce((x, y) => x + y, 0);
    const conns = Object.values(r.connCount).reduce((x, y) => x + y, 0);
    document.getElementById("summary").innerHTML =
      `형상: <b>${SHAPE_NAMES[r.order.length]}</b> · 총 설치 길이: <b>${r.total.toLocaleString()}mm</b><br>` +
      `T5 ${tubes}개, 연결선 ${conns}개, 빈 구간 ${r.leftover}mm ` +
      `(전원 입력선 여유 ${T5Calc.POWER_CORD}mm 제외)`;
  }

  function fillRows(id, counts) {
    document.getElementById(id).innerHTML = Object.keys(counts)
      .map((len) => {
        const q = counts[len];
        return `<tr><td>${len}mm</td><td class="${q ? "" : "zero"}">${q}개</td></tr>`;
      })
      .join("");
  }

  // ---------- SVG layout preview ----------
  function sideGeo(i, W, H) {
    // start point (mm), direction, outward normal; clockwise around the rectangle
    return [
      { x: 0, y: 0, dx: 1, dy: 0, nx: 0, ny: -1 },
      { x: W, y: 0, dx: 0, dy: 1, nx: 1, ny: 0 },
      { x: W, y: H, dx: -1, dy: 0, nx: 0, ny: 1 },
      { x: 0, y: H, dx: 0, dy: -1, nx: -1, ny: 0 },
    ][i];
  }

  function drawSvg(r) {
    const { W, H } = r;
    const pts = [];
    r.order.forEach((i, k) => {
      const g = sideGeo(i, W, H);
      const L = r.sides[k].length;
      pts.push([g.x, g.y], [g.x + g.dx * L, g.y + g.dy * L]);
    });
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const pad = 70;
    const scale = 560 / Math.max(maxX - minX, maxY - minY, 1);
    const cw = (maxX - minX) * scale;
    const ch = (maxY - minY) * scale;
    // keep a minimum canvas so a single side is not blown up, and center the drawing
    const vw = Math.max(cw + pad * 2, 700);
    const vh = Math.max(ch + pad * 2, 160);
    const ox = (vw - cw) / 2;
    const oy = (vh - ch) / 2;
    const P = (x, y) => [ox + (x - minX) * scale, oy + (y - minY) * scale];
    const out = [];

    // unselected sides of a full rectangle, for context
    if (W && H) {
      [0, 1, 2, 3]
        .filter((i) => !r.order.includes(i))
        .forEach((i) => {
          const g = sideGeo(i, W, H);
          const L = i % 2 ? H : W;
          const [x1, y1] = P(g.x, g.y);
          const [x2, y2] = P(g.x + g.dx * L, g.y + g.dy * L);
          out.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#e4e4e7" stroke-width="3" stroke-dasharray="6 8" />`);
        });
    }

    r.order.forEach((i, k) => {
      const side = r.sides[k];
      const g = sideGeo(i, W, H);
      const [x1, y1] = P(g.x, g.y);
      const [x2, y2] = P(g.x + g.dx * side.length, g.y + g.dy * side.length);
      out.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#d4d4d8" stroke-width="16" />`);
      out.push(text((x1 + x2) / 2 + g.nx * 34, (y1 + y2) / 2 + g.ny * 34 + 5, `${side.length}mm`, "#18181b", 14, 600));

      let pos = 0;
      const seg = (len, color, width) => {
        const [sx, sy] = P(g.x + g.dx * pos, g.y + g.dy * pos);
        pos += len;
        const [ex, ey] = P(g.x + g.dx * pos, g.y + g.dy * pos);
        out.push(`<line x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" stroke="${color}" stroke-width="${width}" />`);
        return [(sx + ex) / 2, (sy + ey) / 2];
      };

      if (side.powerCord) {
        const [px, py] = seg(side.powerCord, "#dc2626", 16);
        out.push(`<circle cx="${px}" cy="${py}" r="7" fill="#dc2626" />`);
        // label just before the start point, outside the run
        const lx = px - g.dx * 30 + g.nx * 18;
        const ly = py - g.dy * 30 + g.ny * 18 + 5;
        out.push(text(lx, ly, "전원", "#dc2626", 13, 600));
      }
      side.pieces.forEach((p) => {
        if (p.type === "tube") {
          const [cx, cy] = seg(p.len, "#ffd200", 14);
          out.push(text(cx - g.nx * 24, cy - g.ny * 24 + 4, String(p.len), "#222222", 12, 600));
        } else {
          const [cx, cy] = seg(p.len, "#2563eb", 8);
          out.push(`<circle cx="${cx}" cy="${cy}" r="4" fill="#2563eb" />`);
        }
      });
    });

    return `<svg viewBox="0 0 ${vw} ${vh}" role="img" aria-label="설치 미리보기">${out.join("")}</svg>`;
  }

  function text(x, y, s, fill, size, weight) {
    return `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="${weight}" fill="${fill}">${s}</text>`;
  }

  buildPicker();
  update();
})();
