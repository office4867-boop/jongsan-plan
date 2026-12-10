"use strict";
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const fmt = (v, d = 0) => (v === null || v === undefined || isNaN(v) ? "-" : Number(v).toLocaleString("ko-KR", { maximumFractionDigits: d, minimumFractionDigits: d }));
const pct = (v, d = 2) => (v === null || v === undefined || isNaN(v) ? "-" : (v >= 0 ? "+" : "") + (v * 100).toFixed(d) + "%");
const cls = (v) => (v > 0 ? "pos" : v < 0 ? "neg" : "");
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);


/* ------------------------------------------------------------ 차트(SVG) */
function drawChart(el, bars, opt = {}) {
  const W = el.clientWidth || 800, H = el.clientHeight || 300;
  const rows = bars.rows; const c = Object.fromEntries(bars.cols.map((k, i) => [k, i]));
  if (!rows.length) { el.innerHTML = '<div class="empty">자료 없음</div>'; return; }
  const padL = 8, padR = 70, padT = 18, volH = Math.round(H * 0.18), padB = 20;
  const ph = H - padT - padB - volH - 6;
  const n = rows.length, xw = (W - padL - padR) / n;
  const keys = ["l", "h", ...(opt.lines || [])];
  let lo = Infinity, hi = -Infinity;
  rows.forEach((r) => { lo = Math.min(lo, r[c.l]); hi = Math.max(hi, r[c.h]); (opt.lines || []).forEach((k) => { const v = r[c[k]]; if (v != null && v > r[c.l] * 0.6 && v < r[c.h] * 1.6) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }); });
  (opt.hlines || []).forEach((h) => { if (h.y > lo * 0.7) { lo = Math.min(lo, h.y); hi = Math.max(hi, h.y); } });
  const logScale = hi / Math.max(lo, 1e-9) > 2.5;  // 큰 폭으로 움직인 구간은 로그 눈금
  const tf = logScale ? (v) => Math.log(Math.max(v, 1e-9)) : (v) => v;
  let tlo = tf(lo), thi = tf(hi); const pad = (thi - tlo) * 0.05; tlo -= pad; thi += pad;
  const y = (v) => padT + (thi - tf(v)) / (thi - tlo) * ph;
  const inv = logScale ? (t) => Math.exp(t) : (t) => t;
  const x = (i) => padL + i * xw + xw / 2;
  const vmax = Math.max(...rows.map((r) => r[c.tv] || 0)) || 1;
  const vy0 = H - padB, vy = (v) => vy0 - (v / vmax) * volH;
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;
  // md 등장일 띠
  if (opt.mdDays) rows.forEach((r, i) => { if (opt.mdDays.has(r[0])) s += `<rect x="${x(i) - xw / 2}" y="${padT}" width="${xw}" height="${ph}" fill="rgba(244,185,66,.13)"/>`; });
  // 격자·가격축
  for (let k = 0; k <= 4; k++) { const v = inv(tlo + (thi - tlo) * k / 4), yy = y(v); s += `<line x1="${padL}" x2="${W - padR}" y1="${yy}" y2="${yy}" stroke="#1e2a33"/><text x="${W - padR + 4}" y="${yy + 4}" fill="#66757f" font-size="10">${fmt(v)}</text>`; }
  // 날짜축
  const step = Math.max(1, Math.round(n / 8));
  for (let i = 0; i < n; i += step) s += `<text x="${x(i)}" y="${H - 5}" fill="#66757f" font-size="10" text-anchor="middle">${rows[i][0].slice(2)}</text>`;
  // 이평선
  const lc = { ma3: "#f4b942", ma15: "#4ed6a4", ma20: "#c58cff", env_u: "#8a98a3", env_l: "#8a98a3", ich120: "#b98455" };
  (opt.lines || []).forEach((k) => {
    let d = ""; rows.forEach((r, i) => { const v = r[c[k]]; if (v == null) return; d += (d ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1); });
    s += `<path d="${d}" fill="none" stroke="${lc[k] || "#888"}" stroke-width="1.1" ${k.startsWith("env") ? 'stroke-dasharray="4 3"' : ""} opacity=".9"/>`;
  });
  // 캔들·거래대금
  rows.forEach((r, i) => {
    const up = r[c.c] >= r[c.o], col = up ? "#ff5d64" : "#4f9bff";
    s += `<line x1="${x(i)}" x2="${x(i)}" y1="${y(r[c.h])}" y2="${y(r[c.l])}" stroke="${col}"/>`;
    const top = y(Math.max(r[c.o], r[c.c])), bh = Math.max(1, Math.abs(y(r[c.o]) - y(r[c.c])));
    s += `<rect x="${x(i) - Math.max(1, xw * 0.35)}" y="${top}" width="${Math.max(1.5, xw * 0.7)}" height="${bh}" fill="${col}"/>`;
    s += `<rect x="${x(i) - Math.max(1, xw * 0.35)}" y="${vy(r[c.tv] || 0)}" width="${Math.max(1.5, xw * 0.7)}" height="${vy0 - vy(r[c.tv] || 0)}" fill="${col}" opacity=".55"/>`;
  });
  // 500억 기준선
  if (500e8 < vmax) s += `<line x1="${padL}" x2="${W - padR}" y1="${vy(500e8)}" y2="${vy(500e8)}" stroke="#ff6b73" stroke-dasharray="3 3" opacity=".7"/><text x="${W - padR + 4}" y="${vy(500e8) + 3}" fill="#ff6b73" font-size="9">500억</text>`;
  // 주문선
  (opt.hlines || []).forEach((h) => {
    const yy = y(h.y); s += `<line x1="${h.full ? padL : x(Math.max(0, n - 12))}" x2="${W - padR}" y1="${yy}" y2="${yy}" stroke="${h.color}" stroke-width="1.6" ${h.dash ? 'stroke-dasharray="5 3"' : ""}/>`;
    s += `<text x="${W - padR + 4}" y="${yy - 2}" fill="${h.color}" font-size="10">${esc(h.label)}</text><text x="${W - padR + 4}" y="${yy + 9}" fill="${h.color}" font-size="10">${fmt(h.y)}</text>`;
  });
  // 매수·매도 표시
  const idx = Object.fromEntries(rows.map((r, i) => [r[0], i]));
  (opt.marks || []).forEach((m) => {
    const i = idx[m.date]; if (i === undefined) return;
    if (m.type === "buy") s += `<text x="${x(i)}" y="${y(m.price) + 14}" fill="#ff5d64" font-size="12" text-anchor="middle">▲</text><text x="${x(i)}" y="${y(m.price) + 25}" fill="#ffb3b7" font-size="9" text-anchor="middle">${esc(m.label)}</text>`;
    else s += `<text x="${x(i)}" y="${y(m.price) - 5}" fill="#4f9bff" font-size="12" text-anchor="middle">▼</text>`;
  });
  s += `<text id="tip" x="${padL + 4}" y="12" fill="#91a0aa" font-size="11"></text>`;
  s += `<rect x="${padL}" y="0" width="${W - padL - padR}" height="${H}" fill="transparent" class="hit"/></svg>`;
  el.innerHTML = s;
  const svg = $("svg", el), tip = $("#tip", el);
  svg.addEventListener("mousemove", (ev) => {
    const b = svg.getBoundingClientRect(); const px = (ev.clientX - b.left) * (W / b.width);
    const i = Math.min(n - 1, Math.max(0, Math.floor((px - padL) / xw))); const r = rows[i];
    const chg = i > 0 ? r[c.c] / rows[i - 1][c.c] - 1 : 0;
    tip.textContent = `${r[0]}  시 ${fmt(r[c.o])}  고 ${fmt(r[c.h])}  저 ${fmt(r[c.l])}  종 ${fmt(r[c.c])} (${pct(chg)})  대금 ${fmt((r[c.tv] || 0) / 1e8)}억`;
  });
}

/* ------------------------------------------------------------ 일지(재설계 비중, data/main.js) */
const S = D.summary, man = (v) => (v >= 0 ? "+" : "") + fmt(v / 1e4) + "만";
const ymd = (d) => (d ? `${d.slice(2, 4)}.${d.slice(4, 6)}.${d.slice(6, 8)}` : "");
const md = (d) => (d ? `${d.slice(4, 6)}/${d.slice(6, 8)}` : "");
const pp = (v, d = 2) => (v == null ? "-" : (v >= 0 ? "+" : "") + Number(v).toFixed(d) + "%");
$$(".tab").forEach((b) => b.addEventListener("click", () => {
  $$(".tab").forEach((x) => x.classList.toggle("active", x === b));
  $$(".tab-page").forEach((p) => (p.hidden = p.id !== "tab-" + b.dataset.tab));
}));
$("#warn").innerHTML = `<b>검토용 · 투자 권유 아님</b>이에요. 종산 매매보드에는 반영하지 않았어요. 일봉 모의 체결(호가·미체결·매수 수수료 빠짐)이고, 규칙은 ${ymd(S.start)}~${ymd(S.end)} 자료로 골랐어요.`;
$("#foot").insertAdjacentText("beforeend", ` 만든 시각 ${D.built}.`);

/* 차트 파일(종목별 js) 불러오기 */
window.CH = window.CH || {};
function loadChart(code) {
  if (CH[code]) return Promise.resolve(CH[code]);
  return new Promise((ok, no) => { const s = document.createElement("script"); s.src = `./data/chart/${code}.js?t=${N.built || ""}`; s.onload = () => ok(CH[code]); s.onerror = () => no(new Error("차트 자료 없음")); document.head.appendChild(s); });
}

/* ---------------- 성과 요약 */
const T = D.trades.concat((window.N && N.fwd) || []);  // 일지 끝 뒤 같은 규칙으로 이어 붙인 모의 체결(보유 중 포함)
const months = [...new Set(T.map((t) => t["매수일"].slice(0, 6)))].sort().reverse();
$("#lMonth").innerHTML = '<option value="">전체 기간</option>' + months.map((m) => `<option value="${m}">${m.slice(0, 4)}-${m.slice(4)}</option>`).join("");
$("#lMonth").value = months[0];
$("#lTech").innerHTML = '<option value="">전체</option>' + [...new Set(T.map((t) => t["기법"]))].sort().map((t) => `<option>${t}</option>`).join("");
let LROWS = [];
function renderLog() {
  const m = $("#lMonth").value, te = $("#lTech").value, r = $("#lRes").value, w = $("#lW").value, q = $("#lSearch").value.trim();
  LROWS = T.filter((t) => (!m || t["매수일"].startsWith(m)) && (!te || t["기법"] === te) && (!r || (r === "w" ? t["손익"] > 0 : t["손익"] <= 0)) && (!w || t["가점"] == +w)
    && (!q || (t["종목명"] + (t["테마"] || "")).includes(q))).sort((a, b) => b["매수일"].localeCompare(a["매수일"]));
  const pnl = LROWS.reduce((a, t) => a + t["손익"], 0), inv = LROWS.reduce((a, t) => a + t["투입금"], 0), win = LROWS.filter((t) => t["손익"] > 0).length;
  $("#lInfo").textContent = `${LROWS.length}건 표시 · 행을 누르면 오른쪽에 차트`;
  $("#lMetrics").innerHTML = [["건수", `${LROWS.length}건`, ""], ["승률", LROWS.length ? `${(win / LROWS.length * 100).toFixed(0)}%` : "-", ""], ["손익", man(pnl), cls(pnl)],
    ["투입금 대비", inv ? pct(pnl / inv) : "-", cls(pnl)], ["추매한 거래", `${LROWS.filter((t) => t["추매일"]).length}건`, ""]].map(([k, v, c]) => `<div class="metric"><div class="t">${k}</div><div class="v ${c}">${v}</div></div>`).join("");
  let last = "";
  $("#lTable tbody").innerHTML = LROWS.map((t, i) => {
    const mm = t["매수일"].slice(0, 6), head = !m && mm !== last ? `<tr class="ghead"><td colspan="15">${mm.slice(0, 4)}년 ${+mm.slice(4)}월</td></tr>` : ""; last = mm;
    return head + `<tr class="row" data-i="${i}"><td>${ymd(t["매수일"])}</td><td><b>${esc(t["종목명"])}</b></td><td><b>${esc(t["기법"])}</b></td>
      <td><span class="pill ${String(t["등급"]).startsWith("시장중심") ? "core" : ""}">${esc(t["등급"])}</span></td><td class="lines">${esc(t["테마"] || "")}</td><td>${esc(t["전날구간"] || "")}</td>
      <td class="num ${cls(t["코스닥5일"])}">${pp(t["코스닥5일"], 1)}</td><td class="num"><span class="pill ${t["비중"] > 1 ? "k500" : t["비중"] < 1 ? "k150" : ""}">×${t["비중"]}</span></td>
      <td class="num">${fmt(t["매수가"])}</td><td class="lines">${t["추매일"] ? `${md(t["추매일"])} ${fmt(t["추매가"])}` : ""}</td><td>${md(t["매도일"])} ${fmt(t["매도가"])}</td><td class="lines">${esc(t["매도사유"])}${t["출처"] ? ' <span class="pill k150">이어 붙인 모의</span>' : ""}</td>
      <td class="num">${fmt(t["투입금"] / 1e4)}만</td><td class="num ${cls(t["수익률"])}"><b>${pp(t["수익률"])}</b></td><td class="num ${cls(t["손익"])}">${man(t["손익"])}</td></tr>`;
  }).join("");
  $$("#lTable tr.row").forEach((r) => r.addEventListener("click", () => { $$("#lTable tr.sel").forEach((x) => x.classList.remove("sel")); r.classList.add("sel"); showTrade(LROWS[+r.dataset.i]); }));
}
["#lMonth", "#lTech", "#lRes", "#lW"].forEach((s) => $(s).addEventListener("change", renderLog));
$("#lSearch").addEventListener("input", renderLog);
const iso = (d) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`;
async function showTrade(t) {
  const side = $("#lSide");
  side.innerHTML = `<h3>${esc(t["종목명"])} <span class="lines">${t["종목코드"]}</span></h3><div class="sub">${esc(t["기법"])} · ${esc(t["등급"])} · ${esc(t["테마"] || "테마 없음")}</div><div id="lChart" class="chart"></div>
    <div class="order"><span class="k">매수</span><span>${ymd(t["매수일"])} · ${fmt(t["매수수량"])}주 (비중 ×${t["비중"]}${t["가점"] != null ? ` · 가점 ${t["가점"]}개` : ""}, 전날 코스닥 5일 ${pp(t["코스닥5일"], 1)})</span><b>${fmt(t["매수가"])}</b>
    ${t["추매일"] ? `<span class="k">추매</span><span>${ymd(t["추매일"])} · ${fmt(t["추매수량"])}주</span><b>${fmt(t["추매가"])}</b>` : ""}
    <span class="k">매도</span><span>${t["매도일"] ? ymd(t["매도일"]) + " · " : ""}${esc(t["매도사유"])} · ${fmt(t["총수량"])}주</span><b>${t["매도가"] ? fmt(t["매도가"]) : "-"}</b>
    <span class="k">결과</span><span>투입 ${fmt(t["투입금"])}원</span><b class="${cls(t["손익"])}">${pp(t["수익률"])} · ${man(t["손익"])}</b></div>`;
  try {
    const ch = await loadChart(t["종목코드"]); const rows = ch.bars.rows, i0 = rows.findIndex((r) => r[0] >= iso(t["매수일"])), i1 = t["매도일"] ? rows.findIndex((r) => r[0] >= iso(t["매도일"])) : -1;
    const bars = { ...ch.bars, rows: rows.slice(Math.max(0, i0 - 60), Math.min(rows.length, (i1 < 0 ? rows.length : i1) + 15)) };
    const marks = [{ date: iso(t["매수일"]), type: "buy", price: t["매수가"], label: t["기법"] }];
    if (t["매도일"]) marks.push({ date: iso(t["매도일"]), type: "sell", price: t["매도가"] });
    if (t["추매일"]) marks.push({ date: iso(t["추매일"]), type: "buy", price: t["추매가"], label: "추매" });
    const hl = [{ y: t["매수가"], label: "매수", color: "#ff5d64", full: true }];
    if (t["매도가"]) hl.push({ y: t["매도가"], label: "매도", color: "#4f9bff", dash: true, full: true });
    if (t["추매가"]) hl.push({ y: t["추매가"], label: "추매", color: "#f4b942", dash: true, full: true });
    drawChart($("#lChart"), bars, { lines: ["ma3", "ma15", "ma20", "env_u", "env_l", "ich120"], marks, hlines: hl, mdDays: new Set(ch.md_days) });
  } catch (e) { $("#lChart").innerHTML = `<div class="err">${esc(e.message)}</div>`; }
}

renderLog();

/* ---------------- 다음날 후보 */
(function () {
  if (!window.N || !N.dates.length) { $("#nWarn").textContent = "후보 자료(data/next.js)가 없어요. next_cands.py를 먼저 돌려 주세요."; return; }
  const dates = N.dates.slice().reverse();
  $("#nDate").innerHTML = dates.map((d) => `<option value="${d}">${ymd(d)} → ${ymd(N.by[d].next)}</option>`).join("");
  const nameOf = {}; dates.forEach((d) => { N.by[d].rows.concat(N.by[d].leaders).forEach((r) => (nameOf[r.code] = r.name)); });
  const themeOf = {}; dates.forEach((d) => N.by[d].rows.concat(N.by[d].leaders).forEach((r) => { if (r.theme) themeOf[r.code] = r.theme; }));
  const n2c = Object.fromEntries(Object.entries({ ...D.names, ...nameOf }).map(([c, n]) => [n, c]));
  let ROWS = [], CROWS = [];
  const CAP = 1e8, acc = (v, d = 1) => (v * 100).toFixed(d) + "%";
  const SC = () => (+(($("#nBase") || {}).value || 0.05)) / 0.05;   // 1차 기준: 지금 일지 = 계좌 5%(500만)
  const MAXP = 0.125;   // 한 종목 1차 상한 = 지금 일지 최대(500만 × 2.5배 = 계좌 12.5%) — 기준을 키워도 집중은 늘리지 않음
  const B1 = (r) => Math.round(Math.min(r.b1 * SC(), Math.max(r.b1, MAXP * CAP))), B2 = (r) => (r.b2 ? Math.round(Math.min(r.b2 * SC(), Math.max(r.b2, MAXP * CAP))) : 0);
  const gradePill = (r) => `<span class="pill ${r.lead ? "core" : ""}">${esc(r.grade)}</span>` + (r.ex1 && r.ex1 <= 3 ? ` <span class="pill k150" title="최근 3개 md 날짜 안에 1등주였다가 지금은 아님">전 1등주(${r.ex1}일 전)</span>` : "");
  const wcell = (r) => `<b style="font-size:1.05em">계좌 ${acc(B1(r) / CAP)}</b>${B2(r) ? ` <span class="lines">+ 추매 ${acc(B2(r) / CAP)} = 최대 ${acc((B1(r) + B2(r)) / CAP)}</span>` : ""}<br><span class="pill ${r.wb >= 2.5 ? "k500" : r.wb < 1 ? "k150" : ""}" title="가점: ${esc((r.wb_pts || []).join(", ") || "없음")}${(r.wb_cut || []).length ? " / 줄임: " + esc(r.wb_cut.join(", ")) : ""}">×${r.wb}</span> <span class="count">1차 ${fmt(B1(r) / 1e4)}만${B2(r) ? ` · 추매 ${fmt(B2(r) / 1e4)}만` : ""}</span>`;
  const setHeld = () => { const v = N.by[$("#nDate").value]; $("#nHeld").value = v.held.map((h) => h["종목명"]).join(", "); };
  const pp = (x) => (x >= 0 ? "+" : "") + (x * 100).toFixed(2) + "%";
  const evSum = (r) => (r.ev_base || 0) + (r.ev_parts || []).reduce((a, x) => a + x[2], 0) + (r.ev_bonus || 0);
  const exitOf = (r) => r.k2l || r.tech === "무한종베" || r.tech === "K1" || r.tech === "K3" || !r.exit_rule ? (r.exit_rule || "") :
    `+${Math.round((r.tp_pct || 0.07) * 100)}% 익절 · 5일 · -15% 추매 → 평단 -5% 손절 · 평단 +3% 정리 · 첫 매수일부터 10일`;
  const pwCell = (r) => !r.uni ? "-" : `<b>${Math.round(r.uni.win * 100)}%</b><br><span class="count">보유 ${r.uni.hold}일(최대 ${r.uni.hmax})</span>`;
  const byPrio = (a, b) => (b.prio ?? -1) - (a.prio ?? -1);
  const prioCell = (r) => r.prio == null ? `<span class="lines">등급 밖</span>` : `<b>${esc((r.prio_txt || "").split(" · ")[0])}</b><br><span class="count">${esc((r.prio_txt || "").split(" · ")[1] || "")}</span>`;
  function tradeBox(r) {
    const u = r.uni;
    return `<div class="order" style="margin-top:8px"><span class="k">매매하면</span><span class="lines" style="grid-column:2/4"><b>매도:</b> ${esc(exitOf(r))}</span>` +
      `<span class="k">고른 이유</span><span class="lines" style="grid-column:2/4">${esc(r.prio_txt || "등급 밖")}</span>` +
      (u ? `<span class="k">비슷한 과거</span><span class="lines" style="grid-column:2/4">${esc(u.cell)} ${u.n.toLocaleString()}건 · 승률 ${Math.round(u.win * 100)}% · 평균 ${pp(u.avg)} · 보유 중앙 ${u.hold}일(최대 ${u.hmax}일) · 하위 25% ${pp(u.p25)} · 최악 ${pp(u.worst)}</span>` : "") +
      `<span class="k"></span><span class="lines" style="grid-column:2/4">비슷한 과거 값은 참고용(목표가 아님) · 매도는 기법별 규칙대로 · 일봉 모의 체결 기준</span></div>`;
  }
  function llmText(v, ok, okc, held, free) {
    const mk = v.next.slice(0, 6), card = (N.scorecard || {})[mk];
    const L = [];
    L.push(`# 종산 매매일지안 — ${ymd(v.date)} 이브닝 기준 · ${ymd(v.next)} 매매 후보 계산 자료`);
    L.push("검토용 · 투자 권유 아님. 아래 규칙만으로 판단하고, 고른 이유를 함께 적어 주세요.");
    L.push("");
    L.push("## 1. 규칙");
    L.push(`- 계좌 1억 · 보유 포함 최대 ${N.rule.slots}종목 · 같은 테마 ${N.rule.theme_cap}종목까지 · 이미 보유한 종목은 다시 사지 않음.`);
    L.push("- 종목 선택: 기대수익 문턱 없이 등급 순 — 시장중심 1등주 > 시장중심 2등주 > 일반 1등주(그 밖은 제외), 같은 칸은 그날 후보 안 차트 강도(일목120 이격·1-1 유지·60일 상한가·5일 대금) 순. 장중 지정가(SR·K2·K2+·K3·K5) 먼저, 종가 매수(무한종베·K1)는 지정가 체결 뒤 남은 빈칸에만(K1은 맨 뒤).");
    L.push("- 무한종베(원칙·짧은 매도): 전날 이브닝 md 시장중심 1·2등주 중 15:10~15:20에 양봉 · 종가가 60일 전고점보다 5%↑ 위 · 상한가 아님 → 종가 매수 500만 × 강도(60일 고가 10%↑ 돌파·윗꼬리 3% 이하 둘 다 1.5배 · 하나 1배 · 아님 0.5배). 매수 직후 익절 지정가 매수가+ATR(14일 평균 변동폭)×2와 자동 손절 매수가-ATR×1.5를 걸어 둠 · 다음 날 15:10에 60일 전고점 아래면 종가 정리 · 아니면 이틀째 종가 정리. 손절 뒤에도 조건이 다시 맞으면 다시 삼.");
    L.push("- K1: 15:10에 아래 후보별 조건(0.236선·0.5선) 충족 → 종가 매수 · 다음날 시가 +1%↑면 시가 매도, 아니면 +3% 익절, 아니면 다음날 종가. 2등주 제외.");
    L.push("- 지정가 기법: 지정가 닿으면 매수 · 익절 +7%(일반 1·2등주 +10%) · 5일, -15%에서 같은 금액 추매 → 평단 -5% 손절 · 평단 +3% 정리 · 첫 매수일부터 10일. K3는 1,000만 · +20% / -10% · 2일.");
    L.push("- 비중: 가점(좋은 기법 K5-2·K2+·K1 / 1등주 / 매수 전날 코스닥 5일 -1% 미만) 0~3개 → 0.5·1·1.5·2.5배. 코스닥 5일 +2.5% 초과 ×0.5, 일반 2등주 ×0.5, K1 강함·보통 테마 ×0.5.");
    L.push("");
    L.push(`## 2. 시장 상태(${ymd(v.date)})`);
    L.push(`- 코스닥 5일 등락 ${pct(v.kq5, 2)} → 비중 ×${v.weight} · 코스닥 일목120 괴리 ${v.kq_gap == null ? "-" : pct(v.kq_gap, 2)}`);
    L.push(`- 보유 ${held.length}종목 · 빈칸 ${free}칸 · 보유: ${v.held.map((h) => `${h["종목명"]}(${h["기법"]}, ${h["테마"] || "테마 없음"})`).join(", ") || "없음"}`);
    L.push("");
    const one = (r) => {
      if (r.exclude) return `- (제외) ${r.name}(${r.code}) · ${r.tech} · ${r.exclude}`;
      const parts = (r.ev_parts || []).map((x) => `${x[0]}=${x[1]}(${pp(x[2])})`).join(" · ");
      const head = `- ${r.name}(${r.code}) · ${r.tech} · ${r.grade} · 테마 ${r.theme || "없음"} · 전날 종가 ${fmt(r.close)}(${pct(r.chg, 1)})` +
        (r.kind === "close" ? "" : ` · 지정가 ${fmt(r.line)}(${pct(r.gap, 1)})`) + ` · 비중 ×${r.wb} · 1차 ${fmt(B1(r))}원`;
      return [head, `  고른 이유: ${r.prio_txt || "등급 밖"}`,
        `  매도: ${exitOf(r)}${r.uni ? ` · (참고) 비슷한 과거 ${r.uni.n}건 승률 ${Math.round(r.uni.win * 100)}% 평균 ${pp(r.uni.avg)} 보유 중앙 ${r.uni.hold}일` : ""}`,
        r.kind === "close" ? `  장 마감 전 조건: ${r.check}` : ""].filter(Boolean).join("\n");
    };
    const lim = v.rows.filter((r) => r.kind !== "close").sort(byPrio), cls_ = v.rows.filter((r) => r.kind === "close").sort(byPrio);
    L.push(`## 3. 지정가 후보(${lim.length}선, 통과 ${ok.length})`); lim.forEach((r) => L.push(one(r)));
    L.push(""); L.push(`## 4. 종가 매수 후보(무한종베·K1, ${cls_.length}선, 통과 ${okc.length})`); cls_.forEach((r) => L.push(one(r)));
    L.push(""); L.push("## 5. 부탁");
    L.push("1) 제외 사유 없는 후보를 등급 순(시장중심 1등주 → 시장중심 2등주 → 일반 1등주, 같은 칸은 차트 강도 순)으로, 같은 테마 2종목·빈칸 수 제한을 지켜 지정가 주문 목록과 종가 매수 후보 목록을 만들기. 2) 종가 매수 후보는 15:10 시세(시가·고가·저가·현재가)를 주면 조건 충족 여부를 판정.");
    return L.join("\n");
  }
  function render() {
    const v = N.by[$("#nDate").value], view = $("#nView").value, cap = N.rule.theme_cap, slots = N.rule.slots;
    const held = $("#nHeld").value.split(/[,，\s]+/).map((x) => x.trim()).filter(Boolean).map((x) => (/^\d{6}$/.test(x) ? x : n2c[x] || x));
    const heldTheme = held.map((c) => (v.held.find((h) => h["종목코드"] === c) || {})["테마"] || themeOf[c] || "");
    const free = Math.max(0, slots - held.length);
    const manual = held.filter((c) => !v.held.some((h) => h["종목코드"] === c));  // 모의 계좌에 없는데 칸에 들어간 종목(직접 입력·자동완성)
    const reserve = v.held.filter((h) => held.includes(h["종목코드"])).reduce((a, h) => a + (h["투입금"] || 0) + (!h["추매일"] && !["K3", "무한종베"].includes(h["기법"]) ? (h["투입금"] || 0) : 0), 0)
      + held.filter((c) => !v.held.some((h) => h["종목코드"] === c)).length * 1e7;
    const cashFree = Math.max(0, CAP - reserve);
    const ok = v.rows.filter((r) => !r.exclude && r.kind !== "close").sort(byPrio);
    const okc = v.rows.filter((r) => !r.exclude && r.kind === "close").sort(byPrio);
    const tcount = {}; heldTheme.forEach((t) => t && (tcount[t] = (tcount[t] || 0) + 1));
    let no = 0, hang = 0, amt = 0; const hc = new Set();
    ok.forEach((r) => {
      no += 1; r._no = no;
      if (held.includes(r.code)) r._st = [manual.includes(r.code) ? "보유 중(직접 입력)" : "보유 중", ""];
      else if (free <= 0) r._st = ["대기(빈칸 없음)", ""];
      else if (r.theme && (tcount[r.theme] || 0) >= cap) r._st = [`대기(${r.theme} 보유 ${cap}종목)`, ""];
      else { r._st = ["걸기", "go"]; hang += 1; if (!hc.has(r.code)) amt += B1(r); hc.add(r.code); }
    });
    let nc = 0;
    okc.forEach((r) => { nc += 1; r._no = nc; r._st = held.includes(r.code) ? ["보유 중", ""] : free <= 0 ? ["대기(빈칸 없음)", ""] : r.theme && (tcount[r.theme] || 0) >= cap ? [`대기(${r.theme} 보유 ${cap}종목)`, ""] : ["종가 확인", "go"]; });
    ROWS = view === "all" ? ok.concat(v.rows.filter((r) => r.exclude && r.kind !== "close").sort(byPrio)) : ok;
    CROWS = view === "all" ? okc.concat(v.rows.filter((r) => r.exclude && r.kind === "close").sort(byPrio)) : okc;
    const w = v.weight, nLead = new Set(v.leaders.map((x) => x.theme)).size;
    const res = v.rows.some((r) => r.real);
    $("#nWarn").innerHTML = `<b>검토용 · 투자 권유 아님</b> · 종산 매매보드 미반영. 기준일 ${ymd(v.date)} 이브닝 md와 그날까지 일봉으로 계산했어요. 지정가는 기준일 지표로 구한 값이라 <b>다음 날 15일선·20일선이 움직이면 몇 호가 달라질 수 있어요</b>. 호가 단위 맞춤 전 가격이에요. <b>현금이 노는 날이 많은 건 정상</b>이에요(1·2등주 신호가 지정가에 닿는 날이 드묾). 「1차 기준(계좌 %)」으로 크기를 고르세요(보유 종목 금액은 모의 계좌 그대로).` +
      (res ? ` 다음 거래일 ${ymd(v.next)} 일봉이 이미 있어 <b>「다음날 결과」에 저가 기준 체결 여부</b>를 적었어요.` : "") +
      (v.date >= N.journal_end ? ` 모의 계좌 보유는 매매일지(~${ymd(N.journal_end)} 신호) 뒤를 같은 규칙으로 이어 붙인 값이에요(무한종베·K1 빠짐).` : "");
    $("#nMetrics").innerHTML = [["다음 거래일", ymd(v.next), `기준일 ${ymd(v.date)}`, ""], ["코스닥 5일", pct(v.kq5, 1), (v.kq5 < -0.01 ? "가점 +1(-1%↓ 하락 뒤)" : v.kq5 > 0.025 ? "비중 ×0.5(+2.5%↑ 급등 뒤)" : "가점·줄임 없음"), cls(v.kq5)],
      ["보유 · 빈칸", `${held.length} · ${free}`, manual.length ? `직접 입력: ${manual.map((c) => nameOf[c] || D.names[c] || c).join(", ")} — 모의 계좌엔 없음` : `최대 ${slots}종목(꼭 채우지 않음) · 모의 계좌 그대로`, manual.length ? "neg" : ""], ["남은 현금", `${fmt(cashFree / 1e4)}만`, `1억 - 보유 투입 - 보유 종목 추매 예정 몫 (${acc(cashFree / CAP, 0)})`, ""], ["걸 주문", `${hang}건`, `종목 ${hc.size}개 · 1차 합 ${fmt(amt / 1e4)}만(계좌 ${acc(amt / CAP, 0)}) — 체결로 현금이 차면 남은 주문 취소`, ""],
      ["종가 판단 후보", `${okc.length}건`, `통과 / 전체 ${okc.length} / ${v.rows.filter((r) => r.kind === "close").length}`, ""], ["통과 / 전체 선", `${ok.length} / ${v.rows.filter((r) => r.kind !== "close").length}`, "등급 안(시장중심 1·2등주·일반 1등주) · 조건 충족", ""], ["시장중심 테마", `${nLead}개`, "1-1 5일↑ 종목 2개↑ 테마", ""]]
      .map(([t, val, s, c]) => `<div class="metric"><div class="t">${t}</div><div class="v ${c}">${val}</div><div class="s">${s}</div></div>`).join("");
    $("#nInfo").textContent = `만든 시각 ${N.built}`;
    $("#nTable tbody").innerHTML = ROWS.map((r, i) => {
      const exit = r.tech === "K3" ? `+20% ${fmt(r.tp)} / -10% ${fmt(r.sl)} / 2일` : r.k2l ? `대장 모으기 · 평단 +5% · 대금 반등 매도 · 15일` : `+${Math.round((r.tp_pct || 0.07) * 100)}% ${fmt(r.tp)} · 5일 · -15% ${fmt(r.add)} 추매`;
      const st = r.exclude ? `<span class="pill" title="${esc(r.exclude)}">제외</span>` : `<span class="pill ${r._st[1]}">${esc(r._st[0])}</span>`;
      const real = r.filled == null ? "-" : r.filled ? `<b class="pos">닿음</b> <span class="lines">저가 ${fmt(r.real[1])}</span>${r.journal ? ' <span class="pill core">일지 매수</span>' : ""}` : `<span class="lines">안 닿음 · 저가 ${fmt(r.real[1])}</span>`;
      return `<tr class="row ${r.exclude ? "dim" : ""}" data-i="${i}"><td class="num">${r.exclude ? "" : r._no}</td><td>${st}</td><td><b>${esc(r.name)}</b> <span class="lines">${r.code}</span></td><td><b>${esc(r.tech)}</b></td>
        <td>${gradePill(r)}</td><td class="lines">${esc(r.theme || "")}</td><td>${esc(r.zone_prev || "")}</td><td class="num">${fmt(r.close)} <span class="lines ${cls(r.chg)}">${pct(r.chg, 1)}</span></td>
        <td class="num"><b>${fmt(r.line)}</b></td><td class="num ${cls(r.gap)}">${pct(r.gap, 1)}</td><td class="lines">${prioCell(r)}</td><td class="num">${pwCell(r)}</td>
        <td class="num">${wcell(r)}</td><td class="lines">${exit}</td><td>${r.exclude ? `<span class="lines">${esc(r.exclude)}</span>` : real}</td></tr>`;
    }).join("") || `<tr><td colspan="15" class="empty">통과한 선이 없어요. 「제외된 선까지」로 바꾸면 이유가 보여요.</td></tr>`;
    $$("#nTable tr.row").forEach((tr) => tr.addEventListener("click", () => { $$("#nTable tr.sel, #nClose tr.sel").forEach((x) => x.classList.remove("sel")); tr.classList.add("sel"); showCand(ROWS[+tr.dataset.i], v); }));
    $("#nClose tbody").innerHTML = CROWS.map((r, i) => {
      const st = r.exclude ? `<span class="pill" title="${esc(r.exclude)}">제외</span>` : `<span class="pill ${r._st[1]}">${esc(r._st[0])}</span>`;
      const real = r.filled == null ? "-" : r.filled ? `<b class="pos">조건 충족·종가 매수</b> <span class="lines">${fmt(r.entry)}</span>${r.journal ? ' <span class="pill core">일지 매수</span>' : ""}` : `<span class="lines">조건 안 맞음${r.real ? ` · 종가 ${fmt(r.real[2])}` : ""}</span>`;
      return `<tr class="row ${r.exclude ? "dim" : ""}" data-i="${i}"><td class="num">${r.exclude ? "" : r._no}</td><td>${st}</td><td><b>${esc(r.name)}</b> <span class="lines">${r.code}</span></td><td><b>${esc(r.tech)}</b></td>
        <td>${gradePill(r)}</td><td class="lines">${esc(r.theme || "")}</td><td class="num">${fmt(r.close)} <span class="lines ${cls(r.chg)}">${pct(r.chg, 1)}</span></td>
        <td class="lines">${prioCell(r)}</td><td class="num">${pwCell(r)}</td><td class="num">${wcell(r)}</td>
        <td class="lines">${esc(r.exclude || r.check)}${!r.exclude && ok.some((x) => x.code === r.code) ? `<br><b style="color:var(--amber)">같은 종목 지정가(${ok.filter((x) => x.code === r.code).map((x) => x.tech + " " + fmt(x.line)).join(", ")})가 먼저 체결되면 이 종가 매수는 건너뜀</b>` : ""}<br><span class="count">${esc(r.detail || "")}</span></td><td>${r.exclude ? "" : real}</td></tr>`;
    }).join("") || `<tr><td colspan="12" class="empty">통과한 종가 판단 후보가 없어요.</td></tr>`;
    $("#nLLM").value = llmText(v, ok, okc, held, free);
    $("#nLLMInfo").textContent = `${(v.rows || []).length}개 선 · ${$("#nLLM").value.length.toLocaleString()}자`;
    $$("#nClose tr.row").forEach((tr) => tr.addEventListener("click", () => { $$("#nTable tr.sel, #nClose tr.sel").forEach((x) => x.classList.remove("sel")); tr.classList.add("sel"); showCand(CROWS[+tr.dataset.i], v); }));
    const H = v.held;
    const hrow = (h) => `<tr><td><b>${esc(h["종목명"])}</b></td><td>${esc(h["기법"])}</td><td>${ymd(h["매수일"])}</td><td class="num">${fmt(h["매수가"])}</td><td class="lines">${h["매도일"] ? `${ymd(h["매도일"])} ${esc(h["매도사유"])}` : esc(h["매도사유"])}</td><td class="num ${cls(h["손익"])}">${man(h["손익"])}</td></tr>`;
    $("#nHeldTable").innerHTML = `<thead><tr><th>종목</th><th>기법</th><th>매수</th><th class="num">매수가</th><th>매도</th><th class="num">손익</th></tr></thead><tbody>` +
      (H.map(hrow).join("") || `<tr><td colspan="6" class="empty">보유 없음</td></tr>`) + "</tbody>" +
      (v.bought && v.bought.length ? `<tbody><tr class="ghead"><td colspan="6">${ymd(v.next)} 모의 체결</td></tr>${v.bought.map(hrow).join("")}</tbody>` : "");
    let lt = "";
    $("#nLead").innerHTML = `<thead><tr><th>테마</th><th>종목</th><th>등급</th><th class="num">강도</th></tr></thead><tbody>` + v.leaders.map((x) => {
      const head = x.theme !== lt ? `<tr class="ghead"><td colspan="4">${esc(x.theme)} <span class="count">1-1 5일↑ ${x.nrun}종목</span></td></tr>` : ""; lt = x.theme;
      return head + `<tr><td></td><td><b>${esc(x.name)}</b> <span class="lines">${x.code}</span></td><td><span class="pill ${String(x.grade).startsWith("전 1등주") ? "k150" : "core"}">${esc(x.grade)}</span></td><td class="num">${x.score == null ? "-" : x.score.toFixed(2)}</td></tr>`;
    }).join("") + "</tbody>";
  }
  async function showCand(r, v) {
    const side = $("#nSide");
    side.innerHTML = `<h3>${esc(r.name)} <span class="lines">${r.code}</span></h3><div class="sub">${esc(r.tech)} · ${esc(r.grade)} · ${esc(r.theme || "테마 없음")} · ${esc(r.prio_txt || "등급 밖")}</div><div id="nChart" class="chart"></div>
      <div class="order">${r.kind === "close" ? `<span class="k">종가 판단</span><span style="grid-column:2/4">${ymd(v.next)} ${esc(r.check)} · ${fmt(B1(r))}원(추천 ×${r.wb}, 계좌 ${acc(B1(r) / CAP)})</span>` : `<span class="k">지정가</span><span>${ymd(v.next)} 장 시작 전 · 1차 ${fmt(B1(r))}원(추천 ×${r.wb}, 계좌 ${acc(B1(r) / CAP)})</span><b>${fmt(r.line)}</b>`}
      <span class="k">비중 근거</span><span class="lines" style="grid-column:2/4">가점 ${(r.wb_pts || []).length}개: ${esc((r.wb_pts || []).join(", ") || "없음")}${(r.wb_cut || []).length ? " · 줄임: " + esc(r.wb_cut.join(", ")) : ""} → 사다리 0.5·1·1.5·2.5배 · 현금 모자라면 줄임</span>
      ${r.k2l ? `<span class="k">모으기</span><span class="lines" style="grid-column:2/4">테마 대장 K2 — 대금이 전날보다 줄고 종가가 전날보다 낮은 날 종가에 ${fmt(B1(r))}원씩 추가(최대 6단위·합계 3,000만, 추매 예정 몫 ${fmt(B2(r))}원). 매수일이 고점 다음날 -8%↓ 장대음봉이면 추가 없음. 매도: 장중 평단 +5% · 대금 늘며 양봉으로 전날보다 높게 마감한 날 종가 · 15일째 종가 · 손절선 없음</span>` : ""}
      ${r.add ? `<span class="k">추매</span><span>-15% 닿으면 ${fmt(B2(r))}원(계좌 ${acc(B2(r) / CAP)}) → 평단 -5% 손절 · 평단 +3% 정리 · 10일</span><b>${fmt(r.add)}</b>` : ""}
      ${r.tp ? `<span class="k">익절</span><span>${r.tech === "K3" ? "+20% · 2일 보유" : r.kind === "close" ? `매수가 +${Math.round((r.tp_pct || 0.07) * 100)}% · 5일 보유(추매 전, 값은 0.236선 기준)` : (r.k2l ? `평단 +5%(값은 1차 기준) · 15일` : `+${Math.round((r.tp_pct || 0.07) * 100)}% · 5일 보유(추매 전)`)}</span><b>${fmt(r.tp)}</b>` : `<span class="k">매도</span><span>다음 날 시가 전량</span><b></b>`}
      ${r.sl ? `<span class="k">손절</span><span>-10%</span><b>${fmt(r.sl)}</b>` : ""}
      <span class="k">근거</span><span class="lines" style="grid-column:2/4">${r.k2info ? `<b>${esc(r.k2info)}</b> · ` : ""}${esc(r.detail || "")}${r.drop20 != null ? ` · 20일 고점 대비 ${pct(r.drop20, 1)}` : ""}${r.since != null ? ` · 셋업 뒤 ${r.since}일` : ""} · 앞번 K 반등 ${esc(r.prevKc)}${r.tv5 != null ? ` · 5일 대금 ${fmt(r.tv5)}억` : ""}</span>
      ${r.exclude ? `<span class="k">제외</span><span class="neg" style="grid-column:2/4">${esc(r.exclude)}</span>` : ""}</div>
      ${tradeBox(r)}`;
    try {
      const ch = await loadChart(r.code); const rows = ch.bars.rows, i1 = rows.findIndex((x) => x[0] > iso(v.date));
      const end = i1 < 0 ? rows.length : Math.min(rows.length, i1 + 1);
      const bars = { ...ch.bars, rows: rows.slice(Math.max(0, end - 90), end) };
      const hl = [{ y: r.line, label: r.tech === "무한종베" ? "통과 최소 종가" : r.kind === "close" ? "0.236선" : "지정가", color: "#ff5d64", full: true }];
      if (r.tp) hl.push({ y: r.tp, label: "익절", color: "#3ccf8e", dash: true, full: true });
      if (r.add) hl.push({ y: r.add, label: "추매", color: "#f4b942", dash: true, full: true });
      if (r.sl) hl.push({ y: r.sl, label: "손절", color: "#4f9bff", dash: true, full: true });
      drawChart($("#nChart"), bars, { lines: ["ma3", "ma15", "ma20", "env_u", "env_l", "ich120"], marks: [], hlines: hl, mdDays: new Set(ch.md_days) });
    } catch (e) { $("#nChart").innerHTML = `<div class="err">${esc(e.message)}</div>`; }
  }
  $("#nDate").addEventListener("change", () => { setHeld(); render(); $("#nSide").innerHTML = '<div class="empty">후보를 고르면 차트에 지정가·추매·익절·손절 선이 나와요.</div>'; });
  $("#nLLMCopy").addEventListener("click", async () => { const t = $("#nLLM"); t.select(); try { await navigator.clipboard.writeText(t.value); $("#nLLMInfo").textContent = "복사했어요"; } catch (e) { document.execCommand("copy"); $("#nLLMInfo").textContent = "복사했어요"; } });

  $("#nView").addEventListener("change", render);
  $("#nBase").addEventListener("change", () => { render(); const sel = $("#nTable tr.sel, #nClose tr.sel"); $("#nSide").innerHTML = '<div class="empty">후보를 고르면 차트에 지정가·추매·익절·손절 선이 나와요.</div>'; });
  $("#nHeld").addEventListener("change", render);
  setHeld(); render();
})();
