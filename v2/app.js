/* 종산 매매일지 · 대장 모으기 (2026 확신차등 개선안) */
const J = window.J, S = J.summary;
const $ = (s) => document.querySelector(s);
const won = (x) => (x == null || isNaN(x) ? "-" : `${Math.round(x).toLocaleString("ko-KR")}원`);
const man = (x) => (x == null ? "-" : `${(x / 1e4).toLocaleString("ko-KR", { maximumFractionDigits: 1 })}만`);
const pct = (x, d = 1) => (x == null ? "-" : `${(x * 100).toFixed(d)}%`);
const cls = (x) => (x > 0 ? "pos" : x < 0 ? "neg" : "");
const ymd = (d) => (d ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}` : "");
const esc = (s) => String(s ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
const metric = (t, v, s = "", c = "") => `<div class="metric"><div class="t">${t}</div><div class="v ${c}">${v}</div><div class="s">${s}</div></div>`;

document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => {
  document.querySelectorAll(".tab").forEach((x) => x.classList.toggle("active", x === b));
  document.querySelectorAll(".tab-page").forEach((p) => (p.hidden = p.id !== `tab-${b.dataset.tab}`));
}));

/* 성과 (2026 비교) */
const posMonths = J.monthly.filter((m) => m.jb + m.mo > 0).length;
const worstMonth = Math.min(...J.monthly.map((m) => m.jb + m.mo));
$("#pBanner").innerHTML =
  `<b>2026년 확신차등 개선안 요약 (${ymd(S.start)} ~ ${ymd(S.end)})</b> · ` +
  `기존 대장모으기 <b>${man(S.orig_total)}</b> → 개선안 <b>${man(S.total)}</b> (<b class="${cls(S.diff_total)}">+${man(S.diff_total)} / +${((S.diff_total / S.orig_total) * 100).toFixed(1)}%</b>) · ` +
  `<b>${posMonths}/${J.monthly.length}개월 전월 플러스</b> · 최악월 <b>${man(worstMonth)}</b><br>` +
  `적용 규칙: ① <b>C급 제외·축소</b>(종배 1,000억 미만 · 후발주 · 2구간 비1등주 종배 제외 <b>${S.dropped_jb}건</b>, 과거 1등주 모으기 0.5배 <b>${S.c_mo_count}건</b>) · ` +
  `② <b>A급 집중 1.5배</b>(1등주·근접2등주 1-1 구간 & 대금/동반강세: 종배 ${S.a_jb_count}건 · 모으기 ${S.a_mo_count}건) · ` +
  `③ <b>1구간 A급 종배만 반트레일링</b>(50% 시가 익절 + 50% 종가 -5% / +15%·-7% 트레일링, 모으기·K5-2는 현행 단기 익절 유지)`;

$("#pMetrics").innerHTML = [
  metric("2026 합계 (개선안)", man(S.total), `기존 ${man(S.orig_total)} 대비 +${man(S.diff_total)}`, cls(S.total)),
  metric("종베 (개선)", pct(S.jb_win), `${S.jb_n}건(제외 ${S.dropped_jb}) · ${man(S.jb_pnl)}`, cls(S.jb_pnl)),
  metric("모으기 (사이클)", pct(S.mo_win), `${S.mo_n}회 · ${man(S.mo_pnl)} · 매도 ${S.mo_sell_n}건 승률 ${pct(S.mo_sell_win)}`, cls(S.mo_pnl)),
  metric("K5-2 (현행 유지)", pct(S.k52_win), `${S.k52_n}건 · ${man(S.k52_pnl)}`, cls(S.k52_pnl)),
  metric("최악월 손익", man(worstMonth), `${posMonths}/${J.monthly.length}개월 플러스`, cls(worstMonth)),
  metric("가장 나쁜 모으기", man(S.worst), "한 사이클 손익", "neg"),
].join("");

$("#mT").innerHTML = `<tr><th>월</th><th class="num">종베</th><th class="num">모으기·K5-2</th><th class="num">개선 합계</th><th class="num">기존 합계</th><th class="num">차이</th><th class="num">건</th><th class="num">승률</th></tr>` +
  J.monthly.map((m) => {
    const tot = m.jb + m.mo, diff = tot - (m.orig || 0);
    return `<tr><td>${m.m.slice(0, 4)}-${m.m.slice(4)}</td><td class="num ${cls(m.jb)}">${man(m.jb)}</td><td class="num ${cls(m.mo)}">${man(m.mo)}</td>` +
      `<td class="num ${cls(tot)}"><b>${man(tot)}</b></td><td class="num">${man(m.orig)}</td><td class="num ${cls(diff)}">${diff >= 0 ? "+" : ""}${man(diff)}</td>` +
      `<td class="num">${m.n}</td><td class="num">${pct(m.win)}</td></tr>`;
  }).join("");

const th = {};
J.trades.filter((t) => ["종배", "모으기", "K5-2"].includes(t.kind)).forEach((t) => {
  th[t.theme] = th[t.theme] || { n: 0, p: 0, w: 0 };
  th[t.theme].n++; th[t.theme].p += t.pnl; th[t.theme].w += t.ret > 0;
});
$("#thT").innerHTML = `<tr><th>테마</th><th class="num">건</th><th class="num">승률</th><th class="num">손익</th></tr>` +
  Object.entries(th).sort((a, b) => b[1].p - a[1].p).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="num">${v.n}</td><td class="num">${pct(v.w / v.n)}</td><td class="num ${cls(v.p)}">${man(v.p)}</td></tr>`).join("");

/* 오늘 할 일 */
$("#tWarn").innerHTML = `<b>${ymd(S.next)} 장 마감 전(15:10) 판단용 (확신차등 개선안)</b> · ${ymd(S.end)} 종가 기준 · 현재 코스피 상태: <b>${J.kp_z1_last ? "🟢 1구간(일목120 위)" : "🔴 2구간(일목120 아래 — 비대장 종베 중단, 1등주만 단기익절)"}</b>`;
$("#tMetrics").innerHTML = [
  metric("시장중심 테마", J.mc.map((m) => m.theme).join(" · "), "상위 3개 테마"),
  metric("보유", `${J.hold.length}건`, J.hold.map((h) => h.name).join(", ")),
  metric("매수 후보", `${J.cand.length}종목`, `A급 ${J.cand.filter((c) => (c.tier || "").startsWith("A급")).length} · B급 ${J.cand.filter((c) => (c.tier || "").startsWith("B급")).length} · C급 ${J.cand.filter((c) => (c.tier || "").startsWith("C급")).length}`),
  metric("종베 (올해)", pct(S.jb_win), `${S.jb_n}건 · ${man(S.jb_pnl)}`),
  metric("모으기 (올해)", pct(S.mo_win), `${S.mo_n}회 · ${man(S.mo_pnl)}`),
  metric("K5-2 (올해)", pct(S.k52_win), `${S.k52_n}건 · ${man(S.k52_pnl)}`),
  metric("대형주 추세", J.big.regime ? "국면 중" : "국면 아님", `코스피 대금 ${J.big.ratio.toFixed(2)}배 · 올해 ${J.big.n}건 ${man(S.big_pnl)}`, J.big.regime ? "pos" : ""),
].join("");

$("#hCount").textContent = `${J.hold.length}건`;
$("#hold").innerHTML = J.hold.length ? J.hold.map((h) => {
  const head = h.type === "종베" || h.type === "K5-2" || h.type === "대형주"
    ? `${ymd(h.day)} ${h.type === "K5-2" ? "매수" : "종가"} ${won(h.entry)} · ${won(h.amt)}`
    : `첫 매수 ${ymd(h.first)} · ${h.buys}번 · 평단 <b>${won(h.avg)}</b> · ${won(h.amt)} · 남은 한도 ${won(Math.max(h.room, 0))}${h.brk ? " · <b class='neg'>추세 이탈 대기</b>" : ""}`;
  return `<div class="card hcard"><h4>${esc(h.name)} <span class="pill">${h.code}</span> <span class="pill core">${h.type}</span> <span class="pill">${esc(h.theme)} · ${h.role}</span></h4>
    <div class="lines">${head}</div><ul>${h.rules.map((r) => `<li>${esc(r)}</li>`).join("")}</ul></div>`;
}).join("") : `<div class="empty">보유 없음</div>`;

$("#cCount").textContent = `${J.cand.length}종목`;
$("#cand").innerHTML = J.cand.length ? J.cand.map((c) => {
  const k = c.lv;
  const tierCls = (c.tier || "").startsWith("A급") ? "tier-a" : (c.tier || "").startsWith("C급") ? "tier-c" : "";
  return `<div class="card hcard"><h4>${esc(c.name)} <span class="pill">${c.code}</span> <span class="pill">${esc(c.theme)} · ${esc(c.kind)}</span> <span class="pill ${tierCls}">${esc(c.tier || "B급")}</span></h4>
    <div class="lines">어제 종가 <b>${won(k.close)}</b> · 대금 ${Math.round(k.tv).toLocaleString()}억 · ${k.zone} · 테마 순위 ${c.rk} · 1-1 ${c.run11}일 연속</div>
    <div class="cond a"><span class="tag">A 종베 ${man(c.jb_amt)}</span>1-1 ≥ <b>${won(k.env11)}</b> · 양봉 · ≥ <b>${won(k.m3)}</b>(3일선) · <b>대금 1,000억↑(2,000억↑ A급)</b></div>
    ${c.only_jb ? `<div class="cond b"><span class="tag">종베용</span>5일 대금 ${Math.round(c.tv5).toLocaleString()}억 · 지수 2구간이면 비대장 종베 제외</div>` : `<div class="cond b"><span class="tag">B 눌림 모으기 ${man(c.mo_amt)}</span>현재가 &lt; <b>${won(k.m3)}</b> · 대금 감소 · ≥ ${won(k.ich)}(일목120)</div>`}</div>`;
}).join("") : `<div class="empty">후보 없음</div>`;

$("#kCount").textContent = `${J.k52.length}종목`;
$("#k52").innerHTML = J.k52.length ? `<table class="tbl"><tr><th>종목</th><th>테마</th><th class="num">내일 엔벨 하단</th><th class="num">어제 종가 대비</th><th class="num">금액</th></tr>` +
  J.k52.map((r) => `<tr><td>${esc(r.name)} <span class="pill">${r.code}</span></td><td>${esc(r.theme || "-")}</td><td class="num"><b>${won(r.line)}</b></td><td class="num">${(r.gap * 100).toFixed(1)}%</td><td class="num">${man(r.amt)}</td></tr>`).join("") + "</table>"
  : `<div class="empty">대기 종목 없음</div>`;

const WHEN = [["open", "① 장 시작(9:00) — 시가 보고", "전날 저녁에 조건 확인, 시가가 나오면 바로"],
              ["intra", "② 장중 — 지정가 걸어 두기", "아침에 걸어 두고 닿으면 체결"],
              ["close", "③ 15:10~15:20 — 종가 판단", "15:10 현재가로 판단해 동시호가(15:20~15:30)에 주문"]];
$("#orders").innerHTML = WHEN.map(([w, t, s]) => {
  const rows = J.orders.filter((o) => o.when === w).sort((a, b) => (a.side !== b.side ? (a.side === "매도" ? -1 : 1) : (a.src === "K5-2") - (b.src === "K5-2")));
  return `<div class="ostep"><div class="ohead"><b>${t}</b><span>${s}</span><span class="count">${rows.length}건</span></div>` +
    (rows.length ? `<table class="otbl"><tr><th>매수/매도</th><th>종목</th><th class="num">가격</th><th class="num">금액</th><th>조건</th></tr>` +
      rows.map((o) => `<tr><td><span class="bs ${o.side === "매수" ? "buy" : "sell"}">${o.side}</span><span class="pill">${esc(o.src)}</span></td>
        <td><b>${esc(o.name)}</b> <span class="faint">${o.code}</span></td><td class="num">${o.price == null ? "시가·종가" : `<b>${won(o.price)}</b>`}</td>
        <td class="num">${o.amt == null ? "-" : man(o.amt)}</td><td class="ocond">${esc(o.cond)}</td></tr>`).join("") + "</table>"
      : `<div class="empty small">없음</div>`) + "</div>";
}).join("");

/* 시장중심·대장 */
$("#leadT").innerHTML = `<tr><th>테마</th><th class="num">강도</th><th>대장</th><th class="num">60일 1-1 날수</th><th class="num">1-1 대금(억)</th></tr>` +
  J.leaders.map((r) => `<tr><td>${esc(r.theme)}</td><td class="num">${(J.mc.find((m) => m.theme === r.theme)?.power ?? 0).toFixed(1)}</td><td>${esc(r.name)} <span class="pill">${r.code}</span></td><td class="num">${r.d11 == null ? "-" : Math.round(r.d11)}</td><td class="num">${r.tv11 == null ? "-" : Math.round(r.tv11).toLocaleString()}</td></tr>`).join("");
$("#jb5T").innerHTML = `<tr><th>테마</th><th class="num">순위</th><th>종목</th><th class="num">5일 대금(억)</th><th>개선안 적용</th></tr>` +
  J.jb5.map((r) => `<tr><td>${esc(r.theme)}</td><td class="num">${r.r}</td><td>${esc(r.name)} <span class="pill">${r.code}</span></td><td class="num">${Math.round(r.tv5).toLocaleString()}</td><td>${r.lead ? "1등주/대장 기준(1,000억↑)" : "1구간 & 1,000억↑일 때만 180만"}</td></tr>`).join("");
$("#watchT").innerHTML = `<tr><th>날짜</th><th>종목</th><th>테마</th><th class="num">1-1 며칠째</th><th class="num">대금(억)</th><th class="num">종가</th><th>종베 모양</th><th class="num">다음 날 시가</th></tr>` +
  (J.watch.map((r) => `<tr><td>${ymd(r.d)}</td><td>${esc(r.name)} <span class="pill">${r.code}</span></td><td>${esc(r.theme)}</td><td class="num">${r.run}</td><td class="num">${Math.round(r.tv).toLocaleString()}</td><td class="num">${won(r.close)}</td><td>${esc(r.sig)}</td><td class="num ${cls(r.nxt)}">${r.nxt == null ? "-" : pct(r.nxt)}</td></tr>`).join("") || `<tr><td colspan="8">최근 5거래일 해당 종목 없음</td></tr>`);

/* 매매 기록 */
function drawTrades() {
  const q = $("#fQ").value.trim(), k = $("#fK").value, w = $("#fW").value;
  const rows = J.trades.filter((t) => (!q || t.name.includes(q) || (t.theme || "").includes(q) || t.code.includes(q) || (t.why || "").includes(q)) && (!k || t.kind === k) && (!w || (w === "w" ? t.ret > 0 : t.ret <= 0))).slice().reverse();
  const win = rows.filter((t) => t.ret > 0).length, pnl = rows.reduce((a, t) => a + t.pnl, 0);
  $("#fInfo").innerHTML = `${rows.length}건 · 승률 ${rows.length ? pct(win / rows.length) : "-"} · 손익 <b class="${cls(pnl)}">${man(pnl)}</b>`;
  $("#trT").innerHTML = `<tr><th>매도일</th><th>종목</th><th>테마</th><th>구분</th><th>매수일</th><th class="num">매수가(평단)</th><th class="num">매도가</th><th class="num">수익률</th><th class="num">손익</th><th>사유(등급 포함)</th></tr>` +
    rows.map((t) => `<tr><td>${ymd(t.out)}</td><td>${esc(t.name)}</td><td>${esc(t.theme)}</td><td>${t.kind}</td><td>${ymd(t.buy_day)}</td><td class="num">${won(t.buy)}</td><td class="num">${won(t.sell)}</td><td class="num ${cls(t.ret)}">${t.ret.toFixed(2)}%</td><td class="num ${cls(t.pnl)}">${man(t.pnl)}</td><td class="lines">${esc(t.why)}</td></tr>`).join("");
}
["#fQ", "#fK", "#fW"].forEach((s) => $(s).addEventListener("input", drawTrades)); drawTrades();

/* 일별 일지 */
function drawLog() {
  const q = $("#gQ").value.trim(), d0 = $("#gD").value.trim();
  const rows = J.logs.filter((r) => (!q || r.name.includes(q) || (r.theme || "").includes(q)) && (!d0 || r.d >= d0)).slice().reverse().slice(0, 1500);
  $("#gInfo").textContent = `${rows.length}줄(최근 1,500줄까지)`;
  $("#lgT").innerHTML = `<tr><th>날짜</th><th>종목</th><th>테마</th><th>판정</th><th>구간</th><th class="num">종가</th><th class="num">등락</th><th class="num">대금(억)</th><th>매매</th><th class="num">평단</th><th class="num">평가(만)</th></tr>` +
    rows.map((r) => `<tr><td>${ymd(r.d)}</td><td>${esc(r.name)}</td><td>${esc(r.theme)}</td><td>${esc(r.kind)}</td><td>${r.zone}</td><td class="num">${won(r.close)}</td><td class="num ${cls(r.chg)}">${r.chg.toFixed(1)}%</td><td class="num">${r.tv.toLocaleString()}</td><td class="lines">${esc(r.act)}</td><td class="num">${r.avg ? won(r.avg) : ""}</td><td class="num ${cls(r.ev)}">${r.ev == null ? "" : r.ev.toFixed(1)}</td></tr>`).join("");
}
["#gQ", "#gD"].forEach((s) => $(s).addEventListener("input", drawLog)); drawLog();

/* 개선 규칙 */
const RULES = [
  ["🔥 A급 (1.5배 집중)", "1등주·근접 2등주 + 1-1 구간 + 거래대금(종배 2,000억↑ / 모으기 700억↑) 또는 같은 테마 동시 1-1 7개↑ → 기본 비중의 1.5배 배팅"],
  ["🚀 A급 종배 반트레일링", "코스피 1구간(일목120 위) + A급 종배(2,000억↑)일 때만: 50%는 기존대로 다음날 시가 익절, 나머지 50%는 종가 -5% 손절 & +15% 도달 후 고점 대비 -7% 종가 트레일링(최대 20일). 지수 2구간 종배는 100% 현행 단기 익절"],
  ["✅ B급 (1.0배 기본)", "1,000~2,000억 종배, 300~700억 모으기, 지수 2구간 1등주 등 → 기존 비중(1.0배) + 100% 현행 단기 익절로 높은 승률과 빠른 회전 유지"],
  ["⛔ C급 (제외·축소)", "① 1,000억 미만 종배 제외(2026년 99건 -105만 손실 구간) ② 후발주 종배 제외 ③ 코스피 2구간 비1등주(종베용·2~3등주·과거1등주) 종배 제외 ④ 과거 1등주 모으기 비중 0.5배 축소"],
  ["모으기 · K5-2 청산", "현행 단기 익절(+5% / 3일 본절 / K5-2 +3%·+7%) 그대로 유지하여 89~91% 승률과 현금 회전율 보존"],
  ["V25 병행 (별도)", "V25 약세청산안은 현행 자동 신호(3국면 & RSI≥45) 그대로 별도 계좌/슬롯 병행 — 상승장 대형 추세 보너스 담당"],
  ["2026년 검증 결과", `기존 ${man(S.orig_total)} → 개선안 ${man(S.total)} (+${man(S.diff_total)} / +${((S.diff_total / S.orig_total) * 100).toFixed(1)}%) · 12/12개월 전월 플러스 · 최악월 ${man(worstMonth)} · 종베 ${S.jb_n}건 ${man(S.jb_pnl)} · 모으기 ${S.mo_n}회 ${man(S.mo_pnl)} · K5-2 ${S.k52_n}건 ${man(S.k52_pnl)}`],
];
$("#ruleT").innerHTML = RULES.map(([a, b]) => `<tr><td>${a}</td><td>${esc(b)}</td></tr>`).join("");
const PROMPT = `2026 확신차등 개선안 점검 도우미입니다. 기존 check1510.md에 아래 3가지만 추가 적용하세요:
1) 종배 1,000억 미만 · 후발주 · (코스피 2구간일 때 비1등주)는 종베 제외
2) A급(1등주·근접2등주 + 1-1 구간 + 종배 2,000억↑/모으기 700억↑)은 1.5배, 과거 1등주 모으기는 0.5배
3) 코스피 1구간 A급 종배만 50% 시가 익절 + 50% 종가 -5% / +15%·-7% 트레일링(최대 20일)`;
$("#prompt").textContent = PROMPT;
$("#copyP").addEventListener("click", () => navigator.clipboard.writeText(PROMPT).then(() => ($("#copyP").textContent = "복사됨")));
fetch("./data/check1510.md").then((r) => r.text()).then((t) => ($("#ck").textContent = t)).catch(() => ($("#ck").textContent = "로컬 파일로 열면 브라우저 보안상 따로 열기로 보세요."));
