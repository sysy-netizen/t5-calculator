(function () {
  const form = document.getElementById("form");
  const picker = document.getElementById("picker");
  const shapeNameEl = document.getElementById("shapeName");
  const fieldsEl = document.getElementById("fields");
  const errorEl = document.getElementById("error");
  const result = document.getElementById("result");

  // Rectangle sides, clockwise from the top. Each selected side has its own length.
  const SIDES = [
    { name: "가로(A)", placeholder: "예: 1000" },
    { name: "세로(B)", placeholder: "예: 800" },
    { name: "가로(B)", placeholder: "예: 1000" },
    { name: "세로(A)", placeholder: "예: 800" },
  ];
  // entered lengths, kept while sides are toggled: 0-3 sides, 4-7 cut corners 0-3
  const values = Array(8).fill("");
  const cuts = new Set(); // corners cut at 45 degrees (where two selected sides meet)
  const SHAPE_NAMES = { 1: "일(—)자", 2: "ㄱ자", 3: "ㄷ자", 4: "ㅁ자" };
  const selected = new Set([0]);
  // Power entry corner: 0 top-left, 1 top-right, 2 bottom-right, 3 bottom-left.
  // Side i runs clockwise from corner i to corner i+1.
  // null until the customer picks one.
  let power = null;

  // ---------- side picker ----------
  const PK = { x1: 63, y1: 37, x2: 297, y2: 153 };
  const CORNERS = [
    [PK.x1, PK.y1],
    [PK.x2, PK.y1],
    [PK.x2, PK.y2],
    [PK.x1, PK.y2],
  ];
  const CORNER_NAMES = ["왼쪽 위", "오른쪽 위", "오른쪽 아래", "왼쪽 아래"];
  const PICK_GEO = [
    [PK.x1, PK.y1, PK.x2, PK.y1, 180, PK.y1 - 16],
    [PK.x2, PK.y1, PK.x2, PK.y2, PK.x2 + 32, 100],
    [PK.x2, PK.y2, PK.x1, PK.y2, 180, PK.y2 + 27],
    [PK.x1, PK.y2, PK.x1, PK.y1, PK.x1 - 32, 100],
  ];

  function buildPicker() {
    const parts = PICK_GEO.map(
      ([x1, y1, x2, y2, tx, ty], i) =>
        `<g class="side" data-i="${i}" role="checkbox" tabindex="0" aria-label="${SIDES[i].name}">` +
        `<line class="hit" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" />` +
        `<line class="bar" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" />` +
        `<text x="${tx}" y="${ty}" text-anchor="middle">${SIDES[i].name}</text></g>`
    );
    const dots = CORNERS.map(
      ([cx, cy], c) =>
        `<g class="pw" data-c="${c}" role="radio" tabindex="0" aria-label="전원 위치 ${c + 1}">` +
        `<circle class="pw-hit" cx="${cx}" cy="${cy}" r="16" />` +
        `<circle class="pw-dot" cx="${cx}" cy="${cy}" r="8" /></g>`
    );
    const diagonals = CORNERS.map((_, c) => `<line class="diag" data-c="${c}" />`);
    const scissors = CORNERS.map(([cx, cy], c) => {
      const x = cx + (cx === PK.x1 ? 40 : -40);
      const y = cy + (cy === PK.y1 ? 30 : -30);
      return (
        `<g class="cut" data-c="${c}" role="checkbox" tabindex="0" aria-label="${CORNER_NAMES[c]} 모서리 45도 깎기">` +
        `<circle cx="${x}" cy="${y}" r="13" /><text x="${x}" y="${y + 5}" text-anchor="middle">✂</text></g>`
      );
    });
    picker.innerHTML =
      `<svg viewBox="0 0 360 195" aria-label="설치할 변과 전원 위치 선택">` +
      `${parts.join("")}${diagonals.join("")}${scissors.join("")}${dots.join("")}</svg>`;
    picker.querySelectorAll(".cut").forEach((g) => {
      const toggle = () => {
        const c = Number(g.dataset.c);
        if (cuts.has(c)) cuts.delete(c);
        else cuts.add(c);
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
    picker.querySelectorAll(".pw").forEach((g) => {
      const choose = () => {
        power = Number(g.dataset.c);
        update();
      };
      g.addEventListener("click", choose);
      g.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          choose();
        }
      });
    });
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

  // a corner can be cut when both sides meeting there are selected
  const canCut = (c) => isConnected() && selected.has(c) && selected.has((c + 3) % 4);
  const isCut = (c) => canCut(c) && cuts.has(c);
  const nameOf = (k) => (k < 4 ? SIDES[k].name : `사선(${CORNER_NAMES[k - 4]})`);

  // Shorten the sides next to a cut corner and draw the diagonal; the power dot
  // sits where side c starts, so a cut at the power corner is wired last.
  function drawCorners() {
    const CUT = 28;
    const toward = ([x, y], [tx, ty]) => {
      const L = Math.hypot(tx - x, ty - y);
      return [x + ((tx - x) / L) * CUT, y + ((ty - y) / L) * CUT];
    };
    const end = (c, other) => (isCut(c) ? toward(CORNERS[c], CORNERS[other]) : CORNERS[c]);
    picker.querySelectorAll(".side").forEach((g) => {
      const i = Number(g.dataset.i);
      const [x1, y1] = end(i, (i + 1) % 4);
      const [x2, y2] = end((i + 1) % 4, i);
      g.querySelectorAll("line").forEach((l) => {
        l.setAttribute("x1", x1);
        l.setAttribute("y1", y1);
        l.setAttribute("x2", x2);
        l.setAttribute("y2", y2);
      });
    });
    picker.querySelectorAll(".diag").forEach((l) => {
      const c = Number(l.dataset.c);
      const [x1, y1] = end(c, (c + 3) % 4);
      const [x2, y2] = end(c, (c + 1) % 4);
      l.setAttribute("x1", x1);
      l.setAttribute("y1", y1);
      l.setAttribute("x2", x2);
      l.setAttribute("y2", y2);
      l.style.display = isCut(c) ? "" : "none";
    });
    picker.querySelectorAll(".cut").forEach((g) => {
      const on = isCut(Number(g.dataset.c));
      g.style.display = canCut(Number(g.dataset.c)) ? "" : "none";
      g.classList.toggle("on", on);
      g.setAttribute("aria-checked", String(on));
    });
    picker.querySelectorAll(".pw").forEach((g) => {
      const c = Number(g.dataset.c);
      const [x, y] = end(c, (c + 1) % 4);
      g.querySelectorAll("circle").forEach((dot) => {
        dot.setAttribute("cx", x);
        dot.setAttribute("cy", y);
      });
    });
  }

  // Wiring order as segments. dir counts 45-degree steps clockwise from "right";
  // key is the index into values (side 0-3, cut corner 4-7).
  function chainSegments() {
    const { order, cw } = chainOrder();
    const segments = [];
    order.forEach((i) => {
      segments.push({ key: i, dir: (i * 2 + (cw ? 0 : 4)) % 8 });
      const corner = cw ? (i + 1) % 4 : i; // the corner this side ends at
      if (isCut(corner)) segments.push({ key: 4 + corner, dir: (corner * 2 + (cw ? 7 : 3)) % 8 });
    });
    return { order, cw, segments };
  }

  // Selected sides in clockwise order, from the first side of the run.
  function clockwiseRun() {
    if (selected.size === 4) return [0, 1, 2, 3];
    const start = [...selected].find((i) => !selected.has((i + 3) % 4));
    const run = [];
    for (let i = start; selected.has(i) && run.length < 4; i = (i + 1) % 4) run.push(i);
    return run;
  }

  // Corners where the power may enter: both ends of an open run, any corner of a full square.
  function powerCorners() {
    if (!selected.size || !isConnected()) return [];
    if (selected.size === 4) return [0, 1, 2, 3];
    const run = clockwiseRun();
    return [run[0], (run[run.length - 1] + 1) % 4];
  }

  // Sides in wiring order starting at the power corner, and whether the run goes clockwise.
  function chainOrder() {
    const run = clockwiseRun();
    if (run.length === 4) return { order: [0, 1, 2, 3].map((k) => (power + k) % 4), cw: true };
    if (power === run[0]) return { order: run, cw: true };
    return { order: run.slice().reverse(), cw: false };
  }

  function update() {
    const ok = isConnected();
    picker.querySelectorAll(".side").forEach((g) => {
      const on = selected.has(Number(g.dataset.i));
      g.classList.toggle("on", on && ok);
      g.classList.toggle("bad", on && !ok);
      g.setAttribute("aria-checked", String(on));
    });
    const allowed = powerCorners();
    if (!allowed.includes(power)) power = null; // selection changed: ask again
    picker.querySelectorAll(".pw").forEach((g) => {
      const c = Number(g.dataset.c);
      g.style.display = allowed.includes(c) ? "" : "none";
      g.classList.toggle("on", c === power);
      g.setAttribute("aria-checked", String(c === power));
    });
    drawCorners();
    if (!selected.size) {
      shapeNameEl.innerHTML = "<p>설치할 변을 선택해 주세요.</p>";
    } else if (!ok) {
      shapeNameEl.innerHTML = `<p class="warn">전원이 한 곳이라 서로 이어진 변만 선택할 수 있습니다.</p>`;
    } else {
      shapeNameEl.innerHTML =
        `<p class="title">선택한 형상: ${shapeLabel()}</p>` +
        (power === null
          ? `<p class="warn">빨간 동그라미를 눌러 전원 위치를 선택해 주세요.</p>`
          : `<p>전원 위치: ${CORNER_NAMES[power]}</p>`) +
        ([0, 1, 2, 3].some(canCut)
          ? `<p class="tip">${[0, 1, 2, 3].some(isCut) ? "직선 길이는 깎인 부분을 뺀 길이를 입력해 주세요.<br>✂를 한 번 더 누르면 깎기가 취소됩니다." : "✂를 누르면 그 모서리를 45도로 깎습니다."}</p>`
          : "");
    }
    renderFields();
    result.hidden = true;
    errorEl.hidden = true;
  }

  // One length input per selected side, in the fixed order 가로(A), 가로(B), 세로(A), 세로(B).
  function renderFields() {
    const keys = [0, 2, 3, 1].filter((i) => selected.has(i)).concat([0, 1, 2, 3].filter(isCut).map((c) => 4 + c));
    fieldsEl.innerHTML = keys
      .map(
        (k) =>
          `<label class="field"><span>${nameOf(k)}</span>` +
          `<input type="number" inputmode="numeric" min="1" step="1" data-i="${k}" ` +
          `placeholder="${k < 4 ? SIDES[k].placeholder : "예: 400"}" value="${values[k]}" />` +
          `<span class="unit">mm</span></label>`
      )
      .join("");
    fieldsEl.querySelectorAll("input").forEach((inp) =>
      inp.addEventListener("input", () => {
        values[Number(inp.dataset.i)] = inp.value;
        errorEl.hidden = true;
        result.hidden = true;
      })
    );
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    let r;
    if (!selected.size) r = { error: "설치할 변을 하나 이상 선택해 주세요." };
    else if (!isConnected()) r = { error: "서로 이어진 변만 선택할 수 있습니다." };
    else if (power === null) r = { error: "전원 위치를 선택해 주세요. (그림의 빨간 동그라미)" };
    else {
      const { order, cw, segments } = chainSegments();
      const lengths = segments.map((s) => Number(values[s.key]));
      const missing = segments.find((s) => !(Number(values[s.key]) > 0));
      if (missing) r = { error: `${nameOf(missing.key)}의 길이를 입력해 주세요.` };
      else {
        r = T5Calc.calculate(lengths, segments.map((s) => nameOf(s.key)));
        if (!r.error) {
          r.order = order;
          r.cw = cw;
          r.segments = segments;
        }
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
    result.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  function render(r) {
    document.getElementById("diagram").innerHTML = drawSvg(r);
    fillRows("tubeRows", r.tubeCount);
    fillRows("connRows", r.connCount);
    renderOrder(r);
    const tubes = Object.values(r.tubeCount).reduce((x, y) => x + y, 0);
    const conns = Object.values(r.connCount).reduce((x, y) => x + y, 0);
    document.getElementById("summary").innerHTML =
      `형상: <b>${shapeLabel()}</b> · 총 설치 길이: <b>${r.total.toLocaleString()}mm</b><br>` +
      `T5 ${tubes}개, 연결선 ${conns}개, 빈 구간 ${r.leftover}mm ` +
      `(전원 입력선 여유 ${T5Calc.POWER_CORD}mm 제외)`;
  }

  function shapeLabel() {
    const n = [0, 1, 2, 3].filter(isCut).length;
    return SHAPE_NAMES[selected.size] + (n ? ` (45도 모서리 ${n}곳)` : "");
  }

  // ---------- order summary ----------
  const copyBtn = document.getElementById("copy");
  let orderText = "";

  function renderOrder(r) {
    const items = [["T5", r.tubeCount], ["연결선", r.connCount]].flatMap(([name, counts]) =>
      Object.keys(counts)
        .filter((len) => counts[len])
        .sort((x, y) => y - x)
        .map((len) => [`${name} ${len}mm`, `${counts[len]}개`])
    );
    document.getElementById("orderList").innerHTML = items
      .map(([name, qty]) => `<li><span>${name}</span><b>${qty}</b></li>`)
      .join("");
    orderText = [
      `[T5 설치 계산 결과] ${shapeLabel()}`,
      r.segments.map((s) => `${nameOf(s.key)} ${values[s.key]}mm`).join(", "),
      `전원 위치: ${CORNER_NAMES[power]}`,
      ...items.map((item) => item.join(" x ")),
    ].join("\n");
    copyBtn.textContent = "주문 내용 복사하기";
  }

  // Fallback for in-app browsers and file:// pages without the clipboard API.
  function copyWithTextarea(s) {
    const area = document.createElement("textarea");
    area.value = s;
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }

  copyBtn.addEventListener("click", async () => {
    let ok = true;
    try {
      await navigator.clipboard.writeText(orderText);
    } catch (e) {
      ok = copyWithTextarea(orderText);
    }
    copyBtn.textContent = ok ? "복사했습니다" : "복사하지 못했습니다. 수량을 직접 적어 주세요";
  });

  function fillRows(id, counts) {
    document.getElementById(id).innerHTML = Object.keys(counts)
      .sort((x, y) => y - x)
      .map((len) => {
        const q = counts[len];
        return `<tr><td>${len}mm</td><td class="${q ? "" : "zero"}">${q}개</td></tr>`;
      })
      .join("");
  }

  // ---------- SVG layout preview ----------
  function drawSvg(r) {
    const narrow = window.innerWidth < 600;
    // Lay the sides out one after another from the power point, using each side's own length.
    const geos = [];
    let x = 0, y = 0;
    r.segments.forEach((s, k) => {
      const dx = Math.cos((s.dir * Math.PI) / 4);
      const dy = Math.sin((s.dir * Math.PI) / 4);
      const out = r.cw ? 1 : -1; // outward normal
      geos.push({ x, y, dx, dy, nx: dy * out, ny: -dx * out });
      x += dx * r.sides[k].length;
      y += dy * r.sides[k].length;
    });
    const pts = [];
    geos.forEach((g, k) => {
      const L = r.sides[k].length;
      pts.push([g.x, g.y], [g.x + g.dx * L, g.y + g.dy * L]);
    });
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const padX = narrow ? 85 : 150; // room for side labels next to vertical sides
    const padY = narrow ? 60 : 80;
    const scale = (narrow ? 220 : 540) / Math.max(maxX - minX, maxY - minY, 1);
    const cw = (maxX - minX) * scale;
    const ch = (maxY - minY) * scale;
    // keep a minimum canvas so a single side is not blown up, and center the drawing
    const vw = Math.max(cw + padX * 2, narrow ? 380 : 700);
    const vh = Math.max(ch + padY * 2, 170);
    const ox = (vw - cw) / 2;
    const oy = (vh - ch) / 2;
    const P = (x, y) => [ox + (x - minX) * scale, oy + (y - minY) * scale];
    const out = [];
    // Skip per-tube numbers when tubes are drawn too small to fit them (exact counts are in the table).
    const minLabel = narrow ? 22 : 34;
    const showTubeLabels = scale * 300 >= minLabel;
    const showConnDots = scale * 300 >= 14;

    r.segments.forEach(({ key }, k) => {
      const side = r.sides[k];
      const g = geos[k];
      const [x1, y1] = P(g.x, g.y);
      const [x2, y2] = P(g.x + g.dx * side.length, g.y + g.dy * side.length);
      out.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#d4d4d8" stroke-width="16" />`);
      // side name + length outside the run (left/right aligned on vertical sides so it never covers the line)
      const anchor = g.nx > 0.3 ? "start" : g.nx < -0.3 ? "end" : "middle";
      const tx = (x1 + x2) / 2 + g.nx * (narrow ? 14 : 22);
      const ty = (y1 + y2) / 2 + g.ny * 34 + 5;
      // two lines beside vertical sides on narrow screens
      const length =
        narrow && Math.abs(g.nx) > 0.3 ? `<tspan x="${tx}" dy="17">${side.length}mm</tspan>` : ` ${side.length}mm`;
      out.push(
        `<text x="${tx}" y="${ty}" text-anchor="${anchor}" font-size="14" font-weight="600" fill="#18181b">` +
          `${key < 4 ? SIDES[key].name : "사선"}${length}</text>`
      );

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
        // with a cut power corner the diagonal's label sits outside, so sit above the side's start
        const onSide = isCut(power);
        const lx = onSide ? px + g.dx * 16 + g.nx * 20 : px - g.dx * 30 + g.nx * 18;
        const ly = onSide ? py + g.dy * 16 + g.ny * 16 + 5 : py - g.dy * 30 + g.ny * 18 + 5;
        out.push(text(lx, ly, "전원", "#dc2626", 13, 600));
      }
      side.pieces.forEach((p) => {
        if (p.type === "tube") {
          const [cx, cy] = seg(p.len, "#ffd200", 14);
          if (showTubeLabels && scale * p.len >= minLabel) {
            out.push(text(cx - g.nx * 24, cy - g.ny * 24 + 4, String(p.len), "#222222", 12, 600));
          }
        } else {
          const [cx, cy] = seg(p.len, "#2563eb", 8);
          if (showConnDots) out.push(`<circle cx="${cx}" cy="${cy}" r="4" fill="#2563eb" />`);
        }
      });
    });

    return `<svg viewBox="0 0 ${vw} ${vh}" role="img" aria-label="설치 미리보기">${out.join("")}</svg>`;
  }

  function text(x, y, s, fill, size, weight) {
    return `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="${weight}" fill="${fill}">${s}</text>`;
  }

  document.getElementById("year").textContent = new Date().getFullYear();
  buildPicker();
  update();
})();
