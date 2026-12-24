/* 종산 매매일지 · 대장 모으기 (2026-12-11 전면 교체) */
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

/* 오늘 할 일 */
$("#tWarn").innerHTML = `<b>${ymd(S.next)} 장 마감 전(15:10) 판단용</b> · ${ymd(S.end)} 종가까지 반영 · 보유는 <b>모의 일지 기준</b>이라 실제 보유와 다르면 실제 평단·매수일로 같은 규칙을 적용하세요. ` +
  `내일 종가를 X라고 보면 아래 문턱은 모두 오늘 종가까지로 미리 계산한 값이에요(4일선·3일선·엔벨 상단 등). 15:10 현재가를 X로 넣어 비교하고, 문턱과 1% 안쪽이면 15:19에 다시 보세요.`;
$("#tMetrics").innerHTML = [
  metric("시장중심 테마", J.mc.map((m) => m.theme).join(" · "), "최근 5일 1-1 5일 유지 종목 수 상위 3"),
  metric("보유", `${J.hold.length}건`, J.hold.map((h) => h.name).join(", ")),
  metric("매수 후보", `${J.cand.length}종목`, `대장 ${J.cand.filter((c) => !c.only_jb).length} · 종베용 ${J.cand.filter((c) => c.only_jb).length}`),
  metric("종베 승률(올해)", pct(S.jb_win), `${S.jb_n}건 · ${man(S.jb_pnl)}`, ""),
  metric("모으기 승률(올해)", pct(S.mo_win), `${S.mo_n}회 · ${man(S.mo_pnl)}`, ""),
  metric("K5-2 승률(올해)", pct(S.k52_win), `${S.k52_n}건 · ${man(S.k52_pnl)}`, ""),
  metric("대형주 추세", J.big.regime ? "국면 중" : "국면 아님", `코스피 대금 ${J.big.ratio.toFixed(2)}배(기준 ${J.big.R}) · 올해 ${J.big.n}건 ${man(S.big_pnl)}`, J.big.regime ? "pos" : ""),
].join("");
$("#hCount").textContent = `${J.hold.length}건`;
$("#hold").innerHTML = J.hold.length ? J.hold.map((h) => {
  const head = h.type === "종베" || h.type === "K5-2" || h.type === "대형주"
    ? `${ymd(h.day)} ${h.type === "K5-2" ? "매수" : "종가"} ${won(h.entry)} · ${won(h.amt)}`
    : `첫 매수 ${ymd(h.first)} · ${h.buys}번 · 평단 <b>${won(h.avg)}</b> · ${won(h.amt)} · 남은 한도 ${won(Math.max(h.room, 0))}${h.brk ? " · <b class='neg'>추세 이탈 대기</b>" : ""}`;
  const adds = h.type === "모으기" && !h.brk
    ? `<li>추매(매도 없을 때): 현재가 &lt; <b>${won(h.lv.m3)}</b>(3일선) · 대금 &lt; 전날 ${Math.round(h.lv.tv).toLocaleString()}억 · 현재가 ≥ ${won(h.lv.ich)}(일목120) → 종가 추매, 금액은 하락률 비례: ${h.adds.map((a) => `${won(a.at)} ×${a.mult.toFixed(1)} ${man(a.amt)}`).join(" · ")}</li>` : "";
  return `<div class="card hcard"><h4>${esc(h.name)} <span class="pill">${h.code}</span> <span class="pill core">${h.type}</span> <span class="pill">${esc(h.theme)} · ${h.role}</span></h4>
    <div class="lines">${head}</div><ul>${h.rules.map((r) => `<li>${esc(r)}</li>`).join("")}${adds}</ul></div>`;
}).join("") : `<div class="empty">보유 없음</div>`;
$("#cCount").textContent = `${J.cand.length}종목`;
$("#cand").innerHTML = J.cand.length ? J.cand.map((c) => {
  const k = c.lv;
  const a = [`현재가 ≥ <b>${won(k.env11)}</b>(1-1)`, "양봉", `≥ <b>${won(k.m3)}</b>(3일선)`, `≥ ${won(Math.max(k.m3env, 0))}(3일선≥엔벨)`, `&lt; ${won(k.lu)}(상한가 아님)`, "역망치 아님", esc(c.tvrule)];
  if (c.run11 + 1 >= 5) a.push(`&gt; ${won(c.ext)}(엔벨+40%)면 안 함`);
  c.ban.forEach((b) => a.push(`<span class="neg">${esc(b)}</span>`));
  const b = [`현재가 &lt; <b>${won(k.m3)}</b>(3일선 아래)`, `대금 &lt; 어제 ${Math.round(k.tv).toLocaleString()}억`, `≥ ${won(k.ich)}(일목120)`];
  if (!c.holding) b.push(k.n500_19 + 1 >= 2 ? `500억↑ 날: 최근 19일 ${k.n500_19}일 + 오늘 → 2일↑` : `<span class="neg">새로 시작 불가(500억↑ 날 ${k.n500_19}일)</span>`);
  return `<div class="card hcard"><h4>${esc(c.name)} <span class="pill">${c.code}</span> <span class="pill">${esc(c.theme)} · ${esc(c.kind)}</span>${c.holding ? ' <span class="pill core">모으기 보유</span>' : ""}</h4>
    <div class="lines">어제 종가 <b>${won(k.close)}</b> · 대금 ${Math.round(k.tv).toLocaleString()}억 · ${k.zone} · 테마 순위 ${c.rk} · 1-1 ${c.run11}일 연속 · 60일 1-1 ${Math.round(c.d11)}일 · 1-1 대금 ${Math.round(c.tv11).toLocaleString()}억</div>
    <div class="cond a"><span class="tag">A 종베 ${man(c.jb_amt)}</span>${a.join(" · ")}</div>
    ${c.only_jb ? `<div class="cond b"><span class="tag">종베용</span>5일 대금 ${Math.round(c.tv5).toLocaleString()}억 · 테마 안 ${c.r5}위 · 내일은 최근 4일 ${Math.round(c.tv4).toLocaleString()}억 + 내일 대금으로 3위 안일 때만 · 모으기 안 함</div>` : `<div class="cond b"><span class="tag">B 눌림 모으기 ${man(c.mo_amt)}</span>${b.join(" · ")}</div>`}
    ${c.rerun ? `<div class="cond a"><span class="tag">다시 종베</span>1-1 ≥ ${won(k.env11)} · 3일선 ≥ ${won(k.m3)} · 4일선 ≥ ${won(k.m4)} · 상한가·역망치 아님</div>` : ""}
    ${c.klines.length ? `<div class="cond k"><span class="tag">K선 지정가${esc(c.knote || "")}</span>${c.klines.map((x) => `${x.t} <b>${won(x.v)}</b>`).join(" · ")}</div>` : ""}</div>`;
}).join("") : `<div class="empty">후보 없음</div>`;

$("#kCount").textContent = `${J.k52.length}종목`;
$("#k52").innerHTML = J.k52.length ? `<table class="tbl"><tr><th>종목</th><th>테마</th><th class="num">내일 엔벨 하단</th><th class="num">어제 종가 대비</th><th class="num">금액</th></tr>` +
  J.k52.map((r) => `<tr><td>${esc(r.name)} <span class="pill">${r.code}</span></td><td>${esc(r.theme || "-")}</td><td class="num"><b>${won(r.line)}</b></td><td class="num">${(r.gap * 100).toFixed(1)}%</td><td class="num">${man(r.amt)}</td></tr>`).join("") + "</table>"
  : `<div class="empty">대기 종목 없음</div>`;

/* 시간 순 주문표 */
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

$("#jb5T").innerHTML = `<tr><th>테마</th><th class="num">순위</th><th>종목</th><th class="num">5일 대금(억)</th><th>금액</th></tr>` +
  J.jb5.map((r) => `<tr><td>${esc(r.theme)}</td><td class="num">${r.r}</td><td>${esc(r.name)} <span class="pill">${r.code}</span></td><td class="num">${Math.round(r.tv5).toLocaleString()}</td><td>${r.lead ? "대장이면서 매수 등급이면 0.3B, 아니면 180만" : "180만"}</td></tr>`).join("");
$("#watchT").innerHTML = `<tr><th>날짜</th><th>종목</th><th>테마</th><th class="num">1-1 며칠째</th><th class="num">대금(억)</th><th class="num">종가</th><th>종베 모양</th><th class="num">다음 날 시가</th></tr>` +
  (J.watch.map((r) => `<tr><td>${ymd(r.d)}</td><td>${esc(r.name)} <span class="pill">${r.code}</span></td><td>${esc(r.theme)}</td><td class="num">${r.run}</td><td class="num">${Math.round(r.tv).toLocaleString()}</td><td class="num">${won(r.close)}</td><td>${esc(r.sig)}</td><td class="num ${cls(r.nxt)}">${r.nxt == null ? "-" : pct(r.nxt)}</td></tr>`).join("") || `<tr><td colspan="8">최근 5거래일 해당 종목 없음</td></tr>`);

/* 매매 기록 */
function drawTrades() {
  const q = $("#fQ").value.trim(), k = $("#fK").value, w = $("#fW").value;
  const rows = J.trades.filter((t) => (!q || t.name.includes(q) || (t.theme || "").includes(q) || t.code.includes(q)) && (!k || t.kind === k) && (!w || (w === "w" ? t.ret > 0 : t.ret <= 0))).slice().reverse();
  const win = rows.filter((t) => t.ret > 0).length, pnl = rows.reduce((a, t) => a + t.pnl, 0);
  $("#fInfo").innerHTML = `${rows.length}건 · 승률 ${rows.length ? pct(win / rows.length) : "-"} · 손익 <b class="${cls(pnl)}">${man(pnl)}</b>`;
  $("#trT").innerHTML = `<tr><th>매도일</th><th>종목</th><th>테마</th><th>구분</th><th>매수일</th><th class="num">매수가(평단)</th><th class="num">매도가</th><th class="num">수익률</th><th class="num">손익</th><th>사유</th></tr>` +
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

/* 성과 */
$("#pMetrics").innerHTML = [
  metric("합계", man(S.total), `${ymd(S.start)} ~ ${ymd(S.end)} · 실현 ${man(S.realized)}`, cls(S.total)),
  metric("동시 최대 투입 대비", pct(S.ret), `동시 최대 ${man(S.peak_inv)} · ${S.peak_n}종목`, cls(S.ret)),
  metric("종베", pct(S.jb_win), `${S.jb_n}건 · ${man(S.jb_pnl)}`),
  metric("모으기(사이클)", pct(S.mo_win), `${S.mo_n}회 · ${man(S.mo_pnl)} · 매도 ${S.mo_sell_n}건 승률 ${pct(S.mo_sell_win)}`),
  metric("가장 나쁜 모으기", man(S.worst), "한 사이클 손익", "neg"),
  metric("매매 종목", `${S.stocks}종목`, "종목 수 제한 없음"),
].join("");
$("#mT").innerHTML = `<tr><th>월</th><th class="num">종베</th><th class="num">모으기</th><th class="num">합계</th><th class="num">매도 건</th><th class="num">승률</th></tr>` +
  J.monthly.map((m) => `<tr><td>${m.m.slice(0, 4)}-${m.m.slice(4)}</td><td class="num ${cls(m.jb)}">${man(m.jb)}</td><td class="num ${cls(m.mo)}">${man(m.mo)}</td><td class="num ${cls(m.jb + m.mo)}"><b>${man(m.jb + m.mo)}</b></td><td class="num">${m.n}</td><td class="num">${pct(m.win)}</td></tr>`).join("");
const th = {}; J.trades.forEach((t) => { th[t.theme] = th[t.theme] || { n: 0, p: 0, w: 0 }; th[t.theme].n++; th[t.theme].p += t.pnl; th[t.theme].w += t.ret > 0; });
$("#thT").innerHTML = `<tr><th>테마</th><th class="num">건</th><th class="num">승률</th><th class="num">손익</th></tr>` +
  Object.entries(th).sort((a, b) => b[1].p - a[1].p).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="num">${v.n}</td><td class="num">${pct(v.w / v.n)}</td><td class="num ${cls(v.p)}">${man(v.p)}</td></tr>`).join("");

/* 규칙 */
const RULES = [
  ["시장중심 테마", "점화(1-1 5일 유지 2종목↑)된 테마를 최근 5일 「1-1 5일 유지 종목 수」 평균으로 줄 세워 그날 상위 3개. 새 매수는 시장중심 테마 종목만, 보유는 끝까지 관리"],
  ["대장", "테마 안에서 최근 60거래일 1-1 머문 날수가 테마 최고의 절반 이상인 종목 중 1-1 구간 거래대금 상위 3종목 + 그날 테마 1위(1등주). 대장만 매매(순환주는 매매 안 함 — 승률 우선)"],
  ["테마 순위", "강도 점수(엔벨 이격 · 3일선 이격 · 20일선 위 연속 일수 · 1-1 비율) 순. 단 60거래일 안 500억 큰 봉이 있고 2구간이 아닌 종목끼리 먼저 줄 세우고, 큰 봉 없는 종목은 그 뒤(2026-12-14 변경)"],
  ["매수 대상", "대장 중 1등주 · 1위와 0.10 이내 2등주 · 120거래일 안 같은 테마 1등주였던 종목 · 500억 강한 봉으로 1-1 첫 진입한 후발주. 종목 1-1에 올라간 날부터, 2구간 가면 다음 1-1까지 쉼"],
  ["대장 명단(12/24 변경)", "60일 동안 1-1에 머문 날이 테마 최고의 절반 이상(최소 5일)인 종목 중 1-1 거래대금 상위 3 + 테마 1위. 마지막 1-1 뒤 2구간으로 내려간 식은 종목은 빼고 다음 종목이 들어옴. 모으기는 대장만"],
  ["종베용 명단(12/24 추가)", "시장중심 테마마다 지금 1-1인 종목 중 최근 5일 거래대금 상위 3. 대장이 아니어도 무한종베 조건을 모두 맞추면 180만 종베, 모으기는 하지 않음. 1-1 8일째↑는 테마 1위만, 엔벨 +40%↑ 제한도 같음"],
  ["관찰만(12/24 추가)", "시장중심 밖 테마에서 1-1 2~3일째이고 5일 거래대금이 테마 1위인 종목 중 그날 대금 많은 순 하루 2종목을 최근 5거래일만 보여 줌. 매수 안 함, 손익에도 넣지 않음"],
  ["금액 B", "1등주 1,000만 · 나머지 600만, 테마 점화 전이면 절반. 종목 수 제한 없음"],
  ["무한종베(강의안)", "종가 0.3B: 1-1 · 양봉 · 종가 ≥ 3일선 · 3일선 ≥ 엔벨 상단 · 역망치 아님 · 상한가 아님 · 대금 500억↑(1-1 첫 진입일은 300억↑ + 20일 평균 3배↑). 1-1 8일째↑는 테마 1위만, 엔벨 +40%↑ 이고 1-1 5일째↑면 안 함"],
  ["종베 매도", "다음 날 시가 ≥ 전날 종가면 시가 매도 · 갭 하락이면 고가가 매수가 +1%에 닿을 때 · 종가가 4일선 아래면 종가 손절. 갭·목표 매도 뒤 1-1에서 종가가 3·4일선 위면 그날 다시 종베"],
  ["눌림 모으기", "종가 3일선 아래 · 대금 전날보다 감소 · 일목120 위 · 새로 시작은 최근 20일 500억↑ 2일↑ → 종가 0.2B. 또는 K3(15일선)·K4(20일선)·K5(일목120·엔벨 하단 중 높은 값) 첫 터치(최근 10거래일 안 1등주였던 대장). 합 1.0B까지"],
  ["추매 비중", "평단 대비 하락률에 비례: 0.2B × (1 + 하락률/5%), 최대 4배(예: -10%면 3배)"],
  ["모으기 매도", "첫 매수 뒤 3거래일 안은 고가 평단 +5%, 그 뒤는 본절(+0.3%) 지정가 · 대금 늘며 양봉으로 평단 +1% 위 마감이면 종가 · 10거래일째 종가 기간 손절"],
  ["갭 절반 매도", "모으기 보유 중 시가가 전날 종가 +1% 이상이고 아직 목표가(평단 +5% 또는 본절) 아래면 시가에 절반 매도"],
  ["20일선 소량", "첫 매수 뒤 3거래일 지나도 못 팔면(지지부진) 저가가 20일선에 닿을 때마다 0.1B(기본 추매의 절반) 매수. 모으기 한도 1.0B"],
  ["K5-2(따로)", "마지막 1-1 뒤 63거래일 안에 엔벨 하단(20일선×0.8)에 처음 닿는 대장(1등주였고 앞선 15일선·20일선·일목120 눌림에서 +5% 반등을 줬던 종목)이면 그 값(시가가 더 낮으면 시가)에 0.3B 매수 → +3% 매도 · 10거래일째 종가 정리. 상승 뒤 평균 대금이 상승 구간 평균의 0.3배 이상(대금 유지)이면 다음 날부터 첫 매수가 -7/-14/-21%에 0.3B씩 추매하고 평단 +7%에 매도. 모으기와 따로 계산"],
  ["대형주 추세", "코스피 거래대금 20일 평균이 120일 평균의 1.3배↑(국면)일 때 그해 연초 시총 1·2위가 일목120 위(1구간)면 종가에 종목당 2,000만 매수 → 20일선에 닿으면 1,000만씩 최대 2번 추가(한 번 산 뒤 종가가 20일선 +5% 위로 가야 다음) → 종가가 일목120 아래(2구간)면 전부 매도. 일지 2026: 2건 +7,714.2만 · 2025(연말 평가): +7,084.9만. 표본이 해마다 2종목 1번뿐, 보유 중 고점 뒤 최대 -36.8%"],
  ["대형주 눌림(따로)", "국면이 시작된 뒤 2구간 전까지: 종가 < 3일선 · 대금 감소 · 일목120 위면 400만 × (1+하락률/5%, 최대 4), 합 2,000만까지 → 3일 안 +5%, 그 뒤 본절 · 갭 +1% 절반 · 10일 정리. 추세 보유 물량과 따로. 2025 92% +488.9만 · 2026 75% +335.5만"],
  ["추세 이탈", "하루 -7% 급락 또는 2구간 마감이면 팔지 않고 그날 종가 한 번 더 매수 → 고가가 마지막 매수가 +5%면 절반, 그 뒤 마지막 매수가(본절)면 나머지 · 반등 중 3일선 아래 음봉이면 1회 더 매수 · 10거래일 안 못 던지면 종가 정리"],
  ["올해 성과", `${ymd(S.start)}~${ymd(S.end)}: 합계 ${man(S.total)}(종베·모으기·K5-2) · 종베 ${S.jb_n}건 승률 ${pct(S.jb_win)} · 모으기 ${S.mo_n}회 승률 ${pct(S.mo_win)} · K5-2 ${S.k52_n}건 승률 ${pct(S.k52_win)} · 대형주(추세+눌림) ${man(S.big_pnl)} 따로. 같은 해 자료로 고른 값이라 실제는 더 낮을 수 있어요`],
];
$("#ruleT").innerHTML = RULES.map(([a, b]) => `<tr><td>${a}</td><td>${esc(b)}</td></tr>`).join("");
const URL_ = new URL("./data/check1510.md", location.href).href.replace(/^file:.*\/data\//, "https://office4867-boop.github.io/jongsan-plan/data/");
const PROMPT = `너는 종산 매매일지(대장 모으기)의 15:10 점검 도우미야. 투자 권유가 아닌 규칙 계산만 해.
1) ${URL_} 를 열어 읽어.
2) 점검표 맨 위 날짜가 오늘(한국 시간) 날짜와 다르면 「점검표가 오래됨 — 저녁 업데이트 확인」이라고만 답하고 끝내.
3) 점검표 「시세」 주소를 열어 종목마다 openPrice(시가), highPrice(고가), lowPrice(저가), closePrice(현재가), accumulatedTradingValue(거래대금, 백만원 → 억원은 100으로 나눔)를 읽어. 숫자 속 쉼표는 지워.
   주소가 안 열리면 네이버 증권(finance.naver.com/item/main.naver?code=종목코드)에서 같은 값을 읽어.
4) 현재가를 오늘 종가로 보고, 점검표의 문턱과 조건 그대로 계산해. 보유 매도(종베·모으기·K5-2 10일 정리·대형주 2구간) → 보유 추매 → 매수 후보(A 종베 조건을 모두 맞으면 종베, 아니면 B 눌림 모으기, 둘 다 아니면 대기. 「종베용」 종목은 A와 순위표 3위 안을 모두 맞을 때만 종베이고 모으기는 안 함) → 4번 대형주(국면일 때만 추세 매수·눌림 모으기) 순서.
   K선·K5-2·사다리·20일선 지정가는 오늘 저가가 그 값 이하면 「체결됨」, 매도 지정가는 오늘 고가가 그 값 이상이면 「체결됨」으로 봐.
5) 「관찰만」 종목은 매수로 판단하지 마. 조건에 없는 판단(뉴스·전망)도 넣지 마. 문턱과 1% 안쪽이면 「경계 — 15:19 다시 확인」을 붙여.
6) 답은 한국어 해요체로 짧게. 맨 위 한 줄 「매도 n · 종베 n · 모으기 n · 대형주 n · 대기 n」, 그 아래 종목마다 한 줄: 종목명 — 판단 · 근거 문턱 1~2개 · 금액.
7) 사용자가 실제 보유(종목·매수일·평단·금액)를 따로 알려 주면 그 보유에도 같은 모으기·종베 매도 규칙을 적용해.`;
$("#prompt").textContent = PROMPT;
$("#copyP").addEventListener("click", () => navigator.clipboard.writeText(PROMPT).then(() => ($("#copyP").textContent = "복사됨")));
fetch("./data/check1510.md").then((r) => r.text()).then((t) => ($("#ck").textContent = t)).catch(() => ($("#ck").textContent = "따로 열기로 보세요(파일로 열면 못 읽어요)."));
