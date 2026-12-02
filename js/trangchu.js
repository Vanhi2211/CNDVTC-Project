(function() {
    'use strict';
    var $ = function(id) { return document.getElementById(id); };
    var fmt = function(n) { return Math.round(n).toLocaleString('vi-VN') + ' ₫'; };

    // Lãi suất công bố: 0,52%/tháng ≈ 6,24%/năm
    var RATES = { month: 0.0052, year: 0.0624 };
    var mode = null;

    // ----- Menu mobile -----
    var toggle = $('menuToggle'),
        nav = $('mainNav');
    toggle.addEventListener('click', function() {
        var open = nav.classList.toggle('open');
        toggle.setAttribute('aria-expanded', open);
    });

    // ----- Đồng bộ ô nhập và thanh kéo -----
    var amount = $('loanAmount'),
        range = $('amountRange');
    range.addEventListener('input', function() { amount.value = range.value; });
    amount.addEventListener('input', function() {
        var v = Number(amount.value);
        if (v >= Number(range.min) && v <= Number(range.max)) range.value = v;
    });

    // ----- Chọn cách tính lãi -----
    var btns = document.querySelectorAll('.rate-btn');
    btns.forEach(function(b) {
        b.addEventListener('click', function() {
            mode = b.dataset.m;
            btns.forEach(function(x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
            $('calcErr').hidden = true;
        });
    });

    // ----- Tính toán trả góp đều (annuity) -----
    function pmt(P, r, n) { return r === 0 ? P / n : P * r / (1 - Math.pow(1 + r, -n)); }

    $('calcForm').addEventListener('submit', function(e) {
        e.preventDefault();
        var err = $('calcErr'),
            P = Number(amount.value),
            months = Number($('loanTerm').value);
        err.hidden = true;
        if (!mode) { err.textContent = 'Vui lòng chọn cách tính lãi suất.';
            err.hidden = false; return; }
        if (!P || P < 1e6 || P > 1e8) { err.textContent = 'Số tiền vay cần từ 1.000.000 ₫ đến 100.000.000 ₫.';
            err.hidden = false; return; }

        var periods, pay, label, note;
        if (mode === 'month') {
            periods = months;
            pay = pmt(P, RATES.month, periods);
            label = 'Trả mỗi tháng';
            note = 'Lãi suất 0,52%/tháng, trả góp đều hằng tháng trong ' + months + ' tháng.';
        } else {
            periods = months / 12;
            pay = pmt(P, RATES.year, periods);
            label = 'Trả mỗi năm';
            note = 'Lãi suất 6,24%/năm, trả góp đều hằng năm trong ' + periods + ' năm.';
        }
        var total = pay * periods;
        $('lblPer').textContent = label;
        $('fixedPayment').textContent = fmt(pay);
        $('totalPayment').textContent = fmt(total);
        $('totalInterest').textContent = fmt(total - P);
        $('rateNote').textContent = note + ' Kết quả chỉ mang tính tham khảo.';
        $('results').hidden = false;
    });

    // ----- Cuộn tới bộ mô phỏng & lên đầu trang -----
    document.querySelectorAll('.go-sim').forEach(function(a) {
        a.addEventListener('click', function(e) {
            e.preventDefault();
            $('simulator').scrollIntoView({ behavior: 'smooth' });
            setTimeout(function() { amount.focus({ preventScroll: true }); }, 500);
        });
    });
    $('toTop').addEventListener('click', function() { window.scrollTo({ top: 0, behavior: 'smooth' }); });
})();