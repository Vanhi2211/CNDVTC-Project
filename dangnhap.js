/* ===== UniFund – Đăng nhập =====
   Dữ liệu dùng chung:
   - localStorage["unifund"]: { users, apps, notes }
   - sessionStorage["unifund_session"]: người đang đăng nhập

   Đăng nhập thành công chuyển sang trangcanhan.html (quản trị viên: bảng xét duyệt hiện ngay tại trang này).
   Khách hàng: đúng email + mật khẩu rồi phải kéo ghép hình CAPTCHA mới được tạo phiên đăng nhập. Quản trị viên không cần CAPTCHA.
*/

const KEY = "unifund";
const SES = "unifund_session";

const TRANG_SAU_DANG_NHAP = "trangcanhan.html";

/* Tài khoản quản trị mặc định.
   Email: admin@unifund.vn  –  Mật khẩu: Admin@2026 (chỉ lưu dạng băm SHA-256).
   Muốn đổi mật khẩu: chạy hash("mật khẩu mới") trong Console của trang này rồi thay chuỗi ADMIN_HASH. */
const ADMIN_EMAIL = "admin@unifund.vn";
const ADMIN_HASH = "ebf09694e14a876297c1e35f1683201b287ccaa88eccd052f85e9a1d3c69ca8d";

const $ = (id) => document.getElementById(id);


/* ----- Đọc và lưu dữ liệu ----- */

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

function save(d) {
    try {
        localStorage.setItem(KEY, JSON.stringify(d));
        return true;
    } catch (e) {
        return false;
    }
}


/* ----- Mã hóa mật khẩu để đối chiếu ----- */

async function hash(s) {
    try {
        return [
            ...new Uint8Array(
                await crypto.subtle.digest(
                    "SHA-256",
                    new TextEncoder().encode("uf:" + s)
                )
            )
        ]
            .map((b) => b.toString(16).padStart(2, "0"))
            .join("");

    } catch (e) {
        return "x" + btoa(unescape(encodeURIComponent(s)));
    }
}


/* ----- Tạo tài khoản quản trị nếu chưa có ----- */

function ensureAdmin() {
    // Luôn ghi lại tài khoản quản trị: dữ liệu cũ trong localStorage của từng địa chỉ (GitHub Pages, Go Live) có thể sai
    const d = read();
    let a = d.users.find((x) => x.email === ADMIN_EMAIL);
    if (!a) d.users.push((a = { email: ADMIN_EMAIL }));
    if (a.role === "admin" && a.h === ADMIN_HASH) return;
    Object.assign(a, { name: "Quản trị viên", role: "admin", h: ADMIN_HASH });
    save(d);
}

ensureAdmin();


/* ----- Hiển thị thông báo ----- */

function toast(m) {
    const t = $("toast");

    t.textContent = m;
    t.classList.add("show");

    clearTimeout(window._tt);

    window._tt = setTimeout(() => {
        t.classList.remove("show");
    }, 3200);
}


/* ----- Kiểm tra phiên đăng nhập ----- */

function currentUser() {
    try {
        const u = JSON.parse(sessionStorage.getItem(SES));

        return u && u.email ? u : null;

    } catch (e) {
        return null;
    }
}


/* Nếu người dùng thường đã đăng nhập thì chuyển vào trang cá nhân.
   Quản trị viên ở lại trang này để xét duyệt hồ sơ (xem phần cuối file). */

const daDangNhap = currentUser();

if (daDangNhap && daDangNhap.role !== "admin") {
    location.replace(TRANG_SAU_DANG_NHAP);
}


/* ----- Xác định trang chuyển tiếp ----- */

const params = new URLSearchParams(location.search);

const nextPage = /^[a-z0-9_-]+\.html(#[\w-]*)?$/i.test(
    params.get("next") || ""
)
    ? params.get("next")
    : TRANG_SAU_DANG_NHAP;


/* ----- Kiểm tra dữ liệu nhập ----- */

const RULES = {
    lEmail(v) {
        v = v.trim();

        if (!v) {
            return "Hãy nhập email.";
        }

        if (
            !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,10}$/.test(v)
        ) {
            return "Email không đúng cú pháp (ví dụ: ten.ban@gmail.com).";
        }

        return "";
    },

    lPass(v) {
        return v ? "" : "Hãy nhập mật khẩu.";
    }
};


/* ----- Hiển thị lỗi ----- */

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
    const el = $(id);
    const m = RULES[id](el.value);

    errBox(id).textContent = m;

    el.classList.toggle("bad", !!m);
    el.classList.toggle("good", !m && el.value !== "");

    return !m;
}


/* ----- Kiểm tra khi nhập ----- */

Object.keys(RULES).forEach((id) => {
    const el = $(id);

    el.addEventListener("input", () => {
        if (el.dataset.seen || el.classList.contains("bad")) {
            check(id);
        }
    });

    el.addEventListener("blur", () => {
        el.dataset.seen = "1";
        check(id);
    });
});


/* ----- Hiện / ẩn mật khẩu ----- */

$("showPw").onchange = (e) => {
    $("lPass").type = e.target.checked ? "text" : "password";
};


/* ----- Thông báo và điền sẵn email ----- */

if (params.get("email")) {
    $("lEmail").value = params.get("email");
}

if (params.get("registered")) {
    $("notice").textContent =
        "Đăng ký thành công. Hãy đăng nhập bằng tài khoản vừa tạo.";

    $("notice").hidden = false;

    $("lPass").focus();
}


/* ----- Lưu mật khẩu vào trình quản lý mật khẩu của trình duyệt ----- */

async function saveBrowserPassword(email, password, userName) {
    // Chỉ thực hiện khi người dùng tích chọn lưu mật khẩu
    if (!$("savePassword").checked) {
        return;
    }

    // Kiểm tra trình duyệt có hỗ trợ Password Credential API không
    if (
        !window.PasswordCredential ||
        !navigator.credentials ||
        typeof navigator.credentials.store !== "function"
    ) {
        toast(
            "Trình duyệt chưa hỗ trợ lưu mật khẩu tự động. Bạn có thể lưu bằng trình quản lý mật khẩu của trình duyệt."
        );

        return;
    }

    try {
        const credential = new PasswordCredential({
            id: email,
            password: password,
            name: userName || email
        });

        await navigator.credentials.store(credential);

    } catch (error) {
        console.log("Không thể lưu mật khẩu:", error);
    }
}


/* ----- Tạo phiên đăng nhập và chuyển trang ----- */

async function finishLogin(u, em, password, btn, isAdmin) {
    try {
        sessionStorage.setItem(
            SES,
            JSON.stringify({
                name: u.name,
                email: u.email,
                role: isAdmin ? "admin" : "user"
            })
        );

    } catch (err) {
        btn.disabled = false;

        toast("Trình duyệt đang chặn lưu phiên đăng nhập.");

        return false;
    }


    /* Lưu thông tin đăng nhập vào trình quản lý mật khẩu trình duyệt */

    await saveBrowserPassword(em, password, u.name);


    /* Đăng nhập thành công */

    toast("Đăng nhập thành công. Chào " + u.name + "!");

    setTimeout(() => {
        if (isAdmin) {
            showAdmin();
        } else {
            location.href = nextPage;
        }
    }, 700);

    return true;
}


/* ----- Gửi form đăng nhập ----- */

$("loginForm").onsubmit = async (e) => {
    e.preventDefault();

    const ok = ["lEmail", "lPass"].map((id) => {
        $(id).dataset.seen = "1";

        return check(id);
    });

    if (ok.includes(false)) {
        toast("Vui lòng nhập đúng email và mật khẩu.");
        return;
    }


    /* Lấy email và mật khẩu */

    const em = $("lEmail").value.trim().toLowerCase();
    const password = $("lPass").value;


    /* Tìm tài khoản */
    ensureAdmin();

    const u = read().users.find((x) => x.email === em);

    if (!u) {
        toast("Email này chưa có tài khoản. Chuyển sang trang đăng ký…");

        setTimeout(() => {
            location.href =
                "dangky.html?email=" + encodeURIComponent(em);
        }, 900);

        return;
    }


    /* Tài khoản quản trị cũng đăng nhập ở đây và được chuyển tới trang quản trị */

    const isAdmin = u.role === "admin";

    const btn = e.target.querySelector(".auth-btn");

    /* Quản trị viên bắt buộc phải có mật khẩu đã lưu (không tự đặt mật khẩu lần đầu) */

    if (isAdmin && !u.h) {
        toast("Tài khoản quản trị chưa được thiết lập mật khẩu. Hãy liên hệ người quản lý hệ thống.");
        return;
    }

    if (isAdmin && !(window.crypto && crypto.subtle)) {
        toast("Hãy mở trang bằng https:// hoặc http://127.0.0.1 để đăng nhập quản trị.");
        return;
    }

    btn.disabled = true;


    /* Kiểm tra mật khẩu */

    const h = await hash(password);

    if (u.h && u.h !== h) {
        btn.disabled = false;

        $("lPass").classList.add("bad");

        errBox("lPass").textContent = "Mật khẩu không đúng.";

        $("lPass").focus();

        return;
    }


    /* Nếu tài khoản cũ chưa có mật khẩu đã băm thì cập nhật */

    if (!u.h) {
        const d = read();

        const user = d.users.find((x) => x.email === em);

        if (user) {
            user.h = h;
            save(d);
        }
    }


    /* Quản trị viên: vào thẳng bảng quản trị, không cần CAPTCHA */

    if (isAdmin) {
        await finishLogin(u, em, password, btn, true);
        return;
    }


    /* Khách hàng: đúng mật khẩu nhưng chưa có phiên đăng nhập, phải kéo ghép hình CAPTCHA xác minh không phải robot mới được vào */

    const human = await sliderCaptcha();

    if (!human) {
        btn.disabled = false;

        toast("Bạn chưa hoàn thành xác minh nên chưa được đăng nhập.");

        return;
    }

    await finishLogin(u, em, password, btn, false);
};


/* =====================================================================
   QUẢN TRỊ HỒ SƠ VAY VỐN (hiện ngay trong trang đăng nhập khi đăng nhập bằng tài khoản admin)
   - Dữ liệu: localStorage["unifund"] { users, apps, notes }
   - Ảnh, CCCD, minh chứng của hồ sơ: IndexedDB "unifund_pdf" của trình duyệt đã nộp hồ sơ
   ===================================================================== */

const Q = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const SP = (s) => String(s).replace(/\s+/g, " ").trim();
const money = (v) => new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(Math.max(0, Math.round(v))) + " ₫";
const p2 = (n) => String(n).padStart(2, "0");
const fmtD = (t) => { const d = new Date(t); return p2(d.getDate()) + "/" + p2(d.getMonth() + 1) + "/" + d.getFullYear(); };
const fmtDT = (t) => { const d = new Date(t); return p2(d.getHours()) + ":" + p2(d.getMinutes()) + " " + fmtD(t); };
function update(fn) {
    const d = read();
    fn(d);
    if (!save(d)) toast("Không lưu được dữ liệu (bộ nhớ trình duyệt đầy hoặc bị chặn).");
}
function note(d, t, u) {
    d.notes.unshift({ t, u, d: new Date().toLocaleString("vi-VN"), r: 0 });
    d.notes = d.notes.slice(0, 60);
}

const NEED = {
  idF: ["CCCD – mặt trước", "img"],
  idB: ["CCCD – mặt sau", "img"],
  photo: ["Ảnh 3×4", "img"],
  card: ["Thẻ sinh viên / giấy báo trúng tuyển / xác nhận nhập học", "img"],
  proof: ["Minh chứng đối tượng vay vốn (file PDF)", "pdf"],
  info: ["Chỉnh sửa thông tin đã khai (ghi rõ ở lời nhắn)", "text"],
};
const ST = { wait: ["Chờ xét duyệt", "s-wait"], ok: ["Chờ xét duyệt", "s-wait"], more: ["Chờ khách bổ sung", "s-more"], yes: ["Đã chấp nhận", "s-ok"], done: ["Đã tất toán", "s-ok"], no: ["Từ chối", "s-no"] };
const needText = (a) => (a.need || []).map((k) => NEED[k][0]).join(", ");
/* Lịch trả nợ dự kiến (cùng công thức dangkivayvon.js): lãi 0,52%/tháng hoặc 6,24%/năm, trả đều */
function plan(P, m, months) {
  const y = m === "year";
  const n = y ? Math.max(1, Math.ceil(months / 12)) : months;
  const r = y ? 0.0624 : 52e-4;
  return { n, per: (P * r) / (1 - Math.pow(1 + r, -n)), step: y ? 365 : 30 };
}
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


let me = null, viewId = null, flt = "all", qs = "";
const isAdm = () => !!(me && me.role === "admin");
const stOf = (a) => (a.status !== "ok" && ST[a.status] ? a.status : "wait");

function showAdmin() {
    me = currentUser();
    if (!isAdm()) return;
    $("loginForm").hidden = true;
    $("adminPanel").hidden = false;
    document.body.classList.add("is-admin");
    $("adminHeader").hidden = false;
    $("qtMail").textContent = me.email;
    viewId = null;
    $("detailView").hidden = true;
    $("listView").hidden = false;
    render();
}
function showLogin() {
    $("adminPanel").hidden = true;
    $("loginForm").hidden = false;
    document.body.classList.remove("is-admin");
}
$("qtOut").onclick = () => {
    try { sessionStorage.setItem(SES, "null"); } catch (e) {}
    location.replace(location.pathname); // tải lại để header trở về của khách
};
$("adList").onclick = () => { if (viewId) history.state && history.state.hs ? history.back() : backToList(); };

/* ----- Danh sách ----- */
function render() {
  const apps = read().apps;
  const inF = (a, f) => f === "all" || (f === "yes" ? ["yes", "done"].includes(stOf(a)) : stOf(a) === f);
  $("qtStats").innerHTML = [["all", "Tất cả"], ["wait", "Chờ xét duyệt"], ["more", "Chờ bổ sung"], ["yes", "Đã chấp nhận"], ["no", "Từ chối"]]
    .map(([k, l]) => {
      const n = apps.filter((a) => inF(a, k)).length;
      return `<button type="button" class="qt-stat${flt === k ? " on" : ""}${k === "wait" && n ? " hot" : ""}" data-f="${k}" aria-pressed="${flt === k}">${l}<b>${n}</b></button>`;
    }).join("");
  const q = qs.toLowerCase();
  const rank = (a) => ({ wait: 0, more: 1 })[stOf(a)] ?? 2; // hồ sơ cần xử lý lên đầu
  const list = apps
    .filter((a) => inF(a, flt) && (!q || [a.id, a.name, a.email, a.school].join(" ").toLowerCase().includes(q)))
    .sort((x, y) => rank(x) - rank(y));
  $("qtRows").innerHTML = list.length
    ? list.map((a) => { const s = ST[stOf(a)]; return `<tr data-open="${esc(a.id)}"><td><b>${esc(a.name || "")}</b><small>${esc(a.email || "")}</small></td><td>${esc(a.id)}<small>${esc(a.date || "")}</small></td><td>${esc(a.school || "")}</td><td class="r"><b>${money(a.amount)}</b></td><td><span class="badge-s ${s[1]}">${s[0]}</span></td><td class="r"><button type="button" class="btn sm ${stOf(a) === "wait" ? "btn-primary" : "btn-outline"}" data-open="${esc(a.id)}">${stOf(a) === "wait" ? "Xét duyệt" : "Xem"}</button></td></tr>`; }).join("")
    : `<tr><td colspan="6" class="qt-empty">${q ? "Không tìm thấy hồ sơ phù hợp." : "Chưa có hồ sơ nào ở mục này."}</td></tr>`;
}
$("qtStats").onclick = (e) => { const b = e.target.closest("[data-f]"); if (b) { flt = b.dataset.f; render(); } };
$("qtSearch").oninput = (e) => { qs = SP(e.target.value); render(); };
$("qtRows").onclick = (e) => { const b = e.target.closest("[data-open]"); if (b) openApp(b.dataset.open); };

/* ----- Chi tiết hồ sơ + xét duyệt ----- */
async function openApp(id) {
  const a = read().apps.find((x) => x.id === id);
  if (!a) { viewId = null; $("detailView").hidden = true; $("listView").hidden = false; return; }
  viewId = id;
  if (!history.state || history.state.hs !== id) history.pushState({ hs: id }, "", "#hs-" + encodeURIComponent(id));
  $("listView").hidden = true;
  $("detailView").hidden = false;
  const s = ST[stOf(a)];
  let rec = null;
  try { rec = await UFDossier.idb("get", id); } catch (e) {}
  if (viewId !== id) return;
  const d = rec && rec.d;
  const yn = (ok, t, opt) => `<li class="${ok ? "y" : opt ? "o" : "n"}"><i>${ok ? "✓" : opt ? "–" : "✕"}</i>${t}</li>`;
  const check = d
    ? `<div class="qt-box"><h3>Kiểm tra nhanh</h3><ul class="qt-check">${yn(d.photo, "Ảnh 3×4")}${yn(d.idF, "CCCD – mặt trước")}${yn(d.idB, "CCCD – mặt sau")}${yn(d.sig, "Chữ ký điện tử")}${yn((d.proofs || []).length, "Minh chứng PDF (" + (d.proofs || []).length + " file)")}${yn(d.card, "Thẻ sinh viên" + (d.card ? "" : " – không bắt buộc"), 1)}${yn(d.mssv, "Mã sinh viên" + (d.mssv ? "" : " – không bắt buộc"), 1)}${yn(d.face && d.face.score >= 80, "Xác thực khuôn mặt" + (d.face ? " (khớp " + d.face.score + "%)" : " – chưa có"))}</ul>${d.face && d.face.shot ? `<img src="${d.face.shot}" alt="Ảnh chụp lúc xác thực khuôn mặt" style="width:100%;border-radius:10px;margin-top:10px">` : ""}</div>`
    : `<div class="qt-box"><h3>Kiểm tra nhanh</h3><p class="qt-note">Bản hồ sơ gốc (ảnh, minh chứng) không có trong trình duyệt này, chỉ xem được thông tin cơ bản.</p></div>`;
  const log = (a.log || []).slice().reverse().map((x) => `<li>${esc(x.text || "")}<small>${fmtDT(x.t)} · ${x.by === "admin" ? "Quản trị viên" : "Khách hàng"}</small></li>`).join("");
  const kv = [["Người vay", a.name], ["Email", a.email], ["Trường", a.school], ["Số tiền vay", money(a.amount)], ["Hạn mức tối đa", a.max ? money(a.max) : ""], ["Ngày nộp", a.date]].filter((x) => x[1]);
  let act;
  if (stOf(a) === "wait") act = `<div class="qt-act"><button type="button" class="btn btn-primary" data-do="yes">Chấp nhận hồ sơ</button><button type="button" class="btn btn-warn" data-do="more">Yêu cầu bổ sung</button><button type="button" class="btn btn-danger" data-do="no">Từ chối</button></div>`;
  else if (stOf(a) === "more") act = `<p class="qt-note"><b>Đang chờ khách hàng bổ sung:</b> ${esc(needText(a))}.${a.needNote ? "<br>Lời nhắn đã gửi: " + esc(a.needNote) : ""}</p>`;
  else if (stOf(a) === "no") act = `<p class="qt-note"><b>Lý do từ chối:</b> ${esc(a.reason || "")}</p>`;
  else act = `<p class="qt-note">Hồ sơ đã chấp nhận${a.n ? ` · ${a.n} kỳ trả, mỗi kỳ ${money(a.per)}` : ""}.</p>`;
  const fallback = `<div class="qt-box"><h3>Thông tin đã khai</h3><dl class="qt-kv">${[["Họ và tên", a.name], ["Ngày sinh", a.dob && a.dob.split("-").reverse().join("/")], ["Số CCCD", a.cccd], ["Địa chỉ", a.addr], ["Số điện thoại", a.phone], ["Mã sinh viên", a.mssv], ["Ngành", a.major]].filter((x) => x[1]).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl></div>`;
  $("detailView").innerHTML = `
    <div class="qt-dtop"><button type="button" class="btn btn-ghost" id="dBack">← Danh sách hồ sơ</button><h2>Hồ sơ ${esc(a.id)}</h2><span class="badge-s ${s[1]}">${s[0]}</span></div>
    <div class="qt-grid">
      <div>${d ? '<div class="dv-wrap">' + UFDossier.render(d) + "</div>" : fallback}</div>
      <aside class="qt-side">
        <div class="qt-box"><h3>Xét duyệt hồ sơ</h3>${act}<dl class="qt-kv" style="margin-top:14px">${kv.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl></div>
        ${check}
        ${log ? `<div class="qt-box"><h3>Lịch sử xử lý</h3><ul class="av-log">${log}</ul></div>` : ""}
      </aside>
    </div>`;
  window.scrollTo(0, 0);
}
function backToList() {
  viewId = null;
  $("qtModal").hidden = true;
  $("detailView").hidden = true;
  $("listView").hidden = false;
  render();
}
addEventListener("popstate", (e) => { if (isAdm()) e.state && e.state.hs ? openApp(e.state.hs) : backToList(); });
$("detailView").onclick = (e) => {
  if (e.target.closest("#dBack")) { history.state && history.state.hs ? history.back() : backToList(); return; }
  const b = e.target.closest("[data-do]");
  if (b) decide(b.dataset.do);
};
/* ----- Hộp thoại xác nhận ----- */
function ask(title, html, okText, okCls, onOk) {
  $("mTitle").textContent = title;
  $("mBody").innerHTML = html;
  $("mErr").textContent = "";
  $("mOk").textContent = okText;
  $("mOk").className = "btn " + okCls;
  $("qtModal").hidden = false;
  $("mOk").onclick = () => { const err = onOk(); if (err) $("mErr").textContent = err; else $("qtModal").hidden = true; };
}
$("mCancel").onclick = () => ($("qtModal").hidden = true);
$("qtModal").onclick = (e) => { if (e.target === $("qtModal")) $("qtModal").hidden = true; };
async function missingKeys(id) {
  let rec = null;
  try { rec = await UFDossier.idb("get", id); } catch (e) {}
  const d = rec && rec.d;
  if (!d) return [];
  return [["photo", d.photo], ["idF", d.idF], ["idB", d.idB], ["proof", (d.proofs || []).length]].filter((x) => !x[1]).map((x) => x[0]);
}
async function decide(kind) {
  const a = read().apps.find((x) => x.id === viewId);
  if (!a) return;
  const id = a.id;
  const finish = (fn, toastMsg) => {
    update((d) => {
      const x = d.apps.find((y) => y.id === id);
      if (!x) return;
      fn(x, d);
      x.reviewedAt = Date.now();
      x.reviewedBy = me.email;
    });
    toast(toastMsg);
    render();
    openApp(id);
  };
  if (kind === "yes") {
    ask("Chấp nhận hồ sơ " + id + "?", `<p>Khoản vay <b>${money(a.amount)}</b> của <b>${esc(a.name)}</b> sẽ được chấp nhận và lịch trả nợ dự kiến được tạo. Khách hàng nhận thông báo ngay.</p><label class="fx"><span>Lời nhắn gửi khách hàng (không bắt buộc)</span><textarea id="aMsg" rows="3" maxlength="300"></textarea></label>`, "Chấp nhận", "btn-primary", () => {
      const msg = SP($("aMsg").value);
      finish((x, d) => {
        const yrs = Math.max(1, +x.years || 1);
        const pl = plan(x.amount, x.mode, yrs * 12);
        const t0 = new Date();
        Object.assign(x, { status: "yes", reason: "", need: [], n: pl.n, per: pl.per, step: pl.step, paid: 0, r1: 0, r2: 0, due: new Date(t0.getFullYear(), t0.getMonth() + yrs * 12 + 12, t0.getDate()).getTime() });
        x.log = (x.log || []).concat({ t: Date.now(), by: "admin", text: "Chấp nhận hồ sơ." + (msg ? " " + msg : "") });
        note(d, "Bạn có phản hồi mới về hồ sơ " + id + ". Vào Trang cá nhân › Hồ sơ vay vốn để xem.", x.email);
      }, "Đã chấp nhận hồ sơ " + id + " và thông báo cho khách hàng.");
    });
  } else if (kind === "no") {
    ask("Từ chối hồ sơ " + id, `<label class="fx"><span>Lý do chính</span><select id="rjP"><option>Không đủ điều kiện vay vốn theo quy định</option><option>Thông tin kê khai không chính xác</option><option>Giấy tờ, minh chứng không hợp lệ</option><option>Không có xác nhận đang theo học</option><option>Khác</option></select></label><label class="fx" style="margin-top:10px"><span>Giải thích chi tiết (bắt buộc, gửi tới khách hàng)</span><textarea id="rjT" rows="4" maxlength="500"></textarea></label>`, "Từ chối hồ sơ", "btn-danger", () => {
      const t = SP($("rjT").value);
      if (t.length < 10) return "Hãy nhập lý do chi tiết (ít nhất 10 ký tự).";
      const reason = $("rjP").value + " – " + t;
      finish((x, d) => {
        Object.assign(x, { status: "no", reason, need: [] });
        x.log = (x.log || []).concat({ t: Date.now(), by: "admin", text: "Từ chối hồ sơ. Lý do: " + reason });
        note(d, "Bạn có phản hồi mới về hồ sơ " + id + ". Vào Trang cá nhân › Hồ sơ vay vốn để xem.", x.email);
      }, "Đã từ chối hồ sơ " + id + " và thông báo cho khách hàng.");
    });
  } else {
    const miss = await missingKeys(id);
    ask("Yêu cầu bổ sung hồ sơ " + id, `<p class="qt-note">Chọn các mục khách hàng cần bổ sung${miss.length ? " (đã tự chọn mục đang thiếu)" : ""}.</p><div class="qt-opts">${Object.entries(NEED).map(([k, v]) => `<label><input type="checkbox" value="${k}" ${miss.includes(k) ? "checked" : ""}> ${esc(v[0])}</label>`).join("")}</div><label class="fx"><span>Lời nhắn gửi khách hàng (bắt buộc)</span><textarea id="mdT" rows="3" maxlength="500"></textarea></label>`, "Gửi yêu cầu bổ sung", "btn-warn", () => {
      const need = Q("#mBody input[type=checkbox]:checked").map((i) => i.value);
      const t = SP($("mdT").value);
      if (!need.length) return "Hãy chọn ít nhất một mục cần bổ sung.";
      if (t.length < 10) return "Hãy nhập lời nhắn rõ ràng (ít nhất 10 ký tự).";
      finish((x, d) => {
        Object.assign(x, { status: "more", need, needNote: t });
        x.log = (x.log || []).concat({ t: Date.now(), by: "admin", text: "Yêu cầu bổ sung: " + needText(x) + ". " + t });
        note(d, "Bạn có phản hồi mới về hồ sơ " + id + ". Vào Trang cá nhân › Hồ sơ vay vốn để xem.", x.email);
      }, "Đã gửi yêu cầu bổ sung cho khách hàng.");
    });
  }
}
addEventListener("storage", (e) => { if (e.key === KEY && isAdm()) { render(); if (viewId && $("qtModal").hidden) openApp(viewId); } });

/* Đã đăng nhập bằng tài khoản admin từ trước thì mở bảng quản trị luôn */
if (daDangNhap && daDangNhap.role === "admin") showAdmin();


/* ===== SLIDER CAPTCHA ===== */
function sliderCaptcha() {
  const W = 320, H = 200, L = 42, R = 9, PW = 68, MAX = W - PW, TOL = 5;
  const modal = $("capModal"), box = modal.firstElementChild, bg = $("capBg"), piece = $("capPiece");
  const handle = $("capHandle"), track = $("capTrack"), msg = $("capMsg");
  let tx = 0, x = 0, fails = 0, drag = null, done = false, last = -1, round = 0;
  const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const shape = (c, px, py) => {
    c.beginPath();
    c.moveTo(px, py);
    c.lineTo(px + L / 2 - R, py);
    c.arc(px + L / 2, py, R, Math.PI, 0);
    c.lineTo(px + L, py);
    c.lineTo(px + L, py + L / 2 - R);
    c.arc(px + L, py + L / 2, R, -Math.PI / 2, Math.PI / 2);
    c.lineTo(px + L, py + L);
    c.lineTo(px, py + L);
    c.closePath();
  };
  const move = (v) => {
    x = Math.max(0, Math.min(MAX, v));
    const k = x / MAX;
    piece.style.left = ((x - 2) / W) * 100 + "%";
    handle.style.left = `calc(${k * 100}% - ${k * 52}px)`;
    $("capFill").style.width = `calc(${k * 100}% + ${(1 - k) * 44}px)`;
    $("capHint").hidden = x > 0;
    handle.setAttribute("aria-valuenow", Math.round(x));
  };
  const say = (text, cls) => {
    msg.textContent = text;
    msg.className = cls || "";
  };
  function newPuzzle() {
    const id = ++round;
    let i;
    do i = rand(0, CAPTCHA_IMAGES.length - 1);
    while (i === last);
    last = i;
    tx = rand(110, MAX - 4);
    const ty = rand(R + 8, H - L - 8);
    const img = new Image();
    done = true;
    drag = null;
    move(0);
    img.onload = () => {
      if (id !== round) return;
      const b = bg.getContext("2d");
      b.drawImage(img, 0, 0, W, H);
      shape(b, tx, ty);
      b.fillStyle = "rgba(0,0,0,.62)";
      b.fill();
      b.strokeStyle = "#fff";
      b.lineWidth = 1.5;
      b.stroke();
      const p = piece.getContext("2d");
      p.clearRect(0, 0, PW, H);
      p.save();
      shape(p, 2, ty);
      p.clip();
      p.drawImage(img, 2 - tx, 0, W, H);
      p.restore();
      shape(p, 2, ty);
      p.strokeStyle = "#fff";
      p.lineWidth = 2;
      p.stroke();
      done = false;
    };
    img.onerror = () => {
      img.onerror = null;
      img.src = captchaScene();
    };
    img.src = CAPTCHA_IMAGES[i];
  }
  return new Promise((resolve) => {
    const close = (ok) => {
      round++;
      modal.hidden = true;
      modal.onkeydown = null;
      resolve(ok);
    };
    const verify = () => {
      if (done) return;
      done = true;
      const id = round;
      if (Math.abs(x - tx) <= TOL) {
        say("✓ Xác minh thành công. Đang đăng nhập…", "ok");
        setTimeout(() => id === round && close(true), 800);
        return;
      }
      fails++;
      box.classList.add("shake");
      say(fails >= 3 ? "Sai 3 lần, đã đổi hình khác." : "Chưa khớp, hãy kéo lại.", "no");
      setTimeout(() => {
        box.classList.remove("shake");
        if (id !== round) return;
        if (fails >= 3) {
          fails = 0;
          newPuzzle();
        } else {
          move(0);
          done = false;
        }
      }, 600);
    };
    [handle, piece].forEach((el) => {
      el.onpointerdown = (e) => {
        if (done) return;
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        const ratio = el === handle ? MAX / (track.clientWidth - 52) : W / bg.clientWidth;
        drag = { from: e.clientX, x, ratio, t: Date.now(), steps: 0 };
        say("");
      };
      el.onpointermove = (e) => {
        if (!drag) return;
        drag.steps++;
        move(drag.x + (e.clientX - drag.from) * drag.ratio);
      };
      el.onpointerup = () => {
        if (!drag) return;
        const human = Date.now() - drag.t > 150 && drag.steps >= 3;
        drag = null;
        if (human) verify();
        else {
          move(0);
          say("Hãy giữ và kéo từ từ đến chỗ khuyết.", "no");
        }
      };
      el.onpointercancel = () => {
        drag = null;
        move(0);
      };
    });
    modal.onkeydown = (e) => {
      if (e.key === "Escape") return close(false);
      if (e.target !== handle) return;
      const step = e.shiftKey ? 10 : 2;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        if (!done) move(x + (e.key === "ArrowRight" ? step : -step));
      } else if (e.key === "Enter") {
        e.preventDefault();
        verify();
      }
    };
    $("capRefresh").onclick = () => {
      say("");
      newPuzzle();
    };
    $("capClose").onclick = () => close(false);
    handle.setAttribute("aria-valuemax", MAX);
    say("");
    modal.hidden = false;
    const ttl = $("capTitle");   // giữ tiêu đề trên 1 dòng: nếu chật thì giảm dần cỡ chữ
    ttl.style.fontSize = "";
    for (let s = parseFloat(getComputedStyle(ttl).fontSize) || 17; ttl.scrollWidth > ttl.clientWidth && s > 10; ) ttl.style.fontSize = (s -= 0.5) + "px";
    newPuzzle();
    handle.focus();
  });
}
/* Ảnh thiên nhiên, con người: đổi số id hoặc thay bằng link ảnh của bạn */
const CAPTCHA_IMAGES = [1015, 1018, 1039, 1011, 1025].map(
  (id) => `https://picsum.photos/id/${id}/480/300`,
);
/* Cảnh tự vẽ, dùng khi không tải được ảnh */
function captchaScene() {
  const c = document.createElement("canvas");
  c.width = 320;
  c.height = 200;
  const g = c.getContext("2d");
  const fill = (color, pts) => {
    g.fillStyle = color;
    g.beginPath();
    pts.forEach(([x, y]) => g.lineTo(x, y));
    g.fill();
  };
  fill("#8ec5e8", [[0, 0], [320, 0], [320, 200], [0, 200]]);
  fill("#5d7f99", [[0, 150], [90, 50], [170, 140], [240, 70], [320, 150], [320, 200], [0, 200]]);
  fill("#3f8f5f", [[0, 150], [120, 125], [320, 165], [320, 200], [0, 200]]);
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * 320, y = Math.random() * 190;
    fill(`hsl(${Math.random() * 360} 60% 65%)`, [[x, y], [x + 12, y + 4], [x + 5, y + 12]]);
  }
  return c.toDataURL();
}