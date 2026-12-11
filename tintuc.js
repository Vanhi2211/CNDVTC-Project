// ==========================================
// UNIFUND - CHỨC NĂNG TRANG TIN TỨC
// Nội dung bài viết nằm trong các thẻ <template> ở HTML.
// File JS chỉ xử lý mở và đóng cửa sổ "Đọc tiếp".
// ==========================================

const articleModal = document.getElementById("articleModal");
const modalContent = document.getElementById("modalContent");

// Mở bài viết khi người dùng nhấn nút Đọc tiếp
document.querySelectorAll(".read-more").forEach(button => {
    button.addEventListener("click", function () {
        const articleId = this.dataset.article;
        const articleTemplate = document.getElementById(articleId);

        if (!articleTemplate) {
            console.error("Không tìm thấy nội dung bài viết:", articleId);
            return;
        }

        // Sao chép nội dung từ template HTML vào cửa sổ chi tiết
        modalContent.innerHTML = "";
        modalContent.appendChild(articleTemplate.content.cloneNode(true));

        articleModal.classList.add("is-open");
        articleModal.setAttribute("aria-hidden", "false");
        document.body.style.overflow = "hidden";

        articleModal.querySelector(".modal-close").focus();
    });
});

// Đóng khi nhấn nút X hoặc vùng nền tối
articleModal.addEventListener("click", function (event) {
    if (event.target.hasAttribute("data-close-modal")) {
        closeArticleModal();
    }
});

// Đóng khi nhấn phím Escape
document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && articleModal.classList.contains("is-open")) {
        closeArticleModal();
    }
});

function closeArticleModal() {
    articleModal.classList.remove("is-open");
    articleModal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
}
