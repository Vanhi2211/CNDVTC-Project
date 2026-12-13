/* Bảng chi trả cá nhân hóa – gọi từ Trangcanhan.js khi xem một hồ sơ đã được duyệt
   renderRepayPlan(hoSo, nguoiDung, phanTuDich) */
(function() {
        "use strict";
        const vn = (v) =>
            new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(
                Math.max(0, Math.round(v)),
            ) + " ₫";
        const esc = (s) =>
            String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
        const fmtD = (d) => {
            const p = (n) => String(n).padStart(2, "0");
            return d ? p(d.getDate()) + "/" + p(d.getMonth() + 1) + "/" + d.getFullYear() : "—";
        };

        /* Lịch trả nợ: kỳ cố định a.per, lãi tính trên dư nợ đầu kỳ */
        function build(a) {
            const P = +a.amount,
                n = +a.n,
                yearly = a.mode === "year",
                r = yearly ? 0.0624 : 0.0052,
                pay = +a.per || (P * r) / (1 - Math.pow(1 + r, -n));
            if (!(P > 0 && n > 0)) return null;
            const stepDays = +a.step || (yearly ? 365 : 30),
                paid = Math.min(n, Math.max(0, +a.paid || 0)),
                due = a.due ? +a.due : 0;
            let bal = P,
                sumP = 0;
            const rows = [];
            for (let k = 1; k <= n; k++) {
                const last = k === n,
                    interest = Math.round(bal * r),
                    principal = last ? Math.round(P) - sumP : Math.round(pay - bal * r);
                sumP += principal;
                bal = last ? 0 : bal - (pay - bal * r);
                rows.push({
                    k,
                    principal,
                    interest,
                    total: principal + interest,
                    balance: last ? 0 : Math.round(bal),
                    done: k <= paid,
                    next: k === paid + 1 && paid < n,
                    date: due ? new Date(due + (k - (paid + 1)) * stepDays * 864e5) : null,
                });
            }
            return { rows, paid, n, yearly, P };
        }

        window.renderRepayPlan = function(a, user, host) {
                if (!host) return;
                if (!a || (a.status !== "yes" && a.status !== "done")) {
                    host.innerHTML = "";
                    return;
                }
                const s = build(a);
                if (!s) {
                    host.innerHTML = "";
                    return;
                }
                const unit = s.yearly ? "năm" : "tháng",
                    sumI = s.rows.reduce((t, x) => t + x.interest, 0),
                    paidAmt = s.rows.filter((x) => x.done).reduce((t, x) => t + x.total, 0),
                    totalAll = s.rows.reduce((t, x) => t + x.total, 0),
                    left = s.paid ? s.rows[s.paid - 1].balance : s.P,
                    pct = Math.round((s.paid / s.n) * 100),
                    nx = s.rows.find((x) => x.next),
                    first = ((user && user.name) || "").trim().split(" ").pop() || "bạn";

                host.innerHTML = `
<section class="rp-card">
  <header class="rp-head"><div>
    <h3>Bảng chi trả của ${esc(first)}</h3>
    <p>Hồ sơ <b>${esc(a.id || "")}</b> đã được duyệt · vay ${vn(s.P)} · ${s.n} kỳ (mỗi kỳ một ${unit})</p>
  </div></header>
  <div class="rp-stats">
    <div><small>Đã trả</small><strong>${vn(paidAmt)}</strong></div>
    <div><small>Dư nợ gốc còn lại</small><strong>${vn(left)}</strong></div>
    <div><small>Tổng lãi dự kiến</small><strong class="rp-red">${vn(sumI)}</strong></div>
    <div><small>Kỳ tiếp theo</small><strong>${nx ? vn(nx.total) : "Đã tất toán"}</strong>${nx && nx.date ? `<em>hạn ${fmtD(nx.date)}</em>` : ""}</div>
  </div>
  <div class="rp-prog" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div>
  <p class="rp-progtxt">Đã hoàn thành ${s.paid}/${s.n} kỳ (${pct}%) · tổng phải trả ${vn(totalAll)}</p>
  <h4 class="rp-title">Bảng chi trả</h4>
  <p class="rp-note">Các số tiền được làm tròn đến đồng; sai lệch làm tròn được phân bổ để tổng các kỳ khớp với tổng gốc và lãi. Chưa tính các loại phí khác.</p>
  <div class="rp-wrap"><table class="rp-table">
    <thead><tr><th>Kỳ</th><th>Hạn trả</th><th>Tiền gốc</th><th>Tiền lãi</th><th>Tổng trả kỳ</th><th>Dư nợ còn lại</th><th>Trạng thái</th></tr></thead>
    <tbody>${s.rows
      .map(
        (x) => `<tr class="${x.done ? "is-done" : ""}${x.next ? " is-next" : ""}">
      <td><b>Kỳ ${x.k}</b></td><td>${fmtD(x.date)}</td><td>${vn(x.principal)}</td>
      <td class="rp-red">${vn(x.interest)}</td><td class="rp-green">${vn(x.total)}</td><td>${vn(x.balance)}</td>
      <td>${x.done ? '<span class="rp-tag ok">Đã trả</span>' : x.next ? '<span class="rp-tag nx">Kỳ tiếp theo</span>' : '<span class="rp-tag">Sắp tới</span>'}</td></tr>`,
      )
      .join("")}</tbody>
  </table></div>
</section>`;
    const nxt = host.querySelector("tr.is-next"),
      wrap = host.querySelector(".rp-wrap");
    if (nxt && wrap) wrap.scrollTop = Math.max(0, nxt.offsetTop - 80);
  };

  /* ---------- Tự gắn vào màn "Xem hồ sơ" (không cần sửa Trangcanhan.js) ---------- */
  function autoMount() {
    const view = document.getElementById("appView");
    if (!view || view.hidden || document.getElementById("repayPlan")) return;
    const paper = document.getElementById("avPaper"),
      h = view.querySelector(".av-top h2");
    if (!paper || !h) return;
    const id = (h.textContent || "").replace(/^\s*Hồ sơ\s+/, "").trim();
    let apps = [],
      user = null;
    try {
      apps = (JSON.parse(localStorage.getItem("unifund")) || {}).apps || [];
    } catch (e) {}
    try {
      user = JSON.parse(sessionStorage.getItem("unifund_session"));
    } catch (e) {}
    if (!user) return;
    const a = apps.find((x) => x.id === id && x.email === user.email);
    if (!a) return;
    const host = document.createElement("div");
    host.id = "repayPlan";
    paper.before(host);
    window.renderRepayPlan(a, user, host);
  }
  function watch() {
    const view = document.getElementById("appView");
    if (!view) return;
    new MutationObserver(autoMount).observe(view, { childList: true, attributes: true, attributeFilter: ["hidden"] });
    autoMount();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watch);
  else watch();
})();