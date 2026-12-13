/* ===== UniFund – FaceID khi nộp hồ sơ vay vốn =====
   faceVerify(anhCccdMatTruoc) -> Promise<{score, at, shot} | null>   (null = người dùng đóng cửa sổ)

   Quy trình:
   1. Đọc khuôn mặt trong ảnh CCCD mặt trước.
   2. Khách nhìn thẳng: lấy 5 khung hình, lấy trung vị độ giống với CCCD. Dưới FACE_MIN % thì dừng ngay.
   3. 3 thao tác ngẫu nhiên (quay trái / quay phải / nhắm mắt / há miệng) để chứng minh là người thật.
   4. Nhìn thẳng lần cuối, đối chiếu lại với CCCD (chống đổi người giữa chừng). Cả 2 lần đều phải đạt FACE_MIN %.
   Thư viện và mô hình (~12 MB) tải từ CDN, được trình duyệt lưu lại. Ảnh/video chỉ xử lý trên máy khách. */
(function () {
  "use strict";
  const FACE_MIN = 80, TRIES = 5;
  const V = "https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/";
  /* face-api trả về khoảng cách (nhỏ = giống), không có %. Quy đổi tuyến tính: 0.3 → 100%, 0.5 → 80%, 0.6 → 70% */
  const pct = (d) => Math.max(0, Math.min(100, Math.round(130 - 100 * d)));

  const st = document.createElement("style");
  st.textContent = `.fid-modal{position:fixed;inset:0;z-index:120;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(14,32,46,.7)}
.fid-modal[hidden]{display:none}
.fid-box{width:min(380px,100%);max-height:100%;overflow:auto;background:#fff;border-radius:16px;padding:16px;box-shadow:0 20px 55px rgba(24,55,70,.25)}
.fid-head{display:flex;align-items:center;gap:8px;margin-bottom:12px}
.fid-head h3{flex:1;margin:0;font-size:16px;color:var(--navy,#142c3d)}
.fid-head button{width:32px;height:32px;border:1px solid var(--line,#e8edf0);border-radius:8px;background:#fff;color:var(--navy,#142c3d);cursor:pointer}
.fid-cam{position:relative;aspect-ratio:3/4;background:#10222e;border-radius:12px;overflow:hidden}
.fid-cam video{width:100%;height:100%;object-fit:cover;transform:scaleX(-1)}
.fid-cam::after{content:"";position:absolute;left:14%;right:14%;top:9%;bottom:13%;border:3px dashed rgba(255,255,255,.75);border-radius:50%;transition:border-color .2s}
.fid-cam.ok::after{border:3px solid #20b887}
.fid-cam.bad::after{border:3px solid #e5484d}
.fid-dots{display:flex;justify-content:center;gap:8px;margin:12px 0 4px}
.fid-dots i{width:9px;height:9px;border-radius:50%;background:#dbe4e8;transition:background .2s}
.fid-dots i.on{background:var(--green,#20b887)}
.fid-msg{min-height:44px;margin:6px 0 0;text-align:center;font-size:14px;font-weight:600;line-height:1.5;color:var(--navy,#142c3d)}
.fid-msg.no{color:#c0392b}.fid-msg.yes{color:#0f6e52}
.fid-hint{min-height:18px;margin:2px 0 0;text-align:center;font-size:12px;line-height:1.5;color:var(--muted,#74818c)}
.fid-act{display:flex;justify-content:center;gap:8px;margin-top:8px}
.fid-act .btn{padding:10px 16px}
.fid-modal button:focus-visible{outline:3px solid var(--navy,#142c3d);outline-offset:2px}
@media (prefers-reduced-motion:reduce){.fid-cam::after,.fid-dots i{transition:none}}`;
  document.head.appendChild(st);

  const modal = document.createElement("div");
  modal.className = "fid-modal"; modal.hidden = true;
  modal.innerHTML = `<div class="fid-box" role="dialog" aria-modal="true" aria-labelledby="fidTitle">
  <div class="fid-head"><h3 id="fidTitle">Xác thực khuôn mặt</h3><button type="button" id="fidClose" aria-label="Đóng">✕</button></div>
  <div class="fid-cam" id="fidCam"><video id="fidVideo" playsinline muted></video></div>
  <div class="fid-dots" id="fidDots" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  <p class="fid-msg" id="fidMsg" aria-live="polite"></p>
  <p class="fid-hint" id="fidHint"></p>
  <div class="fid-act"><button type="button" class="btn btn-primary" id="fidRetry" hidden>Thử lại</button></div></div>`;
  document.body.appendChild(modal);
  const $ = (id) => document.getElementById(id);
  const video = $("fidVideo"), cam = $("fidCam"), dots = [...$("fidDots").children];

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const avg = (a, k) => a.reduce((s, x) => s + x[k], 0) / a.length;
  const img = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const say = (t, c) => { const m = $("fidMsg"); m.textContent = t; m.className = "fid-msg" + (c ? " " + c : ""); };
  const hint = (t) => { $("fidHint").textContent = t || ""; };
  const ring = (c) => { cam.className = "fid-cam" + (c ? " " + c : ""); };
  const say2 = (t, h) => { say(t); hint(h); };

  let ready = null, stream = null, run = 0, finish = null, tries = 0, cardCache = null, opener = null;

  const release = () => { if (stream) stream.getTracks().forEach((t) => t.stop()); stream = null; video.srcObject = null; };
  function end(v) {
    run++; release(); modal.hidden = true;
    document.documentElement.style.overflow = "";
    if (opener && opener.focus) opener.focus();
    if (finish) { const f = finish; finish = null; f(v); }
  }

  function loadAll() {
    if (ready) return ready;
    ready = (async () => {
      if (!window.faceapi)
        await new Promise((ok, no) => { const s = document.createElement("script"); s.src = V + "dist/face-api.js"; s.onload = ok; s.onerror = () => no(new Error("lib")); document.head.appendChild(s); });
      const n = faceapi.nets;
      await Promise.all([n.tinyFaceDetector, n.ssdMobilenetv1, n.faceLandmark68Net, n.faceRecognitionNet].map((x) => x.loadFromUri(V + "model/")));
    })().catch((e) => { ready = null; throw e; });
    return ready;
  }

  /* Đặc trưng khuôn mặt trên CCCD: thử cả ảnh, nếu không thấy thì cắt 45% bên trái (chỗ có ảnh chân dung) và phóng to */
  async function cardDescriptor(src) {
    if (cardCache && cardCache.src === src) return cardCache.d;
    const im = await img(src);
    const opt = new faceapi.SsdMobilenetv1Options({ minConfidence: 0.3 });
    const find = async (el) => (await faceapi.detectAllFaces(el, opt).withFaceLandmarks().withFaceDescriptors())
      .sort((a, b) => b.detection.box.area - a.detection.box.area)[0];
    let r = await find(im);
    if (!r) {
      const w = im.naturalWidth * 0.45, h = im.naturalHeight, s = Math.min(2.5, 1600 / h), c = document.createElement("canvas");
      c.width = Math.round(w * s); c.height = Math.round(h * s);
      c.getContext("2d").drawImage(im, 0, 0, w, h, 0, 0, c.width, c.height);
      r = await find(c);
    }
    cardCache = { src, d: r ? r.descriptor : null };
    return cardCache.d;
  }

  const tinyOpt = () => new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 });
  const detect = async () => { const a = await faceapi.detectAllFaces(video, tinyOpt()).withFaceLandmarks(); return { n: a.length, det: a[0] }; };

  function metrics(det) {
    const p = det.landmarks.positions, b = det.detection.box;
    const eye = (a) => (dist(p[a + 1], p[a + 5]) + dist(p[a + 2], p[a + 4])) / (2 * dist(p[a], p[a + 3]));
    return {
      yaw: (p[30].x - p[0].x) / (p[16].x - p[0].x),   // ≈0.5 khi nhìn thẳng; tăng khi người dùng quay sang TRÁI của họ
      ear: (eye(36) + eye(42)) / 2,                    // độ mở mắt
      mar: dist(p[62], p[66]) / dist(p[60], p[64]),    // độ mở miệng
      size: b.width / video.videoWidth, box: b,
    };
  }
  const lc = document.createElement("canvas"); lc.width = lc.height = 32;
  function luma(b) {
    const g = lc.getContext("2d", { willReadFrequently: true }), x = Math.max(0, b.x), y = Math.max(0, b.y);
    g.drawImage(video, x, y, Math.max(1, b.width), Math.max(1, b.height), 0, 0, 32, 32);
    const d = g.getImageData(0, 0, 32, 32).data; let s = 0;
    for (let i = 0; i < d.length; i += 4) s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    return s / 1024;
  }
  function grab() {
    const c = document.createElement("canvas"); c.width = 240; c.height = Math.round((240 * video.videoHeight) / video.videoWidth) || 320;
    c.getContext("2d").drawImage(video, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.7);
  }

  /* Điều kiện "nhìn thẳng, đủ gần, đủ sáng": trả true hoặc câu gợi ý */
  function front(m) {
    if (m.size < 0.25) return "Lại gần camera hơn một chút.";
    if (m.size > 0.7) return "Lùi ra xa camera một chút.";
    if (!(Math.abs(m.yaw - 0.5) < 0.08)) return "Nhìn thẳng vào camera, giữ đầu không nghiêng.";
    if (!(m.ear > 0.15)) return "Mở to mắt, bỏ kính râm nếu có.";
    if (luma(m.box) < 60) return "Ánh sáng yếu, hãy ra chỗ sáng hơn.";
    return true;
  }

  /* Chờ `check` đúng liên tiếp 2 khung hình. check trả true = đạt, chuỗi = gợi ý hiển thị. Hết giờ hoặc bị đóng → false */
  async function waitFor(id, ms, check) {
    const t0 = Date.now(); let hold = 0;
    while (id === run && Date.now() - t0 < ms) {
      const f = await detect();
      if (id !== run) return false;
      let r = f.n === 0 ? "Chưa thấy khuôn mặt, hãy đưa mặt vào giữa khung." : f.n > 1 ? "Chỉ để một người trong khung hình." : check(metrics(f.det));
      if (r === true) { hold++; hint(""); if (hold >= 2) return true; } else { hold = 0; if (typeof r === "string") hint(r); }
      await sleep(40);
    }
    return false;
  }

  /* Lấy `need` khung hình hợp lệ, trả về độ giống (trung vị khoảng cách) và trạng thái khuôn mặt "chuẩn" */
  async function sample(id, card, need) {
    const ds = [], ms = []; let shot = "";
    for (let i = 0; i < 16 && ds.length < need && id === run; i++) {
      const r = await faceapi.detectAllFaces(video, tinyOpt()).withFaceLandmarks().withFaceDescriptors();
      if (id !== run) return null;
      if (r.length === 1) {
        const m = metrics(r[0]);
        if (front(m) === true) { ds.push(faceapi.euclideanDistance(card, r[0].descriptor)); ms.push(m); shot = grab(); }
      }
      await sleep(120);
    }
    if (ds.length < Math.min(3, need)) return null;
    ds.sort((a, b) => a - b);
    return { d: ds[(ds.length - 1) >> 1], base: { yaw: avg(ms, "yaw"), ear: avg(ms, "ear") }, shot };
  }

  async function session(src) {
    const id = ++run;
    const fail = (t, retry) => {
      if (id !== run) return;
      release(); ring("bad"); say(t, "no"); hint("");
      $("fidRetry").hidden = !(retry && tries + 1 < TRIES);
      if (retry && tries + 1 >= TRIES) say(t + " Bạn đã thử quá nhiều lần, hãy đóng cửa sổ, kiểm tra ảnh CCCD rồi nộp lại.", "no");
    };
    try { await body(id, src, fail); } catch (e) { console.error(e); fail("Có lỗi khi nhận diện khuôn mặt. Hãy thử lại.", true); }
  }

  async function body(id, src, fail) {
    $("fidRetry").hidden = true; dots.forEach((d) => d.classList.remove("on")); ring("");
    say2("Đang chuẩn bị nhận diện…", "Lần đầu cần tải khoảng 12 MB, các lần sau sẽ nhanh hơn.");
    try { await loadAll(); } catch (e) { return fail("Không tải được bộ nhận diện khuôn mặt. Kiểm tra kết nối mạng rồi thử lại.", true); }
    if (id !== run) return;
    if (!(window.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia))
      return fail("Cần mở trang bằng https:// (hoặc localhost) để dùng camera.");
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 } }, audio: false });
    } catch (e) { return fail("Không mở được camera. Hãy cho phép trình duyệt dùng camera rồi bấm Thử lại.", true); }
    if (id !== run) return release();
    video.srcObject = stream; await video.play().catch(() => {});

    say2("Đang đọc khuôn mặt trên CCCD…", "");
    const card = await cardDescriptor(src).catch(() => null);
    if (id !== run) return;
    if (!card) return fail("Không tìm thấy khuôn mặt trong ảnh CCCD mặt trước. Hãy đóng cửa sổ, tải lại ảnh CCCD rõ nét, đủ sáng rồi nộp lại.");

    /* Bước 1: nhìn thẳng + so khớp với CCCD */
    say2("Nhìn thẳng vào camera, đặt mặt trong khung.", "");
    if (!(await waitFor(id, 25000, front))) return fail("Chưa nhận được khuôn mặt rõ nét. Hãy ở nơi đủ sáng, bỏ khẩu trang rồi thử lại.", true);
    say2("Giữ yên, đang đối chiếu với ảnh CCCD…", "");
    const s1 = await sample(id, card, 5);
    if (id !== run) return;
    if (!s1) return fail("Chưa lấy được hình ảnh khuôn mặt đủ rõ. Hãy thử lại.", true);
    const score1 = pct(s1.d);
    if (score1 < FACE_MIN) return fail("Khuôn mặt chỉ khớp " + score1 + "% với ảnh CCCD, chưa đạt " + FACE_MIN + "%. Hãy nhìn thẳng, đủ sáng, bỏ khẩu trang/kính rồi thử lại.", true);
    dots[0].classList.add("on"); ring("ok");

    /* Bước 2: 3 thao tác ngẫu nhiên */
    const b = s1.base;
    const ACT = {
      left:  ["Quay đầu sang trái", (m) => m.yaw - b.yaw > 0.12],
      right: ["Quay đầu sang phải", (m) => b.yaw - m.yaw > 0.12],
      blink: ["Nhắm mắt khoảng 1 giây rồi mở ra", (m) => m.ear < b.ear * 0.7],
      mouth: ["Há miệng", (m) => m.mar > 0.35],
    };
    const neutral = (m) => Math.abs(m.yaw - b.yaw) < 0.07 && m.mar < 0.2 && m.ear > b.ear * 0.85;
    const todo = Object.keys(ACT).sort(() => Math.random() - 0.5).slice(0, 3);
    for (let i = 0; i < 3; i++) {
      const [text, ok] = ACT[todo[i]];
      say2("Khớp " + score1 + "%. Bước " + (i + 1) + "/3: " + text + ".", "");
      let done = await waitFor(id, 12000, ok);
      if (done && todo[i] === "blink") done = await waitFor(id, 5000, (m) => m.ear > b.ear * 0.85);
      if (id !== run) return;
      if (!done) return fail("Chưa nhận được thao tác “" + text + "”. Hãy thử lại.", true);
      dots[i + 1].classList.add("on");
      if (i < 2) { say2("Tốt. Giữ mặt thẳng…", ""); await waitFor(id, 4000, neutral); }
    }

    /* Bước 3: nhìn thẳng lần cuối, đối chiếu lại để chắc chắn vẫn là một người */
    say2("Nhìn thẳng và giữ yên để xác nhận lần cuối.", "");
    if (!(await waitFor(id, 15000, front))) return fail("Chưa xác nhận được lần cuối. Hãy thử lại.", true);
    const s2 = await sample(id, card, 3);
    if (id !== run) return;
    if (!s2) return fail("Chưa lấy được hình ảnh khuôn mặt đủ rõ ở lần cuối. Hãy thử lại.", true);
    const score2 = pct(s2.d);
    if (score2 < FACE_MIN) return fail("Lần xác nhận cuối chỉ khớp " + score2 + "%, chưa đạt " + FACE_MIN + "%. Hãy thử lại.", true);

    const score = Math.min(score1, score2);
    release(); ring("ok"); hint(""); say("Xác thực thành công, khuôn mặt khớp " + score + "% với CCCD.", "yes");
    dots.forEach((d) => d.classList.add("on"));
    await sleep(1200);
    if (id === run) end({ score, at: Date.now(), shot: s1.shot });
  }

  window.faceWarmup = () => loadAll().catch(() => {});   // tải trước thư viện khi khách đang xem lại hồ sơ

  window.faceVerify = (cardSrc) => new Promise((resolve) => {
    if (finish) return resolve(null);
    if (!cardSrc) { (window.toast || alert)("Chưa có ảnh CCCD mặt trước để đối chiếu khuôn mặt."); return resolve(null); }
    finish = resolve; tries = 0; opener = document.activeElement;
    modal.hidden = false; document.documentElement.style.overflow = "hidden";
    $("fidClose").onclick = () => end(null);
    $("fidRetry").onclick = () => { tries++; release(); session(cardSrc); };
    modal.onkeydown = (e) => {
      if (e.key === "Escape") return end(null);
      if (e.key !== "Tab") return;
      const f = [...modal.querySelectorAll("button")].filter((x) => !x.hidden);
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    };
    $("fidClose").focus();
    session(cardSrc);
  });
})();