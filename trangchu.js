const $ = (i) => document.getElementById(i),
    Q = (s) => [...document.querySelectorAll(s)];
const money = (v) =>
    new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(
        Math.max(0, Math.round(v)),
    ) + " ₫";
const esc = (s) =>
    String(s).replace(
        /[&<>"]/g,
        (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
    );
const nz = (s) =>
    String(s)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const fm = (v) => String(v).replace(".", ",");

/* ===== Lưu dữ liệu: localStorage → sessionStorage → window.name ===== */
const KEY = "unifund";

function load() {
    for (const n of["localStorage", "sessionStorage"]) {
        try {
            const v = window[n].getItem(KEY);
            if (v) return JSON.parse(v);
        } catch (e) {}
    }
    try {
        if (window.name.indexOf(KEY + ":") === 0)
            return JSON.parse(window.name.slice(KEY.length + 1));
    } catch (e) {}
    return {};
}
let S = Object.assign({ user: null, users: [], apps: [], notes: [] }, load());
delete S.skip;
/* Mọi hồ sơ đều phải được quản trị viên xét duyệt: hồ sơ cũ từng tự báo "Đã nộp thành công" (status 'ok') được đưa về "Chờ xét duyệt" */
const fixApps = (l) =>
    (Array.isArray(l) ? l : []).map((a) =>
        a && a.status === "ok" ? Object.assign(a, { status: "wait", due: 0 }) : a,
    );
S.apps = fixApps(S.apps);
/* Tài khoản quản trị mặc định; phiên đăng nhập lưu riêng theo từng tab (sessionStorage) để quản trị viên và người dùng có thể dùng song song hai tab */
const ADMIN_EMAIL = "admin@unifund.vn",
    ADMIN_PW = "Admin@123",
    SES = "unifund_session";
(() => {
    let s = null;
    try {
        s = JSON.parse(sessionStorage.getItem(SES));
    } catch (e) {}
    S.user = s;
    if (!S.users.some((u) => u.role === "admin"))
        S.users.push({
            name: "Quản trị viên UniFund",
            email: ADMIN_EMAIL,
            role: "admin",
            h: "",
        });
})();

function save() {
    const { user, ...rest } = S;
    let ses = false;
    try {
        sessionStorage.setItem(SES, JSON.stringify(user));
        ses = true;
    } catch (e) {}
    const v = JSON.stringify(ses ? rest : S);
    let ok = false;
    for (const n of["localStorage", "sessionStorage"]) {
        try {
            window[n].setItem(KEY, v);
            ok = true;
        } catch (e) {}
    }
    if (!ok) {
        try {
            window.name = KEY + ":" + v;
        } catch (e) {}
    }
}
async function hash(s) {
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
    clearTimeout(window.tt);
    window.tt = setTimeout(() => t.classList.remove("show"), 3500);
}

/* ===== Dữ liệu học phí năm học 2026–2027 (triệu ₫/năm; "c" = quy đổi từ giá tín chỉ × 30 tín chỉ/năm) =====
   Nguồn: tổng hợp từ đề án tuyển sinh các trường (Tuyển Sinh Số, cập nhật 07/2026; VnExpress) */
const PRE = { T: "Trường Đại học ", H: "Học viện ", D: "Đại học ", O: "" };
const SCH = `T|Luật – ĐH Quốc gia Hà Nội|30.4|30.8
T|Giáo dục – ĐH Quốc gia Hà Nội|17.9|19.1
T|Khoa học Tự nhiên – ĐH Quốc gia Hà Nội|19.1|40
T|Y Dược – ĐH Quốc gia Hà Nội|53.2|70
T|Việt Nhật – ĐH Quốc gia Hà Nội|35|58
T|Công nghệ – ĐH Quốc gia Hà Nội|38|44
T|Kinh tế – ĐH Quốc gia Hà Nội|48|140.7
T|Khoa học Xã hội và Nhân văn – ĐH Quốc gia Hà Nội|19.1|35
T|Ngoại ngữ – ĐH Quốc gia Hà Nội|31|67
O|Trường Quản trị và Kinh doanh – ĐH Quốc gia Hà Nội|44|130
O|Trường Khoa học liên ngành và Nghệ thuật – ĐH Quốc gia Hà Nội|34.2|35
O|Trường Quốc tế – ĐH Quốc gia Hà Nội|44.75|112.7
T|Bách khoa – ĐH Quốc gia TP.HCM|31.5|88
T|Khoa học Tự nhiên – ĐH Quốc gia TP.HCM|37|70
T|Kinh tế – Luật – ĐH Quốc gia TP.HCM|35.8|73.5
T|An Giang – ĐH Quốc gia TP.HCM|24.78|30.85
T|Công nghệ thông tin – ĐH Quốc gia TP.HCM|20.9|140
T|Khoa học Xã hội và Nhân văn – ĐH Quốc gia TP.HCM|16|37
T|Y Hà Nội|19.1|70
H|Ngoại giao|47.75|52
T|Luật Hà Nội|29.4|29.4
T|Ngoại thương (FTU)|28|88
T|Y Dược Hải Phòng|48|65
H|Ngân hàng (BAV)|27.8|50
T|Kinh doanh và Công nghệ Hà Nội|14.6|99.84
H|Tài chính (AOF)|22|80
T|Phú Xuân|20.7|27c
T|Văn hóa Hà Nội|19.1|25.5
T|Văn hóa TP.HCM|19.91|19.91
T|Thể dục Thể thao TP.HCM|19.1|19.1
T|Y khoa Tokyo Việt Nam|75.5|75.5
T|Y Dược Thái Bình|46|65
T|Y Dược Buôn Ma Thuột|20|65
T|Y khoa Vinh|29|43.5
T|Gia Định|30|42c
T|Công nghệ Giao thông vận tải|20|25
T|Kinh tế công nghiệp Long An|30|30
T|Phan Thiết|22|26.8
T|Bà Rịa – Vũng Tàu|42.75|66.9
T|Công nghệ và Quản lý Hữu nghị|25.15|27.375
T|Bình Dương|30|57c
T|Sư phạm Kỹ thuật – ĐH Đà Nẵng|15|22.6c
T|Kỹ thuật Y – Dược Đà Nẵng|40|50
T|Ngoại ngữ – ĐH Đà Nẵng|24.8|26.7
T|CNTT và Truyền thông Việt – Hàn – ĐH Đà Nẵng|17.9|20.9
T|Bách khoa – ĐH Đà Nẵng|26.75|38
T|Kinh tế – ĐH Đà Nẵng|29.5|65
O|Phân hiệu ĐH Đà Nẵng tại Kon Tum|14.4|17.3c
T|Luật – ĐH Huế|18|18
T|Ngoại ngữ – ĐH Huế|17.9|26.03
T|Sư phạm – ĐH Huế|17.9|20.9
T|Ngoại ngữ – Tin học TP.HCM|63|63
T|Công nghệ Miền Đông|30|144c
D|Phenikaa|28|128
T|Xây dựng miền Trung|17.9|20
T|Hà Nội|25.8|52.5c
H|Công nghệ Bưu chính Viễn thông (PTIT)|35.9|67.2
T|Thăng Long|35.1|54
D|Kinh tế TP.HCM (UEH)|40|80
H|Báo chí và Tuyên truyền|16.8|35.1c
T|Thành Đô|24|31.5c
T|Giao thông vận tải (UTC)|24|25.6
T|Việt Đức (VGU)|87.4|93.2
T|Tài chính – Ngân hàng Hà Nội|26|48
T|Dược Hà Nội|28|150
T|Khoa học và Công nghệ Hà Nội (USTH)|59|130
T|Thương mại (TMU)|25.75|65
T|Xây dựng Hà Nội (HUCE)|20.9|37
H|Phụ nữ Việt Nam|20.7|22.68
T|Y khoa Phạm Ngọc Thạch|47|81
T|Công nghệ Đông Á|11.5|17.5
T|Nghệ An|9.8|17.9c
D|Kinh tế Quốc dân (NEU)|20|70
T|Mở Hà Nội (HOU)|23.7|25.3
D|Công nghiệp Hà Nội (HaUI)|25|44
H|Quản lý giáo dục|17.9|20.9
T|Y tế công cộng|21.01|38.57
T|Thủ đô Hà Nội|19|22.2
T|FPT (Hà Nội, TP.HCM)|46.44|94.8
T|CMC|37.4|44.23
T|Đại Nam|35.7|99
T|Đông Đô|17.5|29.4c
T|Kỹ thuật y tế Hải Dương|29.26|47.89
T|Nông lâm – ĐH Thái Nguyên|18|28.9
T|Quy Nhơn|20.75|25
T|Phan Châu Trinh|24|93.5
T|Tôn Đức Thắng (TDTU)|31.26|88
T|Kinh tế – Tài chính TP.HCM (UEF)|80|88
T|Thủ Dầu Một|25.65|31.35
T|Tân Tạo|25|150
T|Sài Gòn|21|53
H|Chính sách và Phát triển|28|40
T|Công đoàn|20.85|32
T|Quản lý và Công nghệ Hải Phòng|18.5|18.5c
T|Lương Thế Vinh|12|12c
T|Khánh Hòa|13.86|16.9
T|Kiểm sát Hà Nội|17.9|24.1
T|Công nghiệp Vinh|9.9|11.4c
T|Bạc Liêu|15|19.8
T|Sư phạm Kỹ thuật Vĩnh Long|11|12.8
T|Trà Vinh|17.7|63.8
T|Công nghệ TP.HCM (HUTECH)|59.5|160
T|Công nghệ Sài Gòn|21|26.48
T|Sư phạm Hà Nội 2|17.9|20.9
T|Y Dược Cần Thơ|50.1|71
T|Ngân hàng TP.HCM (BUH)|25.5|106
T|Y Dược TP.HCM|30|90
T|Tài chính – Marketing (UFM)|30|65
T|Phạm Văn Đồng|18.2|21.3c
T|Sư phạm – ĐH Thái Nguyên|17.9|17.9
H|Tòa án|26.85|26.85
H|Hành chính và Quản trị công|16.4|18.1c
H|Y – Dược học cổ truyền Việt Nam|56|58
H|Nông nghiệp Việt Nam|18.3|41.58
T|Quốc tế Hồng Bàng|55|180
D|Cần Thơ|44|44`
    .split("\n")
    .map((l) => {
        const [p, n, a, b] = l.split("|");
        return {
            n: PRE[p] + n,
            k: nz(PRE[p] + n),
            lo: +a,
            hi: parseFloat(b),
            c: /c$/.test(b),
        };
    });

/* ===== Điều hướng (trang chủ): chỉ cập nhật menu theo trạng thái đăng nhập ===== */
function route() {
    const adm = !!S.user && S.user.role === "admin";
    Q(".nav-link").forEach((a) =>
        a.classList.toggle("active", a.dataset.p === "home"),
    );
    $("navLogin").hidden = $("navReg").hidden = !!S.user;
    $("navAdmin").hidden = !adm;
    Q('.nav-link[data-p="apply"],.nav-link[data-p="profile"]').forEach(
        (a) => (a.hidden = adm),
    );
    Q(".f-auth").forEach((x) => (x.hidden = !!S.user));
    $("mainNav").classList.remove("open");
    bell();
    if (location.hash !== "#simulator") scrollTo(0, 0);
}
addEventListener("hashchange", route);
$("menuToggle").onclick = () => $("mainNav").classList.toggle("open");
Q(".go-sim").forEach(
    (a) =>
    (a.onclick = (e) => {
        e.preventDefault();
        if (location.hash && location.hash !== "#home") location.hash = "home";
        setTimeout(
            () => $("simulator").scrollIntoView({ behavior: "smooth" }),
            60,
        );
    }),
);

/* ===== Chuông thông báo (mỗi thông báo thuộc về một tài khoản) ===== */
function note(t, u) {
    S.notes.unshift({
        t,
        u: u || (S.user && S.user.email) || "",
        d: new Date().toLocaleString("vi-VN"),
        r: 0,
    });
    S.notes = S.notes.slice(0, 60);
    save();
    bell();
}
const mine = () => S.notes.filter((x) => S.user && x.u === S.user.email);

function bell() {
    const l = mine(),
        n = l.filter((x) => !x.r).length;
    $("badge").textContent = n;
    $("badge").hidden = !n;
    $("noteList").innerHTML = l.length ?
        l
        .map(
            (x) =>
            `<li class="${x.r ? "" : "new"}"><b>${esc(x.t)}</b><small>${esc(x.d)}</small></li>`,
        )
        .join("") :
        `<li>${S.user ? "Chưa có thông báo." : "Đăng nhập để xem thông báo."}</li>`;
}
$("bellBtn").onclick = () => {
    const p = $("notePanel");
    p.classList.toggle("open");
    if (!p.classList.contains("open")) {
        mine().forEach((x) => (x.r = 1));
        save();
        bell();
    }
};

/* ===== Mô phỏng khoản vay =====
   Theo năm: lãi 6,24%/năm, trả mỗi năm một kỳ. Theo tháng: lãi 0,52%/tháng, trả mỗi tháng một kỳ. */
let mode = null;

function plan(P, m, months) {
    const y = m === "year",
        n = y ? Math.max(1, Math.ceil(months / 12)) : months,
        r = y ? 0.0624 : 0.0052,
        per = (P * r) / (1 - Math.pow(1 + r, -n));
    return {
        n,
        per,
        total: per * n,
        step: y ? 365 : 30,
        unit: y ? "năm" : "tháng",
    };
}
const hideRes = () => {
    $("results").hidden = true;
}; /* đổi thông số thì ẩn kết quả cũ, chỉ hiện lại khi bấm "Tính toán phương án" */
Q(".rate-btn").forEach(
    (b) =>
    (b.onclick = () => {
        mode = b.dataset.m;
        Q(".rate-btn").forEach((x) => {
            const on = x === b;
            x.classList.toggle("on", on);
            x.setAttribute("aria-pressed", on);
        });
        hideRes();
    }),
);
$("loanTerm").onchange = hideRes;
$("loanAmount").oninput = () => {
    const v = +$("loanAmount").value;
    if (v >= 1e6 && v <= 1e8) $("amountRange").value = v;
    hideRes();
};
$("amountRange").oninput = () => {
    $("loanAmount").value = $("amountRange").value;
    hideRes();
};

function calc() {
    const P = +$("loanAmount").value,
        t = +$("loanTerm").value;
    if (!(P >= 1e6 && P <= 1e8)) {
        toast("Số tiền vay cần từ 1.000.000 ₫ đến 100.000.000 ₫.");
        return;
    }
    if (!mode) {
        toast(
            "Hãy chọn lãi suất giả định (theo năm hoặc theo tháng) rồi bấm Tính toán phương án.",
        );
        return;
    }
    const p = plan(P, mode, t),
        y = mode === "year";
    $("lblPer").textContent = "Trả mỗi " + p.unit;
    $("fixedPayment").textContent = money(p.per);
    $("totalPayment").textContent = money(p.total);
    $("totalInterest").textContent = money(p.total - P);
    $("rateNote").textContent =
        (y ?
            "Lãi suất theo năm 6,24%/năm: trả " + p.n + " kỳ, mỗi kỳ một năm." :
            "Lãi suất theo tháng 0,52%/tháng: trả " +
            p.n +
            " kỳ, mỗi kỳ một tháng.") +
        " Hai cách ghi lãi suất khác nhau về kỳ tính lãi nên tổng tiền phải trả cũng khác nhau. Chưa tính phí khác.";
    $("results").hidden = false;
    if (window.renderLoanChart) renderLoanChart(P, p.total - P); /* biểu đồ gốc/lãi (trangchu-plus.js) */
    if (window.renderScheduleChart) {
        /* lịch trả nợ: mỗi kỳ trả cố định p.per, lãi tính trên dư nợ đầu kỳ */
        const r = y ? 0.0624 : 0.0052;
        let bal = P;
        const rows = [];
        for (let k = 1; k <= p.n; k++) {
            const interest = bal * r,
                pay = k === p.n ? bal + interest : p.per,
                principal = pay - interest;
            bal = Math.max(0, bal - principal);
            rows.push({ k, principal, interest, balance: k === p.n ? 0 : bal });
        }
        renderScheduleChart(rows, p.unit);
    }
}
$("calcForm").onsubmit = (e) => {
    e.preventDefault();
    calc();
};

/* ===== Trang cá nhân & lịch trả nợ ===== */
const L = {
    ok: ["Chờ xét duyệt", "s-wait"],
    wait: ["Chờ xét duyệt", "s-wait"],
    yes: ["Được chấp nhận", "s-ok"],
    no: ["Không được chấp nhận", "s-no"],
    done: ["Đã tất toán", "s-ok"],
};
const active = (a) => a.status === "yes";

/* So khớp tên trường: mọi từ đặc trưng của tên trường (bỏ "Trường/Đại học/Học viện" và phần trong ngoặc) phải xuất hiện trong văn bản; ưu tiên tên dài nhất */
const GEN = new Set(["truong", "dai", "hoc", "vien", "dh"]);

function matchSchool(txt, minCov, minTok) {
    const tt = new Set(
        nz(txt)
        .split(" ")
        .filter((w) => w && !GEN.has(w) && !STOP.has(w) && w !== "phi"),
    );
    if (!tt.size) return [];
    const r = [];
    SCH.forEach((c) => {
        const nm = [
            ...new Set(
                nz(c.n.replace(/\(.*?\)/g, ""))
                .split(" ")
                .filter((w) => w && !GEN.has(w)),
            ),
        ];
        if (
            (nm.length >= minTok || (nm.length === 1 && nm[0].length >= 3)) &&
            nm.every((w) => tt.has(w)) &&
            nm.length / tt.size >= minCov
        )
            r.push([nm.length, c]);
    });
    r.sort((a, b) => b[0] - a[0]);
    return r.filter((x) => x[0] === (r[0] || [0])[0]);
}

/* ===== Trợ lý UniFund: hiểu câu hỏi tự do, tính toán, tra cứu và xem hồ sơ của người dùng ===== */
/* Thêm kiến thức: thêm một dòng vào mảng RAW theo dạng ['từ khóa 1|từ khóa 2|…','câu trả lời (chuỗi hoặc hàm)','gợi ý 1|gợi ý 2','trang mở kèm'].
   Từ khóa đầu tiên là tiêu đề hiển thị; viết có dấu hay không dấu đều được. */
const PG = {
    home: "Trang chủ",
    about: "Giới thiệu",
    apply: "Đăng ký vay vốn",
    profile: "Trang cá nhân",
    login: "Đăng nhập",
    register: "Đăng ký",
};
const SYN = [
    ["sv", "sinh vien"],
    ["hssv", "hoc sinh sinh vien"],
    ["nhcsxh", "ngan hang chinh sach xa hoi"],
    ["cmnd", "cccd"],
    ["can cuoc", "cccd"],
    ["hp", "hoc phi"],
    ["ls", "lai suat"],
    ["tk", "tai khoan"],
    ["mk", "mat khau"],
    ["hs", "ho so"],
    ["dk", "dang ky"],
    ["dn", "dang nhap"],
    ["mssv", "ma sinh vien"],
    ["thanh toan", "tra"],
    ["muon tien", "vay"],
    ["vay von", "vay"],
    ["mien phi", "phi"],
    ["chatbot", "tro ly"],
    ["bot", "tro ly"],
    ["admin", "nhan vien"],
    ["tong dai", "lien he"],
    ["hotline", "lien he"],
    ["sdt", "so dien thoai"],
];
const STOP = new Set(
    "la va cua cho toi minh ban co khong the nao gi sao nhu duoc thi a o oi nhe voi de tren trong mot nhung cac nay do da se rat hay bao nhieu".split(
        " ",
    ),
);
const norm = (s) => {
    let t = " " + nz(s) + " ";
    SYN.forEach(([a, b]) => {
        t = t.split(" " + a + " ").join(" " + b + " ");
    });
    return t.trim();
};
const flat = (s) =>
    s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .toLowerCase();
const myApps = () =>
    S.user ? S.apps.filter((a) => a.email === S.user.email) : [];

const RAW = [
    [
        "UniFund là gì?|unifund la gi|gioi thieu ve unifund|nen tang nay lam gi|website nay de lam gi|dich vu cua unifund|fintech",
        "UniFund là nền tảng FinTech giúp học sinh, sinh viên tìm hiểu phương án vay vốn học tập, mô phỏng khoản vay, tra cứu học phí và hạn mức, rồi lập và theo dõi hồ sơ vay vốn ngay trên website.",
        "UniFund có phải ngân hàng không?|Quy trình đăng ký vay vốn|Lãi suất bao nhiêu?",
        "about",
    ],
    [
        "UniFund có phải ngân hàng không?|co phai ngan hang|ai cho vay|ai giai ngan|cho vay truc tiep|ngan hang nao duyet",
        "Không. UniFund không phải ngân hàng và không trực tiếp cho vay. UniFund giúp bạn tìm hiểu, mô phỏng và chuẩn bị hồ sơ; việc xét duyệt, quyết định cho vay và giải ngân thuộc ngân hàng hoặc tổ chức tín dụng liên quan. Kết quả trên UniFund chỉ mang tính tham khảo, không phải cam kết cấp vốn.",
    ],
    [
        "UniFund có thu phí không?|phi|thu phi|mat tien|chi phi su dung",
        "Các chức năng mô phỏng, tra cứu học phí và lập hồ sơ trên UniFund không hiển thị khoản phí nào dành cho người dùng. Lưu ý kết quả mô phỏng chưa tính các loại phí khác (nếu có) do ngân hàng quy định, bạn nên hỏi trực tiếp ngân hàng.",
    ],
    [
        "Ai có thể vay vốn?|doi tuong vay|ai duoc vay|ho ngheo|can ngheo|muc song trung binh|mo coi|hoan canh kho khan",
        "Đối tượng tham khảo gồm học sinh, sinh viên: (1) mồ côi cả cha lẫn mẹ hoặc chỉ mồ côi cha hoặc mẹ nhưng người còn lại không có khả năng lao động; (2) là thành viên của hộ gia đình thuộc một trong các đối tượng: a) hộ nghèo, b) hộ cận nghèo, c) hộ có mức sống trung bình, theo chuẩn quy định của pháp luật; (3) gia đình gặp khó khăn về tài chính do tai nạn, bệnh tật, thiên tai, hỏa hoạn, dịch bệnh trong thời gian theo học, có xác nhận của Ủy ban nhân dân xã, phường, thị trấn nơi cư trú. Nếu không thuộc nhóm nào, bạn nhập GPA, thành tích và minh chứng hoàn cảnh. Dù thuộc hay không thuộc nhóm nào, mọi hồ sơ đều được quản trị viên UniFund xét duyệt, không có hồ sơ nào được chấp nhận ngay khi nộp. Điều kiện cuối cùng do ngân hàng quyết định.",
        "Không thuộc đối tượng thì sao?|Cần chuẩn bị giấy tờ gì?",
    ],
    [
        "Vay để làm gì?|muc dich vay|muc dich su dung von vay|vay cho nhung khoan nao|vay duoc dung vao dau|nganh stem|stem|sinh hoat phi|chi phi hoc tap",
        "Vốn vay dùng cho: **Học phí** (chi trả tiền học phí định kỳ theo thông báo của nhà trường); **Chi phí học tập** (mua sắm sách vở, giáo trình, dụng cụ, máy tính hoặc phương tiện phục vụ cho việc học); **Sinh hoạt phí** (chi phí ăn, ở, đi lại, tiền thuê nhà trọ và các nhu cầu sinh hoạt thiết yếu khác hàng tháng trong thời gian học); **Đặc thù ngành STEM** (với các chương trình hỗ trợ riêng, như theo các chính sách mới, vốn vay còn dùng để đầu tư sâu hơn vào chi phí nghiên cứu và học tập chuyên ngành).",
        "Ai có thể vay vốn?|Hạn mức vay tối đa là bao nhiêu?",
    ],
    [
        "Lãi suất bao nhiêu?|lai suat|0 52|6 24|lai nam|lai thang",
        "Lãi suất tham khảo là **0,52%/tháng**, tương đương **6,24%/năm**. Khi mô phỏng hoặc đăng ký, bạn chọn tính theo tháng (trả mỗi tháng) hoặc theo năm (trả mỗi năm). Lưu ý: 0,52%/tháng (6,24%/năm) là mức ưu đãi ghi trong Điều khoản và cũng là mức dùng trong mô phỏng; lãi suất thực tế do ngân hàng công bố và có thể thay đổi.",
        "Lãi theo năm và theo tháng khác nhau thế nào?|Vay 30 triệu 36 tháng trả bao nhiêu?",
    ],
    [
        "Lãi theo năm và theo tháng khác nhau thế nào?|khac nhau giua nam va thang|nen chon theo nam hay theo thang|chon cach tinh lai nao",
        () => {
            const a = plan(3e7, "month", 36),
                b = plan(3e7, "year", 36);
            return (
                "Hai cách khác nhau ở kỳ tính lãi và kỳ trả: theo tháng trả mỗi tháng với lãi 0,52%/tháng; theo năm trả mỗi năm một lần với lãi 6,24%/năm. Ví dụ vay 30.000.000 ₫ trong 36 tháng: theo tháng mỗi kỳ ≈ " +
                money(a.per) +
                ", tổng lãi " +
                money(a.total - 3e7) +
                "; theo năm mỗi kỳ ≈ " +
                money(b.per) +
                ", tổng lãi " +
                money(b.total - 3e7) +
                "."
            );
        },
        "",
        "home",
    ],
    [
        "Công thức tính khoản trả mỗi kỳ|cong thuc|tinh nhu the nao|tra gop deu",
        "UniFund dùng công thức trả góp đều: số tiền mỗi kỳ = Vay × r ÷ (1 − (1 + r)^−n), với r là lãi suất mỗi kỳ (0,52% hoặc 6,24%) và n là số kỳ. Tổng phải trả = mỗi kỳ × n; chi phí lãi vay = tổng phải trả − số tiền vay. Chưa tính phí khác.",
    ],
    [
        "Mô phỏng khoản vay thế nào?|mo phong|tinh toan phuong an|cong cu tinh|may tinh khoan vay",
        "Ở Trang chủ, mục Mô phỏng khoản vay: nhập số tiền (1.000.000 – 100.000.000 ₫), chọn thời hạn (12–60 tháng), chọn lãi suất theo năm hoặc theo tháng rồi bấm “Tính toán phương án”. Bạn cũng có thể hỏi mình trực tiếp, ví dụ: “vay 40 triệu 24 tháng trả bao nhiêu?”.",
        "",
        "home",
    ],
    [
        "Hạn mức vay tối đa là bao nhiêu?|han muc|vay toi da|muc vay toi da|4 trieu|vay duoc bao nhieu|toi da",
        (X) => {
            const y = X.mo ? Math.max(1, Math.round(X.mo / 12)) : 0;
            return (
                "Mức vay tối đa là **4.000.000 ₫/tháng**, tức 48.000.000 ₫/năm" +
                (y ? "; với " + y + " năm là " + money(4e6 * 12 * y) : "") +
                ". Hạn mức của bạn là số nhỏ hơn giữa nhu cầu vay (tổng chi phí − nguồn tài chính) và mức tối đa theo số năm còn học. Vào mục 3 của trang Đăng ký vay vốn để tra cứu theo trường của bạn."
            );
        },
        "Nhu cầu vay tính thế nào?",
        "apply",
    ],
    [
        "Nhu cầu vay tính thế nào?|nhu cau vay|tong chi phi du kien|nguon tai chinh|tinh han muc",
        "Tổng chi phí = (học phí + sinh hoạt × 12 tháng + chi phí học tập khác × 12 tháng) × số năm còn lại. Nguồn tài chính = (hỗ trợ gia đình × 12 tháng + học bổng) × số năm + tiền tự có. Hỗ trợ gia đình, sinh hoạt, chi phí học tập khác nhập theo tháng; học bổng nhập theo năm; tiền tự có là một khoản tổng, chỉ trừ một lần. Nhu cầu vay = tổng chi phí − nguồn tài chính (không âm). Hạn mức = số nhỏ hơn giữa nhu cầu vay và 4.000.000 ₫ × 12 × số năm. Đổi bất kỳ số nào ở mục 02 thì kết quả đổi ngay; nếu nhu cầu vượt mức trần, hạn mức giữ ở mức trần và hệ thống cho biết phần còn thiếu.",
        "",
        "apply",
    ],
    [
        "Tra cứu học phí thế nào?|tra cuu hoc phi|nhap ten truong|hoc phi nam hoc 2026 2027|du lieu hoc phi|nguon hoc phi|bao nhieu truong",
        () =>
        "Ở mục 3 trang Đăng ký vay vốn, nhập tên trường (có gợi ý). UniFund hiển thị học phí năm học 2026–2027 của " +
        SCH.length +
        " trường, tổng hợp từ đề án tuyển sinh (cập nhật 07/2026), chưa gồm GDQP-AN, thể chất, tiếng Anh. Trường công bố theo tín chỉ được quy đổi 30 tín chỉ/năm (ghi “ước tính”). Bạn cũng có thể hỏi mình: “học phí trường Ngoại thương”. Luôn đối chiếu thông báo chính thức của trường.",
        "Trường của tôi không có trong danh sách",
        "apply",
    ],
    [
        "Trường của tôi không có trong danh sách|truong khong co|khong tim thay truong|nhap tay hoc phi",
        "Nếu trường chưa có trong dữ liệu, ô “Học phí 1 năm theo thông báo của trường” sẽ hiện ra để bạn tự nhập; phần tính hạn mức vẫn hoạt động bình thường.",
    ],
    [
        "Chương trình chuẩn, trung bình, cao nhất là gì?|chuong trinh hoc|dai tra|chat luong cao|tien tien|muc hoc phi thap nhat",
        "Mỗi trường có khoảng học phí từ thấp đến cao theo chương trình. Bạn chọn mức thấp nhất (chuẩn), mức trung bình hoặc mức cao nhất (tiên tiến, chất lượng cao, ngành sức khỏe…); học phí dùng để tính hạn mức sẽ thay đổi theo lựa chọn.",
    ],
    [
        "Ba kịch bản vay là gì?|kich ban|than trong|can bang|60%",
        "Thận trọng: vay 60% nhu cầu (không quá mức tối đa). Cân bằng: vay đúng hạn mức. Nhu cầu tối đa: toàn bộ nhu cầu, chưa áp giới hạn. Bấm vào một kịch bản để điền sẵn số tiền vay; số tiền nộp vẫn không được vượt hạn mức.",
    ],
    [
        "Quy trình đăng ký vay vốn|dang ky vay|nop ho so|quy trinh|thu tuc|cac buoc|lam sao de vay|huong dan vay",
        "Sau khi đăng nhập, vào trang Đăng ký vay vốn: (1) tải ảnh (hoặc file PDF) CCCD hai mặt, thẻ sinh viên và ảnh 3×4, (2) kiểm tra và sửa thông tin cá nhân, (3) tra cứu học phí và hạn mức, (4) nhập số tiền vay và cách tính lãi, (5) chọn đối tượng và tải minh chứng, (6) tick đồng ý điều khoản (nội dung điều khoản hiện ra để bạn đọc), xem lại thông tin rồi nộp hồ sơ.",
        "Cần chuẩn bị giấy tờ gì?|Nộp hồ sơ xong thì sao?",
        "apply",
    ],
    [
        "Cần chuẩn bị giấy tờ gì?|giay to|can chuan bi gi|ho so gom gi|minh chung|the sinh vien|anh cccd",
        "Cần ảnh CCCD, ảnh thẻ sinh viên và thông tin cá nhân (họ tên, ngày sinh, số CCCD 12 số, điện thoại, email, mã sinh viên, ngành). Nếu thuộc nhóm đối tượng vay vốn: thêm minh chứng (ảnh hoặc file PDF, chọn được nhiều tệp, tối đa 10 ảnh/trang). Nếu không thuộc: GPA (thang 4), thành tích (nếu có) và minh chứng hoàn cảnh gia đình (cũng ảnh hoặc PDF, nhiều tệp).",
    ],
    [
        "Tải ảnh giấy tờ thế nào?|tai anh|anh cccd|anh 3x4|mat sau cccd|the sinh vien|giay to tai len|anh khong hien|pdf|file pdf|tai pdf|dinh dang file",
        "Khi đăng ký vay vốn bạn tải 4 ảnh bắt buộc: CCCD mặt trước, CCCD mặt sau, thẻ sinh viên và ảnh chân dung 3×4. Ảnh hiện ngay bên dưới ô tải để bạn kiểm tra, và hiện lại ở màn hình xác nhận trước khi nộp. Hệ thống không tự đọc hay tự điền thông tin từ ảnh: bạn tự nhập các ô thông tin cá nhân. Riêng ảnh minh chứng, bạn chọn được nhiều ảnh (mỗi lần chọn được cộng dồn, bấm ✕ để bỏ từng ảnh, tối đa 10 ảnh mỗi nhóm). Mỗi ô tải được ảnh hoặc file PDF: file PDF được chuyển thành ảnh (ô giấy tờ lấy trang đầu; ô minh chứng lấy từng trang, mỗi trang tính là 1 ảnh, tối đa 10). PDF tối đa 20 MB, không có mật khẩu, và lần đầu đọc PDF cần Internet. Ảnh được lưu kèm hồ sơ để quản trị viên xem khi xét duyệt.",
    ],
    [
        "Không thuộc đối tượng thì sao?|khong thuoc doi tuong|gpa|thanh tich|diem trung binh",
        "Bạn nhập GPA (thang 4), khen thưởng/thành tích và tải minh chứng hoàn cảnh gia đình (có thể nhiều ảnh). Hồ sơ được chuyển tới quản trị viên UniFund với trạng thái “Chờ xét duyệt”. Khi quản trị viên chấp nhận hoặc không chấp nhận, trạng thái ở Trang cá nhân cập nhật theo và bạn nhận thông báo qua chuông.",
    ],
    [
        "Nộp hồ sơ xong thì sao?|ket qua ho so|sau khi nop|bao lau|trang thai|cho duyet|chap nhan|xet duyet",
        "Mọi hồ sơ (kể cả hồ sơ thuộc đối tượng vay vốn) đều được chuyển tới quản trị viên UniFund ở trạng thái “Chờ xét duyệt”; không có hồ sơ nào được chấp nhận ngay khi nộp. Khi quản trị viên quyết định, trạng thái cập nhật ở Trang cá nhân và bạn nhận thông báo qua chuông; hồ sơ được chấp nhận mới có lịch trả nợ. Các trạng thái: Chờ xét duyệt, Được chấp nhận, Không được chấp nhận, Đã tất toán.",
    ],
    [
        "Hạn vay và kỳ trả là bao lâu?|han vay|thoi han vay|bao nhieu ky|so ky|vay trong bao lau|thoi han tra",
        "Hạn vay tối đa = số tháng còn học + 12 tháng. Lịch trả được chia đều theo hạn vay đó: theo tháng thì mỗi tháng một kỳ, theo năm thì mỗi năm một kỳ. Mỗi hồ sơ ở Trang cá nhân hiển thị kỳ trả, số tiền và hạn trả.",
    ],
    [
        "Nhắc nợ hoạt động ra sao?|nhac no|nhac han|den han|tre han|nhac tra tien",
        "Khi hồ sơ đã được quản trị viên chấp nhận, UniFund gửi thông báo trước hạn 3 ngày và đúng ngày đến hạn qua chuông thông báo (chạy khi website đang mở). Sau khi trả, bấm “Xác nhận đã trả kỳ này” ở Trang cá nhân để sang kỳ kế tiếp; trả hết các kỳ, hồ sơ chuyển sang “Đã tất toán”.",
        "",
        "profile",
    ],
    [
        "Trả trước hạn, gia hạn, phạt trễ hạn?|tra truoc han|gia han|phat|lai phat|tat toan som|no qua han",
        "Theo điều khoản: người vay được trả nợ trước hạn mà không chịu lãi phạt trả nợ trước hạn; nếu chưa trả được đúng hạn có thể đề nghị gia hạn để ngân hàng xem xét; nếu không được gia hạn, khoản nợ có thể chuyển sang nợ quá hạn với lãi suất bằng 130% lãi suất cho vay thông thường. UniFund chưa có chức năng trả nợ hay gia hạn trực tiếp (nút xác nhận chỉ để ghi nhận kỳ đã trả), hãy làm việc với ngân hàng.",
    ],
    [
        "Thông báo xem ở đâu?|chuong|thong bao|tin nhan moi|chua doc",
        () =>
        S.user ?
        "Biểu tượng chuông ở góc trên hiển thị thông báo hồ sơ, kết quả xét duyệt và nhắc nợ. Bạn đang có " +
        mine().filter((x) => !x.r).length +
        " thông báo chưa đọc." :
        "Đăng nhập để xem thông báo ở biểu tượng chuông (hồ sơ, kết quả xét duyệt, nhắc nợ).",
    ],
    [
        "Hồ sơ của tôi hiện thế nào?|ho so cua toi|tinh trang ho so|khoan vay cua toi|kiem tra ho so|ky tra tiep theo|toi da nop chua",
        () => {
            if (!S.user)
                return "Bạn chưa đăng nhập. Hãy đăng nhập để xem hồ sơ và lịch trả nợ của mình.";
            const l = myApps();
            if (!l.length)
                return (
                    "Tài khoản " +
                    S.user.email +
                    " chưa có hồ sơ nào. Bạn có thể bắt đầu ở trang Đăng ký vay vốn."
                );
            return (
                "Bạn có " +
                l.length +
                " hồ sơ:\n" +
                l
                .slice(0, 5)
                .map(
                    (a) =>
                    "• " +
                    a.id +
                    " · " +
                    money(a.amount) +
                    " · " +
                    L[a.status][0] +
                    (active(a) && a.due ?
                        " · kỳ " +
                        (a.paid + 1) +
                        "/" +
                        a.n +
                        ": " +
                        money(a.per) +
                        ", hạn " +
                        new Date(a.due).toLocaleDateString("vi-VN") :
                        ""),
                )
                .join("\n")
            );
        },
        "",
        "profile",
    ],
    [
        "Sửa hoặc hủy hồ sơ?|sua ho so|huy ho so|xoa ho so|thay doi thong tin da nop",
        "Trước khi nộp, bạn có thể bấm “Quay lại chỉnh sửa” ở bước xác nhận. Sau khi nộp, UniFund chưa có chức năng sửa hoặc hủy hồ sơ trên trang; nếu cần thay đổi, hãy liên hệ ngân hàng xử lý hồ sơ.",
    ],
    [
        "Đăng ký tài khoản như thế nào?|tao tai khoan|dang ky tai khoan|lam tai khoan",
        "Vào trang Đăng ký, nhập họ tên thật (chỉ chữ cái, ít nhất 2 từ), email đúng cú pháp, mật khẩu 8–32 ký tự có chữ hoa, chữ thường, số và ký tự đặc biệt, rồi nhập lại mật khẩu. Ô nào sai cú pháp sẽ báo lỗi màu đỏ ngay bên dưới. Đăng ký xong, bạn cần **đăng nhập** bằng tài khoản vừa tạo thì mới sử dụng được các chức năng dành cho tài khoản.",
        "",
        "register",
    ],
    [
        "Đăng nhập hoặc quên mật khẩu?|dang nhap|quen mat khau|mat khau|doi mat khau|khong dang nhap duoc|sai mat khau",
        "Nhập email (đúng cú pháp) và mật khẩu đã đăng ký ở trang Đăng nhập. UniFund hiện chưa có chức năng đặt lại hay đổi mật khẩu tự động; nếu quên mật khẩu, bạn có thể đăng ký tài khoản mới bằng email khác. Tài khoản lưu trên thiết bị bạn đã đăng ký, nên hãy đăng nhập trên đúng trình duyệt đó.",
        "",
        "login",
    ],
    [
        "Cần đăng nhập để dùng chức năng nào?|can dang nhap|phai dang nhap|chua dang nhap|khong can tai khoan",
        "Mô phỏng khoản vay và trang Giới thiệu dùng được không cần tài khoản. Đăng ký vay vốn (gồm tra cứu học phí, hạn mức), Trang cá nhân và thông báo cần đăng nhập.",
    ],
    [
        "Trang cá nhân có gì?|trang ca nhan|dang xuat|thong tin tai khoan|lich tra no",
        "Trang cá nhân hiển thị thông tin tài khoản, nút Đăng xuất và danh sách hồ sơ vay vốn với trạng thái, kỳ trả, số tiền, hạn trả và nút xác nhận đã trả.",
        "",
        "profile",
    ],
    [
        "Dữ liệu của tôi có an toàn không?|an toan|bao mat|du lieu luu o dau|thong tin ca nhan|rieng tu|ma hoa",
        "Mật khẩu được băm, không lưu dạng chữ thường. Tài khoản, hồ sơ và thông báo hiện được lưu trên trình duyệt/thiết bị bạn đang dùng; ảnh giấy tờ được đọc ngay trên trình duyệt. Hãy dùng thiết bị cá nhân và đăng xuất khi dùng máy chung.",
    ],
    [
        "Liên hệ hỗ trợ ở đâu?|lien he|nhan vien|so dien thoai|email ho tro|khieu nai|gap nguoi that",
        "Trên website hiện chưa có kênh nhân viên trực tuyến; bạn có thể hỏi mình về mọi chức năng. Với hồ sơ vay, điều kiện, giải ngân hoặc khiếu nại, hãy liên hệ ngân hàng hoặc Ngân hàng Chính sách xã hội (vbsp.org.vn).",
    ],
    [
        "Cần Internet hoặc trình duyệt nào?|internet|trinh duyet|dien thoai|chrome|may tinh bang|mobile",
        "UniFund chạy trên trình duyệt hiện đại như Chrome, Edge, Safari, dùng được trên máy tính và điện thoại. Cần Internet để tải font và dùng chức năng đọc ảnh giấy tờ.",
    ],
    [
        "Website có những trang và tính năng nào?|cac trang|menu|co nhung gi|chuc nang|tinh nang|lam duoc gi",
        "UniFund có 6 trang: Trang chủ (mô phỏng khoản vay), Giới thiệu (chính sách tham khảo), Đăng ký vay vốn, Trang cá nhân, Đăng nhập và Đăng ký. Ngoài ra có chuông thông báo, nhắc nợ và trợ lý này.",
    ],
    [
        "Bạn là ai, làm được gì?|ban la ai|ban ten gi|tro ly|ban lam duoc gi|ban giup duoc gi",
        "Mình là trợ lý UniFund. Mình giải đáp về chức năng, quy trình vay, lãi suất, học phí, hạn mức, tài khoản, thông báo; tính nhanh khoản vay (“vay 30 triệu 36 tháng”), tra học phí theo tên trường, xem hồ sơ của bạn và mở trang bạn cần (“mở trang cá nhân”).",
    ],
    [
        "Điều khoản vay vốn gồm những gì?|dieu khoan|dieu khoan vay|noi dung dieu khoan|dong y dieu khoan|cam ket thong tin",
        "Điều khoản hiện ra khi bạn tick đồng ý ở trang Đăng ký vay vốn gồm 6 phần: (1) đối tượng được vay vốn, (2) mục đích sử dụng vốn vay, (3) điều kiện vay vốn, (4) hạn mức và lãi suất, (5) phương thức vay vốn, (6) thời hạn vay và trả nợ. Bạn có thể hỏi mình chi tiết từng phần.",
        "Điều kiện vay vốn là gì?|Vay để làm gì?|Lãi suất ưu đãi và lãi quá hạn?|Vay qua hộ gia đình hay vay trực tiếp?|Thời hạn vay và trả nợ thế nào?",
        "apply",
    ],
    [
        "Điều kiện vay vốn là gì?|dieu kien vay|nam thu nhat|nam thu hai|giay bao trung tuyen|xac nhan nhap hoc|xac nhan dang theo hoc|chuong trinh tin dung",
        "Sinh viên và gia đình phải đáp ứng điều kiện của chương trình tín dụng. Sinh viên năm thứ nhất cần giấy báo trúng tuyển hoặc giấy xác nhận nhập học; từ năm thứ hai trở đi cần xác nhận đang theo học tại trường và đáp ứng các điều kiện liên quan theo quy định.",
    ],
    [
        "Lãi suất ưu đãi và lãi quá hạn?|lai suat uu dai|0 65|7 8|lai qua han|lai suat qua han|no qua han|130",
        "Theo điều khoản trong form đăng ký: hạn mức tối đa 4.000.000 ₫/tháng/sinh viên; lãi suất ưu đãi **0,52%/tháng** (tương đương 6,24%/năm theo lãi suất danh nghĩa); lãi suất nợ quá hạn bằng **130%** lãi suất cho vay thông thường. Công cụ mô phỏng dùng cùng mức này; lãi suất chính thức do ngân hàng công bố.",
        "Lãi suất bao nhiêu?|Trả trước hạn, gia hạn, phạt trễ hạn?",
    ],
    [
        "Vay qua hộ gia đình hay vay trực tiếp?|phuong thuc vay|vay qua ho gia dinh|vay truc tiep|dai dien ho gia dinh|ai dung ten vay",
        "Có 2 phương thức: **vay thông qua hộ gia đình** (đại diện hộ trực tiếp đứng tên vay và chịu trách nhiệm trả nợ) và **vay trực tiếp** (dành cho sinh viên mồ côi cả cha lẫn mẹ, hoặc mồ côi cha/mẹ mà người còn lại không có khả năng lao động; làm thủ tục tại Ngân hàng Chính sách xã hội nơi trường đóng trụ sở).",
    ],
    [
        "Thời hạn vay và trả nợ thế nào?|bat dau tra no|tra no sau 12 thang|ky tra no toi da|6 thang mot lan|giai ngan va tra no|ket thuc khoa hoc",
        "Thời hạn vay gồm thời gian giải ngân và thời gian trả nợ. Sinh viên bắt đầu trả nợ gốc và lãi lần đầu sau 12 tháng kể từ ngày kết thúc khóa học; kỳ trả nợ tối đa 6 tháng/lần. Được trả nợ trước hạn mà không chịu lãi phạt; chưa trả được đúng hạn thì có thể đề nghị gia hạn, nếu không được gia hạn sẽ chuyển nợ quá hạn.",
    ],
    [
        "Tìm học bổng|hoc bong|san hoc bong|xin hoc bong|dieu kien hoc bong",
        "Cách tăng cơ hội nhận học bổng: giữ GPA ổn định, tham gia nghiên cứu/hoạt động ngoại khóa, chuẩn bị sớm hồ sơ (bảng điểm, thư giới thiệu, bài luận) và theo dõi thông báo của khoa, phòng công tác sinh viên, quỹ học bổng doanh nghiệp. Học bổng nhập ở mục “Nguồn tài chính” sẽ làm giảm nhu cầu vay.",
        "Học phí trường Ngoại thương|Hạn mức vay tối đa là bao nhiêu?",
    ],
    [
        "Làm thêm cho sinh viên|lam them|viec lam them|cv sinh vien|viet cv|xin viec",
        "Gợi ý làm thêm: chọn việc linh hoạt giờ giấc (gia sư, trợ giảng, bán thời gian, cộng tác viên nội dung), ưu tiên việc liên quan ngành học để tích lũy kinh nghiệm. CV sinh viên nên gọn 1 trang: thông tin liên hệ, mục tiêu, học vấn, dự án/hoạt động, kỹ năng. Cẩn thận lời mời việc đòi nộp tiền đặt cọc.",
        "Cách quản lý chi tiêu cho sinh viên",
    ],
    [
        "Nợ xấu và CIC|no xau|cic|diem tin dung|lich su tin dung",
        "Nợ xấu là khoản nợ quá hạn thanh toán lâu ngày và được ghi nhận ở Trung tâm Thông tin tín dụng Quốc gia (CIC), ảnh hưởng đến khả năng vay sau này. Cách tránh: trả đúng hạn, nếu khó khăn hãy chủ động đề nghị gia hạn với ngân hàng trước hạn trả nợ.",
        "Điều khoản vay vốn|Nhắc nợ hoạt động thế nào?",
    ],
    [
        "Bảo hiểm y tế sinh viên|bao hiem y te|bhyt|the bhyt sinh vien",
        "Sinh viên thuộc diện tham gia bảo hiểm y tế theo quy định hiện hành, thường đăng ký qua nhà trường mỗi năm học; mức đóng và quyền lợi do cơ quan bảo hiểm xã hội quy định. Hãy hỏi phòng công tác sinh viên của trường để có thông tin chính xác.",
        "Học phí trường Ngoại thương",
    ],
    [
        "Học hiệu quả và quản lý thời gian|hoc hieu qua|quan ly thoi gian|ke hoach hoc tap|tap trung hoc",
        "Một số cách học hiệu quả: chia nhỏ mục tiêu theo tuần, học theo phiên 25–50 phút rồi nghỉ ngắn, ôn lại bằng cách tự kiểm tra thay vì chỉ đọc lại, ôn cách quãng (1 ngày, 3 ngày, 1 tuần), ngủ đủ giấc trước kỳ thi và ghi lại việc cần làm mỗi ngày.",
        "Cách quản lý chi tiêu cho sinh viên",
    ],
];
const KB = RAW.map(([k, a, f, g]) => ({
    t: k.split("|")[0].replace(/[|?]$/, ""),
    k: k.split("|").map(norm),
    a,
    f: f ? f.split("|") : [],
    g,
}));
const DEF = [
    "UniFund là gì?",
    "Quy trình đăng ký vay vốn",
    "Lãi suất bao nhiêu?",
    "Vay 30 triệu 36 tháng trả bao nhiêu?",
];
const VOC = new Set(),
    DF = {};
KB.forEach((e) => {
    const u = new Set(e.k.join(" ").split(" "));
    u.forEach((w) => {
        VOC.add(w);
        DF[w] = (DF[w] || 0) + 1;
    });
});
const idf = (w) => Math.log(1 + KB.length / (DF[w] || 0.5));
const lev = (a, b) => {
    let p = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) {
        const c = [i];
        for (let j = 1; j <= b.length; j++)
            c[j] = Math.min(
                p[j] + 1,
                c[j - 1] + 1,
                p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
            );
        p = c;
    }
    return p[b.length];
};
const fix = (x) =>
    VOC.has(x) || x.length < 5 || /\d/.test(x) ?
    x :
    [...VOC].find(
        (v) => Math.abs(v.length - x.length) < 2 && lev(v, x) < 2,
    ) || x;
const SM = [
    [
        /^(xin )?chao( ban| tro ly| unifund)?$|^(hello|hi|alo|hey)( ban)?$/,
        "Chào bạn! Mình là trợ lý UniFund, bạn muốn tìm hiểu điều gì?",
    ],
    [
        /cam on|thanks|thank/,
        "Rất vui được giúp bạn! Cần thêm gì cứ hỏi mình nhé.",
    ],
    [/tam biet|bye|hen gap lai/, "Tạm biệt bạn, chúc bạn học tập thật tốt!"],
];
const OFF =
    / thoi tiet | bong da | nau an | bai hat | ke chuyen | chung khoan | bitcoin | crypto | lap trinh | phim /;
const NAV = [
    [/ dang ky tai khoan | tao tai khoan /, "register"],
    [/ dang nhap /, "login"],
    [/ ca nhan /, "profile"],
    [/ gioi thieu /, "about"],
    [/ dang ky vay | vay /, "apply"],
    [/ mo phong | trang chu /, "home"],
    [/ dang ky /, "register"],
];

function getTerm(r) {
    const m = flat(r).match(/(\d+)\s*(thang|nam)\b/);
    return m ? +m[1] * (m[2] === "nam" ? 12 : 1) : 0;
}

function getAmt(r) {
    const s = flat(r).replace(/\d+\s*(thang|nam|ky|tin chi|%)/g, " ");
    for (const m of s.matchAll(
            /(\d+(?:[.,]\d+)*)\s*(trieu|tr|m|ty|nghin|k)?(?![a-z0-9])/g,
        )) {
        const u = m[2],
            v = u ?
            parseFloat(m[1].replace(",", ".")) * { trieu: 1e6, tr: 1e6, m: 1e6, ty: 1e9, nghin: 1e3, k: 1e3 }[u] :
            +m[1].replace(/[.,]/g, "");
        if (v >= 1e6) return v;
    }
    return 0;
}

const SK = SCH.map((s) => [
        ...new Set(
            nz(s.n)
            .split(" ")
            .filter(
                (w) =>
                w.length > 1 && !["truong", "dai", "hoc", "vien", "dh"].includes(w),
            ),
        ),
    ]),
    SD = {};
SK.forEach((t) => t.forEach((w) => (SD[w] = (SD[w] || 0) + 1)));

function findSchool(s) {
    const q = new Set(s.trim().split(" ")),
        r = [];
    SCH.forEach((c, i) => {
        const t = SK[i],
            tot = t.reduce((a, w) => a + 1 / SD[w], 0),
            hit = t.filter((w) => q.has(w)),
            sc = hit.reduce((a, w) => a + 1 / SD[w], 0) / tot,
            exact = s.includes(" " + c.k + " ");
        if (
            exact ||
            (hit.length >= Math.min(2, t.length) &&
                sc >= 0.5 &&
                hit.some((w) => SD[w] <= 3))
        )
            r.push([exact ? 2 : sc, c]);
    });
    r.sort((a, b) => b[0] - a[0]);
    return r.length ? r.filter((x) => x[0] >= r[0][0] - 0.05).slice(0, 4) : r;
}

function schoolReply(r) {
    if (r.length > 1)
        return {
            k: "school",
            t: "Có nhiều trường phù hợp:\n" +
                r.map((x) => "• " + x[1].n).join("\n") +
                "\nBạn nói rõ tên đầy đủ hơn để mình báo đúng học phí nhé.",
            f: r.map((x) => "Học phí " + x[1].n),
        };
    const s = r[0][1],
        f = fm;
    return {
        k: "school",
        t: "**" +
            s.n +
            "**: học phí năm học 2026–2027 công bố " +
            f(s.lo) +
            (s.hi !== s.lo ? " – " + f(s.hi) : "") +
            " triệu ₫/năm" +
            (s.c ? " (quy đổi từ giá tín chỉ, ước tính 30 tín chỉ/năm)" : "") +
            ", theo đề án tuyển sinh, chưa gồm GDQP-AN, thể chất, tiếng Anh. Hạn mức vay tối đa theo quy định là 4.000.000 ₫/tháng (48.000.000 ₫/năm) và không vượt nhu cầu vay của bạn.",
        g: [
            ["Tra hạn mức cho trường này", "apply", s.n]
        ],
    };
}

const ctx = { last: "", loan: 0 };

function brain(t, again) {
    const n = norm(t),
        s = " " + n + " ",
        w = n.split(" ").filter((x) => x),
        mo = getTerm(t);
    if (w.length <= 4) {
        const m = SM.find((x) => x[0].test(n));
        if (m) return { k: "sm", t: m[1] };
    }
    if (OFF.test(s))
        return {
            k: "off",
            t: "Chủ đề này nằm ngoài phạm vi UniFund nên mình chỉ trả lời được ở mức kiến thức chung nếu tra cứu được. Mình giải đáp tốt nhất về chức năng, quy trình vay, lãi suất, học phí và hồ sơ.",
            f: DEF,
        };
    if (
        / trang /.test(s) &&
        / (mo|di toi|di den|chuyen toi|chuyen den|dan toi|dan den|vao) /.test(s)
    ) {
        const h = NAV.find((x) => x[0].test(s));
        if (h) {
            setTimeout(() => {
                location.hash = h[1];
                route();
            }, 300);
            return {
                k: "nav",
                t: "Mình đang chuyển bạn tới trang " + PG[h[1]] + ".",
            };
        }
    }
    let A = getAmt(t);
    if (!A && ctx.loan && (mo || / theo nam | theo thang /.test(s))) A = ctx.loan;
    if (
        A >= 1e6 &&
        / vay | tra | lai | tinh |thang|nam| moi /.test(s) &&
        !/ toi da | han muc /.test(s)
    ) {
        ctx.loan = A;
        const M = mo || 36,
            y = / theo nam /.test(s),
            m = / theo thang /.test(s),
            one = (k, l) => {
                const p = plan(A, k, M);
                return (
                    "• " +
                    l +
                    ": " +
                    p.n +
                    " kỳ, mỗi kỳ ≈ " +
                    money(p.per) +
                    ", tổng trả " +
                    money(p.total) +
                    ", chi phí lãi vay " +
                    money(p.total - A)
                );
            };
        return {
            k: "calc",
            t: "Khoản vay **" +
                money(A) +
                "** trong **" +
                M +
                " tháng**" +
                (mo ? "" : " (mặc định)") +
                ":\n" +
                (y && !m ? "" : one("month", "Theo tháng (0,52%/tháng)") + "\n") +
                (m && !y ? "" : one("year", "Theo năm (6,24%/năm)") + "\n") +
                "Kết quả theo công thức trả góp đều, chưa tính phí khác, chỉ mang tính tham khảo." +
                (A > 1e8 ?
                    " Công cụ mô phỏng trên trang chỉ nhận tối đa 100.000.000 ₫." :
                    ""),
            f: [
                "Còn theo năm thì sao?",
                "Lãi theo năm và theo tháng khác nhau thế nào?",
            ],
            g: [
                ["Mở công cụ mô phỏng", "home"]
            ],
        };
    }
    if (/ hoc phi | truong | dai hoc | hoc vien /.test(s)) {
        let r = findSchool(s);
        if (!r.length) {
            r = matchSchool(s, 0.5, 2);
            if (r.length && r[0][0] === 2 && !/ (truong|dai hoc|hoc vien) /.test(s))
                r = [];
        }
        if (r.length) return schoolReply(r);
    }
    const q = new Set(w.map(fix)),
        qs = " " + [...q].join(" ") + " ";
    const sc = KB.map((e) => [
        Math.max(
            ...e.k.map((p) => {
                const pw = p.split(" ");
                if (qs.includes(" " + p + " ")) return 4 + 2 * pw.length;
                const m = pw.filter((x) => q.has(x) && !STOP.has(x));
                return (m.reduce((a, x) => a + idf(x), 0) * m.length) / pw.length;
            }),
        ),
        e,
    ]).sort((a, b) => b[0] - a[0]);
    const [b, e] = sc[0];
    if (b < 3 && !again && ctx.last && w.length <= 4)
        return brain(t + " " + ctx.last, 1);
    if (b >= 3) {
        ctx.last = e.k[0];
        return {
            k: typeof e.a === "function" ? "calc" : "kb",
            t: typeof e.a === "function" ? e.a({ mo }) : e.a,
            f: e.f,
            g: e.g ? [
                ["Mở " + PG[e.g].toLowerCase(), e.g]
            ] : null,
        };
    }
    const near = sc
        .slice(0, 3)
        .filter((x) => x[0] >= 1)
        .map((x) => x[1].t);
    return {
        k: "none",
        t: "Mình chưa có thông tin khớp với câu hỏi này trong kho kiến thức có sẵn. Bạn có thể diễn đạt lại hoặc chọn chủ đề gần nhất bên dưới. Với điều kiện cho vay chính thức hay quyết định phê duyệt, hãy liên hệ ngân hàng hoặc Ngân hàng Chính sách xã hội (vbsp.org.vn).",
        f: near.length ? near : DEF,
        g: null,
    };
}

const md = (t) =>
    esc(t)
    .replace(/```[a-z]*\n?([\s\S]*?)```/g, "<code>$1</code>")
    .replace(/`([^`\n]+)`/g, "<code>$1</code>")
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/^#{1,4}\s*(.+)$/gm, "<b>$1</b>")
    .replace(/^\s*[-*]\s+/gm, "• ")
    .replace(/\n/g, "<br>");

function addChat(t, u, g) {
    const d = document.createElement("div");
    d.className = u ? "me" : "bot";
    if (u) d.textContent = t;
    else {
        d.innerHTML = md(t);
        (g || []).forEach(([l, h, f]) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "cact";
            b.textContent = l;
            b.onclick = () => {
                if (f) {
                    $("fSchool").value = f;
                    lookup();
                }
                location.hash = h;
                route();
                if (innerWidth < 700) $("chatPanel").classList.remove("open");
            };
            d.appendChild(b);
        });
    }
    $("chatMsgs").appendChild(d);
    $("chatMsgs").scrollTop = 1e9;
    return d;
}

function setQuick(l) {
    $("chatQuick").innerHTML = "";
    l.slice(0, 4).forEach((x) => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = x;
        b.onclick = () => ask(x);
        $("chatQuick").appendChild(b);
    });
}
/* Bộ xử lý cục bộ không cần khóa API: giờ/ngày, phép tính, % của một số; tra cứu Wikipedia tiếng Việt cho câu hỏi kiến thức chung */
const fmtN = (v) =>
    (+v.toPrecision(12)).toLocaleString("vi-VN", { maximumFractionDigits: 6 });

function extras(t) {
    const s = t.toLowerCase().replace(/,/g, ".");
    if (/mấy giờ|bây giờ là|ngày mấy|thứ mấy|hôm nay (là )?(ngày|thứ)/.test(s)) {
        const d = new Date();
        return (
            "Bây giờ là **" +
            d.toLocaleTimeString("vi-VN") +
            "**, " +
            d.toLocaleDateString("vi-VN", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
            }) +
            "."
        );
    }
    const pc = s.match(/(\d+(?:\.\d+)?)\s*%\s*(?:của|cua)\s*(\d+(?:\.\d+)?)/);
    if (pc)
        return (
            pc[1] + "% của " + pc[2] + " = **" + fmtN((pc[1] * pc[2]) / 100) + "**"
        );
    const e = s
        .replace(
            /tính giúp|tính|bằng bao nhiêu|bằng|bao nhiêu|kết quả|là gì|=|\?/g,
            " ",
        )
        .replace(/[x×]/g, "*")
        .replace(/÷/g, "/")
        .replace(/\^/g, "**")
        .trim();
    if (
        /^[\d+\-*/().\s%]+$/.test(e) &&
        /\d\s*[+\-*/]+\s*\(?\d/.test(e) &&
        !/\d\s+\d/.test(e)
    ) {
        try {
            const v = Function(
                '"use strict";return(' +
                e.replace(/(\d+(?:\.\d+)?)%/g, "($1/100)") +
                ")",
            )();
            if (typeof v === "number" && isFinite(v))
                return e + " = **" + fmtN(v) + "**";
        } catch (x) {}
    }
    return null;
}
async function wiki(t) {
    if (
        /thoi tiet|gia vang|ty gia|ty so|tin tuc|xo so|hom nay|bay gio/.test(nz(t))
    )
        return null;
    const q = t
        .replace(/[?？!.]+$/, "")
        .replace(
            /^(cho (mình|tôi) (biết|hỏi)|hãy (cho biết|giải thích)|giải thích( giúp)?( mình| tôi)?|vui lòng|bạn (có )?biết)\s+/i,
            "",
        )
        .replace(
            /\s*(là gì|là ai|là cái gì|nghĩa là gì|là sao|như thế nào|ra sao)$/i,
            "",
        )
        .replace(/^(ai là|thế nào là|khái niệm|định nghĩa)\s+/i, "")
        .trim();
    if (q.length < 2) return null;
    const base = "https://vi.wikipedia.org/",
        j = async(u) => {
            const r = await fetch(u);
            if (!r.ok) throw 0;
            return r.json();
        };
    const d = await j(
            base +
            "w/api.php?action=query&list=search&srsearch=" +
            encodeURIComponent(q) +
            "&srlimit=1&format=json&origin=*",
        ),
        hit = d.query && d.query.search[0];
    if (!hit) return null;
    const qq = " " + nz(q) + " ";
    if (!nz(hit.title)
        .split(" ")
        .filter((w) => w.length > 1)
        .some((w) => qq.includes(" " + w + " "))
    )
        return null;
    const p = await j(
        base +
        "api/rest_v1/page/summary/" +
        encodeURIComponent(hit.title.replace(/ /g, "_")),
    );
    if (!p.extract || p.type === "disambiguation") return null;
    return {
        t: hit.title,
        x: p.extract.length > 700 ?
            p.extract.slice(0, 700).replace(/\s+\S*$/, "") + "…" :
            p.extract,
        u:
            (p.content_urls &&
                p.content_urls.desktop &&
                p.content_urls.desktop.page) ||
            base + "wiki/" + encodeURIComponent(hit.title.replace(/ /g, "_")),
    };
}
async function ask(t) {
    addChat(t, 1);
    const w = addChat("Đang suy nghĩ…");
    let r;
    const ex = extras(t);
    if (ex) {
        await new Promise((x) => setTimeout(x, 250));
        w.remove();
        addChat(ex, 0);
        setQuick(DEF);
        return;
    }
    try {
        r = brain(t);
    } catch (e) {
        r = {
            k: "none",
            t: "Mình gặp trục trặc khi xử lý câu hỏi này, bạn thử diễn đạt lại nhé.",
        };
    }
    const fq = r.f && r.f.length ? r.f : null;
    if (r.k === "none" || r.k === "off") {
        const wk = await wiki(t).catch(() => null);
        if (wk) {
            w.remove();
            addChat(
                "**" +
                wk.t +
                "**\n" +
                wk.x +
                "\n\nNguồn: Wikipedia – " +
                wk.u +
                "\n(Thông tin tổng quát từ Internet, không phải của UniFund; hãy đối chiếu thêm.)",
                0,
            );
            setQuick(DEF);
            return;
        }
    }
    await new Promise((x) => setTimeout(x, 300));
    w.remove();
    addChat(r.t, 0, r.g);
    setQuick(fq || DEF);
}
const tt = $("toTop");
if (tt) tt.onclick = () => scrollTo({ top: 0, behavior: "smooth" });

bell();
route();