/* =====================================================
   TRANG CHỦ – PHẦN BỔ SUNG
   - AOS: hiệu ứng khi cuộn
   - Đếm số ở dải số liệu
   - Chart.js: biểu đồ tiền gốc / tiền lãi cho công cụ mô phỏng
   Nạp SAU trangchu.js. Nếu CDN lỗi, trang vẫn dùng bình thường.
===================================================== */
(function() {
    "use strict";
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const vn = (v, d) =>
        new Intl.NumberFormat("vi-VN", {
            minimumFractionDigits: d || 0,
            maximumFractionDigits: d || 0,
        }).format(v);

    /* ---------- AOS (nếu không tải được thì bỏ thuộc tính để nội dung không bị ẩn) ---------- */
    if (window.AOS && !reduce) {
        AOS.init({ duration: 700, once: true, offset: 60, easing: "ease-out-cubic" });
    } else {
        document
            .querySelectorAll("[data-aos]")
            .forEach((e) => e.removeAttribute("data-aos"));
    }

    /* ---------- Số trường lấy từ dữ liệu tra cứu có sẵn (SCH trong trangchu.js) ---------- */
    try {
        if (typeof SCH !== "undefined" && Array.isArray(SCH) && SCH.length) {
            const el = document.getElementById("statSchools");
            el.dataset.to = SCH.length;
            el.textContent = vn(SCH.length);
        }
    } catch (e) {}

    /* ---------- Đếm số khi cuộn tới ---------- */
    const nums = [...document.querySelectorAll(".stat-num")];
    const final = (el) => vn(+el.dataset.to, +el.dataset.dec || 0);
    const run = (el) => {
        const to = +el.dataset.to,
            dec = +el.dataset.dec || 0,
            dur = 1400,
            t0 = performance.now();
        (function tick(t) {
            const k = Math.min(1, (t - t0) / dur),
                e = 1 - Math.pow(1 - k, 3);
            el.textContent = vn(to * e, dec);
            if (k < 1) requestAnimationFrame(tick);
            else el.textContent = final(el);
        })(t0);
    };
    if (reduce || !("IntersectionObserver" in window)) {
        nums.forEach((el) => (el.textContent = final(el)));
    } else {
        nums.forEach((el) => (el.textContent = vn(0, +el.dataset.dec || 0)));
        const io = new IntersectionObserver(
            (list) =>
            list.forEach((x) => {
                if (x.isIntersecting) {
                    run(x.target);
                    io.unobserve(x.target);
                }
            }), { threshold: 0.4 },
        );
        nums.forEach((el) => io.observe(el));
    }

    /* ---------- Biểu đồ gốc / lãi (được gọi từ calc() trong trangchu.js) ---------- */
    let chart = null;
    window.renderLoanChart = function(principal, interest) {
        const box = document.getElementById("chartBox"),
            cv = document.getElementById("loanChart");
        if (!box || !cv || !window.Chart) return; /* không có Chart.js -> bỏ qua biểu đồ */
        interest = Math.max(0, interest);
        const total = principal + interest,
            pct = total ? (interest / total) * 100 : 0;
        box.hidden = false;
        document.getElementById("chartNote").textContent =
            "Tiền lãi chiếm khoảng " + vn(pct, 1) + "% tổng số tiền phải trả.";
        const data = [Math.round(principal), Math.round(interest)];
        if (chart) {
            chart.data.datasets[0].data = data;
            chart.update();
            return;
        }
        chart = new Chart(cv, {
            type: "doughnut",
            data: {
                labels: ["Tiền gốc", "Tiền lãi"],
                datasets: [{
                    data,
                    backgroundColor: ["#20b887", "#142c3d"],
                    borderColor: "#fff",
                    borderWidth: 3,
                    hoverOffset: 6,
                }, ],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: "66%",
                animation: reduce ? false : { duration: 700 },
                plugins: {
                    legend: {
                        position: "right",
                        labels: { usePointStyle: true, boxWidth: 8, font: { size: 12 } },
                    },
                    tooltip: {
                        callbacks: {
                            label: (c) => " " + c.label + ": " + vn(c.parsed) + " ₫",
                        },
                    },
                },
            },
        });
    };
    /* ---------- Sơ đồ trả nợ theo kỳ (được gọi từ calc() trong trangchu.js) ---------- */
    let sched = null;
    const short = (v) =>
        v >= 1e6 ? vn(v / 1e6, v % 1e6 ? 1 : 0) + " tr" : v >= 1e3 ? vn(v / 1e3) + "k" : vn(v);
    window.renderScheduleChart = function(rows, unit) {
        const box = document.getElementById("scheduleBox"),
            cv = document.getElementById("scheduleChart");
        if (!box || !cv || !window.Chart || !rows || !rows.length) return;
        box.hidden = false;
        const labels = rows.map((r) => "Kỳ " + r.k),
            gocData = rows.map((r) => Math.round(r.principal)),
            laiData = rows.map((r) => Math.round(r.interest)),
            duNo = rows.map((r) => Math.round(r.balance));
        document.getElementById("scheduleNote").textContent =
            "Mỗi cột là số tiền trả trong một " + unit + " (gốc + lãi). Đường màu cam là dư nợ còn lại sau kỳ đó. Số liệu làm tròn đến đồng.";
        if (sched) {
            sched.data.labels = labels;
            sched.data.datasets[0].data = gocData;
            sched.data.datasets[1].data = laiData;
            sched.data.datasets[2].data = duNo;
            sched.update();
            return;
        }
        sched = new Chart(cv, {
            data: {
                labels,
                datasets: [
                    { type: "bar", label: "Tiền gốc", data: gocData, backgroundColor: "#20b887", stack: "pay", yAxisID: "y", order: 2 },
                    { type: "bar", label: "Tiền lãi", data: laiData, backgroundColor: "#142c3d", stack: "pay", yAxisID: "y", order: 2 },
                    {
                        type: "line",
                        label: "Dư nợ còn lại",
                        data: duNo,
                        yAxisID: "y1",
                        order: 1,
                        borderColor: "#f59e0b",
                        backgroundColor: "#f59e0b",
                        borderWidth: 2,
                        pointRadius: rows.length > 24 ? 0 : 3,
                        pointHoverRadius: 5,
                        tension: 0.25,
                    },
                ],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: "index", intersect: false },
                animation: reduce ? false : { duration: 700 },
                scales: {
                    x: { stacked: true, grid: { display: false }, ticks: { autoSkip: true, maxRotation: 0, font: { size: 11 } } },
                    y: { stacked: true, beginAtZero: true, ticks: { callback: short, font: { size: 11 } }, title: { display: true, text: "Trả mỗi kỳ (₫)", font: { size: 11 } } },
                    y1: { position: "right", beginAtZero: true, grid: { drawOnChartArea: false }, ticks: { callback: short, font: { size: 11 } }, title: { display: true, text: "Dư nợ (₫)", font: { size: 11 } } },
                },
                plugins: {
                    legend: { position: "bottom", labels: { usePointStyle: true, boxWidth: 8, font: { size: 12 } } },
                    tooltip: {
                        callbacks: {
                            label: (c) => " " + c.dataset.label + ": " + vn(c.parsed.y) + " ₫",
                            footer: (items) => {
                                const t = items.filter((i) => i.datasetIndex < 2).reduce((a, i) => a + i.parsed.y, 0);
                                return "Tổng trả kỳ: " + vn(t) + " ₫";
                            },
                        },
                    },
                },
            },
        });
    };
})();