/* ===== UniFund – Đăng ký tài khoản (JS) =====
   Lưu tài khoản vào localStorage["unifund"].users cùng định dạng với web chính:
   { name, email, h (mật khẩu đã băm SHA-256), joined }
   Đăng ký xong sẽ chuyển sang dangnhap.html để đăng nhập. */

const KEY = "unifund",
  SES = "unifund_session";
const $ = (id) => document.getElementById(id);
const SP = (s) => String(s).replace(/\s+/g, " ").trim();
const title = (s) =>
  SP(s)
    .toLowerCase()
    .replace(/(^|\s)(\p{L})/gu, (m, a, b) => a + b.toUpperCase());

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

/* Đã đăng nhập rồi thì không cần đăng ký */
if (currentUser()) location.replace("trangcanhan.html");

/* ----- Kiểm tra dữ liệu nhập ----- */
const RULES = {
  rName(v) {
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
  rEmail(v) {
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
  rPass(v) {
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
  rPass2(v) {
    return !v
      ? "Hãy nhập lại mật khẩu."
      : v !== $("rPass").value
        ? "Mật khẩu nhập lại chưa khớp."
        : "";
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
    if (id === "rPass" && $("rPass2").dataset.seen) check("rPass2");
  });
  el.addEventListener("blur", () => {
    el.dataset.seen = "1";
    if (id === "rName" && el.value) el.value = title(el.value);
    check(id);
  });
});
$("showPw").onchange = (e) =>
  ["rPass", "rPass2"].forEach(
    (i) => ($(i).type = e.target.checked ? "text" : "password"),
  );

/* Điền sẵn email khi từ trang đăng nhập chuyển sang */
const pre = new URLSearchParams(location.search).get("email");
if (pre) {
  $("rEmail").value = pre;
  $("rName").focus();
}

/* ----- Gửi form ----- */
$("regForm").onsubmit = async (e) => {
  e.preventDefault();
  const ids = ["rName", "rEmail", "rPass", "rPass2"];
  const ok = ids.map((id) => {
    $(id).dataset.seen = "1";
    return check(id);
  });
  if (ok.includes(false)) {
    $(ids[ok.indexOf(false)]).focus();
    toast("Vui lòng sửa các ô được đánh dấu đỏ.");
    return;
  }

  const name = title($("rName").value),
    em = $("rEmail").value.trim().toLowerCase();
  if (read().users.some((u) => u.email === em)) {
    $("rEmail").classList.add("bad");
    errBox("rEmail").innerHTML =
      'Email này đã được đăng ký. <a href="dangnhap.html?email=' +
      encodeURIComponent(em) +
      '">Đăng nhập</a>';
    $("rEmail").focus();
    return;
  }

  const btn = e.target.querySelector(".auth-btn");
  btn.disabled = true;
  const h = await hash($("rPass").value);
  const d = read();
  d.users.push({ name, email: em, h, joined: Date.now() });
  if (!save(d)) {
    btn.disabled = false;
    toast("Không lưu được tài khoản (bộ nhớ trình duyệt bị chặn).");
    return;
  }

  toast("Tạo tài khoản thành công. Chuyển sang trang đăng nhập…");
  setTimeout(
    () =>
      (location.href =
        "dangnhap.html?registered=1&email=" + encodeURIComponent(em)),
    900,
  );
};
