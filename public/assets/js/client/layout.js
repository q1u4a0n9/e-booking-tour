// JS chung của trang khách (chuyển phần xử lý sự kiện trong FE-preview/assets/js/client/layout.js).
// Header, footer đã được server render bằng Pug; file này chỉ gắn hành vi.

// Menu trên điện thoại: nút ba gạch mở, bấm ra ngoài thì đóng; mũi tên cạnh danh mục mở danh mục con
// (trên máy tính danh mục con hiện khi rê chuột, bằng CSS).
(function () {
  const button = document.querySelector(".header .inner-menu-mobile");
  const menu = document.querySelector(".header .inner-menu");
  if (!button || !menu) {
    return;
  }

  button.addEventListener("click", () => menu.classList.add("active"));
  menu.addEventListener("click", (event) => {
    if (event.target.closest(".inner-overlay")) {
      menu.classList.remove("active");
    }
    const caret = event.target.closest(".fa-caret-down");
    if (caret) {
      caret.closest("li").classList.toggle("active");
    }
  });
})();

// Form tìm kiếm, bộ lọc (method GET, thuộc tính data-skip-empty): không gửi ô để trống, để địa chỉ kết quả
// gọn (/search?to=Sa+Pa thay vì /search?from=&to=Sa+Pa&guests=&date=).
document.querySelectorAll("form[data-skip-empty]").forEach((form) => {
  const fields = [...form.querySelectorAll("input, select")];
  form.addEventListener("submit", () => {
    fields.forEach((field) => {
      field.disabled = field.value.trim() === "";
    });
  });
  // Bấm Quay lại thì trình duyệt lấy trang từ bộ nhớ: mở lại các ô vừa khóa.
  window.addEventListener("pageshow", () => fields.forEach((field) => {
    field.disabled = false;
  }));
});

// Hàm dùng chung cho JS từng trang khách (chuyển từ U.modal của FE-preview, cùng cách với AdminUI).
window.ClientUI = (function () {
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (text !== undefined) {
      node.textContent = text; // textContent: chữ của người dùng không bao giờ thành HTML
    }
    return node;
  };

  // Hộp thoại. body: chuỗi (hiện thành chữ) hoặc Node. actions: [{ label, cls, onClick }], mặc định nút "Đóng".
  const modal = ({ title, body, actions = [{ label: "Đóng", cls: "btn-light" }] }) => {
    const backdrop = element("div", "modal-backdrop");
    const box = element("div", "modal");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", title);

    const head = element("div", "modal-head");
    const closeButton = element("button", "modal-close");
    closeButton.type = "button";
    closeButton.setAttribute("aria-label", "Đóng");
    closeButton.appendChild(element("i", "fa-solid fa-xmark"));
    head.append(element("h3", "modal-title", title), closeButton);

    const content = element("div", "modal-body");
    content.append(typeof body === "string" ? element("p", "", body) : body);

    const before = document.activeElement; // đóng hộp thoại thì trả con trỏ về nút vừa bấm
    const onKey = (event) => {
      if (event.key === "Escape") {
        close();
      }
    };
    const close = () => {
      backdrop.remove();
      document.removeEventListener("keydown", onKey);
      if (before) {
        before.focus();
      }
    };

    const foot = element("div", "modal-foot");
    actions.forEach((action) => {
      const button = element("button", `btn ${action.cls || "btn-primary"}`, action.label);
      button.type = "button";
      button.addEventListener("click", () => {
        close();
        if (action.onClick) {
          action.onClick();
        }
      });
      foot.appendChild(button);
    });

    closeButton.addEventListener("click", close);
    backdrop.addEventListener("click", (event) => {
      if (event.target === backdrop) {
        close();
      }
    });
    document.addEventListener("keydown", onKey);
    box.append(head, content, foot);
    backdrop.appendChild(box);
    document.body.appendChild(backdrop);
    foot.lastElementChild.focus();
  };

  // Hỏi lại trước khi làm (xóa khỏi giỏ...).
  const confirm = ({ title, body, okLabel, onOk }) => modal({
    title, body, actions: [{ label: "Hủy bỏ", cls: "btn-light" }, { label: okLabel, cls: "btn-danger", onClick: onOk }]
  });

  // Thông báo nhỏ góc màn hình, tự ẩn sau 3,5 giây.
  const ICONS = { success: "fa-circle-check", error: "fa-circle-exclamation", warning: "fa-triangle-exclamation" };
  const toast = (message, type = "success") => {
    let box = document.querySelector(".toast-box");
    if (!box) {
      box = element("div", "toast-box");
      box.setAttribute("role", "status");
      document.body.appendChild(box);
    }
    const item = element("div", `toast toast-${type}`);
    item.append(element("i", `fa-solid ${ICONS[type]}`), element("span", "", message));
    box.appendChild(item);
    setTimeout(() => {
      item.classList.add("is-hide");
      setTimeout(() => item.remove(), 300);
    }, 3500);
  };

  // Gửi JSON, trả về { code, message, ... } của server; mất mạng cũng trả code "error" để nơi gọi xử lý một kiểu.
  const sendJson = async (method, url, body) => {
    try {
      const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      return await response.json();
    } catch {
      return { code: "error", message: "Không kết nối được máy chủ, vui lòng thử lại." };
    }
  };

  return { element, modal, confirm, toast, sendJson };
})();

// Link "Chính sách hủy tour" ở footer: mở hộp thoại, nội dung server render sẵn trong <template>.
document.querySelectorAll("[data-policy]").forEach((link) => {
  const template = document.querySelector("#policy-template");
  link.addEventListener("click", (event) => {
    event.preventDefault();
    window.ClientUI.modal({ title: "Chính sách hủy tour", body: template.content.cloneNode(true) });
  });
});

// Hiệu ứng hiện dần khi cuộn (AOS, như code mẫu): phần tử có data-aos="fade-up". Không tải được thư viện thì bỏ
// thuộc tính data-aos, vì aos.css để các phần tử này mờ hẳn cho tới khi AOS chạy (không bỏ thì trang trắng trơn).
(function () {
  if (window.AOS) {
    window.AOS.init({ once: true }); // once: hiện một lần, cuộn lên lại không ẩn đi
  } else {
    document.querySelectorAll("[data-aos]").forEach((element) => element.removeAttribute("data-aos"));
  }
})();

// Đăng ký nhận tin ở footer (UC08): POST /contact/create; server kiểm tra định dạng, trùng, khôi phục email đã xóa.
// JustValidate (như code mẫu) báo lỗi ngay dưới ô; lỗi server của ô email (trùng) cũng hiện ở đó.
(function () {
  const form = document.querySelector("#email-form");
  if (!form) {
    return;
  }
  const input = form.querySelector("#email-input");
  const button = form.querySelector("button");

  const subscribe = async (email, showError, done) => {
    button.disabled = true; // chống bấm hai lần
    const data = await window.ClientUI.sendJson("POST", "/contact/create", { email });
    button.disabled = false;
    if (data.code === "success") {
      window.ClientUI.toast(data.message);
      form.reset();
      done();
    } else {
      showError(data.message);
    }
  };

  if (window.JustValidate) {
    const validation = new window.JustValidate("#email-form");
    validation
      .addField("#email-input", [
        { rule: "required", errorMessage: "Vui lòng nhập email" },
        { rule: "email", errorMessage: "Email chưa đúng định dạng" }
      ])
      .onSuccess(() => subscribe(
        input.value.trim(),
        (message) => validation.showErrors({ "#email-input": message }),
        () => validation.refresh() // bỏ viền xanh "hợp lệ" của ô vừa xóa trắng
      ));
    return;
  }

  // Không tải được JustValidate: kiểm tra đơn giản rồi báo bằng thông báo nổi.
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const email = input.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      window.ClientUI.toast("Email chưa đúng định dạng", "error");
      input.focus();
      return;
    }
    subscribe(email, (message) => window.ClientUI.toast(message, "warning"), () => {});
  });
})();
