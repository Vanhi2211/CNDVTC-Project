/* ===== UniFund – Trang cá nhân  =====
   Dùng chung dữ liệu với web UniFund (index.html):
   - localStorage["unifund"]        : { users, apps, notes }
   - sessionStorage["unifund_session"]: người đang đăng nhập {name,email,role}
   Hãy mở trangcanhan.html TRONG CÙNG TAB sau khi đăng nhập ở index.html. */

const KEY = "unifund",
    SES = "unifund_session";
const $ = (id) => document.getElementById(id);
const Q = (s) => [...document.querySelectorAll(s)];
const esc = (s) =>
    String(s).replace(
        /[&<>"]/g,
        (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
    );
const money = (v) =>
    new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(
        Math.max(0, Math.round(v)),
    ) + " ₫";
const dFmt = (t) => {
    const d = new Date(t);
    const p = (n) => String(n).padStart(2, "0");
    return p(d.getDate()) + "/" + p(d.getMonth() + 1) + "/" + d.getFullYear();
};
const SP = (s) => String(s).replace(/\s+/g, " ").trim();
const title = (s) =>
    SP(s)
    .toLowerCase()
    .replace(/(^|\s)(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
const normPhone = (v) => {
    const t = v.replace(/[\s.\-]/g, "");
    return /^(\+84|84)\d{9}$/.test(t) ? t.replace(/^(\+84|84)/, "0") : t;
};

/* ----- Đọc / ghi dữ liệu ----- */
function read() {
    let d = {};
    try {
        d = JSON.parse(localStorage.getItem(KEY)) || {};
    } catch (e) {}
    d.users = Array.isArray(d.users) ? d.users : [];
    d.apps = Array.isArray(d.apps) ? d.apps : [];
    d.notes = Array.isArray(d.notes) ? d.notes : [];
    return d;
}

function update(fn) {
    // đọc mới nhất → sửa → ghi lại (tránh ghi đè dữ liệu của tab khác)
    const d = read();
    fn(d);
    try {
        localStorage.setItem(KEY, JSON.stringify(d));
    } catch (e) {
        toast("Không lưu được dữ liệu (bộ nhớ trình duyệt đầy hoặc bị chặn).");
    }
}

function note(d, t, u) {
    d.notes.unshift({ t, u, d: new Date().toLocaleString("vi-VN"), r: 0 });
    d.notes = d.notes.slice(0, 60);
}
async function hash(s) {
    // giống hệt cách băm của web chính
    try {
        return [
                ...new Uint8Array(
                    await crypto.subtle.digest(
                        "SHA-256",
                        new TextEncoder().encode("uf:" + s),
                    ),
                ),
            ]
            .map((b) => b.toString(16).padStart(2, "0"))
            .join("");
    } catch (e) {
        return "x" + btoa(unescape(encodeURIComponent(s)));
    }
}

function toast(m) {
    const t = $("toast");
    t.textContent = m;
    t.classList.add("show");
    clearTimeout(window._tt);
    window._tt = setTimeout(() => t.classList.remove("show"), 3200);
}

/* ----- Người dùng đang đăng nhập ----- */
let user = null;
try {
    user = JSON.parse(sessionStorage.getItem(SES));
} catch (e) {}
const me = (d) => d.users.find((x) => x.email === (user && user.email)) || {};

function logout() {
    try {
        sessionStorage.setItem(SES, "null");
    } catch (e) {}
    user = null;
    start();
    toast("Đã đăng xuất.");
}

/* ----- Trạng thái hồ sơ ----- */
const L = {
    ok: ["Chờ xét duyệt", "s-wait"],
    wait: ["Chờ xét duyệt", "s-wait"],
    more: ["Cần bổ sung hồ sơ", "s-more"],
    yes: ["Được chấp nhận", "s-ok"],
    no: ["Không được chấp nhận", "s-no"],
    done: ["Đã tất toán", "s-ok"],
};
const active = (a) => a.status === "yes";

function detail(a, r) {
    const act = active(a) || a.status === "done";
    const rows = [
        ["Số tiền vay", money(a.amount)],
        [
            "Cách tính lãi",
            a.mode === "year" ?
            "6,24%/năm (trả mỗi năm)" :
            "0,52%/tháng (trả mỗi tháng)",
        ],
        ["Hạn vay tối đa", a.maxTerm ? a.maxTerm + " tháng" : ""],
        ["Số kỳ trả", a.n ? a.n + " kỳ" : ""],
        [act ? "Mỗi kỳ trả" : "Mỗi kỳ trả (dự kiến)", a.per ? money(a.per) : ""],
        ["Trường", a.school],
        ["Ngày nộp", a.date],
        ["Họ và tên", user.name],
        ["Email", user.email],
        ["Số điện thoại", r.phone],
        ["Số CCCD", r.cccd],
        ["Mã sinh viên", r.studentId],
        ["Địa chỉ cư trú", r.address],
    ].filter((x) => x[1]);
    const wait = a.status === "wait" || a.status === "ok";
    return `<details class="pf-detail"><summary>Thông tin khoản vay</summary>
    ${wait ? '<p class="pf-sub">Hồ sơ đang chờ quản trị viên xét duyệt. Lịch trả nợ sẽ hiện sau khi hồ sơ được chấp nhận.</p>' : ""}
    <dl>${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
  </details>`;
}
/* ===== Việc làm gợi ý để trang trải khoản trả nợ (hiện dưới khối "Kỳ trả tiếp theo") ===== */
const TOPCV = "https://www.topcv.vn/tim-viec-lam-";
const JOBS = [
  { i: "📚", n: "Gia sư môn bạn học tốt", u: "gia-su-part-time", t: ["flex", "direct", "online"], d: "Tự chọn buổi dạy theo lịch học; hợp khi bạn vững một môn hoặc có chứng chỉ ngoại ngữ." },
  { i: "🛍️", n: "Nhân viên bán thời gian (cửa hàng, quán cà phê)", u: "nhan-vien-ban-hang-part-time", t: ["direct"], d: "Làm theo ca cố định trong tuần, thu nhập đều và dễ lên kế hoạch trả nợ." },
  { i: "💻", n: "Cộng tác viên nội dung, thiết kế, dịch thuật", u: "content-part-time", t: ["online", "flex"], d: "Làm tại nhà theo từng dự án nhỏ, tự sắp xếp thời gian quanh giờ học." },
  { i: "🎧", n: "Hỗ trợ khách hàng, nhập liệu từ xa", u: "nhan-vien-cham-soc-khach-hang-part-time", t: ["online", "flex"], d: "Công việc theo ca ngắn, làm trực tuyến, phù hợp khi bạn ít thời gian đi lại." },
  { i: "🏫", n: "Trợ giảng, phụ việc tại trường hoặc khoa", u: "tro-giang-part-time", t: ["direct", "flex"], d: "Hỏi phòng Công tác sinh viên hoặc khoa của bạn; lịch làm thường gần với lịch học." },
  { i: "🎪", n: "Việc theo sự kiện (hội chợ, hội thảo, lễ tân)", u: "le-tan-part-time", t: ["direct", "flex"], d: "Làm theo đợt ngắn; thu nhập không đều nên hợp để bù thêm cho kỳ trả nợ." },
];
const JF = { all: "Tất cả", online: "Làm online", flex: "Giờ linh hoạt", direct: "Làm trực tiếp" };
const jobSt = { rate: 30000, hrs: 10, f: "all", per: 0, mode: "month" };
const nf = (v, d = 1) =>
  new Intl.NumberFormat("vi-VN", { maximumFractionDigits: d }).format(v);

function jobsCalcHtml() {
  const { rate, hrs, per, mode } = jobSt,
    weeks = (mode === "year" ? 365 : 30) / 7,
    hp = per / rate,
    hw = hp / weeks,
    unit = mode === "year" ? "năm" : "tháng",
    ok = hw <= hrs,
    up = (v) => Math.ceil(v / 1000) * 1000,
    needH = per / (Math.max(hrs, 1) * weeks), /* thu nhập/giờ tối thiểu nếu làm đúng số giờ rảnh */
    needM = mode === "year" ? per / 12 : per; /* cần có mỗi tháng (kỳ năm thì chia 12 để dành dần) */
  return `<div class="pf-jobs-res ${ok ? "ok" : "warn"}">
    <div><small>Số giờ làm cho 1 kỳ (mỗi ${unit})</small><b>≈ ${nf(hp)} giờ</b></div>
    <div><small>Chia đều theo tuần</small><b>≈ ${nf(hw)} giờ/tuần</b></div>
    <div class="pf-jobs-need"><b>Tiêu chí tìm việc phù hợp với khoản nợ của bạn</b>
      <span>Thu nhập từ <em>${money(up(needH))}/giờ</em> nếu làm ${nf(hrs, 0)} giờ/tuần</span>
      <span>hoặc từ <em>${money(up(needM))}/tháng</em>${mode === "year" ? " (để dành dần cho kỳ trả hằng năm)" : ""}</span></div>
    <a class="btn btn-primary pf-jobs-go" href="${TOPCV}part-time" target="_blank" rel="noopener noreferrer">Xem việc part-time trên TopCV ↗</a>
    <p>${
      ok
        ? `Với khoảng ${nf(hrs, 0)} giờ rảnh mỗi tuần, bạn đủ thời gian để trang trải riêng kỳ trả này.`
        : `Bạn cần thêm khoảng ${nf(hw - hrs)} giờ/tuần, hoặc tìm việc có thu nhập theo giờ cao hơn. Hãy cân nhắc để việc làm không ảnh hưởng tới việc học.`
    }</p></div>`;
}
function jobsGridHtml() {
  const L2 = { online: "Online", flex: "Giờ linh hoạt", direct: "Trực tiếp" };
  return JOBS.filter((j) => jobSt.f === "all" || j.t.includes(jobSt.f))
    .map(
      (j) => `<div class="pf-job"><span class="pf-job-i" aria-hidden="true">${j.i}</span>
      <div><h4>${j.n}</h4><p>${j.d}</p>
      <div class="pf-job-t">${j.t.map((k) => `<span class="pf-chip">${L2[k]}</span>`).join("")}</div>
      <a class="pf-job-go" href="${TOPCV}${j.u}" target="_blank" rel="noopener noreferrer">Tìm việc này trên TopCV ↗</a></div></div>`,
    )
    .join("");
}
function jobsChipsHtml() {
  return Object.keys(JF)
    .map(
      (k) =>
        `<button type="button" class="pf-jf${jobSt.f === k ? " on" : ""}" data-jf="${k}" aria-pressed="${jobSt.f === k}">${JF[k]}</button>`,
    )
    .join("");
}
function jobs(a) {
  if (!a || !a.per) return "";
  jobSt.per = a.per;
  jobSt.mode = a.mode === "year" ? "year" : "month";
  return `<div class="pf-box pf-jobs" id="jobsBox">
    <h2 class="h3">💼 Việc làm gợi ý để trang trải khoản trả</h2>
    <p class="pf-sub">Kỳ trả tiếp theo của bạn là <b>${money(a.per)}</b>. Nhập thu nhập mỗi giờ và số giờ rảnh mỗi tuần để ước tính khối lượng công việc cần làm.</p>
    <div class="pf-jobs-in">
      <label for="jobRate">Thu nhập mỗi giờ (₫) <em>giả định, hãy sửa theo thực tế</em></label>
      <input id="jobRate" type="number" min="1000" step="1000" value="${jobSt.rate}" inputmode="numeric" />
      <label for="jobHrs">Số giờ rảnh mỗi tuần</label>
      <input id="jobHrs" type="number" min="1" max="80" step="1" value="${jobSt.hrs}" inputmode="numeric" />
    </div>
    <div id="jobsCalc">${jobsCalcHtml()}</div>
    <div class="pf-jf-row" id="jobsChips" role="group" aria-label="Lọc loại việc">${jobsChipsHtml()}</div>
    <div class="pf-jobs-grid" id="jobsGrid">${jobsGridHtml()}</div>
    <p class="pf-jobs-note">Link dẫn tới TopCV (trang bên thứ ba, UniFund không liên kết hay đảm bảo tin tuyển dụng). Trên TopCV, hãy đối chiếu mức lương/giờ hoặc lương tháng trong tin với tiêu chí ở trên và chọn khu vực gần bạn. Hãy tìm việc qua kênh của nhà trường hoặc nơi tuyển dụng uy tín. Cảnh giác với việc yêu cầu đặt cọc hay nộp phí trước, hoặc hứa lương cao bất thường.</p>
  </div>`;
}
document.addEventListener("input", (e) => {
  const id = e.target && e.target.id;
  if (id !== "jobRate" && id !== "jobHrs") return;
  const v = +e.target.value;
  if (id === "jobRate" && v >= 1000) jobSt.rate = v;
  if (id === "jobHrs" && v >= 1 && v <= 80) jobSt.hrs = v;
  if ($("jobsCalc")) $("jobsCalc").innerHTML = jobsCalcHtml();
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-jf]");
  if (!b) return;
  jobSt.f = b.dataset.jf;
  $("jobsChips").innerHTML = jobsChipsHtml();
  $("jobsGrid").innerHTML = jobsGridHtml();
});
/* ===== Vẽ trang ===== */
function render() {
  const d = read(),
    r = me(d),
    mine = d.apps.filter((a) => a.email === user.email);

  /* Đầu trang */
  const initial = esc(
    user.name.trim().split(" ").pop().charAt(0).toUpperCase() || "U",
  );
  const av = r.avatar
    ? `<img src="${esc(r.avatar)}" alt="Ảnh đại diện của ${esc(user.name)}">`
    : initial;
  $("head").innerHTML = `
    <button type="button" class="pf-av" data-act="avatar" aria-label="Đổi ảnh đại diện">${av}<span>Đổi ảnh</span></button>
    <div class="pf-who">
      <h2>${esc(user.name)}</h2><p>${esc(user.email)}</p>
      <div class="pf-meta">
        <span class="pf-chip g">Tài khoản người vay</span>
        ${r.joined ? `<span class="pf-chip">Tham gia ${dFmt(r.joined)}</span>` : ""}
        ${r.school ? `<span class="pf-chip">${esc(r.school)}</span>` : ""}
        ${r.phone ? `<span class="pf-chip">${esc(r.phone)}</span>` : ""}
      </div>
      ${r.avatar ? '<button type="button" class="pf-link" data-act="rmav">Xóa ảnh đại diện</button>' : ""}
    </div>
    <div class="pf-head-act">
      <a class="btn btn-primary" href="dangkivayvon.html">Đăng ký vay vốn</a>
      <button type="button" class="btn btn-outline" data-act="logout">Đăng xuất</button>
    </div>`;

  /* Số liệu */
  const cnt = (f) => mine.filter(f).length;
  const act = mine.filter(active);
  const owe = act.reduce((s, a) => s + Math.max(0, a.n - a.paid) * a.per, 0);
  const nextA = act.filter((a) => a.due).sort((x, y) => x.due - y.due)[0];
  $("stats").innerHTML = [
    [mine.length, "Tổng số hồ sơ"],
    [
      cnt((a) => a.status === "wait" || a.status === "ok" || a.status === "more"),
      "Đang chờ xử lý",
    ],
    [
      cnt((a) => a.status === "yes" || a.status === "done"),
      "Hồ sơ được chấp nhận",
    ],
    [owe ? money(owe) : "0 ₫", "Còn phải trả", true],
  ]
    .map(
      ([v, l, sm]) =>
        `<div class="pf-stat"><b${sm ? ' class="sm"' : ""}>${v}</b><small>${l}</small></div>`,
    )
    .join("");

  /* Tổng quan */
  let due;
  if (nextA) {
    const n = Math.ceil((nextA.due - Date.now()) / 864e5),
      hot = n <= 3;
    due = `<div class="pf-due${hot ? " hot" : ""}"><span class="ico" aria-hidden="true">${hot ? "⏰" : "📅"}</span>
      <div><h3>Kỳ trả tiếp theo: ${money(nextA.per)}</h3>
      <p>Hồ sơ ${esc(nextA.id)} · kỳ ${nextA.paid + 1}/${nextA.n} · hạn ${dFmt(nextA.due)} ${n > 0 ? `(còn ${n} ngày)` : n === 0 ? "(hôm nay)" : `(quá hạn ${-n} ngày)`}</p></div>
      <button type="button" class="btn btn-outline" data-goto="apps">Xem hồ sơ</button></div>`;
  } else {
    due = `<div class="pf-due none"><span class="ico" aria-hidden="true">🌱</span>
      <div><h3>Chưa có khoản vay nào đang trả nợ</h3>
      <p>${mine.length ? "Khi hồ sơ được quản trị viên chấp nhận, lịch trả nợ sẽ hiển thị ở đây." : "Hãy mô phỏng khoản vay và đăng ký hồ sơ đầu tiên của bạn."}</p></div>
      <a class="btn btn-primary" href="${mine.length ? "index.html#simulator" : "dangkivayvon.html"}">${mine.length ? "Mô phỏng khoản vay" : "Đăng ký vay vốn"}</a></div>`;
  }
  const notes = d.notes.filter((x) => x.u === user.email).slice(0, 6);
  const fb = (x) => {
    const m = /^(?:Hồ sơ|Bạn có phản hồi mới về hồ sơ) (\S+?)(?:\.| đã được chấp nhận| không được chấp nhận| cần bổ sung)/.exec(x.t);
    return m
      ? `Bạn có phản hồi mới về hồ sơ ${esc(m[1])}. <button type="button" class="pf-link" data-view="${esc(m[1])}">Xem</button>`
      : esc(x.t);
  };
  const wait = mine.filter((a) => a.status === "wait" || a.status === "ok");
  const pend = wait.length
    ? `<div class="pf-box"><h2 class="h3">Hồ sơ đang chờ xét duyệt</h2>
     <ul class="pf-notes">${wait.map((a) => `<li>Hồ sơ ${esc(a.id)} · ${money(a.amount)} · ${esc(a.school || "")}<small>Nộp ${esc(a.date || "")}</small></li>`).join("")}</ul>
     <button type="button" class="btn btn-outline" data-goto="apps">Xem chi tiết hồ sơ</button></div>`
    : "";
  const more = mine.filter((a) => a.status === "more");
  const needBox = more.length
    ? `<div class="pf-box pf-warnbox"><h2 class="h3">Hồ sơ cần bổ sung</h2>
     <ul class="pf-notes">${more.map((a) => `<li>Hồ sơ ${esc(a.id)} · ${esc(a.school || "")}<small>Cần: ${esc((a.need || []).map((k) => NEED[k][0]).join(", "))}</small></li>`).join("")}</ul>
     <button type="button" class="btn btn-primary" data-view="${esc(more[0].id)}">Bổ sung hồ sơ ngay</button></div>`
    : "";
  $("over").innerHTML =
    due +
     jobs(nextA) +
    needBox +
    pend +
    `<div class="pf-box"><h2 class="h3">Thông báo gần đây</h2>` +
    (notes.length
      ? `<ul class="pf-notes">${notes.map((x) => `<li>${fb(x)}<small>${esc(x.d)}</small></li>`).join("")}</ul>`
      : '<p class="pf-empty">Chưa có thông báo nào.</p>') +
    "</div>";
  /* vay vốn */
  const fl = $("filter").value;
  const list = mine.filter(
    (a) =>
      fl === "all" ||
      (fl === "wait"
        ? a.status === "wait" || a.status === "ok"
        : a.status === fl),
  );
  $("appList").innerHTML = list.length
    ? list
        .map((a) => {
          const lb = L[a.status] || L.wait,
            pct = a.n ? Math.round((a.paid / a.n) * 100) : 0;
          return `<div class="app-item pf-app">
      <div class="pf-app-top">
        <div><b>Hồ sơ ${esc(a.id)} · ${money(a.amount)}</b>
          <small>${esc(a.school)} · nộp ${esc(a.date)} · ${a.mode === "year" ? "6,24%/năm" : "0,52%/tháng"} · tối đa ${a.maxTerm} tháng</small></div>
        <div class="pf-app-act">
          ${active(a) && a.due ? `<button class="btn btn-outline" data-pay="${esc(a.id)}" style="padding:8px 12px">Xác nhận đã trả kỳ này</button>` : ""}
          <button type="button" class="btn ${a.status === "more" ? "btn-primary" : "btn-outline"}" data-view="${esc(a.id)}" style="padding:8px 14px">${a.status === "more" ? "Bổ sung hồ sơ" : "Xem hồ sơ"}</button>
          <span class="badge-s ${lb[1]}">${lb[0]}</span>
        </div>
      </div>
      ${
        (active(a) || a.status === "done") && a.n
          ? `<div class="pf-prog">
        <div class="pf-prog-row"><span>Đã trả ${a.paid}/${a.n} kỳ · ${pct}%</span>
        <span>${a.status === "done" ? "Đã tất toán" : a.due ? `Kỳ ${a.paid + 1}: ${money(a.per)} · hạn ${dFmt(a.due)}` : ""}</span></div>
        <div class="pf-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div></div>`
          : ""
      }
      ${flag(a)}
      ${detail(a, r)}

    </div>`;
        })
        .join("")
    : `<div class="info"><p>${mine.length ? "Không có hồ sơ nào khớp bộ lọc." : 'Bạn chưa có hồ sơ nào. <a href="dangkivayvon.html">Đăng ký vay vốn</a>'}</p></div>`;

  fillForm();
  if (viewId) showView(viewId);
}

/* ===== Tab ===== */
function showTab(t) {
  Q(".pf-tab").forEach((b) =>
    b.setAttribute("aria-selected", String(b.dataset.tab === t)),
  );
  Q(".pf-panel").forEach((p) => (p.hidden = p.id !== "t-" + t));
  if (t === "acc") fillForm();
}
Q(".pf-tab").forEach((b) => (b.onclick = () => {
    showTab(b.dataset.tab);
    if (b.dataset.tab === "apps") hideView();
  }));
$("filter").onchange = render;

/* ===== Nút trong trang (đăng xuất, ảnh đại diện, chuyển tab, trả kỳ) ===== */
document.addEventListener("click", (e) => {
  const act = e.target.closest("[data-act]");
  if (act) {
    if (act.dataset.act === "logout") logout();
    if (act.dataset.act === "avatar") $("avatarIn").click();
    if (act.dataset.act === "rmav") {
      update((d) => {
        delete me(d).avatar;
      });
      render();
      toast("Đã xóa ảnh đại diện.");
    }
  }
  const go = e.target.closest("[data-goto]");
  if (go) showTab(go.dataset.goto);
  const pay = e.target.closest("[data-pay]");
  if (pay)
    (update((d) => {
      const a = d.apps.find((x) => x.id === pay.dataset.pay);
      if (!a) return;
      a.paid++;
      if (a.paid >= a.n) {
        a.status = "done";
        a.due = 0;
        note(d, "Hồ sơ " + a.id + " đã trả hết nợ.", a.email);
      } else {
        a.due += a.step * 864e5;
        a.r1 = a.r2 = 0;
        note(
          d,
          "Đã ghi nhận thanh toán kỳ " + a.paid + " của hồ sơ " + a.id + ".",
          a.email,
        );
      }
    }),
      render());
});

/* ===== Ảnh đại diện: cắt vuông, thu nhỏ 160×160 rồi lưu dạng JPEG ===== */
$("avatarIn").onchange = (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  if (!/^image\//.test(f.type)) {
    toast("Hãy chọn một tệp ảnh (JPG, PNG…).");
    return;
  }
  const url = URL.createObjectURL(f),
    im = new Image();
  im.onload = () => {
    const c = document.createElement("canvas"),
      s = 160,
      m = Math.min(im.width, im.height);
    c.width = c.height = s;
    c.getContext("2d").drawImage(
      im,
      (im.width - m) / 2,
      (im.height - m) / 2,
      m,
      m,
      0,
      0,
      s,
      s,
    );
    URL.revokeObjectURL(url);
    const data = c.toDataURL("image/jpeg", 0.82);
    update((d) => {
      me(d).avatar = data;
    });
    render();
    toast("Đã cập nhật ảnh đại diện.");
  };
  im.onerror = () => {
    URL.revokeObjectURL(url);
    toast("Không đọc được ảnh này, hãy thử ảnh khác.");
  };
  im.src = url;
};

/* ===== Kiểm tra dữ liệu nhập (trả về chuỗi lỗi, '' nếu hợp lệ) ===== */
/* Ngày hiển thị dd/mm/yyyy; dữ liệu lưu vẫn là yyyy-mm-dd để các trang khác dùng chung */
const isoToDmy = (v) => String(v || "").replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$3/$2/$1");
const dmyToIso = (v) => {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(String(v).trim());
  if (!m) return "";
  let y = +m[3];
  if (m[3].length === 2) y += 2000 + y > new Date().getFullYear() ? 1900 : 2000;
  return y + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0");
};
const dmyMask = (v) => {
  const p = v.replace(/[.\-\s]/g, "/").replace(/[^\d/]/g, "").split("/");
  const out = [];
  let carry = "";
  for (let i = 0; i < 3; i++) {
    const s = carry + (p[i] || "");
    const n = i < 2 ? 2 : 4;
    out.push(s.slice(0, n));
    carry = s.slice(n);
    if (i >= p.length - 1 && !carry) break;
  }
  return out.join("/");
};
const realDate = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(y, m - 1, d);
  return t.getMonth() === m - 1 && t.getDate() === d;
};
const V = {
  name(v) {
    v = SP(v);
    if (!v) return "Hãy nhập họ và tên.";
    if (!/^\p{L}+(?: \p{L}+)*$/u.test(v))
      return "Họ và tên chỉ gồm chữ cái và dấu cách.";
    const w = v.split(" ");
    if (w.length < 2) return "Hãy nhập đầy đủ họ và tên (ít nhất 2 từ).";
    if (v.length > 50 || w.length > 7)
      return "Họ và tên quá dài (tối đa 50 ký tự và 7 từ).";
    return "";
  },
  phone(v) {
    const t = normPhone(v.trim());
    if (!t) return "";
    if (!/^0\d{9}$/.test(t))
      return "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0 (hoặc +84).";
    return "";
  },
  school(v) {
    return SP(v).length > 100 ? "Tên trường tối đa 100 ký tự." : "";
  },
  dob(v) {
    if (!v) return "";
    const i = dmyToIso(v);
    if (!i || !realDate(i))
      return "Nhập ngày sinh theo dạng dd/mm/yyyy (ví dụ: 05/09/2004).";
    const t = new Date(i);
    return t > new Date() || t.getFullYear() < 1950 ? "Ngày sinh không hợp lệ." : "";
  },
  cccd(v) {
    return !v || /^\d{12}$/.test(v) ? "" : "Số CCCD gồm đúng 12 chữ số.";
  },
  cccdDate(v) {
    if (!v) return "";
    const i = dmyToIso(v);
    if (!i || !realDate(i))
      return "Nhập ngày cấp theo dạng dd/mm/yyyy (ví dụ: 15/03/2021).";
    return new Date(i) > new Date() ? "Ngày cấp không hợp lệ." : "";
  },
  short(max, label) {
    return (v) => (SP(v).length > max ? `${label} tối đa ${max} ký tự.` : "");
  },
  studentId(v) {
    return !v || /^[A-Za-z0-9]{4,15}$/.test(v)
      ? ""
      : "Mã sinh viên gồm 4–15 chữ cái/chữ số, không dấu cách.";
  },
  email(v) {
    v = v.trim();
    if (!v) return "Hãy nhập email.";
    if (
      !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,10}$/.test(
        v,
      )
    )
      return "Email không đúng cú pháp (ví dụ: ten.ban@gmail.com).";
    return "";
  },
  pass(v) {
    if (!v) return "Hãy nhập mật khẩu.";
    if (/\s/.test(v)) return "Mật khẩu không được chứa dấu cách.";
    if (!/^[\x21-\x7E]+$/.test(v))
      return "Mật khẩu chỉ dùng chữ cái không dấu, chữ số và ký tự đặc biệt thông thường.";
    if (v.length < 8 || v.length > 32) return "Mật khẩu cần từ 8 đến 32 ký tự.";
    if (
      !/[a-z]/.test(v) ||
      !/[A-Z]/.test(v) ||
      !/\d/.test(v) ||
      !/[^A-Za-z0-9]/.test(v)
    )
      return "Mật khẩu cần có chữ hoa, chữ thường, chữ số và ký tự đặc biệt (ví dụ: Abc@1234).";
    return "";
  },
  passNew(v) {
    return (
      V.pass(v) ||
      (v === $("pwOld").value
        ? "Mật khẩu mới phải khác mật khẩu hiện tại."
        : "")
    );
  },
};
const RULES = {
  pName: V.name,
  pPhone: V.phone,
  pSchool: V.school,
  pwOld: (v) => (v ? "" : "Hãy nhập mật khẩu hiện tại."),
  pwNew: V.passNew,
  pDob: V.dob,
  pCccd: V.cccd,
  pCccdDate: V.cccdDate,
  pCccdPlace: V.short(100, "Nơi cấp"),
  pStudentId: V.studentId,
  pAddress: V.short(200, "Địa chỉ"),
  pwNew2: (v) =>
    !v
      ? "Hãy nhập lại mật khẩu mới."
      : v !== $("pwNew").value
        ? "Mật khẩu nhập lại chưa khớp."
        : "",
};
function errBox(id) {
  let e = $(id + "E");
  if (!e) {
    e = document.createElement("small");
    e.id = id + "E";
    e.className = "err";
    e.setAttribute("role", "alert");
    $(id).after(e);
  }
  return e;
}
function check(id) {
  const el = $(id),
    m = RULES[id](el.value);
  errBox(id).textContent = m;
  el.classList.toggle("bad", !!m);
  el.classList.toggle("good", !m && el.value !== "");
  return !m;
}
function checkAll(ids) {
  let first = null;
  ids.forEach((id) => {
    $(id).dataset.seen = "1";
    if (!check(id) && !first) first = id;
  });
  if (first) $(first).focus();
  return !first;
}
function clearErrors(formId) {
  Q("#" + formId + " input").forEach((el) => {
    el.classList.remove("bad", "good");
    delete el.dataset.seen;
    const e = $(el.id + "E");
    if (e) e.textContent = "";
  });
}
Object.keys(RULES).forEach((id) => {
  const el = $(id);
  el.addEventListener("input", () => {
    if (id === "pPhone")
      el.value = el.value.replace(/[^\d+\s.\-]/g, "").slice(0, 15);
    if (id === "pCccd") el.value = el.value.replace(/\D/g, "").slice(0, 12);
    if (id === "pDob" || id === "pCccdDate")
      el.value =
        el.selectionStart === el.value.length
          ? dmyMask(el.value)
          : el.value.replace(/[^\d/]/g, "");
    if (el.dataset.seen || el.classList.contains("bad")) check(id);
    const dep = { pwNew: "pwNew2" }[id];
    if (dep && $(dep).dataset.seen) check(dep);
  });
  el.addEventListener("blur", () => {
    el.dataset.seen = "1";
    if (id === "pName" && el.value) el.value = title(el.value);
    if (id === "pPhone" && el.value) el.value = normPhone(el.value);
    if ((id === "pDob" || id === "pCccdDate") && dmyToIso(el.value))
      el.value = isoToDmy(dmyToIso(el.value));
    check(id);
  });
});
/* ===== Chế độ xem / chỉnh sửa ===== */
let accEditing = null; // null = chưa xác định
const hasProfile = (r) =>
  !!(
    r.phone ||
    r.gender ||
    r.dob ||
    r.cccd ||
    r.cccdDate ||
    r.cccdPlace ||
    r.studentId ||
    r.school ||
    r.address
  );

function setEdit(on) {
  accEditing = on;
  Q("#accForm input, #accForm select").forEach((i) => {
    if (i.id !== "pEmail") i.disabled = !on;
  });
  $("accEdit").hidden = on;
  $("accSave").hidden = !on;
  $("accReset").hidden = !on;
}
$("accEdit").onclick = () => {
  setEdit(true);
  $("pName").focus();
};
/* ===== Form thông tin cá nhân ===== */
function fillForm() {
  if (Q("#accForm input, #accForm select").some((i) => i.dataset.dirty)) return;
  const r = me(read());
  $("pName").value = user.name;
  $("pEmail").value = user.email;
  $("pPhone").value = r.phone || "";
  $("pSchool").value = r.school || "";
  $("pDob").value = isoToDmy(r.dob);
  $("pCccd").value = r.cccd || "";
  $("pCccdDate").value = isoToDmy(r.cccdDate);
  $("pCccdPlace").value = r.cccdPlace || "";
  $("pStudentId").value = r.studentId || "";
  $("pAddress").value = r.address || "";
  $("pGender").value = r.gender || "";
  if (accEditing === null) setEdit(!hasProfile(r)); // đã có thông tin → khóa, chưa có → cho nhập
}
Q("#accForm input, #accForm select").forEach((i) =>
  i.addEventListener("input", () => (i.dataset.dirty = "1")),
);
function accClean() {
  Q("#accForm input, #accForm select").forEach((i) => delete i.dataset.dirty);
  clearErrors("accForm");
}
$("accReset").onclick = () => {
  accClean();
  fillForm();
  if (hasProfile(me(read()))) setEdit(false);
};
$("accForm").onsubmit = (e) => {
  e.preventDefault();
  if (
    !checkAll([
      "pName",
      "pPhone",
      "pDob",
      "pCccd",
      "pCccdDate",
      "pCccdPlace",
      "pStudentId",
      "pSchool",
      "pAddress",
    ])
  ) {
    toast("Vui lòng sửa các ô được đánh dấu đỏ.");
    return;
  }

  const name = title($("pName").value),
    phone = normPhone($("pPhone").value.trim()),
    school = SP($("pSchool").value);

  update((d) => {
    const r = me(d);
    r.name = name;
    r.phone = phone;
    r.school = school;
    r.gender = $("pGender").value;
    r.dob = dmyToIso($("pDob").value);
    r.cccd = $("pCccd").value.trim();
    r.cccdDate = dmyToIso($("pCccdDate").value);
    r.cccdPlace = SP($("pCccdPlace").value);
    r.studentId = $("pStudentId").value.trim();
    r.address = SP($("pAddress").value);
  });

  user.name = name;
  try {
    sessionStorage.setItem(SES, JSON.stringify(user));
  } catch (e) {}
  accClean();
  setEdit(false);
  render();
  toast("Đã lưu thông tin cá nhân.");
};
/* ===== Form đổi mật khẩu ===== */
function setPw(open) {
  $("pwForm").hidden = !open;
  $("pwToggle").setAttribute("aria-expanded", String(open));
  if (open) {
    $("pwForm").scrollIntoView({ behavior: "smooth", block: "nearest" });
    $("pwOld").focus();
  }
}
$("pwToggle").onclick = () => setPw($("pwForm").hidden);
$("pwCancel").onclick = () => {
  $("pwForm").reset();
  clearErrors("pwForm");
  setPw(false);
};
Q("[data-show]").forEach(
  (c) =>
    (c.onchange = () =>
      c.dataset.show
        .split(",")
        .forEach((i) => ($(i).type = c.checked ? "text" : "password"))),
);
$("pwForm").onsubmit = async (e) => {
  e.preventDefault();
  if (!checkAll(["pwOld", "pwNew", "pwNew2"])) {
    toast("Vui lòng sửa các ô được đánh dấu đỏ.");
    return;
  }
  const oldH = await hash($("pwOld").value),
    newH = await hash($("pwNew").value);
  const stored = me(read()).h;
  if (stored && stored !== oldH) {
    $("pwOld").classList.add("bad");
    errBox("pwOld").textContent = "Mật khẩu hiện tại không đúng.";
    $("pwOld").focus();
    return;
  }
  update((d) => {
    me(d).h = newH;
  });
  $("pwForm").reset();
  clearErrors("pwForm");
  setPw(false); // ← dòng mới thêm

  toast("Đã đổi mật khẩu thành công.");
};

/* ===== Trạng thái xét duyệt hồ sơ ===== */
const ADMIN_EMAIL = "admin@unifund.vn";
const NEED = {
  idF: ["CCCD – mặt trước", "img"],
  idB: ["CCCD – mặt sau", "img"],
  photo: ["Ảnh 3×4", "img"],
  card: ["Thẻ sinh viên / giấy báo trúng tuyển / xác nhận nhập học", "img"],
  proof: ["Minh chứng đối tượng vay vốn (file PDF)", "pdf"],
  info: ["Chỉnh sửa thông tin đã khai (ghi rõ ở lời nhắn)", "text"],
};
let viewId = null;
const p2 = (n) => String(n).padStart(2, "0");
const fmtDT = (t) => {
  const d = new Date(t);
  return p2(d.getHours()) + ":" + p2(d.getMinutes()) + " " + dFmt(t);
};
const needText = (a) => (a.need || []).map((k) => NEED[k][0]).join(", ");
const flag = (a) =>
  a.status === "more"
    ? `<p class="pf-flag warn">Cần bổ sung: ${esc(needText(a))}</p>`
    : a.status === "no" && a.reason
      ? `<p class="pf-flag bad">Bạn có phản hồi về hồ sơ này. Bấm “Xem hồ sơ” để đọc.</p>`
      : "";

/* ===== Khởi động ===== */
function start() {
  if (user && user.role === "admin") {
    location.replace("dangnhap.html"); // tài khoản quản trị dùng bảng xét duyệt ở trang đăng nhập
    return;
  }
  $("gate").hidden = !!user;
  $("pf").hidden = !user;
  if (user) {
    showTab("over");
    render();
    scrollTo(0, 0);
  }
}
start();
// Cập nhật khi tab khác (ví dụ quản trị viên duyệt hồ sơ) thay đổi dữ liệu
addEventListener("storage", (e) => {
  if (e.key === KEY && user) render();
});
/* ===== Quên mật khẩu (xác thực OTP qua email đang đăng nhập) ===== */
if ($("forgotPw")) {
  $("forgotPw").onclick = async (e) => {
    e.preventDefault();
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const inputOtp = prompt(
      `Hệ thống đã gửi mã OTP 6 số đến email: ${user.email}\n` +
        `(Mã OTP demo của bạn là: ${otp})\n\n` +
        `Nhập mã OTP để đặt lại mật khẩu mới:`,
    );
    if (inputOtp === null) return;
    if (inputOtp.trim() !== otp) {
      toast("Mã OTP không chính xác.");
      return;
    }

    const newPass = prompt(
      "Xác thực thành công!\nNhập mật khẩu mới (8–32 ký tự, có chữ hoa, chữ thường, số và ký tự đặc biệt):",
    );
    if (newPass === null) return;

    const err = V.pass(newPass);
    if (err) {
      alert(err);
      return;
    }

    const newH = await hash(newPass);
    update((d) => {
      me(d).h = newH;
      note(d, "Bạn đã đặt lại mật khẩu qua xác thực OTP.", user.email);
    });
    $("pwForm").reset();
    clearErrors("pwForm");
    render();
    toast(
      "Đặt lại mật khẩu thành công! Bạn có thể dùng mật khẩu mới để đăng nhập.",
    );
  };
}

/* ===== Xem lại hồ sơ đã nộp ngay trong trang cá nhân: Mẫu 01/TD có ảnh 3×4, CCCD, thẻ sinh viên, chữ ký ===== */
const UFDossier = (() => {
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const fd = (d) => (d ? d.split("-").reverse().join("/") : "");
const num = (n) => new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(Math.round(n));
/* ----- Số tiền bằng chữ ----- */
const W9 = [
  "không",
  "một",
  "hai",
  "ba",
  "bốn",
  "năm",
  "sáu",
  "bảy",
  "tám",
  "chín",
];
function w3(n, f) {
  const h = (n / 100) | 0;
  const t = ((n % 100) / 10) | 0;
  const u = n % 10;
  const s = [];
  if (h || f) s.push(W9[h] + " trăm");
  if (t > 1) {
    s.push(W9[t] + " mươi");
    if (u) s.push(u === 1 ? "mốt" : u === 5 ? "lăm" : W9[u]);
  } else if (t === 1) {
    s.push("mười");
    if (u) s.push(u === 5 ? "lăm" : W9[u]);
  } else if (u) {
    if (h || f) s.push("lẻ");
    s.push(W9[u]);
  }
  return s.join(" ");
}
function words(n) {
  n = Math.round(n);
  if (!n) return "không";
  const U = ["", "nghìn", "triệu", "tỷ"];
  const g = [];
  while (n) {
    g.push(n % 1e3);
    n = Math.floor(n / 1e3);
  }
  return g
    .map((x, i) => (x ? w3(x, i < g.length - 1) + " " + U[i] : ""))
    .reverse()
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}
const idb = (m, k, v) =>
  new Promise((ok, no) => {
    const r = indexedDB.open("unifund_pdf", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("f");
    r.onerror = () => no(r.error);
    r.onsuccess = () => {
      const s = r.result
        .transaction("f", m === "get" ? "readonly" : "readwrite")
        .objectStore("f");
      const q = m === "get" ? s.get(k) : s.put(v, k);
      q.onsuccess = () => ok(q.result);
      q.onerror = () => no(q.error);
    };
  });
/* Một mục của hồ sơ: chữ cái + tiêu đề + bảng "nhãn – giá trị" */
function dvSection(letter, title2, rows) {
  const trs = rows
    .map(([label, value]) => {
      const text = Array.isArray(value)
        ? value.map(esc).join("<br>")
        : esc(value || "—");
      return `<tr><th>${label}</th><td>${text}</td></tr>`;
    })
    .join("");
  return `
    <section class="dv-sec">
      <h4><i>${letter}</i>${title2}</h4>
      <table>${trs}</table>
    </section>`;
}
/* Ảnh giấy tờ đính kèm (bỏ qua nếu không có ảnh) */
function dvFigure(caption, src) {
  if (!src) return "";
  return `<figure><img src="${src}" alt="${caption}"><figcaption>${caption}</figcaption></figure>`;
}
/* Một dòng trong danh sách minh chứng PDF: tên, dung lượng, nút Mở / Tải */
function dvFile(p) {
  const url = p.url || (p.blob ? URL.createObjectURL(p.blob) : "");
  const mb = (p.size / 1048576).toFixed(2);
  const links = url
    ? `<a href="${url}" target="_blank" rel="noopener">Mở</a><a href="${url}" download="${esc(p.name)}">Tải</a>`
    : "";
  return `<li><span>${esc(p.name)}</span><small>${mb} MB</small>${links}</li>`;
}
function dossier(d) {
  const date = new Date(d.date);
  const pad = (n) => String(n).padStart(2, "0");
  const dmy = (x) =>
    pad(x.getDate()) + "/" + pad(x.getMonth() + 1) + "/" + x.getFullYear();
  const when =
    pad(date.getHours()) + ":" + pad(date.getMinutes()) + " " + dmy(date);
  const due = new Date(
    date.getFullYear(),
    date.getMonth() + d.maxTerm,
    date.getDate(),
  );
  const own = Math.max(0, d.total - d.amount);
  const perYear = d.mode === "year";
  const rate = perYear ? "6,24%/năm" : "0,52%/tháng (tương đương 6,24%/năm)";
  const per = (perYear ? 12 : 1) + " tháng/lần";
  const amountWords = cap(words(d.amount));
  const kpi = [
    ["Số tiền vay", num(d.amount) + " đ"],
    ["Thời hạn vay", d.maxTerm + " tháng"],
    ["Lãi suất", perYear ? "6,24%/năm" : "0,52%/tháng"],
  ];
  const personal = [
    ["Họ và tên", d.name],
    ["Ngày sinh", fd(d.dob)],
    ["Số CCCD", d.cccd],
    ["Ngày cấp", fd(d.issued)],
    ["Nơi cấp", d.issuer],
    ["Địa chỉ cư trú", d.addr],
    ["Số điện thoại", d.phone],
    ["Email", d.email],
  ];
  const study = [
    ["Trường", d.school],
    ["Mã sinh viên", d.mssv],
    ["Ngành học", d.major],
    ["Chương trình tra cứu", d.prog],
    ["Học phí 1 năm", num(d.tuition) + " đồng"],
    ["Số năm còn lại", d.years + " năm"],
    ["Tổng học phí dự kiến", num(d.total) + " đồng"],
  ];
  const loan = [
    ["Hạn mức vay tối đa", num(d.max) + " đồng"],
    ["Số tiền muốn vay", num(d.amount) + " đồng (" + amountWords + " đồng)"],
    ["Lãi suất", rate],
    [
      "Thời hạn vay tối đa",
      d.maxTerm + " tháng (= số tháng còn học + 12 tháng)",
    ],
    ["Kỳ hạn trả nợ", per],
    ["Hạn trả nợ cuối cùng (dự kiến)", dmy(due)],
  ];
  const target = d.elig
    ? [
        ["Nhóm hồ sơ", "Thuộc đối tượng vay vốn"],
        ["Đối tượng", d.grp],
      ]
    : [
        ["Nhóm hồ sơ", "Không thuộc các đối tượng vay vốn"],
        ["GPA (thang 4)", d.gpa],
        ["Thành tích, giải thưởng", d.award || "Không có"],
      ];
  const proofTitle = d.elig
    ? "Minh chứng thuộc đối tượng vay vốn"
    : "Minh chứng hoàn cảnh gia đình";
  const proofs =
    (d.proofs || []).map(dvFile).join("") || "<li><span>Không có</span></li>";
  return `
  <article class="dv">

    <header class="dv-top">
      <div class="dv-photo">
        ${d.photo ? `<img src="${d.photo}" alt="Ảnh 3×4">` : "<span></span>"}
        <small>Ảnh 3×4</small>
      </div>
      <div class="dv-title">
        <div class="dv-form">Mẫu số 01/TD</div>
        <b>CỘNG HOÀ XÃ HỘI CHỦ NGHĨA VIỆT NAM</b>
        <b>Độc lập - Tự do - Hạnh phúc</b>
        <i class="dv-rule"></i>
        <h3>GIẤY ĐỀ NGHỊ VAY VỐN KIÊM PHƯƠNG ÁN SỬ DỤNG VỐN VAY</h3>
        <p>
          Chương trình: Tín dụng đối với học sinh, sinh viên có hoàn cảnh khó khăn<br>
          Kính gửi: Ngân hàng Chính sách xã hội
        </p>
      </div>
    </header>

    <div class="dv-meta">
      <span>Mã hồ sơ: <b>${esc(d.id)}</b></span>
      <span>Người vay: <b>${esc(d.name)}</b></span>
      <span>Lập lúc: <b>${when}</b></span>
    </div>

    <div class="dv-kpi">
      ${kpi.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join("")}
    </div>

    ${dvSection("A", "Thông tin cá nhân", personal)}
    ${dvSection("B", "Thông tin học tập và học phí", study)}
    ${dvSection("C", "Khoản vay đề nghị", loan)}
    ${dvSection("D", "Đối tượng vay vốn", target)}

    <section class="dv-sec">
      <h4><i>E</i>Nội dung đề nghị và cam kết</h4>
      <p>
        Tôi đề nghị Ngân hàng Chính sách xã hội cho vay số tiền <b>${num(d.amount)} đồng</b>
        (bằng chữ: <b>${esc(amountWords)} đồng chẵn</b>) để chi trả học phí, chi phí học tập và
        sinh hoạt phí khi theo học tại <b>${esc(d.school)}</b>, ngành <b>${esc(d.major)}</b>${d.mssv ? ` (mã sinh viên <b>${esc(d.mssv)}</b>)` : ""}. Tổng nhu cầu vốn <b>${num(d.total)} đồng</b>, trong đó
        vốn tự có <b>${num(own)} đồng</b> và vốn vay <b>${num(d.amount)} đồng</b>. Thời hạn xin vay
        <b>${d.maxTerm} tháng</b>, kỳ hạn trả nợ <b>${per}</b>, hạn trả nợ cuối cùng dự kiến ngày
        <b>${dmy(due)}</b>.
      </p>
      <p>
        Tôi cam kết sử dụng vốn vay đúng mục đích, trả nợ gốc và lãi đầy đủ, đúng hạn. Nếu sai trái,
        tôi hoàn toàn chịu trách nhiệm trước pháp luật.
      </p>
      <div class="dv-sign">
        <div>
          <b>Người vay</b>
          <small>Ký điện tử lúc ${when}</small>
          ${d.sig ? `<img src="${d.sig}" alt="Chữ ký">` : ""}
          <span>${esc(d.name)}</span>
        </div>
      </div>
    </section>

    <section class="dv-sec">
      <h4><i>F</i>Giấy tờ đính kèm</h4>
      <div class="dv-figs">
        ${dvFigure("CCCD – mặt trước", d.idF)}
        ${dvFigure("CCCD – mặt sau", d.idB)}
        ${dvFigure("Thẻ sinh viên", d.card)}
      </div>
    </section>

    <section class="dv-sec">
      <h4><i>G</i>${proofTitle}</h4>
      <ul class="dv-files">${proofs}</ul>
    </section>

    ${(d.supp || []).length ? `<section class="dv-sec"><h4><i>H</i>Bổ sung hồ sơ</h4><ul class="dv-files">${d.supp.map((s) => `<li><span>${esc(s.date)} · ${esc(s.items.join(", "))}${s.note ? " – " + esc(s.note) : ""}</span></li>`).join("")}</ul></section>` : ""}

    <footer class="dv-foot">UniFund · Hồ sơ ${esc(d.id)} · Lập lúc ${when}</footer>

  </article>`;
}
return { render: dossier, idb };
})();

function hideView() {
  viewId = null;
  $("appView").hidden = true;
  $("appView").innerHTML = "";
  $("appList").hidden = $("appBar").hidden = false;
}
function banner(a) {
  const log = (a.log || [])
    .slice()
    .reverse()
    .map((x) => `<li>${esc(x.text || "")}<small>${fmtDT(x.t)} · ${x.by === "admin" ? "Quản trị viên" : "Bạn"}</small></li>`)
    .join("");
  const hist = log ? `<ul class="av-log">${log}</ul>` : "";
  if (a.status === "more") {
    const need = a.need || [];
    const files = need
      .filter((k) => k !== "info")
      .map((k) => `<label class="fx"><span>${esc(NEED[k][0])}</span><input type="file" data-k="${k}" ${NEED[k][1] === "pdf" ? 'accept="application/pdf" multiple' : 'accept="image/jpeg,image/png,image/webp"'}></label>`)
      .join("");
    return `<div class="av-ban more"><h3>Quản trị viên yêu cầu bổ sung hồ sơ</h3>
      <p>Cần bổ sung:</p><ul>${need.map((k) => `<li>${esc(NEED[k][0])}</li>`).join("")}</ul>
      ${a.needNote ? `<p><b>Lời nhắn:</b> ${esc(a.needNote)}</p>` : ""}
      <form class="av-fix" id="fixForm" novalidate><h4>Hoàn thiện và gửi lại hồ sơ</h4>${files}
        <label class="fx"><span>Lời nhắn gửi quản trị viên${need.includes("info") ? " (bắt buộc)" : " (không bắt buộc)"}</span><textarea id="fixNote" rows="3" maxlength="500"></textarea></label>
        <div><button type="submit" class="btn btn-primary" id="fixBtn">Gửi lại hồ sơ</button></div></form>${hist}</div>`;
  }
  if (a.status === "no")
    return `<div class="av-ban no"><h3>Hồ sơ không được chấp nhận</h3><p><b>Lý do:</b> ${esc(a.reason || "Không có ghi chú")}</p>
      <p><a href="dangkivayvon.html">Đăng ký hồ sơ mới</a> sau khi khắc phục.</p>${hist}</div>`;
  if (a.status === "yes" || a.status === "done")
    return `<div class="av-ban ok"><h3>${a.status === "done" ? "Hồ sơ đã tất toán" : "Hồ sơ đã được chấp nhận"}</h3>
      <p>Số tiền vay ${money(a.amount)}${a.n ? ` · ${a.n} kỳ trả, mỗi kỳ ${money(a.per)}` : ""}${a.due && a.status === "yes" ? ` · kỳ tới hạn ${dFmt(a.due)}` : ""}.</p>${hist}</div>`;
  return `<div class="av-ban wait"><h3>Hồ sơ đang chờ quản trị viên xét duyệt</h3><p>Bạn sẽ nhận thông báo ngay khi có kết quả.</p>${hist}</div>`;
}
async function showView(id) {
  const a = read().apps.find((x) => x.id === id && x.email === user.email);
  if (!a) return hideView();
  viewId = id;
  $("appList").hidden = $("appBar").hidden = true;
  $("appView").hidden = false;
  const lb = L[a.status] || L.wait;
  const keep = $("fixNote") ? $("fixNote").value : "";
  $("appView").innerHTML = `<div class="av-top"><button type="button" class="btn btn-ghost" id="avBack">← Danh sách hồ sơ</button><h2>Hồ sơ ${esc(a.id)}</h2><span class="badge-s ${lb[1]}">${lb[0]}</span></div>${banner(a)}<div id="repayPlan"></div><div id="avPaper"><p class="pf-sub">Đang tải hồ sơ…</p></div>`;
  if ($("fixNote")) $("fixNote").value = keep;
    if (window.renderRepayPlan) renderRepayPlan(a, user, $("repayPlan"));
  let rec = null;
  try {
    rec = await UFDossier.idb("get", id);
  } catch (e) {}
  if (viewId !== id) return;
  $("avPaper").innerHTML =
    rec && rec.d
      ? '<div class="dv-wrap">' + UFDossier.render(rec.d) + "</div>"
      : '<div class="info"><p>Ảnh CCCD, ảnh 3×4 và bản tổng hợp của hồ sơ này không có trong trình duyệt đang dùng (hồ sơ nộp trên thiết bị hoặc trình duyệt khác, hoặc dữ liệu trình duyệt đã bị xóa).</p></div>';
  if ($("fixForm")) $("fixForm").onsubmit = (e) => (e.preventDefault(), submitFix(a, rec));
}
const imgData = (f, mx, ra) =>
  new Promise((ok, no) => {
    const u = URL.createObjectURL(f);
    const im = new Image();
    im.onload = () => {
      let sx = 0, sy = 0, sw = im.naturalWidth, sh = im.naturalHeight;
      if (ra) {
        if (sw / sh > ra) { const w = sh * ra; sx = (sw - w) / 2; sw = w; }
        else { const h = sw / ra; sy = (sh - h) / 2; sh = h; }
      }
      const r = Math.min(1, mx / Math.max(sw, sh));
      const c = document.createElement("canvas");
      c.width = Math.round(sw * r);
      c.height = Math.round(sh * r);
      c.getContext("2d").drawImage(im, sx, sy, sw, sh, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      ok(c.toDataURL("image/jpeg", 0.85));
    };
    im.onerror = () => (URL.revokeObjectURL(u), no(new Error("Không đọc được ảnh")));
    im.src = u;
  });
async function submitFix(a, rec) {
  const need = a.need || [];
  const files = {};
  Q("#fixForm input[type=file]").forEach((i) => i.files.length && (files[i.dataset.k] = [...i.files]));
  const text = SP($("fixNote").value);
  const miss = need.find((k) => k !== "info" && !files[k]);
  if (miss) return toast("Hãy chọn file cho: " + NEED[miss][0] + ".");
  if (need.includes("info") && text.length < 5) return toast("Hãy ghi rõ thông tin cần chỉnh sửa ở ô lời nhắn.");
  if (!rec || !rec.d) return toast("Trình duyệt này không có bản hồ sơ gốc nên chưa bổ sung được. Hãy dùng trình duyệt đã nộp hồ sơ.");
  $("fixBtn").disabled = true;
  try {
    const d = rec.d;
    for (const k of need) {
      if (k === "info") continue;
      for (const f of files[k]) {
        if (f.size > 10 * 1048576) throw new Error("File quá lớn (tối đa 10 MB).");
        if (NEED[k][1] === "pdf") {
          if ((await f.slice(0, 4).text()) !== "%PDF") throw new Error(f.name + " không phải file PDF.");
          d.proofs = (d.proofs || []).concat({ name: f.name, size: f.size, blob: f });
        } else {
          if (!/^image\//.test(f.type)) throw new Error(f.name + " không phải ảnh.");
          d[k] = await imgData(f, k === "photo" ? 900 : 1400, k === "photo" ? 0.75 : 0);
        }
      }
    }
    d.supp = (d.supp || []).concat({ date: fmtDT(Date.now()), items: need.map((k) => NEED[k][0]), note: text });
    await UFDossier.idb("put", a.id, { v: 2, d });
    update((dd) => {
      const x = dd.apps.find((y) => y.id === a.id);
      if (!x) return;
      x.status = "wait";
      x.log = (x.log || []).concat({ t: Date.now(), by: "user", text: "Đã bổ sung: " + needText(a) + (text ? " – " + text : "") });
      note(dd, "Hồ sơ " + a.id + " của " + x.name + " đã được khách hàng bổ sung, đang chờ bạn xét duyệt lại.", ADMIN_EMAIL);
      note(dd, "Bạn đã gửi bổ sung hồ sơ " + a.id + ". Quản trị viên sẽ xét duyệt lại.", user.email);
    });
    toast("Đã gửi lại hồ sơ cho quản trị viên.");
    render();
  } catch (e) {
    toast(e.message || "Không gửi được hồ sơ, hãy thử lại.");
    $("fixBtn") && ($("fixBtn").disabled = false);
  }
}
document.addEventListener("click", (e) => {
  const v = e.target.closest("[data-view]");
  if (v) {
    showTab("apps");
    showView(v.dataset.view);
    scrollTo(0, 0);
  }
  if (e.target.closest("#avBack")) hideView();
});