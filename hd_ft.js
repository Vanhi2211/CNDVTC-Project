/* ===== UniFund – Header & Footer dùng chung (js/layout.js) =====
   Cách dùng ở MỖI trang:
     1) Thay <header>…</header> cũ bằng:  <div id="site-header"></div>
     2) Thay <footer>…</footer> cũ bằng:  <div id="site-footer"></div>
     3) Thêm <script src="layout.js"></script> ở cuối <body>,
        đặt TRƯỚC các script riêng của trang.
   File này tự tính đường dẫn từ vị trí của chính nó nên trang nằm ở thư mục
   nào cũng được. Nội dung header/footer nằm ở header.html và footer.html;
   mở bằng file:/// vẫn chạy nhờ bản dự phòng bên trong file này. */

(function () {
  "use strict";

  /* ===== CẤU HÌNH: chỉ cần sửa ở đây khi đổi tên trang (mọi file nằm cùng một thư mục) ===== */
  const PAGES = {
    home: "index.html",
    about: "gioithieu.html",
    news: "tintuc.html",
    apply: "dangkivayvon.html",
    profile: "trangcanhan.html",
    login: "dangnhap.html",
    register: "dangky.html",
  };
  const KEY = "unifund", // localStorage: { users, apps, notes }
    SES = "unifund_session"; // sessionStorage: { name, email, role }

  /* ===== Đường dẫn gốc = thư mục chứa file layout.js (cùng thư mục với các trang) ===== */
  const me =
    document.currentScript || document.querySelector('script[src*="layout.js"]');
  const ROOT = new URL("./", me.src).href;
  const URL_OF = {};
  Object.keys(PAGES).forEach((k) => {
    URL_OF[k] = ROOT + PAGES[k];
  });

  /* ===== Trang hiện tại -> mục menu được tô sáng =====
     Có thể ép bằng thuộc tính: <body data-page="apply"> */
  const FILE_TO_KEY = {};
  Object.keys(PAGES).forEach((k) => (FILE_TO_KEY[PAGES[k]] = k));
  FILE_TO_KEY["dangkyvayvon.html"] = "apply"; // tên gõ nhầm cũ, vẫn nhận
  FILE_TO_KEY[""] = "home";
  const file = decodeURIComponent(location.pathname.split("/").pop() || "").toLowerCase();
  const current = document.body.dataset.page || FILE_TO_KEY[file] || "";

  /* ===== Nạp header/footer =====
     Nguồn chính: header.html và footer.html cùng thư mục (nạp đồng bộ để
     header đã có sẵn trước khi các script khác chạy).
     Khi mở bằng file:/// trình duyệt chặn việc đọc file khác -> tự dùng BẢN DỰ PHÒNG
     bên dưới. Nếu sửa header/footer, nhớ sửa cả bản dự phòng này cho khớp
     (hoặc chạy bằng Live Server để chỉ cần sửa header.html/footer.html). */
  const FALLBACK = {
    header: `
<header class="topbar">
  <a class="brand" href="{{home}}" aria-label="UniFund trang chủ"><span class="brand-mark">U</span><span>UniFund<span class="brand-dot">.</span><small>EDUCATION FINANCE</small></span></a>
  <nav id="mainNav">
    <a class="nav-link" data-p="home" href="{{home}}">Trang chủ</a>
    <a class="nav-link" data-p="about" href="{{about}}">Giới thiệu</a>
    <a class="nav-link" data-p="news" href="{{news}}">Tin tức</a>
    <a class="nav-link" data-p="apply" href="{{apply}}">Đăng ký vay vốn</a>
    <a class="nav-link" data-p="profile" href="{{profile}}">Trang cá nhân</a>
    <a class="nav-link" data-p="admin" href="{{home}}#admin" id="navAdmin" hidden>Quản trị</a>
    <a class="nav-link" data-p="login" href="{{login}}" id="navLogin">Đăng nhập</a>
    <a class="nav-link" data-p="register" href="{{register}}" id="navReg">Đăng ký</a>
  </nav>
  <div class="top-actions">
    <button class="bell" id="bellBtn" aria-label="Thông báo" type="button">🔔<span class="badge" id="badge" hidden>0</span></button>
    <div class="note-panel" id="notePanel"><h4>Thông báo</h4><ul id="noteList"></ul></div>
    <button class="menu-toggle" id="menuToggle" aria-label="Mở menu" type="button">☰</button>
  </div>
</header>
`,
    footer: `
<footer class="footer">
  <div class="section-wrap footer-grid">
    <div class="f-col f-about">
      <a class="brand" href="{{home}}" aria-label="UniFund trang chủ"><span class="brand-mark">U</span><span>UniFund<span class="brand-dot">.</span><small>EDUCATION FINANCE</small></span></a>
      <p class="f-slogan">Hiểu khoản vay, chủ động tương lai.</p>
      <p>Nền tảng FinTech giúp học sinh, sinh viên tìm hiểu phương án vay vốn học tập, mô phỏng khoản vay và hỗ trợ lập hồ sơ.</p>
    </div>
    <div class="f-col">
      <h4>Khám phá</h4>
      <ul>
        <li><a href="{{home}}">Trang chủ</a></li>
        <li><a href="{{about}}">Giới thiệu</a></li>
        <li><a href="{{news}}">Tin tức</a></li>
        <li><a href="{{apply}}">Đăng ký vay vốn</a></li>
        <li><a href="{{profile}}">Trang cá nhân</a></li>
      </ul>
    </div>
    <div class="f-col">
      <h4>Công cụ</h4>
      <ul>
        <li><a href="{{home}}#simulator" class="go-sim">Mô phỏng khoản vay</a></li>
        <li><a href="{{apply}}">Tra cứu học phí và hạn mức</a></li>
        <li><a href="{{about}}">Chính sách tham khảo</a></li>
        <li><button type="button" class="f-link" id="fChat">Hỏi trợ lý UniFund</button></li>
      </ul>
    </div>
    <div class="f-col">
      <h4>Tài khoản và tham khảo</h4>
      <ul>
        <li class="f-auth"><a href="{{login}}">Đăng nhập</a></li>
        <li class="f-auth"><a href="{{register}}">Đăng ký tài khoản</a></li>
        <li><a href="https://vbsp.org.vn" target="_blank" rel="noopener noreferrer">Ngân hàng Chính sách xã hội <span aria-hidden="true">↗</span></a></li>
      </ul>
    </div>
  </div>
  <div class="f-line">
    <div class="section-wrap f-note"><b>Lưu ý:</b> UniFund không phải ngân hàng và không trực tiếp cho vay; việc xét duyệt, quyết định cho vay và giải ngân thuộc ngân hàng hoặc tổ chức tín dụng liên quan. Kết quả mô phỏng chỉ mang tính tham khảo, không phải tư vấn tín dụng hay cam kết cấp vốn.</div>
  </div>
  <div class="f-line">
    <div class="section-wrap f-bottom"><span>© {{year}} UniFund. Bảo lưu mọi quyền.</span><button type="button" class="f-top" id="toTop">↑ Lên đầu trang</button></div>
  </div>
</footer>
`,
  };

  function loadPartial(name) {
    if (location.protocol === "file:") return FALLBACK[name]; // file:/// bị chặn đọc file khác
    try {
      const x = new XMLHttpRequest();
      x.open("GET", ROOT + name + ".html", false); // đồng bộ, có chủ ý
      x.send();
      if (x.status === 200 && x.responseText.trim()) return x.responseText;
    } catch (e) {}
    return FALLBACK[name];
  }

  // Thay {{home}}, {{about}}, … và {{year}} bằng giá trị thật; bỏ chú thích HTML
  function render(html) {
    return html
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/\{\{(\w+)\}\}/g, (m, k) =>
        k === "year" ? new Date().getFullYear() : URL_OF[k] || m,
      )
      .trim();
  }

  /* ===== Gắn vào trang: thay hẳn thẻ giữ chỗ để header "sticky" hoạt động ===== */
  const phHead = document.getElementById("site-header"),
    phFoot = document.getElementById("site-footer");
  if (phHead) phHead.outerHTML = render(loadPartial("header"));
  if (phFoot) phFoot.outerHTML = render(loadPartial("footer"));

  // Tô sáng mục menu của trang đang mở
  document.querySelectorAll(".topbar .nav-link[data-p]").forEach((a) => {
    const on = a.dataset.p === current;
    a.classList.toggle("active", on);
    if (on) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });

  const $ = (id) => document.getElementById(id);
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ===== Trạng thái đăng nhập & thông báo (đọc từ storage dùng chung) ===== */
  function getUser() {
    try {
      const u = JSON.parse(sessionStorage.getItem(SES));
      return u && u.email ? u : null;
    } catch (e) {
      return null;
    }
  }
  function getData() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || {};
    } catch (e) {
      return {};
    }
  }
  function myNotes() {
    const u = getUser(),
      d = getData();
    return u && Array.isArray(d.notes) ? d.notes.filter((x) => x.u === u.email) : [];
  }

  function applyAuth() {
    const user = getUser(),
      admin = !!user && user.role === "admin";
    if ($("navLogin")) $("navLogin").hidden = !!user;
    if ($("navReg")) $("navReg").hidden = !!user;
    if ($("navAdmin")) $("navAdmin").hidden = !admin;
    document
      .querySelectorAll('.nav-link[data-p="apply"],.nav-link[data-p="profile"]')
      .forEach((a) => (a.hidden = admin));
    document.querySelectorAll(".f-auth").forEach((x) => (x.hidden = !!user));
  }

  function renderBell() {
    if (!$("badge") || !$("noteList")) return;
    const list = myNotes(),
      n = list.filter((x) => !x.r).length;
    $("badge").textContent = n;
    $("badge").hidden = !n;
    $("noteList").innerHTML = list.length
      ? list.map((x) => `<li class="${x.r ? "" : "new"}"><b>${esc(x.t)}</b><small>${esc(x.d)}</small></li>`).join("")
      : `<li>${getUser() ? "Chưa có thông báo." : "Đăng nhập để xem thông báo."}</li>`;
  }

  function markAllRead() {
    const u = getUser(),
      d = getData();
    if (!u || !Array.isArray(d.notes)) return;
    d.notes.forEach((x) => {
      if (x.u === u.email) x.r = 1;
    });
    try {
      localStorage.setItem(KEY, JSON.stringify(d));
    } catch (e) {}
  }

  /* ===== Sự kiện =====
     Cố ý dùng ".onclick =" (không dùng addEventListener) để khi trang chủ nạp
     trangchu.js và gán lại cùng các nút này thì nó ghi đè, tránh chạy 2 lần. */
  if ($("menuToggle"))
    $("menuToggle").onclick = () => $("mainNav").classList.toggle("open");
  if ($("mainNav"))
    $("mainNav").onclick = (e) => {
      if (e.target.closest("a")) $("mainNav").classList.remove("open");
    };

  if ($("bellBtn"))
    $("bellBtn").onclick = () => {
      const p = $("notePanel");
      p.classList.toggle("open");
      if (!p.classList.contains("open")) {
        markAllRead();
        renderBell();
      }
    };

  if ($("toTop"))
    $("toTop").onclick = () => scrollTo({ top: 0, behavior: "smooth" });

  if ($("fChat"))
    $("fChat").onclick = () => {
      // Trang con: mở khung chat do chatbox.js tạo. (Trang chủ có xử lý riêng trong trangchu.js)
      const w = $("chat-window"),
        b = $("chat-toggle-btn");
      if (w && b && w.classList.contains("hidden")) b.click();
    };

  /* ===== Khởi động & API nhỏ cho các script khác ===== */
  applyAuth();
  renderBell();
  addEventListener("storage", () => {
    applyAuth();
    renderBell();
  });
  // Gọi window.UniFundLayout.refresh() sau khi đăng nhập/đăng xuất/thêm thông báo mà không tải lại trang.
  window.UniFundLayout = {
    refresh() {
      applyAuth();
      renderBell();
    },
    urls: URL_OF,
  };
})();