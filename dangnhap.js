/* ===== UniFund – Đăng nhập (JS) =====
   Dữ liệu dùng chung với các trang khác:
   - localStorage["unifund"]           : { users, apps, notes }
   - sessionStorage["unifund_session"] : người đang đăng nhập {name,email,role}
   Đăng nhập xong sẽ chuyển sang trangcanhan.html */

const KEY = "unifund",
  SES = "unifund_session";
const TRANG_SAU_DANG_NHAP = "trangcanhan.html";
const $ = (id) => document.getElementById(id);

/* ----- Tiện ích ----- */
function read() {
  let d = {};
  try {
    d = JSON.parse(localStorage.getItem(KEY)) || {};
  } catch (e) {}
  d.users = Array.isArray(d.users) ? d.users : [];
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
async function hash(s) {
  // giống cách băm của web chính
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
function currentUser() {
  try {
    const u = JSON.parse(sessionStorage.getItem(SES));
    return u && u.email ? u : null;
  } catch (e) {
    return null;
  }
}

/* Đã đăng nhập rồi thì vào thẳng trang cá nhân */
if (currentUser()) location.replace(TRANG_SAU_DANG_NHAP);

/* Trang sẽ chuyển tới sau khi đăng nhập (chỉ cho phép file .html cùng thư mục) */
const params = new URLSearchParams(location.search);
const nextPage = /^[a-z0-9_-]+\.html(#[\w-]*)?$/i.test(params.get("next") || "")
  ? params.get("next")
  : TRANG_SAU_DANG_NHAP;

/* ----- Kiểm tra dữ liệu nhập ----- */
const RULES = {
  lEmail(v) {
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
  lPass(v) {
    return v ? "" : "Hãy nhập mật khẩu.";
  },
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
Object.keys(RULES).forEach((id) => {
  const el = $(id);
  el.addEventListener("input", () => {
    if (el.dataset.seen || el.classList.contains("bad")) check(id);
  });
  el.addEventListener("blur", () => {
    el.dataset.seen = "1";
    check(id);
  });
});
$("showPw").onchange = (e) =>
  ($("lPass").type = e.target.checked ? "text" : "password");

/* ----- Thông báo + điền sẵn email khi từ trang đăng ký chuyển sang ----- */
if (params.get("email")) $("lEmail").value = params.get("email");
if (params.get("registered")) {
  $("notice").textContent =
    "Đăng ký thành công. Hãy đăng nhập bằng tài khoản vừa tạo.";
  $("notice").hidden = false;
  $("lPass").focus();
}

/* ----- Gửi form ----- */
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

  const em = $("lEmail").value.trim().toLowerCase();
  const u = read().users.find((x) => x.email === em);
  if (!u) {
    // chưa có tài khoản → sang trang đăng ký
    toast("Email này chưa có tài khoản. Chuyển sang trang đăng ký…");
    setTimeout(
      () => (location.href = "dangky.html?email=" + encodeURIComponent(em)),
      900,
    );
    return;
  }
  if (u.role === "admin") {
    toast("Tài khoản quản trị không đăng nhập ở trang này.");
    return;
  }

  const btn = e.target.querySelector(".auth-btn");
  btn.disabled = true;
  const h = await hash($("lPass").value);
  if (u.h && u.h !== h) {
    btn.disabled = false;
    $("lPass").classList.add("bad");
    errBox("lPass").textContent = "Mật khẩu không đúng.";
    $("lPass").focus();
    return;
  }
  if (!u.h) {
    const d = read();
    d.users.find((x) => x.email === em).h = h;
    save(d);
  }

  try {
    sessionStorage.setItem(
      SES,
      JSON.stringify({ name: u.name, email: u.email, role: "user" }),
    );
  } catch (err) {
    btn.disabled = false;
    toast("Trình duyệt đang chặn lưu phiên đăng nhập.");
    return;
  }
  toast("Đăng nhập thành công. Chào " + u.name + "!");
  setTimeout(() => (location.href = nextPage), 700);
};
