// T5 installation calculator - core logic (no DOM). Shared by the page and tests.
(function (root) {
  const TUBES = [300, 600, 900, 1200]; // mm
  const CONNECTORS = [30, 60, 90, 120]; // mm
  const POWER_CORD = 20; // mm, reserved once at the power entry point
  const SLACK = 30; // mm, largest gap a corner connector can absorb by bending

  // Split `units` into `count` parts, each between 1 and 4 units, largest parts first.
  function split(units, count) {
    const parts = [];
    for (let i = 0; i < count; i++) {
      const left = count - i - 1;
      const p = Math.min(4, units - left);
      parts.push(p);
      units -= p;
    }
    return parts;
  }

  // Best fill of one side.
  // available: usable length (mm); endsWithCorner: one extra connector at the end of the side.
  // Priority: 1) longest total tube length (most light), 2) fewest tubes,
  // 3) connectors as long as needed (max 120 mm each) to close the remaining gap.
  // A side that turns a corner must be filled to within SLACK, otherwise the corner
  // connector could not reach the next side. Only the end of the chain may stay empty.
  function solveSide(available, endsWithCorner) {
    let best = null;
    const maxTubes = Math.floor(available / TUBES[0]);
    for (let n = 1; n <= maxTubes; n++) {
      const k = n - 1 + (endsWithCorner ? 1 : 0); // connectors on this side
      for (let t = 300 * n; t <= 1200 * n; t += 300) {
        const room = available - t;
        if (room < 30 * k) break;
        const c = k === 0 ? 0 : Math.min(120 * k, Math.floor(room / 30) * 30);
        if (endsWithCorner && room - c >= SLACK) continue;
        if (!best || t > best.t) best = { n, k, t, c, used: t + c };
      }
    }
    if (!best) return null;
    const tubes = split(best.t / 300, best.n).map((u) => u * 300);
    const conns = best.k ? split(best.c / 30, best.k).map((u) => u * 30) : [];
    // Order on the side: tube, conn, tube, conn, ..., tube, [corner conn]
    const pieces = [];
    tubes.forEach((len, i) => {
      pieces.push({ type: "tube", len });
      if (i < tubes.length - 1) pieces.push({ type: "conn", len: conns[i] });
    });
    if (endsWithCorner) pieces.push({ type: "corner", len: conns[conns.length - 1] });
    return { available, used: best.used, leftover: available - best.used, pieces };
  }

  // lengths: side lengths in chain order (the order the tubes are wired).
  // names: optional side names for error messages.
  // Power enters at the start of the first side. Every side except the last ends with a corner
  // connector (for a full square the last side ends back at the power corner and is not joined).
  function calculate(lengths, names) {
    const nameOf = (i) => (names && names[i]) || `${i + 1}번째 변`;
    if (!lengths.length) return { error: "설치할 변을 하나 이상 선택해 주세요." };
    if (lengths.some((l) => !Number.isFinite(l) || l <= 0)) {
      return { error: "모든 변의 길이를 올바르게 입력해 주세요." };
    }
    const sides = [];
    for (let i = 0; i < lengths.length; i++) {
      const endsWithCorner = i < lengths.length - 1;
      const available = lengths[i] - (i === 0 ? POWER_CORD : 0);
      const side = solveSide(available, endsWithCorner);
      if (!side) {
        const min = 300 + (endsWithCorner ? 30 : 0) + (i === 0 ? POWER_CORD : 0);
        if (lengths[i] < min) {
          return { error: `${nameOf(i)}이 너무 짧습니다. 최소 길이는 ${min}mm입니다.` };
        }
        return {
          error: `${nameOf(i)}(${lengths[i]}mm)은 모서리 연결선이 다음 변까지 닿는 조합이 없습니다. 길이를 조금 바꿔서 다시 계산해 주세요.`,
        };
      }
      side.length = lengths[i];
      side.powerCord = i === 0 ? POWER_CORD : 0;
      sides.push(side);
    }
    const tubeCount = {};
    const connCount = {};
    TUBES.forEach((t) => (tubeCount[t] = 0));
    CONNECTORS.forEach((c) => (connCount[c] = 0));
    sides.forEach((s) =>
      s.pieces.forEach((p) => {
        if (p.type === "tube") tubeCount[p.len]++;
        else connCount[p.len]++;
      })
    );
    const total = lengths.reduce((x, y) => x + y, 0);
    const leftover = sides.reduce((x, s) => x + s.leftover, 0);
    return { sides, tubeCount, connCount, total, leftover };
  }

  const api = { TUBES, CONNECTORS, POWER_CORD, calculate, solveSide };
  if (typeof module !== "undefined") module.exports = api;
  else root.T5Calc = api;
})(this);
