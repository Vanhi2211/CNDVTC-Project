// Lấy id bài viết từ URL, ví dụ: baiviet.html?id=article-2
const params = new URLSearchParams(window.location.search);
const articleId = params.get("id") || "article-1";

const container = document.getElementById("articleContent");
const template = document.getElementById(articleId);

if (template) {
    container.appendChild(template.content.cloneNode(true));

    // Đổi tiêu đề tab theo tên bài viết
    const title = container.querySelector("h1");
    if (title) document.title = title.textContent + " | UniFund";
} else {
    container.innerHTML = `
        <h1>Không tìm thấy bài viết</h1>
        <p>Bài viết bạn tìm không tồn tại hoặc đã bị xóa.</p>`;
}

window.scrollTo(0, 0);