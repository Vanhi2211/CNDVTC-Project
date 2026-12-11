
/* ===== UniFund – Đăng nhập =====
   Dữ liệu dùng chung:
   - localStorage["unifund"]: { users, apps, notes }
   - sessionStorage["unifund_session"]: người đang đăng nhập

   Đăng nhập thành công chuyển sang trangcanhan.html.
*/

const KEY = "unifund";
const SES = "unifund_session";

const TRANG_SAU_DANG_NHAP = "trangcanhan.html";

const $ = (id) => document.getElementById(id);


/* ----- Đọc và lưu dữ liệu ----- */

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


/* Nếu đã đăng nhập thì chuyển vào trang cá nhân */

if (currentUser()) {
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

    const u = read().users.find((x) => x.email === em);

    if (!u) {
        toast("Email này chưa có tài khoản. Chuyển sang trang đăng ký…");

        setTimeout(() => {
            location.href =
                "dangky.html?email=" + encodeURIComponent(em);
        }, 900);

        return;
    }


    /* Không cho tài khoản quản trị đăng nhập ở trang người dùng */

    if (u.role === "admin") {
        toast("Tài khoản quản trị không đăng nhập ở trang này.");
        return;
    }


    const btn = e.target.querySelector(".auth-btn");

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


    /* Tạo phiên đăng nhập */

    try {
        sessionStorage.setItem(
            SES,
            JSON.stringify({
                name: u.name,
                email: u.email,
                role: "user"
            })
        );

    } catch (err) {
        btn.disabled = false;

        toast("Trình duyệt đang chặn lưu phiên đăng nhập.");

        return;
    }


    /* Lưu thông tin đăng nhập vào trình quản lý mật khẩu trình duyệt */

    await saveBrowserPassword(em, password, u.name);


    /* Đăng nhập thành công */

    toast("Đăng nhập thành công. Chào " + u.name + "!");

    setTimeout(() => {
        location.href = nextPage;
    }, 700);
};
