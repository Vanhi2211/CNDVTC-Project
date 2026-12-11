/* ================= FILE: js/chatbox.js (gọi AI qua Cloudflare Worker, không để lộ key) ================= */
document.addEventListener("DOMContentLoaded", () => {
  // 1. Giao diện Chatbox màu xanh ngọc UniFund
  const chatbotHTML = `
    <div id="unifund-chatbot">
        <button id="chat-toggle-btn" title="Trợ lý tài chính UniFund">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                <path d="M8 10h.01"></path>
                <path d="M12 10h.01"></path>
                <path d="M16 10h.01"></path>
            </svg>
        </button>

        <div id="chat-window" class="hidden">
            <div class="chat-header">
                <div class="chat-title">
                    <div class="bot-avatar">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M22 10v6M2 10l10-5 10 5-10 5z"></path>
                            <path d="M6 12v5c3 3 9 3 12 0v-5"></path>
                        </svg>
                    </div>
                    <div>
                        <h4>Trợ lý AI UniFund</h4>
                        <small><span class="status-dot"></span> Sẵn sàng giải đáp mọi câu hỏi</small>
                    </div>
                </div>
                <button id="chat-close-btn" title="Đóng">&times;</button>
            </div>

            <div id="chat-messages">
                <div class="message bot-message">
                    Chào bạn! Tôi là trợ lý <strong>UniFund</strong>. Tôi có thể giúp gì cho bạn?
                </div>
            </div>

            <div class="chat-suggestions">
                <button class="suggestion-btn">Tra cứu mức vay theo trường</button>
                <button class="suggestion-btn">Cần chuẩn bị hồ sơ gì?</button>
                <button class="suggestion-btn">Quy trình duyệt ngân hàng?</button>
            </div>

            <div class="chat-input-area">
                <input type="text" id="chat-input" placeholder="Hỏi bất cứ điều gì..." autocomplete="off" />
                <button id="chat-send-btn" title="Gửi">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <line x1="22" y1="2" x2="11" y2="13"></line>
                        <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                    </svg>
                </button>
            </div>
        </div>
    </div>`;

  document.body.insertAdjacentHTML("beforeend", chatbotHTML);

  const CHAT_API = "https://cndvtc.27a4043367.workers.dev";

  const SYSTEM_PROMPT = `
    Bạn là Trợ lý AI của website UniFund - nền tảng hỗ trợ sinh viên tra cứu và kết nối vay vốn học phí với ngân hàng.
    Quy trình và tính năng thật của website UniFund:
    - Nền tảng hoạt động: Chỉ hoạt động trực tuyến trên WEBSITE (không có app điện thoại, tuyệt đối không nhắc tới tải app).
    - Vai trò trung gian kết nối: UniFund không trực tiếp cho vay mà giúp sinh viên:
      1. Tra cứu mức học phí và gợi ý khoản vay phù hợp dựa theo trường Đại học/Cao đẳng sinh viên đang theo học.
      2. Hướng dẫn chi tiết các giấy tờ, thủ tục cần chuẩn bị cho bộ hồ sơ vay.
      3. Tiếp nhận hồ sơ trực tuyến tại mục "Hồ sơ vay vốn" (Trang cá nhân) và chuyển hồ sơ sang ngân hàng đối tác làm việc.
      4. Cập nhật và gửi lại kết quả phản hồi (được duyệt hay không được thông qua) từ ngân hàng về cho sinh viên.
    - Công cụ hỗ trợ: Có tính năng "Mô phỏng khoản vay" trên thanh menu để sinh viên ước tính kế hoạch trả nợ.
    -Nếu có câu hỏi bảo tính lãi suất mà ko nói rõ là bao nhiêu thì hãy nhớ 6,24%/năm và 0,52%/ tháng. Hãy áp dụng mức ãi suất như này để tính toán.
    Nguyên tắc trả lời:
        Nguyên tắc trả lời:
    - Ngắn gọn, đi thẳng vào câu hỏi (tối đa 3-4 câu hoặc gạch đầu dòng ngắn), dùng tiếng Việt thân thiện, tự nhiên.
    - Với câu hỏi về UniFund, vay vốn, hồ sơ: trả lời đúng theo quy trình ở trên, không bịa lãi suất cố định hay tính năng không có.
    - Với câu hỏi kiến thức chung hoặc thuật ngữ (ví dụ OCR, CCCD, lãi suất là gì), cứ trả lời bình thường bằng kiến thức của bạn, rồi nếu liên quan thì nói thêm cách nó áp dụng trong UniFund (ví dụ OCR dùng để tự đọc thông tin từ ảnh CCCD/thẻ sinh viên khi nộp hồ sơ).
    - Không từ chối câu hỏi vô hại chỉ vì nó không thuộc UniFund.
    - Tuyệt đối không dùng LaTeX hay ký hiệu toán như \[ \], \( \), \text{}, \frac{}{}, \times. Viết công thức bằng chữ thường, ví dụ: Tổng trả = Vốn × (1 + lãi suất)^10, hoặc Mỗi kỳ = P × r ÷ (1 − (1 + r)^−n). Viết số tiền kiểu 30.000.000 ₫.
    `;

  const toggleBtn = document.getElementById("chat-toggle-btn");
  const closeBtn = document.getElementById("chat-close-btn");
  const chatWindow = document.getElementById("chat-window");
  const chatMessages = document.getElementById("chat-messages");
  const chatInput = document.getElementById("chat-input");
  const sendBtn = document.getElementById("chat-send-btn");
  const suggestionBtns = document.querySelectorAll(".suggestion-btn");

  // Lưu lịch sử hội thoại để AI nhớ ngữ cảnh
  let conversationHistory = [{ role: "system", content: SYSTEM_PROMPT }];

  toggleBtn.addEventListener("click", () => {
    chatWindow.classList.toggle("hidden");
    if (!chatWindow.classList.contains("hidden")) chatInput.focus();
  });

  closeBtn.addEventListener("click", () => {
    chatWindow.classList.add("hidden");
  });

  function cleanMath(s) {
    return s
      .replace(/\\\[|\\\]|\\\(|\\\)/g, "")
      .replace(/\\text\{([^}]*)\}/g, "$1")
      .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, "($1) ÷ ($2)")
      .replace(/\\times|\\cdot/g, "×")
      .replace(/\\div/g, "÷")
      .replace(/\\left|\\right/g, "")
      .replace(/\^\{([^}]*)\}/g, "^($1)")
      .replace(/\\/g, "");
  }

  function formatText(text) {
    const safe = cleanMath(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    return safe
      .replace(/```[a-z]*\n?([\s\S]*?)```/g, "$1") // khối code ```
      .replace(/`([^`\n]+)`/g, "<strong>$1</strong>") // `code` -> in đậm
      .replace(/^#{1,4}\s*(.+)$/gm, "<strong>$1</strong>") // tiêu đề ###
      .replace(/^\s*[-*]\s+/gm, "• ") // gạch đầu dòng -> chấm tròn
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>")
      .replace(/\n/g, "<br>");
  }

  function appendMessage(text, sender, isTyping = false) {
    const msgDiv = document.createElement("div");
    msgDiv.classList.add(
      "message",
      sender === "user" ? "user-message" : "bot-message",
    );
    if (isTyping) msgDiv.classList.add("typing-indicator");
    msgDiv.innerHTML = formatText(text);
    chatMessages.appendChild(msgDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return msgDiv;
  }

  // Gọi AI qua Worker (key nằm bí mật trên Cloudflare)
  async function askRealAI(userText) {
    conversationHistory.push({ role: "user", content: userText });
    try {
      const response = await fetch(CHAT_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: conversationHistory }),
      });
      const data = await response.json();
      if (data.error) {
        console.error("Groq API Error:", data.error);
        conversationHistory.pop();
        return "Trợ lý đang bận, bạn thử lại sau ít phút nhé.";
      }
      const reply = data.choices[0].message.content;
      conversationHistory.push({ role: "assistant", content: reply });
      return reply;
    } catch (err) {
      console.error(err);
      conversationHistory.pop();
      return "Không kết nối được trợ lý, bạn kiểm tra mạng rồi thử lại nhé.";
    }
  }

  async function handleSend(customText = null) {
    const text = customText || chatInput.value.trim();
    if (!text) return;

    appendMessage(text, "user");
    if (!customText) chatInput.value = "";

    const typingMsg = appendMessage("AI đang suy nghĩ...", "bot", true);
    const reply = await askRealAI(text);

    typingMsg.remove();
    appendMessage(reply, "bot");
  }

  sendBtn.addEventListener("click", () => handleSend());
  chatInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") handleSend();
  });
  suggestionBtns.forEach((btn) => {
    btn.addEventListener("click", () => handleSend(btn.textContent));
  });
});
