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
const dFmt = (t) => new Date(t).toLocaleDateString("vi-VN");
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
      a.mode === "year"
        ? "6,24%/năm (trả mỗi năm)"
        : "0,52%/tháng (trả mỗi tháng)",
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
  return `<details class="pf-detail"><summary>Xem chi tiết hồ sơ</summary>
    ${wait ? '<p class="pf-sub">Hồ sơ đang chờ quản trị viên xét duyệt. Lịch trả nợ sẽ hiện sau khi hồ sơ được chấp nhận.</p>' : ""}
    <dl>${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
  </details>`;
}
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
      cnt((a) => a.status === "wait" || a.status === "ok"),
      "Đang chờ xét duyệt",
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
  const wait = mine.filter((a) => a.status === "wait" || a.status === "ok");
  const pend = wait.length
    ? `<div class="pf-box"><h2 class="h3">Hồ sơ đang chờ xét duyệt</h2>
     <ul class="pf-notes">${wait.map((a) => `<li>Hồ sơ ${esc(a.id)} · ${money(a.amount)} · ${esc(a.school || "")}<small>Nộp ${esc(a.date || "")}</small></li>`).join("")}</ul>
     <button type="button" class="btn btn-outline" data-goto="apps">Xem chi tiết hồ sơ</button></div>`
    : "";
  $("over").innerHTML =
    due +
    pend +
    `<div class="pf-box"><h2 class="h3">Thông báo gần đây</h2>` +
    (notes.length
      ? `<ul class="pf-notes">${notes.map((x) => `<li>${esc(x.t)}<small>${esc(x.d)}</small></li>`).join("")}</ul>`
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
      ${detail(a, r)}

    </div>`;
        })
        .join("")
    : `<div class="info"><p>${mine.length ? "Không có hồ sơ nào khớp bộ lọc." : 'Bạn chưa có hồ sơ nào. <a href="dangkivayvon.html">Đăng ký vay vốn</a>'}</p></div>`;

  fillForm();
}

/* ===== Tab ===== */
function showTab(t) {
  Q(".pf-tab").forEach((b) =>
    b.setAttribute("aria-selected", String(b.dataset.tab === t)),
  );
  Q(".pf-panel").forEach((p) => (p.hidden = p.id !== "t-" + t));
  if (t === "acc") fillForm();
}
Q(".pf-tab").forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));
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
    const t = new Date(v);
    if (isNaN(t) || t > new Date() || t.getFullYear() < 1950)
      return "Ngày sinh không hợp lệ.";
    return "";
  },
  cccd(v) {
    return !v || /^\d{12}$/.test(v) ? "" : "Số CCCD gồm đúng 12 chữ số.";
  },
  cccdDate(v) {
    if (!v) return "";
    const t = new Date(v);
    return isNaN(t) || t > new Date() ? "Ngày cấp không hợp lệ." : "";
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
    if (el.dataset.seen || el.classList.contains("bad")) check(id);
    const dep = { pwNew: "pwNew2" }[id];
    if (dep && $(dep).dataset.seen) check(dep);
  });
  el.addEventListener("blur", () => {
    el.dataset.seen = "1";
    if (id === "pName" && el.value) el.value = title(el.value);
    if (id === "pPhone" && el.value) el.value = normPhone(el.value);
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
  $("pDob").value = r.dob || "";
  $("pCccd").value = r.cccd || "";
  $("pCccdDate").value = r.cccdDate || "";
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
    r.dob = $("pDob").value;
    r.cccd = $("pCccd").value.trim();
    r.cccdDate = $("pCccdDate").value;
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

/* ===== Khởi động ===== */
function start() {
  if (user && user.role === "admin") user = null; // tài khoản quản trị không dùng trang này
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
