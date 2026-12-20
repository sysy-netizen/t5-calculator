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
  const values = ["", "", "", ""]; // entered lengths, kept while sides are toggled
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
    picker.innerHTML =
      `<svg viewBox="0 0 360 195" aria-label="설치할 변과 전원 위치 선택">${parts.join("")}${dots.join("")}</svg>`;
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
    if (!selected.size) {
      shapeNameEl.innerHTML = "<p>설치할 변을 선택해 주세요.</p>";
    } else if (!ok) {
      shapeNameEl.innerHTML = `<p class="warn">전원이 한 곳이라 서로 이어진 변만 선택할 수 있습니다.</p>`;
    } else {
      shapeNameEl.innerHTML =
        `<p class="title">선택한 형상: ${SHAPE_NAMES[selected.size]}</p>` +
        (power === null
          ? `<p class="warn">빨간 동그라미를 눌러 전원 위치를 선택해 주세요.</p>`
          : `<p>전원 위치: ${CORNER_NAMES[power]}</p>`);
    }
    renderFields();
    result.hidden = true;
    errorEl.hidden = true;
  }

  // One length input per selected side, in the fixed order 가로(A), 가로(B), 세로(A), 세로(B).
  function renderFields() {
    fieldsEl.innerHTML = [0, 2, 3, 1]
      .filter((i) => selected.has(i))
      .map(
        (i) =>
          `<label class="field"><span>${SIDES[i].name}</span>` +
          `<input type="number" inputmode="numeric" min="1" step="1" data-i="${i}" ` +
          `placeholder="${SIDES[i].placeholder}" value="${values[i]}" />` +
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
      const { order, cw } = chainOrder();
      const lengths = order.map((i) => Number(values[i]));
      const missing = order.find((i) => !(Number(values[i]) > 0));
      if (missing !== undefined) r = { error: `${SIDES[missing].name}의 길이를 입력해 주세요.` };
      else {
        r = T5Calc.calculate(lengths, order.map((i) => SIDES[i].name));
        if (!r.error) {
          r.order = order;
          r.cw = cw;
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
      `형상: <b>${SHAPE_NAMES[r.order.length]}</b> · 총 설치 길이: <b>${r.total.toLocaleString()}mm</b><br>` +
      `T5 ${tubes}개, 연결선 ${conns}개, 빈 구간 ${r.leftover}mm ` +
      `(전원 입력선 여유 ${T5Calc.POWER_CORD}mm 제외)`;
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
      `[T5 설치 계산 결과] ${SHAPE_NAMES[r.order.length]}`,
      r.order.map((i) => `${SIDES[i].name} ${values[i]}mm`).join(", "),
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
      .map((len) => {
        const q = counts[len];
        return `<tr><td>${len}mm</td><td class="${q ? "" : "zero"}">${q}개</td></tr>`;
      })
      .join("");
  }

  // ---------- SVG layout preview ----------
  // direction and outward normal of each rectangle side (clockwise from the top)
  const DIRS = [
    { dx: 1, dy: 0, nx: 0, ny: -1 },
    { dx: 0, dy: 1, nx: 1, ny: 0 },
    { dx: -1, dy: 0, nx: 0, ny: 1 },
    { dx: 0, dy: -1, nx: -1, ny: 0 },
  ];

  function drawSvg(r) {
    const narrow = window.innerWidth < 600;
    // Lay the sides out one after another from the power point, using each side's own length.
    const geos = [];
    let x = 0, y = 0;
    r.order.forEach((i, k) => {
      // counter-clockwise runs walk each side backwards (outward normal stays the same)
      const d = r.cw ? DIRS[i] : { ...DIRS[i], dx: -DIRS[i].dx, dy: -DIRS[i].dy };
      geos.push({ x, y, ...d });
      x += d.dx * r.sides[k].length;
      y += d.dy * r.sides[k].length;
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

    r.order.forEach((i, k) => {
      const side = r.sides[k];
      const g = geos[k];
      const [x1, y1] = P(g.x, g.y);
      const [x2, y2] = P(g.x + g.dx * side.length, g.y + g.dy * side.length);
      out.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#d4d4d8" stroke-width="16" />`);
      // side name + length outside the run (left/right aligned on vertical sides so it never covers the line)
      const anchor = g.nx > 0 ? "start" : g.nx < 0 ? "end" : "middle";
      const tx = (x1 + x2) / 2 + g.nx * (narrow ? 14 : 22);
      const ty = (y1 + y2) / 2 + g.ny * 34 + 5;
      // two lines beside vertical sides on narrow screens
      const length =
        narrow && g.nx ? `<tspan x="${tx}" dy="17">${side.length}mm</tspan>` : ` ${side.length}mm`;
      out.push(
        `<text x="${tx}" y="${ty}" text-anchor="${anchor}" font-size="14" font-weight="600" fill="#18181b">` +
          `${SIDES[i].name}${length}</text>`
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
        const lx = px - g.dx * 30 + g.nx * 18;
        const ly = py - g.dy * 30 + g.ny * 18 + 5;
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
