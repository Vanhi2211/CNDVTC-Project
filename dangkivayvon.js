/* ===== UniFund – Đăng ký vay vốn (JS) =====
   Dùng chung dữ liệu với các trang khác: localStorage["unifund"] (users, apps, notes)
   và phiên đăng nhập sessionStorage["unifund_session"] (do dangnhap.html tạo).
   Phải đăng nhập mới dùng được; ô Email luôn là email đang đăng nhập. */
const $ = (i) => document.getElementById(i);
const Q = (s) => [...document.querySelectorAll(s)];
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
  for (const n of ["localStorage", "sessionStorage"]) {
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
/* Mọi hồ sơ đều phải được quản trị viên xét duyệt: hồ sơ cũ từng tự báo "Đã nộp thành công" (status
   'ok') được đưa về "Chờ xét duyệt" */
const fixApps = (l) =>
  (Array.isArray(l) ? l : []).map((a) =>
    a && a.status === "ok" ? Object.assign(a, { status: "wait", due: 0 }) : a,
  );
S.apps = fixApps(S.apps);
/* Tài khoản quản trị mặc định; phiên đăng nhập lưu riêng theo từng tab (sessionStorage) để quản trị
   viên và người dùng có thể dùng song song hai tab */
const ADMIN_EMAIL = "admin@unifund.vn";
const SES = "unifund_session";
try {
  S.user = JSON.parse(sessionStorage.getItem(SES));
} catch (e) {
  S.user = null;
}
if (!S.user || !S.user.email) S.user = null;
function save() {
  const { user, ...rest } = S;
  let ses = false;
  try {
    sessionStorage.setItem(SES, JSON.stringify(user));
    ses = true;
  } catch (e) {}
  const v = JSON.stringify(ses ? rest : S);
  let ok = false;
  for (const n of ["localStorage", "sessionStorage"]) {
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
/* Dữ liệu học phí 2026–2027 chuyển từ hoc_phi_dai_hoc_2026_2027.xlsx (sheet "Học phí theo trường"):
   [tên trường, loại hình, khu vực, [[nhóm hệ, chương trình, thấp, cao, kiểu(y=triệu/năm,
   c=nghìn/tín chỉ, x=chưa quy đổi), ghi chú, độ tin cậy, đơn vị gốc]]] */
const SCH = [
  [
    "Đại học Luật – ĐHQGHN",
    "Công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        30.4,
        30.8,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Giáo dục – ĐHQGHN",
    "Công lập",
    "Hà Nội",
    [
      [
        "Đại trà / Chuẩn",
        "17,9 (đa số ngành); 19,1 (Tâm lý học, Tham vấn học đường)",
        17.9,
        19.1,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Khoa học Tự nhiên – ĐHQGHN",
    "Công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        19.1,
        40,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Y Dược – ĐHQGHN",
    "Công lập",
    "Hà Nội",
    [
      [
        "Y - Dược - Sức khỏe",
        "6 ngành sức khỏe (5,32–7,0 triệu/tháng)",
        53.2,
        70,
        "y",
        "NLĐ 15/5/2026 công bố 5,32–7,0 triệu/SV/tháng.",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Việt Nhật – ĐHQGHN",
    "Công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        35,
        58,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Công nghệ – ĐHQGHN",
    "Công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        38,
        44,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Kinh tế – ĐHQGHN",
    "Công lập",
    "Hà Nội",
    [
      [
        "Đại trà / Chuẩn",
        "Chương trình chính quy",
        48,
        48,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Liên kết quốc tế (ĐH Troy, ĐH St. Francis – Mỹ): mức niêm yết, trung bình năm",
        115.1,
        140.7,
        "y",
        "Sau học bổng dự kiến: Troy ~111, St. Francis ~93 (VnExpress 10/4/2026 ghi 93,3–111,2).",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học KHXH&NV – ĐHQGHN",
    "Công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        19.1,
        35,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Ngoại ngữ – ĐHQGHN",
    "Công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        31,
        67,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Trường Quản trị và Kinh doanh – ĐHQGHN",
    "Công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường (cao nhất: CN kép Marketing & phân tích KD, liên kết ĐH Victoria – Úc = 130)",
        44,
        130,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Trường KH liên ngành & Nghệ thuật – ĐHQGHN",
    "Công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        34.2,
        35,
        "y",
        "VnExpress 10/4/2026 ghi 34,2–38,2.",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Trường Quốc tế – ĐHQGHN",
    "Công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường (112,7 = ngành Quản lý, đã gồm 1 kỳ học ở trường đối tác nước ngoài)",
        44.75,
        112.7,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Bách khoa – ĐHQG TP.HCM",
    "Công lập",
    "TP.HCM",
    [
      [
        "Đại trà / Chuẩn",
        "Chương trình tiêu chuẩn, tài năng, kỹ sư CLC Việt–Pháp (15,75 triệu/HK1)",
        31.5,
        31.5,
        "y",
        "Bảng 7/7 ghi 31,5 triệu/năm. Trường tạm thu theo học kỳ 1.",
        "B",
        "triệu/học kỳ",
      ],
      [
        "Định hướng nghề nghiệp / Chứng chỉ quốc tế",
        "Định hướng Nhật Bản; chuyển tiếp quốc tế Nhật Bản (31,5 triệu/HK1)",
        63,
        63,
        "y",
        "Bảng 7/7 ghi 63 triệu/năm.",
        "B",
        "triệu/học kỳ",
      ],
      [
        "Chất lượng cao / Tiên tiến / Tài năng",
        "Tiên tiến, giảng dạy bằng tiếng Anh, chuyển tiếp quốc tế Úc/Mỹ/New Zealand (44 triệu/HK1)",
        88,
        88,
        "y",
        "Bảng 7/7 ghi 88 triệu/năm; NLĐ 15/5 ghi khung 31,5–80.",
        "B",
        "triệu/học kỳ",
      ],
      [
        "Chất lượng cao / Tiên tiến / Tài năng",
        "4 ngành tiếng Anh: KH dữ liệu, KT đường sắt, KT hạt nhân, KT bán dẫn (20,9 triệu/HK1)",
        41.8,
        41.8,
        "y",
        "",
        "B",
        "triệu/học kỳ",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Liên kết cử nhân kỹ thuật quốc tế – học kỳ đầu tiên",
        133,
        null,
        "x",
        "Nguồn ghi 'hơn 133 triệu cho học kỳ đầu tiên'; không nhân đôi vì học kỳ liên kết khác nhau.",
        "B",
        "triệu/HK1 (không quy đổi)",
      ],
    ],
  ],
  [
    "Đại học Khoa học Tự nhiên – ĐHQG TP.HCM",
    "Công lập",
    "TP.HCM",
    [
      [
        "Đại trà / Chuẩn",
        "Đại trà: 32,6 (Vật lý, Địa chất, Hải dương, KH môi trường, KT hạt nhân); 38,6 (Sinh, Hóa, CN bán dẫn, KH vật liệu); 40,5 (Toán, KHDL, AI, TK vi mạch, CNTT)",
        32.6,
        40.5,
        "y",
        "Bảng 7/7 ghi 37–70; số liệu từ Dân trí (8/2026) chi tiết hơn.",
        "B",
        "triệu/năm",
      ],
      [
        "Chất lượng cao / Tiên tiến / Tài năng",
        "Chương trình tăng cường tiếng Anh",
        45,
        59.8,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Chất lượng cao / Tiên tiến / Tài năng",
        "Khoa học máy tính – chương trình tiên tiến (cao nhất trường)",
        70,
        70,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Kinh tế – Luật – ĐHQG TP.HCM",
    "Công lập",
    "TP.HCM",
    [
      [
        "Đại trà / Chuẩn",
        "Chương trình tiếng Việt",
        35.8,
        35.8,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Co-op, tiếng Anh bán phần",
        55,
        55,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Dạy hoàn toàn bằng tiếng Anh",
        73.5,
        73.5,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học An Giang – ĐHQG TP.HCM",
    "Công lập",
    "Khác",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        24.78,
        30.85,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Công nghệ Thông tin – ĐHQG TP.HCM",
    "Công lập",
    "TP.HCM",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường (NLĐ 15/5: 41–140 triệu/năm)",
        41,
        140,
        "y",
        "Bảng 7/7 ghi: 20,9 (chuẩn); 26 (thiết kế vi mạch); 30 (tiên tiến); 40–42,5 (tiếng Anh); 84–140 (liên kết). Các mức 20,9–30 có thể tính theo học kỳ – cần đối chiếu website UIT.",
        "C",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học KHXH&NV – ĐHQG TP.HCM",
    "Công lập",
    "TP.HCM",
    [
      [
        "Đại trà / Chuẩn",
        "Chuẩn: nhóm 1 (16–22); nhóm 2 (23–33); nhóm 3 (28–37)",
        16,
        37,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Chuẩn quốc tế – 8 ngành (Ngôn ngữ Anh, Trung, Đức, QHQT, Nhật Bản học, Báo chí, Du lịch lữ hành, Tâm lý học)",
        54,
        66,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Quốc tế – ĐHQG TP.HCM",
    "Công lập",
    "TP.HCM",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Tùy chương trình (thu theo học kỳ)",
        54,
        64,
        "y",
        "Quy đổi theo số học kỳ/năm ở ô giả định; chưa kiểm chứng tại website trường.",
        "C",
        "triệu/học kỳ",
      ],
    ],
  ],
  [
    "Đại học Khoa học Sức khỏe – ĐHQG TP.HCM",
    "Công lập",
    "TP.HCM",
    [
      [
        "Y - Dược - Sức khỏe",
        "Y khoa 82; Dược 70; YHCT 62,2; RHM & Điều dưỡng 53,2",
        53.2,
        82,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Tài chính – Marketing",
    "Công lập",
    "TP.HCM",
    [
      [
        "Đại trà / Chuẩn",
        "Chương trình chuẩn (902–960 nghìn/tín chỉ)",
        30,
        30,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Định hướng nghề nghiệp / Chứng chỉ quốc tế",
        "Chương trình đặc thù (1,12 triệu/tín chỉ)",
        35,
        35,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Chất lượng cao / Tiên tiến / Tài năng",
        "Tích hợp (Kiểm toán, Fintech = 43; các ngành tích hợp khác & tài năng = 47)",
        43,
        47,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Dạy bằng tiếng Anh",
        65,
        65,
        "y",
        "Chỉ có trong bảng 7/7; bài Dân trí 8/2026 nêu khung 30–47.",
        "C",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Kinh tế TP.HCM (UEH)",
    "Công lập",
    "TP.HCM",
    [
      [
        "Chất lượng cao / Tiên tiến / Tài năng",
        "Tiên tiến tiếng Việt: 1,2 triệu/tín chỉ (~40–50 triệu/năm)",
        40,
        50,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Tiếng Anh bán phần",
        50,
        55,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Tiếng Anh toàn phần",
        55,
        60,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Tiên tiến quốc tế (đã kiểm định quốc tế), tùy mức dùng tiếng Anh",
        50,
        75,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Định hướng nghề nghiệp / Chứng chỉ quốc tế",
        "Tích hợp chứng chỉ nghề nghiệp quốc tế (ACCA, ICAEW)",
        60,
        65,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Song bằng quốc tế (từ 70, tùy chương trình liên kết)",
        70,
        70,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Chất lượng cao / Tiên tiến / Tài năng",
        "Cử nhân tài năng ISB (kinh doanh, công nghệ)",
        70,
        75,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Asia Co-op (cao nhất cơ sở)",
        80,
        80,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Luật TP.HCM",
    "Công lập",
    "TP.HCM",
    [
      [
        "Đại trà / Chuẩn",
        "Luật – tiếng Việt (cơ sở TP.HCM), khóa 51",
        1200,
        2610,
        "c",
        "",
        "B",
        "nghìn/tín chỉ",
      ],
      [
        "Đại trà / Chuẩn",
        "Các ngành ngoài luật",
        1000,
        1200,
        "c",
        "",
        "B",
        "nghìn/tín chỉ",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Học bằng tiếng nước ngoài",
        1800,
        2600,
        "c",
        "",
        "B",
        "nghìn/tín chỉ",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Luật quốc tế hóa – định hướng luật tư",
        4370,
        4370,
        "c",
        "",
        "B",
        "nghìn/tín chỉ",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Liên kết ĐH Arizona (Mỹ), song bằng: 5.270 USD (~139,655 triệu đồng)",
        null,
        null,
        "x",
        "Nguồn không nói rõ đơn vị tính (tín chỉ/học phần/kỳ) nên không quy đổi.",
        "C",
        "không quy đổi",
      ],
    ],
  ],
  [
    "Đại học Y Dược TP.HCM",
    "Công lập",
    "TP.HCM",
    [
      [
        "Y - Dược - Sức khỏe",
        "Từ Tâm lý học/CTXH (~30) đến Y khoa (~88), RHM (~90)",
        30,
        90,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Y khoa Phạm Ngọc Thạch",
    "Công lập",
    "TP.HCM",
    [
      [
        "Y - Dược - Sức khỏe",
        "Từ 47; Y khoa & RHM 81; Y khoa tăng cường tiếng Anh 91",
        47,
        91,
        "y",
        "Bảng 4–7/2026 ghi 47–81; Dân trí 8/2026 cập nhật tới 91.",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Sài Gòn",
    "Công lập",
    "TP.HCM",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        21,
        53,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Tôn Đức Thắng",
    "Công lập",
    "TP.HCM",
    [
      [
        "Đại trà / Chuẩn",
        "Chương trình chuẩn",
        31.26,
        68.46,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Chất lượng cao / Tiên tiến / Tài năng",
        "Tiên tiến",
        55.6,
        64,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Học bằng tiếng Anh",
        78,
        88,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Liên kết quốc tế",
        75,
        83,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Tôn Đức Thắng – Phân hiệu Khánh Hòa",
    "Công lập",
    "Khác",
    [
      [
        "Đại trà / Chuẩn",
        "Phân hiệu Khánh Hòa",
        20.5,
        24,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Văn hóa TP.HCM",
    "Công lập",
    "TP.HCM",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        19.91,
        19.91,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Thể dục Thể thao TP.HCM",
    "Công lập",
    "TP.HCM",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        19.1,
        19.1,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Công Thương TP.HCM (HUIT)",
    "Công lập",
    "TP.HCM",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "141–182 triệu/khóa (3,5–4 năm); một số ngành ngôn ngữ liên kết nước ngoài tới ~257 triệu/khóa",
        141,
        182,
        "x",
        "Không quy đổi sang năm vì số năm học khác nhau theo ngành.",
        "B",
        "triệu/toàn khóa",
      ],
    ],
  ],
  [
    "Đại học Thủ Dầu Một",
    "Công lập",
    "TP.HCM",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        25.65,
        31.35,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Ngân hàng TP.HCM",
    "Công lập",
    "TP.HCM",
    [
      [
        "Đại trà / Chuẩn",
        "Chương trình chuẩn",
        25.5,
        25.5,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Đặc biệt (tiếng Anh bán phần)",
        40.95,
        40.95,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Chất lượng cao / Tiên tiến / Tài năng",
        "Tinh hoa",
        106,
        106,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Song bằng",
        59,
        59,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Việt Đức (Bình Dương)",
    "Công lập",
    "TP.HCM",
    [
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Toàn trường (chương trình hợp tác Đức)",
        87.4,
        93.2,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Kinh tế – Tài chính TP.HCM (UEF)",
    "Ngoài công lập",
    "TP.HCM",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường (gồm 6 cấp độ tiếng Anh)",
        80,
        88,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Ngoại ngữ – Tin học TP.HCM (HUFLIT)",
    "Ngoài công lập",
    "TP.HCM",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        63,
        63,
        "y",
        "VnExpress 10/4/2026 ghi 42; NLĐ 15/5 ghi 1,33 triệu/tín chỉ, ~190 triệu/khóa.",
        "C",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Công nghệ TP.HCM (Hutech)",
    "Ngoài công lập",
    "TP.HCM",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Các ngành ngoài Y khoa (thấp nhất: khối công nghệ kỹ thuật)",
        59.5,
        59.5,
        "y",
        "Thanh Niên 4/11 ghi khối công nghệ kỹ thuật thấp nhất 61,75.",
        "B",
        "triệu/năm",
      ],
      [
        "Y - Dược - Sức khỏe",
        "Y khoa: 960 triệu/khóa (160/năm); sau học bổng 30–35% còn 104–112",
        160,
        160,
        "y",
        "Mức niêm yết trước học bổng.",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Văn Lang",
    "Ngoài công lập",
    "TP.HCM",
    [
      [
        "Đại trà / Chuẩn",
        "Tiêu chuẩn (trừ Y khoa, RHM)",
        65,
        72,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Global Standard",
        72,
        101,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Chất lượng cao / Tiên tiến / Tài năng",
        "Tinh hoa",
        110,
        110,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Global Partnership (học hoàn toàn bằng tiếng Anh, cấp bằng quốc tế)",
        130,
        130,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Hoa Sen",
    "Ngoài công lập",
    "TP.HCM",
    [
      [
        "Đại trà / Chuẩn",
        "Chương trình tiêu chuẩn",
        45,
        60,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Chất lượng cao / Tiên tiến / Tài năng",
        "Chất lượng cao",
        60,
        75,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Chương trình quốc tế",
        75,
        85,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "VinUni",
    "Ngoài công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Điều dưỡng (thấp nhất) → Y khoa và các ngành còn lại: sau khi trừ hỗ trợ 35% của VinGroup",
        227.3,
        530.3,
        "y",
        "Mức niêm yết trước hỗ trợ: 349–815 triệu/năm (Báo Lâm Đồng 24/4/2026). Giữ nguyên so với 2025.",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "RMIT Việt Nam",
    "Ngoài công lập",
    "TP.HCM",
    [
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Cử nhân (96 tín chỉ ≈ 8 học phần/năm) – mức tham khảo cho sinh viên mới 2027",
        394.656,
        394.656,
        "y",
        "Trang học phí RMIT hiện đã chuyển sang bảng 2027; chưa lấy được bảng 2026 để so sánh. Chưa gồm bảo hiểm y tế.",
        "A",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Toàn khóa cử nhân 288 tín chỉ (24 học phần) = 1.183,968 triệu; ngành Kỹ thuật (Honours) 384 tín chỉ = 1.578,624 triệu",
        1183.968,
        1578.624,
        "x",
        "Không quy đổi sang năm.",
        "A",
        "triệu/toàn khóa",
      ],
    ],
  ],
  [
    "Đại học Quốc tế Hồng Bàng",
    "Ngoài công lập",
    "TP.HCM",
    [
      [
        "Y - Dược - Sức khỏe",
        "Y khoa và Răng–Hàm–Mặt (hệ 6 năm)",
        180,
        180,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Toàn trường (chưa tách hệ)",
        "Kinh tế–quản trị, công nghệ–kỹ thuật, KHXH, ngôn ngữ–văn hóa quốc tế (trung bình)",
        55,
        55,
        "y",
        "Thanh Niên 4/11 ghi ~55 triệu/năm; bảng 7/7 ghi toàn trường 55–180.",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Tân Tạo (Tây Ninh)",
    "Ngoài công lập",
    "Khác",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Các ngành ngoài Y khoa",
        25,
        25,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Y - Dược - Sức khỏe",
        "Y khoa (bác sĩ đa khoa)",
        150,
        150,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Gia Định",
    "Ngoài công lập",
    "TP.HCM",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Theo tín chỉ",
        1000,
        1400,
        "c",
        "",
        "B",
        "nghìn/tín chỉ",
      ],
      [
        "Y - Dược - Sức khỏe",
        "Răng–Hàm–Mặt",
        170,
        170,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Công nghệ Miền Đông",
    "Ngoài công lập",
    "Khác",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Các ngành ngoài Y khoa",
        1000,
        1160,
        "c",
        "",
        "B",
        "nghìn/tín chỉ",
      ],
      [
        "Y - Dược - Sức khỏe",
        "Y khoa (4,8 triệu/tín chỉ)",
        4800,
        4800,
        "c",
        "",
        "B",
        "nghìn/tín chỉ",
      ],
    ],
  ],
  [
    "Đại học Bình Dương",
    "Ngoài công lập",
    "Khác",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Theo tín chỉ",
        1000,
        1900,
        "c",
        "",
        "B",
        "nghìn/tín chỉ",
      ],
    ],
  ],
  [
    "Đại học Bà Rịa – Vũng Tàu",
    "Chưa xác minh",
    "Khác",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        42.75,
        66.9,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Kinh tế công nghiệp Long An",
    "Chưa xác minh",
    "Khác",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        30,
        30,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Phan Thiết",
    "Ngoài công lập",
    "Khác",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        22,
        26.8,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Công nghệ và Quản lý Hữu Nghị",
    "Ngoài công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        25.15,
        27.375,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Công nghệ Sài Gòn",
    "Ngoài công lập",
    "TP.HCM",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        21,
        26.48,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học FPT – Hà Nội, TP.HCM",
    "Ngoài công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Hà Nội, TP.HCM (3 kỳ/năm)",
        46.44,
        94.8,
        "y",
        "Thanh Niên 4/11: FPT TP.HCM – SV khu vực 1: 30,96–44,24; khu vực khác: 44,24–63,2 → cần đối chiếu.",
        "C",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học FPT – Đà Nẵng, Cần Thơ",
    "Ngoài công lập",
    "Đà Nẵng",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Đà Nẵng, Cần Thơ",
        32.52,
        66.36,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học FPT – Quy Nhơn",
    "Ngoài công lập",
    "Khác",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Quy Nhơn",
        23.22,
        47.4,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Duy Tân (Đà Nẵng)",
    "Ngoài công lập",
    "Đà Nẵng",
    [
      [
        "Y - Dược - Sức khỏe",
        "Y khoa",
        108.5,
        108.5,
        "y",
        "Chỉ có số liệu ngành Y khoa; chưa có bảng các ngành khác.",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Nam Cần Thơ",
    "Ngoài công lập",
    "Cần Thơ",
    [
      [
        "Y - Dược - Sức khỏe",
        "Y khoa/RHM (~100)",
        100,
        100,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Cửu Long",
    "Ngoài công lập",
    "Khác",
    [
      [
        "Y - Dược - Sức khỏe",
        "Y khoa 68; Răng–Hàm–Mặt 78",
        68,
        78,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Đại trà / Chuẩn",
        "Nhóm ngành Luật (thấp nhất trường)",
        16.1,
        16.1,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Võ Trường Toản",
    "Ngoài công lập",
    "Khác",
    [
      [
        "Y - Dược - Sức khỏe",
        "Y khoa, Răng–Hàm–Mặt",
        64.6,
        64.6,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Đại trà / Chuẩn",
        "Khối ngành kinh tế (thấp nhất trường)",
        10.5,
        10.5,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Bách khoa Hà Nội (HUST)",
    "Công lập",
    "Hà Nội",
    [
      [
        "Đại trà / Chuẩn",
        "Chương trình chuẩn (giữ nguyên hoặc tăng ≤ 5 triệu)",
        28,
        40,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Chất lượng cao / Tiên tiến / Tài năng",
        "ELITECH: giảng bằng tiếng Anh, tăng cường ngoại ngữ, kỹ sư CLC Việt–Pháp (PFIEV)",
        35,
        68,
        "y",
        "Một số báo trước khi trường công bố ghi 35–50; số liệu 35–68 theo VnExpress 28/7/2026.",
        "B",
        "triệu/năm",
      ],
      [
        "Chất lượng cao / Tiên tiến / Tài năng",
        "Chương trình tài năng: 17–21 triệu/học kỳ (tăng 0,5–3,5)",
        34,
        42,
        "y",
        "",
        "B",
        "triệu/học kỳ",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Hợp tác & liên kết đào tạo quốc tế: 24–33 triệu/học kỳ (năm ngoái 26–30)",
        48,
        66,
        "y",
        "",
        "B",
        "triệu/học kỳ",
      ],
    ],
  ],
  [
    "Đại học Kinh tế Quốc dân (NEU)",
    "Công lập",
    "Hà Nội",
    [
      [
        "Đại trà / Chuẩn",
        "Chương trình chuẩn",
        20,
        28,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Chất lượng cao / Tiên tiến / Tài năng",
        "Tiên tiến, chất lượng cao, định hướng ứng dụng POHE, chương trình tiếng Anh",
        45,
        70,
        "y",
        "NLĐ 15/5/2026 ghi 41–68.",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Ngoại thương",
    "Công lập",
    "Hà Nội",
    [
      [
        "Đại trà / Chuẩn",
        "Chương trình chuẩn",
        28,
        32,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Đại trà / Chuẩn",
        "Chương trình tích hợp",
        34,
        39,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Chất lượng cao / Tiên tiến / Tài năng",
        "Chất lượng cao",
        50,
        54,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Định hướng nghề nghiệp / Chứng chỉ quốc tế",
        "Định hướng nghề nghiệp và phát triển quốc tế",
        50,
        70,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Chất lượng cao / Tiên tiến / Tài năng",
        "Tiên tiến",
        77,
        88,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Y Hà Nội",
    "Công lập",
    "Hà Nội",
    [
      [
        "Y - Dược - Sức khỏe",
        "Hệ cử nhân (các ngành ngoài bác sĩ)",
        19.1,
        53.2,
        "y",
        "",
        "C",
        "triệu/năm",
      ],
      [
        "Y - Dược - Sức khỏe",
        "Y khoa 74,8; Răng–Hàm–Mặt 80",
        74.8,
        80,
        "y",
        "Bảng 7/7 ghi toàn trường 19,1–70 → lệch với NLĐ 15/5 (Y khoa 74,8; RHM 80). Cần đối chiếu website trường.",
        "C",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Học viện Ngoại giao",
    "Công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        47.75,
        52,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Luật Hà Nội",
    "Công lập",
    "Hà Nội",
    [
      [
        "Đại trà / Chuẩn",
        "Chương trình chuẩn",
        29.4,
        29.4,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Y Dược Hải Phòng",
    "Công lập",
    "Hải Phòng",
    [["Y - Dược - Sức khỏe", "Toàn trường", 48, 65, "y", "", "B", "triệu/năm"]],
  ],
  [
    "Học viện Ngân hàng",
    "Công lập",
    "Hà Nội",
    [
      [
        "Đại trà / Chuẩn",
        "Chương trình chuẩn",
        27.8,
        29.4,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Chất lượng cao / Tiên tiến / Tài năng",
        "Chất lượng cao",
        45,
        45,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Liên kết quốc tế, định hướng Nhật",
        50,
        50,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Kinh doanh và Công nghệ Hà Nội",
    "Ngoài công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Các ngành ngoài Y khoa (thấp nhất 14,6)",
        14.6,
        14.6,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Y - Dược - Sức khỏe",
        "Y khoa/RHM",
        99.84,
        99.84,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Học viện Tài chính",
    "Công lập",
    "Hà Nội",
    [
      [
        "Đại trà / Chuẩn",
        "Chương trình chuẩn",
        22,
        35,
        "y",
        "VnExpress 10/4/2026 ghi 25–35.",
        "B",
        "triệu/năm",
      ],
      [
        "Định hướng nghề nghiệp / Chứng chỉ quốc tế",
        "Định hướng chứng chỉ quốc tế",
        50,
        55,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Liên kết đào tạo (năm cuối thu theo đối tác)",
        75,
        80,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Phú Xuân (Huế)",
    "Ngoài công lập",
    "Huế",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        690,
        900,
        "c",
        "",
        "B",
        "nghìn/tín chỉ",
      ],
    ],
  ],
  [
    "Đại học Y khoa Tokyo Việt Nam",
    "Ngoài công lập",
    "Hà Nội",
    [
      [
        "Y - Dược - Sức khỏe",
        "Y khoa (đóng theo học kỳ; phí nhập học 6,9 triệu – 1 lần; tăng tối đa 10%/năm)",
        75.5,
        75.5,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Y Dược Thái Bình",
    "Công lập",
    "Khác",
    [["Y - Dược - Sức khỏe", "Toàn trường", 46, 65, "y", "", "B", "triệu/năm"]],
  ],
  [
    "Đại học Y Dược Buôn Ma Thuột",
    "Ngoài công lập",
    "Khác",
    [
      [
        "Y - Dược - Sức khỏe",
        "Toàn trường (Y khoa 65)",
        20,
        65,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Y khoa Vinh",
    "Công lập",
    "Khác",
    [
      [
        "Y - Dược - Sức khỏe",
        "Toàn trường",
        29,
        43.5,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Công nghệ Giao thông vận tải",
    "Công lập",
    "Hà Nội",
    [
      [
        "Đại trà / Chuẩn",
        "Chương trình chuẩn",
        20,
        25,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Giao thông vận tải",
    "Công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        24,
        25.6,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Xây dựng Hà Nội",
    "Công lập",
    "Hà Nội",
    [
      [
        "Đại trà / Chuẩn",
        "Chương trình chuẩn (tăng 2,4 triệu so với năm trước)",
        20.9,
        20.9,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Hợp tác ĐH Mississippi (Mỹ)",
        37,
        37,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Học viện Báo chí và Tuyên truyền",
    "Công lập",
    "Hà Nội",
    [
      [
        "Đại trà / Chuẩn",
        "Chương trình chuẩn (558,8 nghìn/tín chỉ; chưa gồm 13 tín chỉ GDTC, GDQP-AN)",
        18.1,
        18.1,
        "y",
        "Giảm so với 2025 (571 nghìn/tín chỉ).",
        "B",
        "triệu/năm",
      ],
      [
        "Chất lượng cao / Tiên tiến / Tài năng",
        "Chương trình đạt kiểm định (1.175,4 nghìn/tín chỉ)",
        38.2,
        38.2,
        "y",
        "Tăng 135,4 nghìn/tín chỉ so với 2025.",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Mở Hà Nội",
    "Công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        23.7,
        25.3,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Học viện Phụ nữ Việt Nam",
    "Công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        20.7,
        22.68,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Học viện Quản lý giáo dục",
    "Công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        17.9,
        20.9,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Y tế công cộng",
    "Công lập",
    "Hà Nội",
    [
      [
        "Y - Dược - Sức khỏe",
        "Toàn trường",
        21.01,
        38.57,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Thủ đô Hà Nội",
    "Công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        19,
        22.2,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Công đoàn",
    "Công lập",
    "Hà Nội",
    [
      ["Đại trà / Chuẩn", "Đại trà", 20.85, 25.85, "y", "", "B", "triệu/năm"],
      [
        "Định hướng nghề nghiệp / Chứng chỉ quốc tế",
        "Định hướng chuyên sâu nghề nghiệp quốc tế",
        32,
        32,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Học viện Chính sách và Phát triển",
    "Công lập",
    "Hà Nội",
    [
      [
        "Đại trà / Chuẩn",
        "Chương trình chuẩn",
        28,
        28,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Chất lượng cao / Tiên tiến / Tài năng",
        "Chất lượng cao",
        35,
        40,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Định hướng nghề nghiệp / Chứng chỉ quốc tế",
        "Định hướng nghề nghiệp quốc tế",
        35,
        35,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Phenikaa",
    "Ngoài công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Các ngành ngoài Y – RHM",
        28,
        28,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Y - Dược - Sức khỏe",
        "Y khoa 120; Răng–Hàm–Mặt 128 (đã trừ giảm 20% năm đầu)",
        120,
        128,
        "y",
        "Niêm yết: Y khoa 150, RHM 160; giảm 20% năm đầu, 10% các năm sau.",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Thăng Long",
    "Ngoài công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        35.1,
        54,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học CMC",
    "Ngoài công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        37.4,
        44.23,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Đại Nam",
    "Ngoài công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Các ngành ngoài Y khoa (3 kỳ/năm)",
        35.7,
        35.7,
        "y",
        "Chưa tính chương trình Y bằng tiếng Anh thu bằng USD.",
        "B",
        "triệu/năm",
      ],
      ["Y - Dược - Sức khỏe", "Y khoa/RHM", 99, 99, "y", "", "B", "triệu/năm"],
    ],
  ],
  [
    "Đại học Thành Đô",
    "Ngoài công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường (800 nghìn – 1,05 triệu/tín chỉ)",
        24,
        52.5,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Đông Đô",
    "Ngoài công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường (583–980 nghìn/tín chỉ)",
        17.49,
        29.4,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Kỹ thuật Y tế Hải Dương",
    "Công lập",
    "Hải Phòng",
    [
      [
        "Y - Dược - Sức khỏe",
        "Toàn trường",
        29.26,
        47.89,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Tài chính – Ngân hàng Hà Nội",
    "Chưa xác minh",
    "Hà Nội",
    [
      [
        "Đại trà / Chuẩn",
        "Chương trình chuẩn",
        26,
        34,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Dạy bằng tiếng Anh",
        40,
        48,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Liên kết",
        38,
        48,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Dược Hà Nội",
    "Công lập",
    "Hà Nội",
    [
      [
        "Y - Dược - Sức khỏe",
        "Hệ đại trà: Dược học 58; Hóa dược 38,5; CNSH & Hóa học 28",
        28,
        58,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Liên kết đào tạo ngành Dược học (giai đoạn học tại Dược HN; giai đoạn ở ĐH Sydney theo quy định SV quốc tế)",
        150,
        150,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Khoa học và Công nghệ Hà Nội (USTH)",
    "Công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường (Kỹ thuật Hàng không: 105; bảo dưỡng kèm chứng chỉ B1/B2: 130)",
        59,
        130,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Thương mại",
    "Công lập",
    "Hà Nội",
    [
      [
        "Đại trà / Chuẩn",
        "Chương trình chuẩn",
        25.75,
        30.69,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Định hướng nghề nghiệp / Chứng chỉ quốc tế",
        "Định hướng chuyên sâu nghề nghiệp quốc tế",
        42.35,
        42.35,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Chất lượng cao / Tiên tiến / Tài năng",
        "Tiên tiến",
        50,
        50,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Song bằng quốc tế (chia 4 năm)",
        65,
        65,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Công nghiệp Hà Nội",
    "Công lập",
    "Hà Nội",
    [
      [
        "Đại trà / Chuẩn",
        "Chương trình chuẩn",
        25,
        31,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Đào tạo bằng tiếng Anh",
        36,
        44,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Học viện Công nghệ Bưu chính Viễn thông",
    "Công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn học viện",
        35.9,
        67.2,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Hà Nội (HANU)",
    "Công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Theo tín chỉ",
        860,
        1750,
        "c",
        "",
        "B",
        "nghìn/tín chỉ",
      ],
    ],
  ],
  [
    "Đại học Công nghệ Đông Á",
    "Ngoài công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        11.5,
        17.5,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Kiểm sát Hà Nội",
    "Công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        17.9,
        24.1,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Học viện Tòa án",
    "Công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn học viện",
        26.85,
        26.85,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Học viện Hành chính và Quản trị công",
    "Công lập",
    "Khác",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Theo tín chỉ",
        546,
        602,
        "c",
        "",
        "B",
        "nghìn/tín chỉ",
      ],
    ],
  ],
  [
    "Học viện Y – Dược học cổ truyền VN",
    "Công lập",
    "Hà Nội",
    [
      [
        "Y - Dược - Sức khỏe",
        "Y khoa 58; Y học cổ truyền 56; Dược học 56",
        56,
        58,
        "y",
        "Y khoa tăng từ ~31 lên 58 triệu/năm so với năm trước.",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Học viện Nông nghiệp Việt Nam",
    "Công lập",
    "Hà Nội",
    [
      ["Đại trà / Chuẩn", "Đại trà", 18.3, 21.56, "y", "", "B", "triệu/năm"],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Dạy bằng tiếng Anh",
        36.6,
        41.58,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Sư phạm Hà Nội 2",
    "Công lập",
    "Hà Nội",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        17.9,
        20.9,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Quản lý và Công nghệ Hải Phòng",
    "Ngoài công lập",
    "Hải Phòng",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Theo tín chỉ",
        618,
        618,
        "c",
        "",
        "B",
        "nghìn/tín chỉ",
      ],
    ],
  ],
  [
    "Đại học Lương Thế Vinh",
    "Ngoài công lập",
    "Khác",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Theo tín chỉ",
        400,
        400,
        "c",
        "",
        "B",
        "nghìn/tín chỉ",
      ],
    ],
  ],
  [
    "Đại học Bách khoa – ĐH Đà Nẵng",
    "Công lập",
    "Đà Nẵng",
    [
      [
        "Đại trà / Chuẩn",
        "Chương trình chuẩn",
        26.75,
        32,
        "y",
        "VnExpress 10/4/2026 ghi 27,7–38.",
        "B",
        "triệu/năm",
      ],
      [
        "Chất lượng cao / Tiên tiến / Tài năng",
        "Kỹ sư CLC Việt–Pháp (PFIEV)",
        28.2,
        28.2,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Chất lượng cao / Tiên tiến / Tài năng",
        "Chương trình tiên tiến",
        37.98,
        37.98,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Kinh tế – ĐH Đà Nẵng",
    "Công lập",
    "Đà Nẵng",
    [
      [
        "Đại trà / Chuẩn",
        "Chương trình chuẩn",
        29.5,
        29.5,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Dạy bán phần tiếng Anh",
        36.5,
        36.5,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Tiếng Anh / Quốc tế / Liên kết / Song bằng",
        "Dạy bằng tiếng Anh",
        43,
        43,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Chất lượng cao / Tiên tiến / Tài năng",
        "Tài năng, dạy bằng tiếng Anh",
        65,
        65,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Ngoại ngữ – ĐH Đà Nẵng",
    "Công lập",
    "Đà Nẵng",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        24.8,
        26.7,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học CNTT & Truyền thông Việt–Hàn – ĐH Đà Nẵng",
    "Công lập",
    "Đà Nẵng",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        17.9,
        20.9,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Sư phạm kỹ thuật – ĐH Đà Nẵng",
    "Công lập",
    "Đà Nẵng",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Sư phạm: 500 nghìn/tín chỉ; Kỹ sư: 567–753 nghìn/tín chỉ",
        500,
        753,
        "c",
        "",
        "B",
        "nghìn/tín chỉ",
      ],
    ],
  ],
  [
    "Đại học Kỹ thuật Y – Dược Đà Nẵng",
    "Công lập",
    "Đà Nẵng",
    [["Y - Dược - Sức khỏe", "Toàn trường", 40, 50, "y", "", "B", "triệu/năm"]],
  ],
  [
    "Phân hiệu ĐH Đà Nẵng tại Kon Tum",
    "Công lập",
    "Khác",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Theo tín chỉ",
        479,
        577,
        "c",
        "",
        "B",
        "nghìn/tín chỉ",
      ],
    ],
  ],
  [
    "Đại học Luật – ĐH Huế",
    "Công lập",
    "Huế",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        18,
        18,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Ngoại ngữ – ĐH Huế",
    "Công lập",
    "Huế",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        17.9,
        26.03,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Sư phạm – ĐH Huế",
    "Công lập",
    "Huế",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        17.9,
        20.9,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Cần Thơ",
    "Công lập",
    "Cần Thơ",
    [
      [
        "Đại trà / Chuẩn",
        "Chương trình chuẩn – khóa 52 (tuyển sinh 2026): học phí cố định toàn khóa. Theo tín chỉ: đại cương chung 695 nghìn; chuyên ngành 807–1.016 nghìn. Toàn khóa: Sư phạm 109,5; Kinh tế–Luật–Ngôn ngữ–KHXH 114,5; Sinh/Hóa 117,9; Toán–Thống kê–KHDL 131; CNTT–Kỹ thuật–Nông nghiệp 150,3; Kiến trúc 165,6; Thú y 166,6",
        109.5,
        166.6,
        "x",
        "Khóa 51 trở về trước vẫn thu theo tín chỉ (695–832 nghìn/tín chỉ).",
        "A",
        "triệu/toàn khóa",
      ],
      [
        "Chất lượng cao / Tiên tiến / Tài năng",
        "Chất lượng cao / tiên tiến – khóa 52 (cố định theo khóa)",
        40,
        44,
        "y",
        "",
        "A",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Y Dược Cần Thơ",
    "Công lập",
    "Cần Thơ",
    [
      [
        "Y - Dược - Sức khỏe",
        "Toàn trường",
        50.1,
        71,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Quy Nhơn (Gia Lai)",
    "Công lập",
    "Khác",
    [
      [
        "Đại trà / Chuẩn",
        "Chương trình đại trà",
        20.75,
        25,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Phan Châu Trinh (Đà Nẵng)",
    "Ngoài công lập",
    "Đà Nẵng",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Các ngành ngoài Y khoa",
        24,
        24,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
      [
        "Y - Dược - Sức khỏe",
        "Y khoa/RHM",
        93.5,
        93.5,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Xây dựng Miền Trung",
    "Công lập",
    "Khác",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        17.9,
        20,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Nghệ An",
    "Công lập",
    "Khác",
    [
      [
        "Đại trà / Chuẩn",
        "Ngành sư phạm hệ đại học",
        17.9,
        17.9,
        "y",
        "Ngành ngoài sư phạm: 325 nghìn/tín chỉ.",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Công nghiệp Vinh",
    "Công lập",
    "Khác",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Theo tín chỉ",
        330,
        380,
        "c",
        "",
        "B",
        "nghìn/tín chỉ",
      ],
    ],
  ],
  [
    "Đại học Khánh Hòa",
    "Công lập",
    "Khác",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        13.86,
        16.896,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Phạm Văn Đồng",
    "Công lập",
    "Khác",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Theo tín chỉ",
        607,
        709,
        "c",
        "",
        "B",
        "nghìn/tín chỉ",
      ],
    ],
  ],
  [
    "Đại học Bạc Liêu",
    "Công lập",
    "Khác",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        15,
        19.8,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Sư phạm kỹ thuật Vĩnh Long",
    "Công lập",
    "Khác",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        11,
        12.8,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Trà Vinh",
    "Công lập",
    "Khác",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        17.7,
        63.8,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Tiền Giang",
    "Công lập",
    "Khác",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Đại trà 18–21,9; tiên tiến 28,9",
        18,
        28.9,
        "y",
        "Số liệu TRÙNG HOÀN TOÀN với ĐH Nông lâm Thái Nguyên trong bảng nguồn → nghi sao chép nhầm, cần xác minh.",
        "C",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Nông Lâm – ĐH Thái Nguyên",
    "Công lập",
    "Thái Nguyên",
    [
      ["Đại trà / Chuẩn", "Hệ đại trà", 18, 21.9, "y", "", "B", "triệu/năm"],
      [
        "Chất lượng cao / Tiên tiến / Tài năng",
        "Chương trình tiên tiến",
        28.9,
        28.9,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  [
    "Đại học Sư phạm – ĐH Thái Nguyên",
    "Công lập",
    "Thái Nguyên",
    [
      [
        "Toàn trường (chưa tách hệ)",
        "Toàn trường",
        17.9,
        17.9,
        "y",
        "",
        "B",
        "triệu/năm",
      ],
    ],
  ],
  ["Đại học Văn hóa Hà Nội", "Công lập", "Hà Nội", [["Toàn trường (chưa tách hệ)", "Toàn trường", 19.1, 25.5, "y", "", "B", "triệu/năm"]]],
  ["Đại học Quốc tế Sài Gòn", "Ngoài công lập", "TP.HCM", [["Đại trà / Chuẩn", "Chương trình đại trà", 49.1, 90.2, "y", "", "B", "triệu/năm"], ["Tiếng Anh / Quốc tế / Liên kết / Song bằng", "Dạy hoàn toàn bằng tiếng Anh", 199.6, 199.6, "y", "", "B", "triệu/năm"]]],
  ["Đại học Giao thông vận tải TP.HCM", "Công lập", "TP.HCM", [["Đại trà / Chuẩn", "Chương trình chuẩn", 515, 515, "c", "", "B", "nghìn/tín chỉ"], ["Chất lượng cao / Tiên tiến / Tài năng", "Chương trình tiên tiến", 1120, 1120, "c", "", "B", "nghìn/tín chỉ"], ["Tiếng Anh / Quốc tế / Liên kết / Song bằng", "Hoàn toàn bằng tiếng Anh", 1500, 1500, "c", "", "B", "nghìn/tín chỉ"]]],
  ["Đại học Mở TP.HCM", "Công lập", "TP.HCM", [["Đại trà / Chuẩn", "Chương trình chuẩn", 26.5, 32, "y", "", "C", "triệu/năm"], ["Chất lượng cao / Tiên tiến / Tài năng", "Chương trình tiên tiến", 50, 50, "y", "", "C", "triệu/năm"]]],
  ["Đại học Điện lực", "Công lập", "Hà Nội", [["Toàn trường (chưa tách hệ)", "Toàn trường", 546, 767, "c", "", "B", "nghìn/tín chỉ"]]],
  ["Đại học Mỏ – Địa chất", "Công lập", "Hà Nội", [["Toàn trường (chưa tách hệ)", "Toàn trường", 454.1, 578.1, "c", "", "B", "nghìn/tín chỉ"]]],
];
/* ===== Kiểm tra cú pháp các ô nhập (v9): báo lỗi ngay dưới ô, chặn gửi khi còn sai ===== */
const SP = (s) => String(s).normalize("NFC").trim().replace(/\s+/g, " ");
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const title = (s) =>
  SP(s)
    .toLowerCase()
    .replace(/(^|\s)(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
/* một "từ" hợp lệ: không quá 12 ký tự, không lặp 3 ký tự giống nhau liền nhau, phải có nguyên âm
   (trừ từ viết tắt viết hoa như CNTT khi acr=1) */
const badWord = (w, acr) =>
  w.length > 12 ||
  /(.)\1\1/i.test(w) ||
  !(/[aeiouy]/.test(nz(w)) || (acr && /^\p{Lu}{2,6}$/u.test(w)));
const normPhone = (v) => {
  const t = v.replace(/[\s.\-]/g, "");
  return /^(\+84|84)\d{9}$/.test(t) ? t.replace(/^(\+84|84)/, "0") : t;
};
const V = {
  name(v, lab) {
    v = SP(v);
    lab = lab || "Họ và tên";
    if (!v) return "Hãy nhập " + lab.toLowerCase() + ".";
    if (!/^\p{L}+(?: \p{L}+)*$/u.test(v))
      return (
        lab +
        " chỉ gồm chữ cái và dấu cách, không có chữ số hay ký tự đặc biệt."
      );
    const w = v.split(" ");
    if (w.length < 2) return "Hãy nhập đầy đủ họ và tên (ít nhất 2 từ).";
    if (v.length > 50 || w.length > 7)
      return lab + " quá dài (tối đa 50 ký tự và 7 từ).";
    if (w.some((x) => badWord(x)))
      return lab + " có từ không hợp lệ, hãy nhập đúng họ tên thật.";
    return "";
  },
  email(v) {
    v = String(v).trim();
    if (!v) return "Hãy nhập email.";
    if (/\s/.test(v)) return "Email không được chứa dấu cách.";
    if (v.length > 254) return "Email quá dài (tối đa 254 ký tự).";
    if (
      !/^[A-Za-z0-9]+(?:[._-][A-Za-z0-9]+)*@[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*(?:\.[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)*\.[A-Za-z]{2,10}$/.test(
        v,
      )
    )
      return "Email không đúng cú pháp (ví dụ: ten.ban@gmail.com).";
    const l = v.split("@")[0];
    if (l.length < 3 || l.length > 64)
      return "Phần trước dấu @ cần từ 3 đến 64 ký tự.";
    return "";
  },
  passNew(v) {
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
  passIn(v) {
    if (!v) return "Hãy nhập mật khẩu.";
    if (v.length < 6 || v.length > 64) return "Mật khẩu có từ 6 đến 64 ký tự.";
    return "";
  },
  /* đăng nhập chỉ kiểm tra độ dài tối thiểu cũ để tài khoản đã tạo trước đó vẫn đăng nhập được */
  pass2(v) {
    return !v
      ? "Hãy nhập lại mật khẩu."
      : v !== $("rPass").value
        ? "Mật khẩu nhập lại chưa khớp."
        : "";
  },
  phone(v) {
    const t = String(v).replace(/[\s.\-]/g, "");
    if (!t) return "Hãy nhập số điện thoại.";
    if (!/^\+?\d+$/.test(t))
      return "Số điện thoại chỉ gồm chữ số (có thể bắt đầu bằng +84).";
    const n = normPhone(t);
    if (!/^0[35789]\d{8}$/.test(n))
      return "Số điện thoại di động Việt Nam gồm 10 số và bắt đầu bằng 03, 05, 07, 08 hoặc 09 (ví dụ: 0912345678).";
    if (/^(\d)\1+$/.test(n.slice(1))) return "Số điện thoại không hợp lệ.";
    return "";
  },
  dob(v) {
    if (!v) return "Hãy chọn ngày sinh hợp lệ.";
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
    if (!m) return "Ngày sinh không đúng định dạng.";
    const y = +m[1];
    const mo = +m[2];
    const d = +m[3];
    const dt = new Date(y, mo - 1, d);
    if (
      dt.getFullYear() !== y ||
      dt.getMonth() !== mo - 1 ||
      dt.getDate() !== d
    )
      return "Ngày sinh không tồn tại.";
    const n = new Date();
    if (dt > n) return "Ngày sinh không được ở tương lai.";
    let a = n.getFullYear() - y;
    if (n < new Date(n.getFullYear(), mo - 1, d)) a--;
    if (a < 15 || a > 60)
      return "Tuổi phải từ 15 đến 60 (hiện là " + a + " tuổi).";
    return "";
  },
  cccd(v) {
    v = String(v).trim();
    if (!v) return "Hãy nhập số CCCD.";
    if (!/^\d{12}$/.test(v))
      return "Số CCCD gồm đúng 12 chữ số, không có chữ hay dấu cách.";
    const pr = +v.slice(0, 3);
    if (pr < 1 || pr > 96)
      return "Ba số đầu của CCCD (mã tỉnh/thành) phải từ 001 đến 096.";
    /* Số CCCD KHÔNG còn bị đối chiếu với ngày sinh hay ảnh đã tải: hai ô độc lập với nhau */
    return "";
  },
  mssv(v) {
    v = String(v).trim();
    if (!v) return ""; /* không bắt buộc */
    if (!/^[A-Za-z0-9]{6,15}$/.test(v))
      return "Mã sinh viên gồm 6–15 chữ cái không dấu hoặc chữ số, không có dấu cách và ký tự đặc biệt.";
    if (!/\d/.test(v) || /^(.)\1+$/.test(v))
      return "Mã sinh viên không hợp lệ (cần có chữ số, không lặp một ký tự).";
    return "";
  },
  text(v, lab, min, max) {
    v = SP(v);
    if (!v) return "Hãy nhập " + lab + ".";
    if (v.length < min || v.length > max)
      return cap(lab) + " cần từ " + min + " đến " + max + " ký tự.";
    if (!/^\p{L}[\p{L}\d \-–,.()&]*$/u.test(v))
      return cap(lab) + " chỉ gồm chữ cái, chữ số và các dấu - , . ( ) &.";
    if (
      v
        .split(/[ \-–,.()&]+/)
        .filter(Boolean)
        .some((x) => !/\d/.test(x) && badWord(x, 1))
    )
      return (
        cap(lab) + " có từ không hợp lệ (từ viết tắt cần viết hoa, ví dụ CNTT)."
      );
    return "";
  },
  school(v) {
    v = SP(v);
    if (!v) return "Hãy nhập tên trường.";
    const q = nz(v);
    if (q.length >= 2) {
      const m = SCH.filter((x) => x.k.includes(q));
      if (SCH.some((x) => x.k === q) || m.length === 1) return "";
      if (m.length > 1)
        return (
          "Có " +
          m.length +
          " trường phù hợp, hãy chọn tên đầy đủ trong danh sách gợi ý."
        );
    }
    return V.text(v, "tên trường", 5, 100);
  },
  int(v, lab, min, max) {
    v = String(v).trim();
    if (v === "") return "Hãy nhập " + lab + " (nhập 0 nếu không có).";
    if (!/^\d{1,12}$/.test(v))
      return (
        cap(lab) +
        " phải là số nguyên không âm, không có chữ, dấu chấm hay dấu phẩy."
      );
    if (+v < min) return cap(lab) + " tối thiểu " + money(min) + ".";
    if (+v > max) return cap(lab) + " tối đa " + money(max) + ".";
    return "";
  },
  amount(v) {
    v = String(v).trim();
    const c = cur.calc;
    if (c && c.max < 1e6)
      return "Nguồn tài chính hiện đủ trang trải chi phí, chưa có nhu cầu vay.";
    if (v === "") return "Hãy nhập số tiền muốn vay.";
    if (!/^\d{1,12}$/.test(v))
      return "Số tiền vay phải là số nguyên, không có chữ, dấu chấm hay dấu phẩy.";
    if (+v < 1e6) return "Số tiền vay tối thiểu 1.000.000 ₫.";
    if (c && +v > c.max)
      return "Số tiền vay vượt hạn mức tối đa " + money(c.max) + ".";
    return "";
  },
  gpa(v) {
    v = String(v).trim();
    if (v === "") return "Hãy nhập GPA (thang 4).";
    if (!/^\d(?:\.\d{1,2})?$/.test(v) || +v > 4)
      return "GPA phải từ 0 đến 4, tối đa 2 chữ số thập phân (ví dụ: 3.25).";
    return "";
  },
  award(v) {
    v = SP(v);
    if (!v) return "";
    if (v.length > 500) return "Phần thành tích tối đa 500 ký tự.";
    if (!/\p{L}{2}/u.test(v) || /(.)\1{4}/u.test(v))
      return "Hãy mô tả thành tích bằng chữ (ví dụ: Giải nhì Olympic Toán cấp tỉnh).";
    return "";
  },
};
const FV = {};
function errEl(id) {
  let e = $(id + "E");
  if (!e) {
    e = document.createElement("small");
    e.id = id + "E";
    e.className = "err";
    e.setAttribute("role", "alert");
    $(id).after(e);
    $(id).setAttribute("aria-describedby", e.id);
  }
  return e;
}
function chk(id) {
  const f = FV[id];
  if (!f) return true;
  const el = $(id);
  const m = f(el.value);
  errEl(id).textContent = m;
  el.classList.toggle("bad", !!m);
  el.classList.toggle("good", !m && el.value !== "");
  el.setAttribute("aria-invalid", m ? "true" : "false");
  return !m;
}
/* o.clean: lọc ký tự ngay khi gõ; o.fmt: chuẩn hóa khi rời ô; o.dep: ô khác cần kiểm tra lại khi ô
   này đổi */
function bindV(id, fn, o) {
  o = o || {};
  FV[id] = fn;
  const el = $(id);
  const on = (x) => x.dataset.seen || x.classList.contains("bad");
  el.addEventListener("input", () => {
    if (o.clean) {
      const c = o.clean(el.value);
      if (c !== el.value) el.value = c;
    }
    if (on(el)) chk(id);
    (o.dep || []).forEach((d) => {
      if (on($(d))) chk(d);
    });
  });
  el.addEventListener("blur", () => {
    el.dataset.seen = "1";
    if (o.fmt && el.value) {
      const n = o.fmt(el.value);
      if (n !== el.value) el.value = n;
    }
    chk(id);
    (o.dep || []).forEach((d) => {
      if (on($(d))) chk(d);
    });
  });
}
function vAll(ids) {
  let first = null;
  ids.forEach((id) => {
    const el = $(id);
    if (el.closest("[hidden]")) return;
    el.dataset.seen = "1";
    if (!chk(id) && !first) first = id;
  });
  if (first) $(first).focus();
  return !first;
}
function clearV(f) {
  Q("#" + f + " input,#" + f + " textarea").forEach((el) => {
    el.classList.remove("bad", "good");
    el.removeAttribute("aria-invalid");
    delete el.dataset.seen;
    const e = $(el.id + "E");
    if (e) e.textContent = "";
  });
}
["applyForm"].forEach((f) => $(f).addEventListener("reset", () => clearV(f)));
const lower = (v) => v.trim().toLowerCase();
/* ===== Đăng ký vay vốn ===== */
/* s = nội dung lưu vào hồ sơ; d = nội dung hiển thị; h = tiêu đề nhóm "hộ gia đình"; sub = mục
   a/b/c (chỉ chọn một) */
const G = [
  {
    s: "Học sinh, sinh viên mồ côi cả cha lẫn mẹ hoặc chỉ mồ côi cha hoặc mẹ nhưng người còn lại không có khả năng lao động",
    d: "1. Học sinh, sinh viên mồ côi cả cha lẫn mẹ hoặc chỉ mồ côi cha hoặc mẹ nhưng người còn lại không có khả năng lao động.",
  },
  {
    s: "Học sinh, sinh viên là thành viên của hộ nghèo theo chuẩn quy định của pháp luật",
    d: "a) Hộ nghèo theo chuẩn quy định của pháp luật.",
    h: "2. Học sinh, sinh viên là thành viên của hộ gia đình thuộc một trong các đối tượng:",
    sub: 1,
  },
  {
    s: "Học sinh, sinh viên là thành viên của hộ cận nghèo theo chuẩn quy định của pháp luật",
    d: "b) Hộ cận nghèo theo chuẩn quy định của pháp luật.",
    sub: 1,
  },
  {
    s: "Học sinh, sinh viên là thành viên của hộ có mức sống trung bình theo chuẩn quy định của pháp luật",
    d: "c) Hộ có mức sống trung bình theo chuẩn quy định của pháp luật.",
    sub: 1,
    end: 1,
  },
  {
    s: "Học sinh, sinh viên mà gia đình gặp khó khăn về tài chính do tai nạn, bệnh tật, thiên tai, hỏa hoạn, dịch bệnh trong thời gian theo học, có xác nhận của Ủy ban nhân dân xã, phường, thị trấn nơi cư trú",
    d: "3. Học sinh, sinh viên mà gia đình gặp khó khăn về tài chính do tai nạn, bệnh tật, thiên tai, hỏa hoạn, dịch bệnh trong thời gian theo học có xác nhận của Ủy ban nhân dân xã, phường, thị trấn nơi cư trú.",
  },
  {
    s: "Tôi không thuộc các đối tượng trên",
    d: "Tôi không thuộc các đối tượng trên",
  },
];
const NONE = G.length - 1;
$("groups").innerHTML = G.map(
  (g, i) =>
    (g.h ? `<div class="grp-title">${g.h}</div><div class="grp-sub">` : "") +
    `<label class="check${g.sub ? " sub" : ""}"><input type="checkbox" class="grp" data-i="${i}"><span>${g.d}</span></label>` +
    (g.end ? "</div>" : ""),
).join("");
const eligible = () =>
  Q(".grp").some((c) => c.checked && +c.dataset.i !== NONE);
const none = () => $("groups").querySelector('[data-i="' + NONE + '"]').checked;
Q(".grp").forEach(
  (c) =>
    (c.onchange = () => {
      const n = +c.dataset.i === NONE;
      if (c.checked)
        Q(".grp").forEach((o) => {
          if (
            o !== c &&
            (n ||
              +o.dataset.i === NONE ||
              (G[+c.dataset.i].sub && G[+o.dataset.i].sub))
          )
            o.checked = false;
        });
      $("proofBox").hidden = !eligible();
      $("meritBox").hidden = !none();
    }),
);
$("fTerms").onchange = () => {
  $("termsBox").hidden = !$("fTerms").checked;
  if ($("fTerms").checked)
    setTimeout(
      () =>
        $("termsBox").scrollIntoView({ behavior: "smooth", block: "nearest" }),
      60,
    );
};
/* =====================================================================
   TRANG ĐĂNG KÝ HỒ SƠ (bản riêng) – phần mã mới
   ===================================================================== */
let PEND = 0;
let cur = { school: null, calc: null };
let touched = false;
let lastS = null;
let draft = null;
let DID = null;
let rt;
const refresh = () => {
  clearTimeout(rt);
  rt = setTimeout(() => {
    sigCheck();
    refreshSign();
  }, 200);
};
const fd = (d) => (d ? d.split("-").reverse().join("/") : "");
function sync() {
  const n = load();
  S.users = n.users || S.users;
  S.apps = fixApps(n.apps);
  S.notes = n.notes || S.notes;
}
function note(t, u) {
  sync();
  S.notes.unshift({
    t,
    u: u || (S.user && S.user.email) || "",
    d: new Date().toLocaleString("vi-VN"),
    r: 0,
  });
  S.notes = S.notes.slice(0, 60);
  save();
}
function plan(P, m, months) {
  const y = m === "year";
  const n = y ? Math.max(1, Math.ceil(months / 12)) : months;
  const r = y ? 0.0624 : 52e-4;
  const per = (P * r) / (1 - Math.pow(1 + r, -n));
  return { n, per, step: y ? 365 : 30 };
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
/* ----- Thư viện tạo PDF (nạp từ CDN lần đầu cần tạo/kiểm tra PDF) ----- */
const ld = (u) =>
  new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = u;
    s.onload = ok;
    s.onerror = () => {
      s.remove();
      no();
    };
    document.head.appendChild(s);
  });
/* ----- Kiểm tra file tải lên: đuôi file + dung lượng + NỘI DUNG thật (chữ ký đầu file) ----- */
const EXT = /\.(jpe?g|png|webp)$/i;
const MB = 10 * 1048576;
const MAXF = 5;
const kind = async (f) => {
  const b = new Uint8Array(await f.slice(0, 12).arrayBuffer());
  const s = String.fromCharCode(...b);
  return b[0] === 255 && b[1] === 216 && b[2] === 255
    ? "jpg"
    : b[0] === 137 && s.slice(1, 4) === "PNG"
      ? "png"
      : s.slice(0, 4) === "RIFF" && s.slice(8, 12) === "WEBP"
        ? "webp"
        : s.slice(0, 5) === "%PDF-"
          ? "pdf"
          : "";
};
const dim = (f) =>
  new Promise((ok, no) => {
    const u = URL.createObjectURL(f);
    const im = new Image();
    im.onload = () => {
      URL.revokeObjectURL(u);
      ok([im.naturalWidth, im.naturalHeight]);
    };
    im.onerror = () => {
      URL.revokeObjectURL(u);
      no();
    };
    im.src = u;
  });
function setSt(id, m, bad) {
  const st = $(id.replace("File", "Status"));
  st.textContent = m;
  st.classList.toggle("bad", !!bad);
  $(id).closest(".upload-box").classList.toggle("bad", !!bad);
}
const IMG = {};
const SL = [
  ["idFile", "CCCD mặt trước"],
  ["idBackFile", "CCCD mặt sau"],
  ["cardFile", "thẻ sinh viên"],
  ["photoFile", "ảnh 3×4", 0.75],
];
SL.forEach(
  ([id, n, ra]) =>
    ($(id).onchange = async (e) => {
      const inp = e.target;
      const f = inp.files[0];
      const pv = id.replace("File", "Prev");
      IMG[id] = null;
      showPrev(null, pv);
      ocrClear(id);
      if (!f) {
        setSt(id, "");
        refresh();
        return;
      }
      const rej = (m) => {
        inp.value = "";
        setSt(id, "✗ " + m, 1);
        refresh();
      };
      if (!EXT.test(f.name))
        return rej(
          "Sai định dạng: “" +
            f.name +
            "”. Ô này chỉ nhận ảnh JPG, JPEG, PNG hoặc WEBP.",
        );
      const k = await kind(f);
      if (!k || k === "pdf")
        return rej(
          "“" +
            f.name +
            "” không phải ảnh JPG/PNG/WEBP thật (nội dung file không đúng định dạng).",
        );
      if (
        (k === "jpg" && !/\.jpe?g$/i.test(f.name)) ||
        (k === "png" && !/\.png$/i.test(f.name)) ||
        (k === "webp" && !/\.webp$/i.test(f.name))
      )
        return rej(
          "Đuôi file không khớp nội dung ảnh (" +
            k.toUpperCase() +
            "). Hãy chọn đúng file ảnh gốc.",
        );
      if (f.size > MB) return rej("Ảnh lớn hơn 10 MB.");
      let d;
      try {
        d = await dim(f);
      } catch (x) {
        return rej("Không đọc được ảnh, file có thể bị hỏng.");
      }
      if (Math.min(...d) < (ra ? 200 : 300))
        return rej(
          "Ảnh quá nhỏ (" + d.join("×") + " px), hãy dùng ảnh rõ nét hơn.",
        );
      if (ra && (d[0] / d[1] < 0.6 || d[0] / d[1] > 0.9))
        return rej(
          "Ảnh 3×4 phải là ảnh dọc, tỉ lệ khoảng 3:4 (ảnh hiện tại " +
            d.join("×") +
            " px).",
        );
      IMG[id] = { f, k, d };
      showPrev(f, pv);
      setSt(
        id,
        "✓ Đã tải " + n + " (" + k.toUpperCase() + ", " + d.join("×") + " px).",
      );
      refresh();
      ocrRun(id);
    }),
);
function showPrev(file, id) {
  const im = $(id);
  if (im._u) {
    URL.revokeObjectURL(im._u);
    im._u = null;
  }
  if (!file) {
    im.hidden = true;
    im.removeAttribute("src");
    return;
  }
  im._u = URL.createObjectURL(file);
  im.src = im._u;
  im.hidden = false;
}
const PRF = { proofFile: [], hardFile: [] };
const prfMsg = (k) =>
  PRF[k].length ? "✓ Đã nhận " + PRF[k].length + "/" + MAXF + " file PDF." : "";
function drawPrf(k) {
  $(k.replace("File", "Prev")).innerHTML = PRF[k]
    .map(
      (x, i) =>
        `<div class="pf">📄 <b>${esc(x.f.name)}</b><small>${(x.f.size / 1048576).toFixed(2)} MB</small><button type="button" data-rm="${k}:${i}" aria-label="Bỏ file ${esc(x.f.name)}">✕</button></div>`,
    )
    .join("");
}
["proofFile", "hardFile"].forEach(
  (k) =>
    ($(k).onchange = async (e) => {
      const inp = e.target;
      const fs = [...inp.files];
      const bad = [];
      inp.value = "";
      if (!fs.length) return;
      PEND++;
      for (const f of fs) {
        let m = "";
        if (!/\.pdf$/i.test(f.name))
          m =
            "Sai định dạng: “" +
            f.name +
            "”. Minh chứng chỉ nhận file PDF (.pdf).";
        else if (f.size > MB) m = "“" + f.name + "” lớn hơn 10 MB.";
        else if (PRF[k].length >= MAXF)
          m = "Chỉ nhận tối đa " + MAXF + " file PDF.";
        else if (PRF[k].some((x) => x.f.name === f.name && x.f.size === f.size))
          m = "“" + f.name + "” đã được chọn.";
        else if ((await kind(f)) !== "pdf")
          m = "“" + f.name + "” không phải file PDF thật.";
        else
          try {
            const s = new TextDecoder("latin1").decode(
              new Uint8Array(await f.arrayBuffer()),
            );
            if (!/^\s*%PDF-/.test(s.slice(0, 1024)) || /\/Encrypt\b/.test(s))
              throw 0;
            PRF[k].push({ f });
          } catch (x) {
            m =
              "“" +
              f.name +
              "” bị hỏng hoặc có mật khẩu, hãy bỏ mật khẩu rồi tải lại.";
          }
        if (m) bad.push(m);
      }
      PEND--;
      drawPrf(k);
      setSt(k, bad.length ? "✗ " + bad.join(" ") : prfMsg(k), !!bad.length);
      refresh();
    }),
);
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-rm]");
  if (!b) return;
  const [k, i] = b.dataset.rm.split(":");
  PRF[k].splice(+i, 1);
  drawPrf(k);
  setSt(k, prfMsg(k));
  refresh();
});
/* ----- Tra cứu học phí & hạn mức vay (dữ liệu từ file Excel; không còn mục nguồn tài chính) -----
 */
/* Khóa so khớp: hiểu cả tên viết tắt (ĐHQGHN, KHXH&NV…) đã lưu từ trước */
const schoolKey = (s) =>
  nz(String(s).replace(/KHXH\s*&\s*NV/g, "Khoa học Xã hội và Nhân văn").replace(/KH liên ngành\s*&/g, "Khoa học liên ngành và").replace(/&/g, " và "))
    .replace(/\bvn\b/g, "viet nam")
    .replace(/\bdhqghn\b/g, "dai hoc quoc gia ha noi")
    .replace(/\bdhqg\b/g, "dai hoc quoc gia")
    .replace(/\bdh\b/g, "dai hoc")
    .replace(/\b(thanh pho ho chi minh|tp ho chi minh|tphcm)\b/g, "tp hcm");
const noTr = (k) => k.replace(/^truong /, "");
const noPar = (s) => noTr(schoolKey(String(s).replace(/\(.*?\)/g, "")));
const sk = SCH.map((s) => schoolKey(s[0]));
function findS(v) {
  const q = schoolKey(v);
  if (q.length < 2) return { s: null, all: [] };
  let all = SCH.filter((s, i) => sk[i].includes(q));
  if (!all.length) all = SCH.filter((s, i) => noTr(sk[i]).includes(noTr(q)));
  if (!all.length) all = SCH.filter((s) => noPar(s[0]) === noPar(v));
  const exact =
    SCH.find((s, i) => sk[i] === q) || all.find((s) => noTr(schoolKey(s[0])) === noTr(q)) ||
    all.find((s) => noTr(schoolKey(s[0].replace(/\s*\(\p{L}+\)$/u, ""))) === noTr(q));
  return { s: exact || (all.length === 1 ? all[0] : null), all };
}
/* Bấm vào ô là hiện toàn bộ trường (không cần xóa tên cũ); gõ để lọc, không cần dấu */
const sInput = $("fSchool");
const sMenu = $("schoolMenu");
function showSchools(q) {
  const k = noTr(schoolKey(q));
  sMenu.innerHTML = SCH.filter((s) => schoolKey(s[0]).includes(k))
    .map((s) => `<button type="button" role="option">${esc(s[0])}</button>`)
    .join("");
  sMenu.hidden = !sMenu.innerHTML;
}
function pickSchool(name) {
  sInput.value = name;
  delete sInput.dataset.ocr;
  sInput.classList.remove("auto");
  sInput.dispatchEvent(new Event("input", { bubbles: true }));
  sMenu.hidden = true;
  sInput.blur();
}
const openAll = () => {
  showSchools("");
  sInput.select();
};
sInput.addEventListener("focus", openAll);
sInput.addEventListener("click", openAll);
sInput.addEventListener("input", (e) => e.isTrusted && showSchools(sInput.value));
sInput.addEventListener("blur", () => (sMenu.hidden = true));
sInput.addEventListener("keydown", (e) => {
  if (e.key === "Escape") sMenu.hidden = true;
  if (e.key !== "Enter") return;
  e.preventDefault();
  if (!sMenu.hidden && sMenu.firstChild) pickSchool(sMenu.firstChild.textContent);
});
sMenu.addEventListener("mousedown", (e) => e.preventDefault());
sMenu.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (b) pickSchool(b.textContent);
});
V.school = (v) => {
  v = SP(v);
  if (!v) return "Hãy nhập tên trường.";
  const { s, all } = findS(v);
  if (s) return "";
  if (all.length > 1)
    return (
      "Có " +
      all.length +
      " trường phù hợp, hãy chọn tên đầy đủ trong danh sách gợi ý."
    );
  return V.text(v, "tên trường", 5, 100);
};
/* Ngày sinh hiển thị dd/mm/yyyy; khi kiểm tra và lưu hồ sơ vẫn dùng yyyy-mm-dd */
const isoToDmy = (v) => String(v || "").replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$3/$2/$1");
const dmyToIso = (v) => {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(String(v).trim());
  if (!m) return "";
  let y = +m[3];
  if (m[3].length === 2) y += 2000 + y > new Date().getFullYear() ? 1900 : 2000;
  return y + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0");
};
/* tự chèn dấu "/" khi gõ liền các chữ số */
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
V.dobText = (v) => {
  if (!v.trim()) return "Hãy nhập ngày sinh.";
  const iso = dmyToIso(v);
  return iso ? V.dob(iso) : "Nhập ngày sinh theo dạng dd/mm/yyyy (ví dụ: 05/09/2004).";
};
V.addr = (v) => {
  v = SP(v);
  return !v
    ? "Hãy nhập địa chỉ cư trú."
    : v.length < 10 || v.length > 150
      ? "Địa chỉ cần từ 10 đến 150 ký tự."
      : !/^[\p{L}\d][\p{L}\d \-–,.;/()]*$/u.test(v) || v.split(" ").length < 3
        ? "Địa chỉ chỉ gồm chữ, số và các dấu - , . ; / ( ), ghi rõ thôn/xã (phường)/huyện (quận)/tỉnh."
        : "";
};
const realDate = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(y, m - 1, d);
  return t.getMonth() === m - 1 && t.getDate() === d;
};
V.issued = (v) => {
  v = v.trim();
  if (!v) return "Hãy nhập ngày cấp CCCD.";
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : dmyToIso(v);
  if (!iso || !realDate(iso))
    return "Nhập ngày cấp theo dạng dd/mm/yyyy (ví dụ: 15/03/2021).";
  const d = new Date(iso);
  if (d > new Date()) return "Ngày cấp không được ở tương lai.";
  if (d < new Date("2016-01-01")) return "Ngày cấp CCCD phải từ 01/01/2016.";
  const b = dmyToIso($("fDob").value);
  if (b && realDate(b)) {
    const m = new Date(b);
    m.setFullYear(m.getFullYear() + 14);
    if (d < m) return "Ngày cấp phải sau sinh nhật 14 tuổi.";
  }
  return "";
};
V.issuer = (v) => V.text(v, "nơi cấp", 3, 80);
/* Mức vay tối đa/tháng/HSSV: 4 triệu đến hết 31/12/2026; từ 01/01/2027 là 8 triệu (QĐ 50/2026/QĐ-TTg) */
const CAP_M = Date.now() >= new Date(2027, 0, 1) ? 8e6 : 4e6;
const rg = (p, t) => (t === 0 ? p[2] : t === 2 ? p[3] : (p[2] + p[3]) / 2);
function lookup() {
  const v = $("fSchool").value.trim();
  const { s, all } = findS(v);
  cur.school = s;
  if (s !== lastS) {
    lastS = s;
    $("tTier").value = "0";
    const opt = (p2, i) => {
      const d = p2[1] === "Toàn trường" ? p2[0] : p2[1];
      return `<option value="${i}">${esc(d.length > 62 ? d.slice(0, 60) + "…" : d)} · ${p2[4] === "x" ? "chưa quy đổi" : fm(p2[2]) + (p2[3] !== p2[2] ? "–" + fm(p2[3]) : "") + (p2[4] === "c" ? " nghìn/tín chỉ" : " triệu/năm")}</option>`;
    };
    $("tProg").innerHTML = s
      ? [...new Set(s[3].map((x) => x[0]))]
          .map((g) => `<optgroup label="${esc(g)}">${s[3].map((x, i) => (x[0] === g ? opt(x, i) : "")).join("")}</optgroup>`)
          .join("")
      : "";
    if (s) $("tProg").value = String(Math.max(0, s[3].findIndex((x) => /Chuẩn/.test(x[0]))));
  }
  const p = s && s[3][+$("tProg").value || 0];
  const noData = !s && v.length >= 2 && !all.length;
  const man = noData || (p && p[4] === "x");
  const cr = p && p[4] === "c";
  $("progBox").hidden = !s;
  $("tierBox").hidden = !p || p[2] === p[3] || p[4] === "x";
  $("credBox").hidden = !cr;
  $("manualBox").hidden = !man;
  const CF = {
    A: "nguồn chính thức của trường",
    B: "tổng hợp từ báo chí/đề án tuyển sinh",
    C: "cần xác minh trên website của trường",
  };
  $("schoolNote").textContent = p
    ? `${s[1]} · ${s[2]} · ${p[0]}. ${p[1]}. ${p[5] ? p[5] + " " : ""}${p[4] === "x" ? "Mức này (" + p[7] + ") chưa quy đổi được sang năm, hãy nhập học phí 1 năm. " : ""}${cr ? "Trường thu theo tín chỉ: học phí năm = đơn giá × số tín chỉ/năm. " : ""}Độ tin cậy: ${CF[p[6]]}. Số liệu dự kiến, hãy đối chiếu thông báo của trường.`
    : all.length > 1
      ? `Có ${all.length} trường phù hợp. Hãy chọn tên đầy đủ trong danh sách gợi ý.`
      : noData
        ? "Trường chưa có trong dữ liệu. Hãy nhập học phí 1 năm theo thông báo của trường."
        : "";
  const num2 = (id) => {
    const x = +$(id).value;
    return isFinite(x) && x > 0 ? Math.round(x) : 0;
  };
  const t = +$("tTier").value;
  const Y = +$("tYears").value;
  const T = Math.round(
    man
      ? num2("tManual")
      : cr
        ? rg(p, t) * 1e3 * Math.min(60, Math.max(10, num2("tCred") || 30))
        : p
          ? rg(p, t) * 1e6
          : 0,
  );
  if (!T) {
    cur.calc = null;
    $("rTitle").textContent = "Chưa tra cứu học phí";
    $("rPill").textContent = "Chưa có dữ liệu";
    [
      "rTuition",
      "rTotal",
      "rSource",
      "rNeed",
      "rMax",
      "rScn0",
      "rScn1",
      "rScn2",
    ].forEach((i) => ($(i).textContent = "—"));
    $("rBar").style.width = "0";
    $("rMaxNote").textContent = "Nhập tên trường để xem hạn mức vay tối đa.";
    $("amtHint").textContent = "";
    refresh();
    return;
  }
  const total = T * Y;
  const cap2 = CAP_M * 12 * Y;
  const max = Math.min(total, cap2);
  const gap = total - max;
  cur.calc = { T, Y, need: total, cap: cap2, max, gap, total };
  $("rTitle").textContent = s ? s[0] : v;
  $("rPill").textContent = s && !man ? "Có trong dữ liệu" : "Nhập tay";
  $("rTuition").textContent = money(T);
  $("rTotal").textContent = money(total);
  $("rSource").textContent = money(cap2);
  $("rNeed").textContent = money(total);
  $("rMax").textContent = money(max);
  $("rBar").style.width = Math.min(100, (max / total) * 100) + "%";
  $("rMaxNote").textContent =
    gap > 0
      ? "Tổng học phí vượt mức trần " + money(CAP_M) + "/tháng nên hạn mức giữ ở mức trần " +
        money(cap2) +
        ". Phần còn thiếu " +
        money(gap) +
        " bạn cần tự trang trải."
      : "Hạn mức bằng tổng học phí dự kiến trong " + Y + " năm còn lại.";
  /* Thận trọng = 60% nhu cầu; Cân bằng = mức vay tối đa; Nhu cầu tối đa = toàn bộ nhu cầu (có thể vượt hạn mức) */
  [Math.max(Math.min(Math.round(total * 0.6), max), Math.min(1e6, max)), max, total].forEach((x, i) => {
    $("rScn" + i).textContent = money(x);
    $("rScn" + i).dataset.v = x;
  });
  syncAmount(max);
  refresh();
}
function syncAmount(max) {
  const fa = $("fAmount");
  const h = $("amtHint");
  const top = Math.floor(max / 1e5) * 1e5;
  h.textContent = "";
  if (max < 1e6) {
    fa.value = "";
    h.textContent =
      "Học phí quá thấp để tạo khoản vay (tối thiểu 1.000.000 ₫).";
  } else if (!touched) fa.value = top;
  else if (+fa.value > max) {
    fa.value = top;
    h.textContent =
      "Số tiền vay đã được hạ xuống " +
      money(top) +
      " vì hạn mức mới là " +
      money(max) +
      ".";
  }
  if (fa.classList.contains("bad")) chk("fAmount");
}
["fSchool", "tProg", "tTier", "tYears", "tCred", "tManual"].forEach((i) => {
  $(i).oninput = lookup;
  $(i).onchange = lookup;
});
$("fAmount").oninput = () => {
  touched = true;
  $("amtHint").textContent = "";
  refresh();
};
Q(".scn").forEach(
  (b) =>
    (b.onclick = () => {
      const v0 = +$(b.dataset.t).dataset.v;
      if (!v0 || !cur.calc) return;
      const v = Math.min(v0, cur.calc.max);
      $("fAmount").value = v;
      $("amtHint").textContent =
        v < v0 ? "Nhu cầu vượt hạn mức nên chỉ điền mức tối đa " + money(v) + "." : "";
      touched = true;
      Q(".scn").forEach((x) => x.classList.toggle("on", x === b));
      refresh();
    }),
);
[
  ["fName", (v) => V.name(v), { fmt: title }],
  [
    "fDob",
    V.dobText,
    {
      clean: (v) => ($("fDob").selectionStart === v.length ? dmyMask(v) : v.replace(/[^\d/]/g, "")),
      fmt: (v) => (dmyToIso(v) ? isoToDmy(dmyToIso(v)) : v),
    },
  ],
  ["fId", V.cccd, { clean: (v) => v.replace(/\D/g, "").slice(0, 12) }],
  [
    "fIssued",
    V.issued,
    {
      dep: ["fDob"],
      clean: (v) => ($("fIssued").selectionStart === v.length ? dmyMask(v) : v.replace(/[^\d/]/g, "")),
      fmt: (v) => (dmyToIso(v) ? isoToDmy(dmyToIso(v)) : v),
    },
  ],
  ["fIssuer", V.issuer, { fmt: SP }],
  ["fAddr", V.addr, { fmt: SP }],
  [
    "fPhone",
    V.phone,
    {
      clean: (v) => v.replace(/[^\d+\s.\-]/g, "").slice(0, 15),
      fmt: normPhone,
    },
  ],
  ["fEmail", V.email, { fmt: lower }],
  ["fMssv", V.mssv, { fmt: (v) => v.trim().toUpperCase() }],
  ["fMajor", (v) => V.text(v, "ngành học", 2, 80), { fmt: SP }],
  ["fSchool", V.school, { fmt: SP }],
  ["tManual", (v) => V.int(v, "học phí 1 năm", 1e6, 5e8)],
  ["tCred", (v) => V.int(v || "30", "số tín chỉ/năm", 10, 60)],
  ["fAmount", V.amount],
  ["fGpa", V.gpa],
  ["fAward", V.award, { fmt: SP }],
].forEach((a) => bindV(a[0], a[1], a[2]));
(() => {
  const m = money(CAP_M);
  const note =
    CAP_M < 8e6
      ? " Từ 01/01/2027 mức trần tăng lên 8.000.000 ₫/tháng (Quyết định 50/2026/QĐ-TTg)."
      : " Theo Quyết định 50/2026/QĐ-TTg (hiệu lực từ 01/01/2027).";
  $("capFormula").textContent = m + " × 12 tháng × số năm";
  $("capNote").textContent = "Hạn mức = số nhỏ hơn giữa tổng học phí và " + m + " × 12 tháng × số năm còn lại." + note + " Hạn mức cuối cùng do ngân hàng quyết định.";
  $("capTerm").textContent = m.replace(" ₫", "") + " đồng/tháng/sinh viên" + (CAP_M < 8e6 ? " (tăng lên 8.000.000 đồng/tháng từ 01/01/2027)" : "");
})();
lookup();
/* ----- Chữ ký điện tử: chỉ nhận chữ ký vẽ bằng tay, hiện ra khi hồ sơ đã đủ thông tin ----- */
const IDS = [
  "fName",
  "fDob",
  "fId",
  "fIssued",
  "fIssuer",
  "fAddr",
  "fPhone",
  "fEmail",
  "fMssv",
  "fMajor",
  "fSchool",
  "tManual",
  "tCred",
  "fAmount",
  "fGpa",
  "fAward",
];
function complete() {
  if (PEND || !cur.calc || cur.calc.max < 1e6) return false;
  if (!IDS.every((id) => $(id).closest("[hidden]") || !FV[id]($(id).value)))
    return false;
  return (
    SL.every(([id]) => id === "cardFile" || IMG[id]) &&
    (eligible() || none()) &&
    (eligible() ? PRF.proofFile : PRF.hardFile).length > 0 &&
    $("fTerms").checked
  );
}
const SG = { st: [], cur: null, len: 0, has: false, shown: false };
const cv = $("sigPad");
const cx = cv.getContext("2d");
const ink = (c) => {
  c.lineCap = c.lineJoin = "round";
  c.lineWidth = 2.6;
  c.strokeStyle = "#0a2a66";
};
cv.width = 1200;
cv.height = 400;
cx.scale(2, 2);
ink(cx);
const pt = (e) => {
  const r = cv.getBoundingClientRect();
  return [
    ((e.clientX - r.left) * 600) / r.width,
    ((e.clientY - r.top) * 200) / r.height,
  ];
};
function sigState() {
  const P = SG.st.flat();
  let ok = false;
  if (P.length > 10) {
    const xs = P.map((p) => p[0]);
    const ys = P.map((p) => p[1]);
    ok =
      Math.max(...xs) - Math.min(...xs) >= 70 &&
      Math.max(...ys) - Math.min(...ys) >= 18 &&
      SG.len >= 150;
  }
  SG.has = ok;
  $("sigMsg").className = ok ? "ok" : "no";
  $("sigMsg").textContent = ok
    ? "✓ Đã nhận chữ ký điện tử"
    : P.length
      ? "Chữ ký quá ngắn hoặc quá nhỏ, hãy ký đầy đủ hơn."
      : "Chưa có chữ ký";
}
cv.onpointerdown = (e) => {
  e.preventDefault();
  if (document.activeElement && document.activeElement.blur)
    document.activeElement.blur();
  cv.setPointerCapture(e.pointerId);
  const p = pt(e);
  SG.cur = [p];
  SG.st.push(SG.cur);
  cx.beginPath();
  cx.moveTo(p[0], p[1]);
  cx.lineTo(p[0] + 0.1, p[1] + 0.1);
  cx.stroke();
};
cv.onpointermove = (e) => {
  if (!SG.cur) return;
  const p = pt(e);
  const q = SG.cur[SG.cur.length - 1];
  cx.beginPath();
  cx.moveTo(q[0], q[1]);
  cx.lineTo(p[0], p[1]);
  cx.stroke();
  SG.len += Math.hypot(p[0] - q[0], p[1] - q[1]);
  SG.cur.push(p);
};
cv.onpointerup = cv.onpointercancel = () => {
  SG.cur = null;
  sigState();
  SG.fp = fp();
};
const fp = () =>
  JSON.stringify([
    IDS.map((id) => $(id).value),
    $("fMode").value,
    $("tProg").value,
    $("tTier").value,
    $("tYears").value,
    Q(".grp").map((c) => c.checked),
    SL.map(([id]) => IMG[id] && IMG[id].f.name + IMG[id].f.size),
    PRF.proofFile.map((x) => x.f.name + x.f.size),
    PRF.hardFile.map((x) => x.f.name + x.f.size),
  ]);
function sigCheck() {
  if (SG.has && fp() !== SG.fp) {
    clearSig();
    toast("Bạn đã thay đổi thông tin nên cần ký lại.");
  }
}
function clearSig() {
  cx.clearRect(0, 0, 600, 200);
  SG.st = [];
  SG.cur = null;
  SG.len = 0;
  sigState();
}
$("sigClear").onclick = () => clearSig();
function sigPng() {
  const P = SG.st.flat();
  const xs = P.map((p) => p[0]);
  const ys = P.map((p) => p[1]);
  const x0 = Math.min(...xs) - 6;
  const y0 = Math.min(...ys) - 6;
  const w = Math.max(...xs) - x0 + 6;
  const h = Math.max(...ys) - y0 + 6;
  const c = document.createElement("canvas");
  c.width = w * 2;
  c.height = h * 2;
  const x = c.getContext("2d");
  x.scale(2, 2);
  x.translate(-x0, -y0);
  ink(x);
  SG.st.forEach((s) => {
    x.beginPath();
    x.moveTo(s[0][0], s[0][1]);
    s.forEach((p) => x.lineTo(p[0], p[1]));
    x.lineTo(s[s.length - 1][0] + 0.1, s[s.length - 1][1]);
    x.stroke();
  });
  return c.toDataURL("image/png");
}
function refreshSign() {
  const ok = complete();
  $("signBox").hidden = !ok;
  $("signHint").hidden = ok;
  if (ok && !SG.shown) {
    SG.shown = true;
    toast("Hồ sơ đã đủ thông tin. Hãy ký tên điện tử bằng tay.");
    $("signBox").scrollIntoView({ behavior: "smooth", block: "center" });
  }
  if (!ok) SG.shown = false;
}
const dirty = (e) => {
  if (!e.target.closest("#signBox")) refresh();
};
$("applyForm").addEventListener("input", dirty);
$("applyForm").addEventListener("change", dirty);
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
/* ----- Tạo file PDF thống nhất: Giấy đề nghị (Mẫu 01/TD) + phiếu thông tin + giấy tờ + minh chứng
   PDF ----- */
const jpg = (f, mx, q, ra) =>
  new Promise((ok, no) => {
    const u = URL.createObjectURL(f);
    const im = new Image();
    im.onload = () => {
      let sx = 0;
      let sy = 0;
      let sw = im.naturalWidth;
      let sh = im.naturalHeight;
      if (ra) {
        if (sw / sh > ra) {
          const w = sh * ra;
          sx = (sw - w) / 2;
          sw = w;
        } else {
          const h = sw / ra;
          sy = (sh - h) / 4;
          sh = h;
        }
      }
      const k = Math.min(1, mx / Math.max(sw, sh));
      const c = document.createElement("canvas");
      c.width = Math.round(sw * k);
      c.height = Math.round(sh * k);
      const x = c.getContext("2d");
      x.fillStyle = "#fff";
      x.fillRect(0, 0, c.width, c.height);
      x.drawImage(im, sx, sy, sw, sh, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      c.toBlob(
        async (b) => ok(new Uint8Array(await b.arrayBuffer())),
        "image/jpeg",
        q,
      );
    };
    im.onerror = () => no(new Error("Không đọc được ảnh"));
    im.src = u;
  });
const num = (n) =>
  new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(
    Math.round(n),
  );
/* ----- Cổng đăng nhập: điền sẵn tài khoản đang dùng ----- */
function gate() {
  if (!S.user) return;
  fillAccount();
  $("applyForm").hidden = !$("applyReview").hidden;
}
/* Ô Email luôn là email của tài khoản đang đăng nhập (chỉ đọc, không cho trình duyệt gợi ý email
   khác) */
function fillAccount() {
  const email = $("fEmail");
  email.value = S.user.email;
  email.readOnly = true;
  email.setAttribute("autocomplete", "off");
  setV("fName", S.user.name, 1);
  fillProfile();
}
/* Điền sẵn từ Trang cá nhân (chỉ điền ô còn trống) */
function fillProfile() {
  sync();
  const u = S.users.find((x) => x.email === S.user.email);
  if (!u) return;
  const map = {
    fDob: isoToDmy(u.dob),
    fId: u.cccd,
    fIssued: isoToDmy(u.cccdDate),
    fIssuer: u.cccdPlace,
    fAddr: u.address,
    fPhone: u.phone,
    fMssv: u.studentId,
    fMajor: u.major,
    fSchool: u.school,
  };
  Object.entries(map).forEach(([id, v]) => {
    const el = $(id);
    if (!v || el.value) return;
    el.value = v;
    el.classList.add("auto");
    el.dispatchEvent(new Event("input", { bubbles: true })); // để tra cứu học phí (fSchool) và các kiểm tra khác chạy
  });
}
function setV(id, v) {
  const el = $(id);
  if (!v || el.value) return;
  el.value = v;
  el.classList.add("auto");
}
/* ----- Xem lại hồ sơ (PDF), nộp hồ sơ ----- */
/* ===== HỒ SƠ TỔNG HỢP (thay cho file PDF): trang giấy A4 có ảnh 3×4, thông tin đã khai, chữ ký,
   giấy tờ và minh chứng đính kèm ===== */
/* ===== HỒ SƠ TỔNG HỢP: trang giấy A4 có ảnh 3×4, thông tin đã khai, chữ ký, giấy tờ và minh chứng
   ===== */
const du = async (...a) => {
  const u = await jpg(...a);
  let s = "";
  for (let i = 0; i < u.length; i += 32768)
    s += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
  return "data:image/jpeg;base64," + btoa(s);
};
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

    <footer class="dv-foot">UniFund · Hồ sơ ${esc(d.id)} · Lập lúc ${when}</footer>

  </article>`;
}
$("applyForm").onsubmit = async (e) => {
  e.preventDefault();
  if (PEND) {
    toast("Đang kiểm tra file, vui lòng chờ giây lát rồi bấm lại.");
    return;
  }
  if (!vAll(IDS)) {
    toast("Vui lòng sửa các ô được đánh dấu đỏ trước khi tiếp tục.");
    return;
  }
  const miss = SL.find(([id]) => id !== "cardFile" && !IMG[id]);
  if (miss) {
    toast("Hãy tải " + miss[1] + " đúng định dạng ảnh.");
    return;
  }
  const yes = eligible();
  const no = none();
  const c = cur.calc;
  if (!c) {
    toast("Hãy chọn trường để tra cứu học phí và hạn mức vay.");
    return;
  }
  if (!yes && !no) {
    toast("Hãy chọn đối tượng vay vốn phù hợp.");
    return;
  }
  if (!(yes ? PRF.proofFile : PRF.hardFile).length) {
    toast("Hãy tải ít nhất 1 file PDF minh chứng.");
    return;
  }
  if (c.max < 1e6 || +$("fAmount").value > c.max) {
    toast("Số tiền vay vượt hạn mức hoặc chưa có nhu cầu vay.");
    return;
  }
  if (!$("fTerms").checked) {
    toast("Bạn cần đồng ý các điều khoản về khoản vay.");
    return;
  }
  sigCheck();
  if (!SG.has) {
    $("signBox").hidden = false;
    $("signBox").scrollIntoView({ behavior: "smooth", block: "center" });
    toast("Bạn cần ký tên điện tử bằng tay trước khi xem hồ sơ.");
    return;
  }
  const p = cur.school && cur.school[3][+$("tProg").value || 0];
  DID = DID || "UF" + String(Date.now()).slice(-6);
  const btn =
    e.submitter || $("applyForm").querySelector("button:last-of-type");
  $("goReview").disabled = true;
  $("goReview").textContent = "Đang lập hồ sơ…";
  try {
    draft = {
      id: DID,
      date: new Date(),
      name: $("fName").value,
      dob: dmyToIso($("fDob").value),
      cccd: $("fId").value,
      issued: dmyToIso($("fIssued").value),
      issuer: $("fIssuer").value,
      addr: $("fAddr").value,
      phone: $("fPhone").value,
      email: S.user.email,
      school: cur.school ? cur.school[0] : $("fSchool").value.trim(),
      mssv: $("fMssv").value,
      major: $("fMajor").value,
      prog: p ? (p[1] === "Toàn trường" ? p[0] : p[1]) : "Nhập tay",
      tuition: c.T,
      years: c.Y,
      total: c.total,
      amount: +$("fAmount").value,
      mode: $("fMode").value,
      maxTerm: c.Y * 12 + 12,
      max: c.max,
      elig: yes,
      gpa: $("fGpa").value,
      award: $("fAward").value,
      grp: Q(".grp")
        .filter((x) => x.checked)
        .map((x) => G[+x.dataset.i].s),
      sig: sigPng(),
      photo: await du(IMG.photoFile.f, 900, 0.9, 0.75),
      idF: await du(IMG.idFile.f, 1400, 0.82),
      idB: await du(IMG.idBackFile.f, 1400, 0.82),
      card: IMG.cardFile ? await du(IMG.cardFile.f, 1400, 0.82) : "",
      proofs: (yes ? PRF.proofFile : PRF.hardFile).map((x) => ({
        name: x.f.name,
        size: x.f.size,
        blob: x.f,
      })),
    };
    $("rvInfo").textContent =
      "Hồ sơ " +
      draft.id +
      " · bản tổng hợp gồm Giấy đề nghị vay vốn (Mẫu 01/TD) có ảnh 3×4 và chữ ký, thông tin đã khai, giấy tờ và minh chứng đính kèm. Kiểm tra lại rồi bấm “Nộp hồ sơ”.";
    $("rvView").innerHTML = '<div class="dv-wrap">' + dossier(draft) + "</div>";
    $("applyForm").hidden = true;
    $("applyReview").hidden = false;
    if (window.faceWarmup) faceWarmup(); // tải trước bộ nhận diện trong lúc khách xem lại hồ sơ
    scrollTo(0, 0);
  } catch (err) {
    console.error(err);
    toast("Không lập được hồ sơ: " + (err.message || "lỗi không xác định"));
  } finally {
    $("goReview").disabled = false;
    $("goReview").textContent = "Tiếp tục xem lại hồ sơ";
  }
};
$("rvBack").onclick = () => {
  $("applyReview").hidden = true;
  $("applyForm").hidden = false;
};
$("rvSubmit").onclick = async () => {
  if (!draft || !S.user) return;
  /* Chỉ dùng FaceID: đối chiếu mặt với CCCD (từ 80% trở lên) + thao tác người thật, đạt mới được nộp */
  if (CARD.idFile && CARD.idBackFile && CARD.idFile !== CARD.idBackFile)
    return toast("Hai mặt CCCD không cùng một thẻ, hãy tải lại ảnh.");
  if (document.querySelector("#applyForm .unsure"))
    return toast("Còn ô viền vàng chưa kiểm tra, hãy quay lại đối chiếu.");
  const fid = await faceVerify(draft.idF);
  if (!fid || !draft) return;
  draft.face = fid;
  $("rvSubmit").disabled = true;
  const d = draft;
  try {
    await idb("put", d.id, { v: 2, d });
  } catch (x) {
    toast("Không lưu được hồ sơ vào trình duyệt (bộ nhớ đầy hoặc bị chặn).");
    $("rvSubmit").disabled = false;
    return;
  }
  sync();
  const a = {
    id: d.id,
    email: S.user.email,
    school: d.school,
    date: new Date().toLocaleString("vi-VN"),
    amount: d.amount,
    mode: d.mode,
    maxTerm: d.maxTerm,
    elig: d.elig,
    gpa: +d.gpa || 0,
    status: "wait",
    name: d.name,
    phone: d.phone,
    mssv: d.mssv,
    major: d.major,
    award: d.award,
    dob: d.dob,
    cccd: d.cccd,
    issued: d.issued,
    issuer: d.issuer,
    addr: d.addr,
    tuition: d.tuition,
    max: d.max,
    years: d.years,
    grp: d.grp,
    prog: d.prog,
    sig: d.sig,
    hasDoc: 1,
    face: { score: d.face.score, at: d.face.at },
  };
  S.apps.unshift(a);
  save();
  note(
    "Hồ sơ " + a.id + " đã được chuyển tới quản trị viên UniFund để xét duyệt.",
  );
  note(
    "Hồ sơ " + a.id + " của " + a.name + " đang chờ bạn xét duyệt.",
    ADMIN_EMAIL,
  );
  resetAll();
  $("rvSubmit").disabled = false;
  $("mIcon").textContent = "⏳";
  $("mTitle").textContent = "Hồ sơ đang chờ xét duyệt";
  $("mText").textContent =
    "Hồ sơ " +
    a.id +
    " (bản tổng hợp có ảnh 3×4 và chữ ký điện tử) đã được chuyển tới quản trị viên UniFund. Bạn có thể xem lại hồ sơ đã nộp hoặc theo dõi trạng thái trong Trang cá nhân.";
  $("mView").href = "dangkivayvon.html?xem=" + a.id;
  $("modal").hidden = false;
};
function resetAll() {
  $("applyForm").reset();
  clearV("applyForm");
  SL.forEach(([id]) => {
    IMG[id] = null;
    showPrev(null, id.replace("File", "Prev"));
    setSt(id, "");
    ocrClear(id);
  });
  ["proofFile", "hardFile"].forEach((k) => {
    PRF[k] = [];
    drawPrf(k);
    setSt(k, "");
  });
  clearSig();
  SG.shown = false;
  draft = null;
  DID = null;
  touched = false;
  lastS = null;
  $("proofBox").hidden = $("meritBox").hidden = $("termsBox").hidden = true;
  $("applyReview").hidden = true;
  $("rvView").innerHTML = "";
  lookup();
  gate();
}
$("mOk").onclick = () => ($("modal").hidden = true);
$("modal").onclick = (e) => {
  if (e.target === $("modal")) $("modal").hidden = true;
};
/* ----- Hồ sơ của tôi (tài khoản) và Quản trị: xem đúng file PDF đã nộp ----- */
/* =====================================================================
   OCR TIẾNG VIỆT cho CCCD (mặt trước/sau) và thẻ sinh viên – Tesseract.js, mô hình "vie".
   Ảnh được xử lý NGAY TRÊN TRÌNH DUYỆT, không gửi tới máy chủ nào. Lần đầu cần Internet để tải thư
      viện + dữ liệu tiếng Việt (~10 MB, sau đó được lưu đệm).
   Luồng: tiền xử lý ảnh (phóng to, xám, tăng tương phản) → OCR → tách trường theo nhãn tiếng Việt →
      kiểm tra bằng bộ V.* có sẵn → điền form + in kết quả dưới ảnh.
   ===================================================================== */
const OCR_JS = [
  "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/tesseract.js/5.1.1/tesseract.min.js",
];
const OCR_LANG = [
  "https://cdn.jsdelivr.net/npm/@tesseract.js-data/vie@1.0.0/4.0.0_best_int",
  "https://unpkg.com/@tesseract.js-data/vie/4.0.0_best_int",
];
let OW = null;
let OJ = null;
let OQ = Promise.resolve();
const OT = {};
async function ocrWorker() {
  if (OW) return OW;
  if (!window.Tesseract) {
    let ok = 0;
    for (const u of OCR_JS) {
      try {
        await ld(u);
        ok = 1;
        break;
      } catch (e) {}
    }
    if (!ok)
      throw new Error("Không tải được thư viện OCR (cần kết nối Internet).");
  }
  for (const lp of OCR_LANG) {
    try {
      const w = await Tesseract.createWorker("vie", 1, {
        langPath: lp,
        logger: (m) => OJ && OJ(m),
      });
      await w.setParameters({
        preserve_interword_spaces: "1",
        user_defined_dpi: "300",
      });
      return (OW = w);
    } catch (e) {}
  }
  throw new Error("Không tải được dữ liệu nhận dạng tiếng Việt.");
}
/* Tiền xử lý: phóng to ~2000 px, chuyển xám, kéo giãn tương phản (cắt 2% đầu/cuối) – giúp đọc tốt
   hơn trên nền CCCD có hoa văn. right=true: bỏ vùng ảnh chân dung bên trái */
async function ocrPrep(f, right) {
  const im = await createImageBitmap(f);
  const sx = right ? im.width * 0.36 : 0;
  const sw = im.width - sx;
  const k = Math.min(2.5, Math.max(0.6, 2e3 / sw));
  const c = document.createElement("canvas");
  c.width = Math.round(sw * k);
  c.height = Math.round(im.height * k);
  const x = c.getContext("2d", { willReadFrequently: true });
  x.fillStyle = "#fff";
  x.fillRect(0, 0, c.width, c.height);
  x.imageSmoothingQuality = "high";
  x.drawImage(im, sx, 0, sw, im.height, 0, 0, c.width, c.height);
  const g = x.getImageData(0, 0, c.width, c.height);
  const p = g.data;
  const h = new Uint32Array(256);
  const n = p.length / 4;
  for (let i = 0; i < p.length; i += 4) {
    const v = (p[i] * 0.299 + p[i + 1] * 0.587 + p[i + 2] * 0.114) | 0;
    p[i] = v;
    h[v]++;
  }
  let lo = 0;
  let hi = 255;
  let a = 0;
  while (lo < 255 && (a += h[lo]) < n * 0.02) lo++;
  a = 0;
  while (hi > 0 && (a += h[hi]) < n * 0.02) hi--;
  const r = Math.max(40, hi - lo);
  for (let i = 0; i < p.length; i += 4) {
    const v = Math.max(0, Math.min(255, ((p[i] - lo) * 255) / r));
    p[i] = p[i + 1] = p[i + 2] = v;
    p[i + 3] = 255;
  }
  x.putImageData(g, 0, 0);
  return c;
}
/* ----- Tách trường từ văn bản OCR ----- */
const OL = (t) =>
  String(t)
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
const dfix = (s) =>
  s
    .replace(/[Oo]/g, "0")
    .replace(/[Il|]/g, "1")
    .replace(/S/g, "5")
    .replace(/B/g, "8");
const today = () => new Date().toISOString().slice(0, 10);
const sent = (s) => (s === s.toUpperCase() ? cap(s.toLowerCase()) : s);
/* Từ viết tắt thường gặp trên CCCD / thẻ sinh viên → viết đầy đủ như in trong giấy tờ (không phân
   biệt hoa/thường; riêng P. Q. H. X. một chữ cái phải viết hoa và có dấu chấm). Thêm từ mới bằng
   cách thêm 1 dòng vào AB. */
const NB = "(?<![\\p{L}\\d])";
const NE = "(?![\\p{L}\\d])";
const SPC = "(?:\\.\\s?|\\s)";
const AB = [
  [
    NB + "ĐHQG[-\\s]?(?:TP\\.?\\s?)?HCM" + NE,
    "Đại học Quốc gia Thành phố Hồ Chí Minh",
  ],
  [NB + "ĐHQG[-\\s]?HN" + NE, "Đại học Quốc gia Hà Nội"],
  [NB + "ĐHQG" + NE, "Đại học Quốc gia"],
  [NB + "(?:TP\\.?\\s?HCM|TPHCM|HCM)" + NE, "Thành phố Hồ Chí Minh"],
  [NB + "(?:TP|T\\.P)" + SPC, "Thành phố "],
  [NB + "TX" + SPC, "Thị xã "],
  [NB + "TT" + SPC, "Thị trấn "],
  [NB + "KP" + SPC, "Khu phố "],
  [NB + "TDP" + SPC, "Tổ dân phố "],
  [NB + "(?:HN|H\\.N)" + NE, "Hà Nội"],
  [NB + "(?:ĐH|DH)" + SPC, "Đại học "],
  [NB + "CĐ" + SPC, "Cao đẳng "],
  [NB + "HV" + SPC, "Học viện "],
  [NB + "SP" + SPC, "Sư phạm "],
  ...[
    ["CNTT", "Công nghệ thông tin"],
    ["KHMT", "Khoa học máy tính"],
    ["KTPM", "Kỹ thuật phần mềm"],
    ["QTKD", "Quản trị kinh doanh"],
    ["TCNH", "Tài chính – Ngân hàng"],
    ["ATTT", "An toàn thông tin"],
    ["HTTT", "Hệ thống thông tin"],
    ["KHDL", "Khoa học dữ liệu"],
    ["TMĐT", "Thương mại điện tử"],
    ["ĐTVT", "Điện tử viễn thông"],
    ["NNA", "Ngôn ngữ Anh"],
  ].map(([a, v]) => [NB + a + NE, v]),
].map(([r, v]) => [new RegExp(r, "giu"), v]);
const AC = [
  [/(?<![\p{L}\d])P\.\s?(?=[\p{L}\d])/gu, "Phường "],
  [/(?<![\p{L}\d])Q\.\s?(?=[\p{L}\d])/gu, "Quận "],
  [/(?<![\p{L}\d])H\.\s?(?=[\p{L}\d])/gu, "Huyện "],
  [/(?<![\p{L}\d])X\.\s?(?=[\p{L}\d])/gu, "Xã "],
  [/(?<![\p{L}\d])P(?=\d{1,2}(?![\p{L}\d]))/gu, "Phường "],
  [/(?<![\p{L}\d])Q(?=\d{1,2}(?![\p{L}\d]))/gu, "Quận "],
];
const abbr = (s) =>
  AC.reduce(
    (t, [r, v]) => t.replace(r, v),
    AB.reduce((t, [r, v]) => t.replace(r, v), String(s)),
  )
    .replace(/\s+/g, " ")
    .trim();
/* sửa dấu cho họ phổ biến và đệm "Văn/Thị" – chữ hoa có dấu hay bị đọc sai (NGUYÊN → Nguyễn) */
const SURN = {
  nguyen: "Nguyễn",
  tran: "Trần",
  le: "Lê",
  pham: "Phạm",
  hoang: "Hoàng",
  huynh: "Huỳnh",
  phan: "Phan",
  vu: "Vũ",
  vo: "Võ",
  dang: "Đặng",
  bui: "Bùi",
  do: "Đỗ",
  ho: "Hồ",
  ngo: "Ngô",
  duong: "Dương",
  ly: "Lý",
  dinh: "Đinh",
  trinh: "Trịnh",
  doan: "Đoàn",
  lam: "Lâm",
  truong: "Trương",
  luong: "Lương",
  ha: "Hà",
  tang: "Tăng",
  tong: "Tống",
  trieu: "Triệu",
  kieu: "Kiều",
  quach: "Quách",
  thai: "Thái",
  phung: "Phùng",
  vuong: "Vương",
  diep: "Diệp",
};
const fixName = (s) =>
  title(s)
    .split(" ")
    .map((w, i, a) =>
      i === 0 && SURN[nz(w)]
        ? SURN[nz(w)]
        : i > 0 && i < a.length - 1 && nz(w) === "van"
          ? "Văn"
          : i > 0 && i < a.length - 1 && nz(w) === "thi"
            ? "Thị"
            : w,
    )
    .join(" ");
const after = (l) => {
  const k = l.lastIndexOf(":");
  if (k >= 0) return l.slice(k + 1);
  const t = l.split(" ");
  let j = -1;
  t.forEach((w, i) => {
    if (/^(name|ten)$/.test(nz(w))) j = i;
  });
  return j >= 0 ? t.slice(j + 1).join(" ") : "";
};
const NOTNAME =
  /\b(cong hoa|viet nam|can cuoc|doc lap|socialist|republic|citizen|identity|card|quoc tich|gioi tinh|ngay sinh|que quan|thuong tru|truong|dai hoc|hoc vien|sinh vien|student|university|khoa|nganh)\b/;
function pickName(L, lab, fb) {
  const ok = (s) => {
    s = s
      .replace(/[^\p{L} ]/gu, " ")
      .replace(/\s+/g, " ")
      .trim()
      .split(" ")
      .filter((w, i, a) => w.length > 1 || (i > 0 && i < a.length - 1))
      .join(" ");
    const n = s.split(" ").length;
    return n >= 2 && n <= 7 && s.length >= 5 ? s : "";
  };
  const up = (s) =>
    s.replace(/[^\p{Lu}]/gu, "").length >= s.replace(/\s/g, "").length * 0.7;
  const good = (s, u) =>
    s && !NOTNAME.test(nz(s)) && (!u || up(s)) && !V.name(fixName(s));
  let r = "";
  for (let i = 0; i < L.length; i++)
    if (lab.test(nz(L[i])))
      [after(L[i]), L[i + 1] || ""].forEach((c, j) => {
        const s = c && ok(c);
        if (!r && good(s, j)) r = fixName(s);
      });
  if (r) return r;
  if (fb) {
    const c = L.map(ok)
      .filter((s) => good(s, 1))
      .sort((a, b) => b.length - a.length)[0];
    if (c) return fixName(c);
  }
  return "";
}
/* số CCCD: đúng 12 chữ số (sửa nhầm O→0, I→1…), ưu tiên dòng có nhãn "Số/No." và hợp lệ mã tỉnh
   001–096 */
function pickId(L) {
  const c = [];
  L.forEach((l) =>
    (l.match(/[\dOoIl|SB][\dOoIl|SB .]{10,17}[\dOoIl|SB]/g) || []).forEach(
      (m) => {
        const d = dfix(m).replace(/\D/g, "");
        if (d.length === 12)
          c.push([d, /\b(so|no|dinh danh)\b/.test(nz(l)) ? 1 : 0]);
      },
    ),
  );
  c.sort((a, b) => b[1] - a[1]);
  for (const [d] of c) if (!V.cccd(d)) return d;
  return "";
}
/* ngày dd/mm/yyyy → yyyy-mm-dd (chỉ nhận ngày có thật) */
const dts = (t) => {
  const o = [];
  String(t).replace(
    /([0-3OIl]?[\dOIl])\s*[\/\-.]\s*([01OIl]?[\dOIl])\s*[\/\-.]\s*([12][\dOIl]{3})/g,
    (m, d, mo, y) => {
      const D = +dfix(d);
      const M = +dfix(mo);
      const Y = +dfix(y);
      const z = new Date(Y, M - 1, D);
      if (
        Y >= 1900 &&
        Y <= 2100 &&
        z.getFullYear() === Y &&
        z.getMonth() === M - 1 &&
        z.getDate() === D
      )
        o.push(
          Y +
            "-" +
            String(M).padStart(2, "0") +
            "-" +
            String(D).padStart(2, "0"),
        );
    },
  );
  return o;
};
const near = (L, re, n) => {
  const i = L.findIndex((l) => re.test(nz(l)));
  return i < 0 ? "" : L.slice(i, i + (n || 3)).join(" ");
};
function pickAddr(L) {
  const i = L.findIndex((l) =>
    /\b(noi thuong tru|place of residence|noi cu tru|thuong tru|residence)\b/.test(
      nz(l),
    ),
  );
  if (i < 0) return "";
  const p = [];
  const a =
    L[i].lastIndexOf(":") >= 0 ? L[i].slice(L[i].lastIndexOf(":") + 1) : "";
  if (a.trim().length > 4) p.push(a);
  for (let j = i + 1; j < L.length && p.length < 3; j++) {
    if (
      /\b(co gia tri|date of expiry|expiry|valid|que quan|place of origin|ngay sinh|gioi tinh)\b/.test(
        nz(L[j]),
      )
    )
      break;
    p.push(L[j]);
  }
  const s = abbr(p.join(" "))
    .replace(/[^\p{L}\d \-–,.;/()]/gu, " ")
    .replace(/\s+/g, " ")
    .replace(/(^[ ,.;]+|[ ,;]+$)/g, "")
    .trim();
  return V.addr(s) ? "" : s;
}
/* CCCD mặt trước: họ tên, ngày sinh, số CCCD, nơi thường trú */
function pF(t) {
  const L = OL(t);
  return {
    name: pickName(L, /\b(ho va ten|ho ten|full name)\b/, 1),
    id: pickId(L),
    dob:
      dts(near(L, /\b(ngay sinh|date of birth)\b/))
        .concat(dts(t))
        .find((x) => !V.dob(x)) || "",
    addr: pickAddr(L),
  };
}
/* CCCD mặt sau: ngày cấp + cơ quan cấp (suy ra từ dòng "Cục trưởng Cục ..." in trên thẻ) */
function pB(t) {
  const L = OL(t);
  const q = nz(t);
  return {
    issued:
      dts(
        near(L, /\b(ngay thang nam|date month year|ngay cap|date of issue)\b/),
      )
        .concat(dts(t))
        .find((x) => x >= "2016-01-01" && x <= today()) || "",
    issuer: /bo cong an|ministry of public security/.test(q) && !/cuc (truong )?(cuc )?canh sat/.test(q)
      ? "Bộ Công an"
      : /hanh chinh|qlhc|trat tu xa hoi/.test(q)
      ? "Cục Cảnh sát quản lý hành chính về trật tự xã hội"
      : /dang ky quan ly cu tru|du lieu quoc gia|dlqg/.test(q)
        ? "Cục Cảnh sát đăng ký, quản lý cư trú và dữ liệu quốc gia về dân cư"
        : "",
  };
}
/* Thẻ sinh viên: trường (đối chiếu danh sách SCH), MSSV, ngành; họ tên/ngày sinh chỉ để đối chiếu
 */
/* Ngành học: CHỈ lấy từ nhãn "Ngành / Chuyên ngành / Major". Dòng "Khoa", "Khóa" không bao giờ
   được điền vào ngành. Chữ viết tắt (CNTT, KTPM…) giữ nguyên, không dịch. */
const MAJORS = "Công nghệ thông tin;Kỹ thuật phần mềm;Khoa học máy tính;Hệ thống thông tin;An toàn thông tin;Trí tuệ nhân tạo;Khoa học dữ liệu;Mạng máy tính và truyền thông dữ liệu;Kỹ thuật máy tính;Quản trị kinh doanh;Kinh doanh quốc tế;Kinh doanh thương mại;Thương mại điện tử;Marketing;Kế toán;Kiểm toán;Tài chính – Ngân hàng;Kinh tế;Kinh tế quốc tế;Quản trị nhân lực;Logistics và Quản lý chuỗi cung ứng;Quản trị khách sạn;Quản trị dịch vụ du lịch và lữ hành;Du lịch;Luật;Luật kinh tế;Ngôn ngữ Anh;Ngôn ngữ Trung Quốc;Ngôn ngữ Nhật;Ngôn ngữ Hàn Quốc;Đông phương học;Việt Nam học;Báo chí;Truyền thông đa phương tiện;Quan hệ công chúng;Quan hệ quốc tế;Tâm lý học;Xã hội học;Công tác xã hội;Thiết kế đồ họa;Kiến trúc;Kỹ thuật xây dựng;Quản lý xây dựng;Kỹ thuật cơ khí;Kỹ thuật cơ điện tử;Công nghệ kỹ thuật ô tô;Kỹ thuật ô tô;Kỹ thuật điện;Kỹ thuật điện tử – viễn thông;Kỹ thuật điều khiển và tự động hóa;Kỹ thuật nhiệt;Công nghệ thực phẩm;Công nghệ sinh học;Kỹ thuật hóa học;Kỹ thuật môi trường;Nông học;Thú y;Y khoa;Y đa khoa;Răng hàm mặt;Dược học;Điều dưỡng;Giáo dục tiểu học;Giáo dục mầm non;Sư phạm Toán học;Sư phạm Ngữ văn;Sư phạm Tiếng Anh".split(";");
const lev = (a, b) => {
  let p = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]));
    p = c;
  }
  return p[b.length];
};
const MJ_LABEL = /(?<!\p{L})(?:n(?:g|gh)[aàáảãạ]nh|major)(?!\p{L})(?:\s*\/\s*major)?(?:\s+(?:học|hoc|đào tạo|dao tao))?(?:\s*\/\s*major)?[\s:.\-–]*/iu;
const MJ_END = /[|;\/]|\s+(?=(?:khoa|khóa|khoá|lớp|niên khóa|niên khoá|hệ|mssv|msv|mã sv|mã số|ngày sinh|class|faculty|course)\s*:|(?:khóa|khoá|lớp)\s*\d|k\d{2}(?!\p{L}))/iu;
function cleanMajor(v) {
  if (/^\s*(khóa|khoá|lớp|khoa\s*:)/iu.test(v)) return "";
  v = SP(v.split(MJ_END)[0].replace(/[^\p{L}\d \-–,.()&]/gu, " ")).replace(/^[ \-–,.]+|[ \-–,.]+$/g, "");
  if (v === v.toUpperCase() && !/^[A-ZĐ]{2,5}$/.test(v))
    v = cap(v.split(" ").map((w) => /^([B-DF-HJ-NP-TV-XZĐ]{2,}|IT|AI|ATTT|NNA)$/.test(w) ? w : w.toLowerCase()).join(" "));
  /* khôi phục dấu tiếng Việt theo danh mục ngành (chỉ khi gần như trùng khớp) */
  const q = nz(v), n = v.split(" ").length;
  const hit = MAJORS.filter((m) => m.split(" ").length === n)
    .map((m) => [lev(q, nz(m)), m])
    .filter(([d]) => d <= Math.floor(q.length / 10))
    .sort((a, b) => a[0] - b[0])[0];
  if (hit) return hit[1];
  return /\p{L}{2}/u.test(v) && !/\d{3}/.test(v) && v.length <= 80 ? v : "";
}
function pickMajor(L) {
  const found = [];
  L.forEach((raw, i) => {
    const l = raw.normalize("NFC"), m = MJ_LABEL.exec(l);
    if (!m) return;
    let v = l.slice(m.index + m[0].length);
    const next = (L[i + 1] || "").normalize("NFC");
    if (v.trim().length < 2 && !/:|^\W*(khoa(?!\s+học)|khóa|khoá|lớp)/iu.test(next)) v = next;
    v = cleanMajor(v);
    if (v) found.push([/chuy\p{L}n\s*$/iu.test(l.slice(0, m.index)) ? 1 : 0, v]); // ưu tiên "Ngành"
  });
  found.sort((a, b) => a[0] - b[0]);
  if (found.length) return { major: found[0][1] };
  return L.some((l) => /^[^\p{L}]*khoa(?!\s+học)(?!\p{L})|khoa\s*:|faculty/iu.test(l.normalize("NFC"))) ? { khoa: "1" } : {};
}
function pC(t) {
  const L = OL(t);
  const q = schoolKey(abbr(t));
  const o = {};
  const keys = SCH.map((s) => [
    noTr(schoolKey(s[0])),
    noTr(schoolKey(s[0].replace(/\(.*?\)/g, "").split("–")[0])),
  ]);
  let bl = 0;
  let bs = [];
  keys.forEach((k, i) =>
    k.forEach((x) => {
      if (x.length > 6 && q.includes(x)) {
        if (x.length > bl) {
          bl = x.length;
          bs = [i];
        } else if (x.length === bl && !bs.includes(i)) bs.push(i);
      }
    }),
  );
  if (bs.length === 1) o.school = SCH[bs[0]][0];
  else {
    const l =
      L.slice(0, 8).find((x) => /\btruong\b/.test(nz(x))) ||
      L.slice(0, 8).find((x) => /\b(dai hoc|hoc vien|cao dang)\b/.test(nz(x)));
    if (l) {
      const c = SP(abbr(l).replace(/[^\p{L}\d \-–,.()&]/gu, " "));
      const f = findS(nz(c).replace(/^truong /, "")).s;
      o.school = f ? f[0] : V.school(c) ? "" : c;
    }
  }
  const ml =
    /\b(ma so sinh vien|ma sinh vien|ma sv|mssv|msv|student id|student no|student code)\b/;
  for (let i = 0; i < L.length && !o.mssv; i++)
    if (ml.test(nz(L[i]))) {
      const m = (nz(L[i]) + " " + nz(L[i + 1] || "")).match(
        /(?:ma so sinh vien|ma sinh vien|ma sv|mssv|msv|student id|student no|student code)\s+([a-z0-9]{6,15})\b/,
      );
      if (m) {
        let v = m[1].toUpperCase();
        if (/^[\dOIlSB]+$/.test(v) && /\d/.test(v)) v = dfix(v);
        if (!V.mssv(v)) o.mssv = v;
      }
    }
  if (!o.mssv)
    o.mssv = (t.match(/\b\d{8,10}\b/g) || []).find((x) => !V.mssv(x)) || "";
  Object.assign(o, pickMajor(L));
  o.name = pickName(
    L,
    /\b(ho va ten|ho ten|ten sinh vien|full name|student name)\b/,
    0,
  );
  o.dob =
    dts(near(L, /\b(ngay sinh|date of birth|dob)\b/)).find((x) => !V.dob(x)) ||
    "";
  return o;
}
/* ----- QR (chính xác nhất) + MRZ (có số kiểm tra) ----- */
const QR_JS = "https://cdn.jsdelivr.net/npm/zxing-wasm@2.1.2/dist/iife/reader/index.js";
const CARD = {}; // số CCCD đọc chắc chắn (QR/MRZ) của từng mặt
const qrDate = (v) => /^\d{8}$/.test(v) ? `${v.slice(4)}-${v.slice(2, 4)}-${v.slice(0, 2)}` : "";
function parseQR(s) {
  const p = s.normalize("NFC").split("|");
  if (p.length < 7 || !/^\d{12}$/.test(p[0])) return null;
  return { id: p[0], name: p[2].trim(), dob: qrDate(p[3]), addr: p[5].trim(), issued: qrDate(p[6]) };
}
async function readQR(f) {
  if (!window.ZXingWASM) await ld(QR_JS);
  const im = await createImageBitmap(f);
  // cả ảnh, rồi cắt từng vùng góc và phóng to (QR trên CCCD rất nhỏ)
  for (const [x, y, w, h] of [[0,0,1,1],[.5,0,.5,.5],[0,0,.5,.5],[.5,.5,.5,.5],[0,.5,.5,.5]]) {
    const c = document.createElement("canvas");
    const k = Math.min(3, 1600 / (im.width * w));
    c.width = im.width * w * k;
    c.height = im.height * h * k;
    const g = c.getContext("2d");
    g.drawImage(im, im.width * x, im.height * y, im.width * w, im.height * h, 0, 0, c.width, c.height);
    const r = await ZXingWASM.readBarcodes(g.getImageData(0, 0, c.width, c.height), { formats: ["QRCode"], tryHarder: true });
    for (const q of r) {
      const o = parseQR(new TextDecoder().decode(q.bytes));
      if (o) return o;
    }
  }
  return null;
}
const mrzCk = (s) => [...s].reduce((a, c, i) => a + (c === "<" ? 0 : parseInt(c, 36)) * [7, 3, 1][i % 3], 0) % 10;
function parseMRZ(t) {
  const o = {};
  const ymd = (v, past) => (past && +v.slice(0, 2) > new Date().getFullYear() % 100 ? "19" : "20") + v.replace(/(..)(..)(..)/, "$1-$2-$3");
  for (const l of t.split("\n").map((x) => x.replace(/\s/g, ""))) {
    let m = l.match(/IDVNM(\d{9})(\d)(\d{12})/);
    if (m && mrzCk(m[1]) === +m[2] && m[3].endsWith(m[1])) o.id = m[3];
    m = l.match(/^(\d{6})(\d)[MF<](\d{6})(\d)VNM/);
    if (m && mrzCk(m[1]) === +m[2]) o.dob = ymd(m[1], 1);
    if (m && mrzCk(m[3]) === +m[4]) o.expiry = ymd(m[3]);
  }
  return o;
}
/* nhị phân hoá thích nghi (Sauvola): khử hoa văn nền và bóng đổ */
function binarize(c) {
  const x = c.getContext("2d"), W = c.width, H = c.height, g = x.getImageData(0, 0, W, H), p = g.data;
  const S = new Float64Array((W + 1) * (H + 1)), T = new Float64Array(S.length), R = 20;
  for (let y = 0; y < H; y++)
    for (let i = 0, a = 0, b = 0; i < W; i++) {
      const v = p[(y * W + i) * 4], k = (y + 1) * (W + 1) + i + 1;
      a += v; b += v * v;
      S[k] = S[k - W - 1] + a; T[k] = T[k - W - 1] + b;
    }
  for (let y = 0; y < H; y++)
    for (let i = 0; i < W; i++) {
      const x0 = Math.max(0, i - R), x1 = Math.min(W, i + R + 1), y0 = Math.max(0, y - R), y1 = Math.min(H, y + R + 1);
      const sum = (A) => A[y1 * (W + 1) + x1] - A[y0 * (W + 1) + x1] - A[y1 * (W + 1) + x0] + A[y0 * (W + 1) + x0];
      const n = (x1 - x0) * (y1 - y0), m = sum(S) / n, d = Math.sqrt(Math.max(0, sum(T) / n - m * m));
      const j = (y * W + i) * 4;
      p[j] = p[j + 1] = p[j + 2] = p[j] > m * (1 + 0.25 * (d / 128 - 1)) ? 255 : 0;
    }
  x.putImageData(g, 0, 0);
  return c;
}
/* ----- Điều phối: hàng đợi, điền form, in kết quả ----- */
const OCR = { idFile: pF, idBackFile: pB, cardFile: pC };
const OKEY = {
  idFile: ["id", "name"],
  idBackFile: ["issued"],
  cardFile: ["mssv", "major"],
};
const OF = {
  idFile: [
    ["name", "Họ và tên", "fName"],
    ["dob", "Ngày sinh", "fDob"],
    ["id", "Số CCCD", "fId"],
    ["addr", "Nơi thường trú", "fAddr"],
  ],
  idBackFile: [
    ["issued", "Ngày cấp", "fIssued"],
    ["issuer", "Nơi cấp", "fIssuer"],
  ],
  cardFile: [
    ["school", "Trường", "fSchool"],
    ["mssv", "Mã sinh viên", "fMssv"],
    ["major", "Ngành học", "fMajor"],
    ["name", "Họ tên trên thẻ", "fName", 1],
    ["dob", "Ngày sinh trên thẻ", "fDob", 1],
  ],
};
[
  "fName",
  "fDob",
  "fId",
  "fAddr",
  "fIssued",
  "fIssuer",
  "fMssv",
  "fMajor",
  "fSchool",
].forEach((i) =>
  $(i).addEventListener("input", (e) => {
    if (e.isTrusted) {
      delete e.target.dataset.ocr;
      e.target.classList.remove("auto");
    }
  }),
);
/* Đổi/xóa ảnh → xóa sạch các ô lấy từ ảnh đó (trừ ô chỉ dùng để đối chiếu), rồi đọc lại theo ảnh
   mới */
function ocrWipe(id) {
  (OF[id] || []).forEach(([, , fid, soft]) => {
    const el = $(fid);
    if (el.dataset.qr) return;
    el.classList.remove("unsure");
    if (soft || (id === "cardFile" && el.value && !el.dataset.ocr)) return;
    el.value = "";
    delete el.dataset.ocr;
    delete el.dataset.seen;
    el.classList.remove("auto", "bad", "good");
    el.removeAttribute("aria-invalid");
    const e = $(fid + "E");
    if (e) e.textContent = "";
    el.dispatchEvent(new Event("input", { bubbles: true }));
    fillProfile(); // thêm dòng này: điền lại thông tin từ trang cá nhân
  });
}
function ocrClear(id) {
  OT[id] = (OT[id] || 0) + 1;
  delete CARD[id];
  document.querySelectorAll(`[data-qr="${id}"]`).forEach((el) => {
    delete el.dataset.qr;
    el.readOnly = false;
    el.value = "";
    el.classList.remove("auto", "unsure", "good");
  });
  ocrWipe(id);
}
/* ghi giá trị đọc được vào form; soft=1: chỉ điền khi ô còn trống (trả -1 nếu khác giá trị đang có)
 */
function ocrPut(fid, v, soft) {
  if (fid === "fDob" || fid === "fIssued") v = isoToDmy(v);
  const el = $(fid);
  const cur2 = el.value.trim();
  if (!v) return 0;
  if (el.dataset.qr && !soft) return 1;
  if (soft && cur2) return cur2.toLowerCase() === v.toLowerCase() ? 1 : -1;
  el.value = v;
  el.dataset.ocr = "1";
  el.classList.add("auto");
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dataset.seen = "1";
  chk(fid);
  return 1;
}
function ocrApply(id, o) {
  let n = 0;
  let m = 0;
  let diff = 0;
  OF[id].forEach(([k, , fid, s]) => {
    if (s) {
      if (o[k] && ocrPut(fid, o[k], 1) < 0) diff = 1;
      return;
    }
    if (id === "cardFile" && $(fid).value && !$(fid).dataset.ocr) return;
    m++;
    if (ocrPut(fid, o[k]) > 0) n++;
  });
  return [n, m, diff];
}
/* đọc 1 ảnh: lượt 1 tự nhận bố cục; nếu thiếu trường chính thì đọc lượt 2 (khối văn bản đồng nhất,
   bỏ vùng ảnh chân dung với CCCD) rồi gộp */
async function ocrRead(f, id, say) {
  OJ = (m) => {
    const p2 = Math.round((m.progress || 0) * 100);
    say(
      m.status === "recognizing text"
        ? "đang đọc chữ tiếng Việt… " + p2 + "%"
        : "đang tải bộ nhận dạng tiếng Việt… " + p2 + "%",
    );
  };
  // 1) QR: dữ liệu gốc, đủ dấu tiếng Việt, không cần OCR
  if (id !== "cardFile") {
    say("đang tìm mã QR…");
    const q = await readQR(f).catch(() => null);
    // QR ở mặt sau chỉ có trên thẻ Căn cước mẫu mới, do Bộ Công an cấp
    if (q && id === "idBackFile") q.issuer = "Bộ Công an";
    if (q) return { o: q, qr: 1, weak: [] };
  }
  const w = await ocrWorker();
  let last;
  const run = async (c, psm) => {
    await w.setParameters({ tessedit_pageseg_mode: String(psm) });
    last = (await w.recognize(c)).data;
    return last.text;
  };
  // 2) OCR 3 lượt, mỗi trường lấy kết quả được đa số đồng ý
  const right = id === "idFile";
  const tx = [
    await run(await ocrPrep(f), 3),
    await run(await ocrPrep(f, right), 6),
    await run(binarize(await ocrPrep(f)), 3),
  ];
  const all = tx.map((t) => OCR[id](t)), o = {}, weak = [];
  for (const k of new Set(all.flatMap(Object.keys))) {
    const n = {};
    all.forEach((p) => p[k] && (n[p[k]] = (n[p[k]] || 0) + 1));
    const best = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
    if (!best) continue;
    o[k] = best[0];
    if (best[1] < 2) weak.push(k);
  }
  // đọc lại riêng dòng "Ngành" sau khi phóng to để không sai dấu
  if (id === "cardFile") {
    const ln = last.lines || [];
    const i = ln.findIndex((l) => MJ_LABEL.test(l.text.normalize("NFC")));
    if (i >= 0) {
      const c = await ocrPrep(f), y = Math.max(0, ln[i].bbox.y0 - 8);
      const h = (ln[i + 1] || ln[i]).bbox.y1 + 8 - y;
      const m = document.createElement("canvas");
      m.width = c.width * 2; m.height = h * 2;
      m.getContext("2d").drawImage(c, 0, y, c.width, h, 0, 0, m.width, m.height);
      const z = pickMajor(OL(await run(m, 6))).major;
      if (z && (MAJORS.includes(z) || !o.major || weak.includes("major"))) {
        o.major = z;
        const k = weak.indexOf("major");
        if (k >= 0) weak.splice(k, 1);
        if (!MAJORS.includes(z) && !all.some((p) => p.major === z)) weak.push("major");
      }
    }
  }
  // 3) MRZ mặt sau
  let mrz = {};
  if (id === "idBackFile") {
    const c = await ocrPrep(f), m = document.createElement("canvas");
    m.width = c.width; m.height = c.height * 0.42;
    m.getContext("2d").drawImage(c, 0, c.height - m.height, c.width, m.height, 0, 0, m.width, m.height);
    await w.setParameters({ tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<" });
    mrz = parseMRZ(await run(m, 6));
    await w.setParameters({ tessedit_char_whitelist: "" });
  }
  return { o, weak, mrz };
}
function ocrRun(id) {
  const t = (OT[id] = (OT[id] || 0) + 1);
  const f = IMG[id] && IMG[id].f;
  if (!f || !OCR[id]) return;
  const st = $(id.replace("File", "Status"));
  const base = st.textContent;
  const say = (m) => {
    if (OT[id] === t) st.textContent = base + " · OCR: " + m;
  };
  say("đang chờ…");
  OQ = OQ.then(async () => {
    if (OT[id] !== t) return;
    let r;
    try {
      r = await ocrRead(f, id, say);
    } catch (e) {
      console.warn("OCR:", e);
      let x = "";
      if (typeof window.ocrAlt === "function") try { x = await window.ocrAlt(f); } catch (y) {}
      if (!x.trim()) {
        if (OT[id] !== t) return;
        st.textContent = base + " · OCR: ✗ " + (e.message || "không đọc được ảnh") + " Bạn vẫn có thể nhập tay.";
        st.classList.add("bad");
        return;
      }
      const o = OCR[id](x);
      r = { o, weak: Object.keys(o) };
    }
    if (OT[id] !== t) return;
    ocrWipe(id);
    let [n, m, diff] = r.qr ? [0, 0, 0] : ocrApply(id, r.o);
    if (r.qr) {
      CARD[id] = r.o.id;
      for (const [k, fid] of [["name","fName"],["dob","fDob"],["id","fId"],["addr","fAddr"],["issued","fIssued"],["issuer","fIssuer"]]) {
        const el = $(fid);
        delete el.dataset.qr;
        el.classList.remove("unsure");
        if (!ocrPut(fid, r.o[k])) continue;
        n++; m++;
        el.dataset.qr = id;
        el.readOnly = k !== "addr"; // địa chỉ được sửa vì có thể đã đổi
      }
    } else {
      OF[id].forEach(([k, , fid, soft]) => {
        const el = $(fid);
        if (!soft && el.value && !el.dataset.qr && r.weak.includes(k)) el.classList.add("unsure");
      });
    }
    let note2 = "";
    const z = r.mrz || {};
    if (z.id) {
      CARD[id] = z.id;
      if (!$("fId").dataset.qr) { ocrPut("fId", z.id); $("fId").classList.remove("unsure"); }
    }
    if (z.dob && !$("fDob").dataset.qr) { ocrPut("fDob", z.dob); $("fDob").classList.remove("unsure"); }
    if (z.expiry && z.expiry < today()) note2 = " ⚠ CCCD đã hết hạn.";
    if (CARD.idFile && CARD.idBackFile && CARD.idFile !== CARD.idBackFile)
      note2 += " ⚠ Mặt trước và mặt sau KHÔNG cùng một thẻ.";
    st.textContent = base +
      (r.qr ? " · ✓ Đọc từ mã QR trên CCCD (" + n + " mục)."
        : n ? " · OCR: đã điền " + n + "/" + m + " mục. Hãy đối chiếu; ô viền vàng cần bấm vào kiểm tra."
        : !m ? " · OCR: giữ nguyên thông tin bạn đã tự điền."
        : " · OCR: ⚠ chưa đọc được, hãy chụp thẳng, đủ sáng, thấy rõ mã QR hoặc nhập tay.") +
      note2 + (r.o.khoa && !r.o.major ? " Thẻ chỉ ghi Khoa, không ghi Ngành nên ô Ngành để trống, bạn tự nhập." : "") + (diff ? " ⚠ Họ tên/ngày sinh trên thẻ khác thông tin đã nhập." : "");
    st.classList.toggle("bad", (!n && !!m) || !!note2);
    refresh();
  }).catch((e) => console.error(e));
}
/* người dùng rời ô hoặc sửa = đã kiểm tra */
["focusout", "input"].forEach((ev) =>
  document.addEventListener(ev, (e) => e.isTrusted && e.target.classList.remove("unsure")),
);
/* =====================================================================
   XEM HỒ SƠ ĐÃ NỘP: dangkivayvon.html?xem=UF123456
   (trang cá nhân / quản trị có thể liên kết tới địa chỉ này để mở bản tổng hợp)
   ===================================================================== */
async function openSubmitted(id) {
  sync();
  const app = S.apps.find((a) => a.id === id);
  const allowed =
    app && (app.email === S.user.email || S.user.role === "admin");
  if (!allowed) {
    toast("Không tìm thấy hồ sơ này trong tài khoản của bạn.");
    return false;
  }
  let rec = null;
  try {
    rec = await idb("get", id);
  } catch (e) {}
  if (!rec || rec instanceof Blob || !rec.d) {
    toast("Bản tổng hợp của hồ sơ này không có trong trình duyệt đang dùng.");
    return false;
  }
  $("viewTitle").textContent = "Hồ sơ " + id;
  $("viewBox").innerHTML = '<div class="dv-wrap">' + dossier(rec.d) + "</div>";
  return true;
}
/* ----- Khởi động: chưa đăng nhập → thẻ nhắc đăng nhập; đã đăng nhập → form (hoặc xem hồ sơ) -----
 */
async function init() {
  const id = new URLSearchParams(location.search).get("xem");
  $("applyGate").hidden = !!S.user;
  $("applyPage").hidden = true;
  $("viewPage").hidden = true;
  if (!S.user) return;
  if (id && (await openSubmitted(id))) {
    $("viewPage").hidden = false;
    return;
  }
  $("applyPage").hidden = false;
  gate();
}
/* Quay lại bằng nút Back: trình duyệt có thể tự điền lại ô cũ, nên điền lại email tài khoản */
addEventListener("pageshow", () => {
  if (!$("applyPage").hidden) gate();
});
init();