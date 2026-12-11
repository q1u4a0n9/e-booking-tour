// Công cụ form quản trị dùng chung, chuyển từ FE-preview/assets/js/admin/form-kit.js
// (giống public/admin/assets/js/script.js của code mẫu):
// - FilePond: ô tải ảnh đơn (ảnh đại diện, logo) và album ảnh kéo thả đổi thứ tự.
// - TinyMCE: trình soạn thảo cho mô tả danh mục, thông tin tour, từng ngày lịch trình.
// - SortableJS: kéo đổi thứ tự lịch trình.
// Bản FE-preview lưu ảnh dạng data URL; bản thật gửi file lên server (multer) để server
// đưa lên Cloudinary (UploadService), ảnh cũ chỉ gửi lại đường dẫn chứ không tải lại file.
// Thư viện nạp qua CDN (views/admin/mixins/form-kit.pug); mất mạng thì lùi về ô chọn file thường.
window.FormKit = (function () {
  const MAX_SIZE = "5MB"; // cùng giới hạn với multer ở server
  const NEW_IMAGE = "new"; // cùng quy ước với UploadService.resolveImages
  let registered = false;

  const LABELS = {
    labelIdle: "+", labelFileLoading: "Đang tải", labelFileLoadError: "Không tải được ảnh",
    labelFileProcessing: "Đang xử lý", labelTapToCancel: "bấm để hủy", labelTapToRetry: "bấm để thử lại",
    labelTapToUndo: "bấm để hoàn tác", labelButtonRemoveItem: "Xóa", labelButtonAbortItemLoad: "Hủy",
    labelButtonRetryItemLoad: "Thử lại", labelFileTypeNotAllowed: "Chỉ nhận file ảnh",
    fileValidateTypeLabelExpectedTypes: "JPG, PNG, WEBP, GIF", labelInvalidField: "Có file không hợp lệ",
    labelMaxFileSizeExceeded: "Ảnh quá lớn", labelMaxFileSize: "Tối đa {filesize}"
  };

  const register = () => {
    if (registered) {
      return;
    }
    ["FilePondPluginImagePreview", "FilePondPluginFileValidateType", "FilePondPluginFileValidateSize"]
      .forEach((name) => window[name] && window.FilePond.registerPlugin(window[name]));
    registered = true;
  };

  // image(input, { multi, max, types, defaults: [đường dẫn ảnh đang có] }) trả về:
  //   value()             : giá trị gửi trong payload. Ảnh đơn: đường dẫn ảnh cũ đang giữ, "" nếu đã bỏ.
  //                         Album: danh sách theo thứ tự đang hiện, ảnh cũ là đường dẫn, ảnh mới là "new".
  //   append(formData, f) : thêm các file ảnh mới vào FormData ở ô f, đúng thứ tự các chữ "new".
  const image = (input, options = {}) => {
    const multi = Boolean(options.multi);
    const defaults = (options.defaults || []).filter(Boolean);

    if (!window.FilePond) {
      // Không tải được FilePond: ô chọn file thường, ảnh cũ được giữ, file chọn thêm thay (ảnh đơn)
      // hoặc nối vào cuối album.
      input.classList.add("is-plain-file");
      const files = () => [...(input.files || [])];
      return {
        value: () => {
          if (multi) {
            return [...defaults, ...files().map(() => NEW_IMAGE)];
          }
          return files().length ? "" : (defaults[0] || "");
        },
        append: (formData, field) => {
          (multi ? files() : files().slice(0, 1)).forEach((file) => formData.append(field, file));
        }
      };
    }

    register();
    const pond = window.FilePond.create(input, {
      ...LABELS,
      allowMultiple: multi,
      allowReorder: multi,
      maxFiles: multi ? (options.max || 10) : 1,
      credits: false,
      acceptedFileTypes: options.types || ["image/jpeg", "image/png", "image/webp", "image/gif"],
      maxFileSize: MAX_SIZE,
      // Ảnh đang có: FilePond tải về để hiện ảnh xem trước; metadata.src giữ đường dẫn gốc.
      files: defaults.map((url) => ({ source: url, options: { type: "local", metadata: { src: url } } })),
      server: {
        load: (source, load, error) => {
          fetch(source)
            .then((response) => {
              if (!response.ok) {
                throw new Error(String(response.status));
              }
              return response.blob();
            })
            .then(load)
            .catch(() => error("Không tải được ảnh"));
        }
      }
    });

    const LOAD_ERROR = window.FilePond.FileStatus.LOAD_ERROR;
    // Ảnh cũ (có src) luôn được giữ kể cả khi xem trước lỗi, để lưu form không làm mất ảnh;
    // ảnh mới bị FilePond từ chối (sai loại, quá lớn) thì bỏ.
    const items = () => pond.getFiles().filter((item) => item.getMetadata("src") || item.status !== LOAD_ERROR);

    return {
      pond: pond,
      value: () => {
        const list = items().map((item) => item.getMetadata("src") || NEW_IMAGE);
        if (multi) {
          return list;
        }
        return list.length && list[0] !== NEW_IMAGE ? list[0] : "";
      },
      append: (formData, field) => {
        items()
          .filter((item) => !item.getMetadata("src"))
          .forEach((item) => formData.append(field, item.file, item.file.name));
      }
    };
  };

  // Tải một ảnh của TinyMCE lên server, trả về đường dẫn ảnh (TinyMCE 7: hàm trả Promise).
  const uploadImage = async (blobInfo) => {
    const formData = new FormData();
    formData.append("file", blobInfo.blob(), blobInfo.filename());
    let data;
    try {
      const response = await fetch("/admin/upload/image", { method: "POST", body: formData });
      data = await response.json();
    } catch {
      throw { message: "Không kết nối được máy chủ, vui lòng thử lại.", remove: true };
    }
    if (!data.location) {
      throw { message: data.message || "Không tải được ảnh lên.", remove: true };
    }
    return data.location;
  };

  // editor(textarea, { height }): TinyMCE bản GPL, cấu hình như tinymce-config.js của code mẫu.
  // Không tải được TinyMCE thì giữ textarea thường (vẫn nhập được nội dung chữ).
  // Không có nút chèn video như code mẫu: server bỏ thẻ iframe, video khi làm sạch HTML (cleanHtml).
  let seq = 0;
  const editor = (textarea, options = {}) => {
    if (!textarea.id) {
      seq += 1;
      textarea.id = `mce_${Date.now()}_${seq}`;
    }
    if (!window.tinymce) {
      textarea.classList.add("is-plain-editor");
      return null;
    }
    window.tinymce.init({
      target: textarea,
      license_key: "gpl",
      promotion: false,
      branding: false,
      height: options.height || 320,
      entity_encoding: "raw",
      plugins: "charmap emoticons help image link lists advlist preview searchreplace table wordcount",
      toolbar: "undo redo | styles | bold italic | alignleft aligncenter alignright alignjustify | outdent indent | numlist bullist | link image table | charmap emoticons | preview searchreplace | help",
      content_style: "body{font-family:'Nunito Sans',Arial,sans-serif;font-size:14px;line-height:1.6}",
      // Ảnh chèn trong nội dung (nút ảnh, kéo thả, dán): gửi lên POST /admin/upload/image (Cloudinary),
      // nội dung chỉ lưu đường dẫn https. Code mẫu dùng images_upload_url; ở đây tự gửi để hiện
      // đúng câu lỗi tiếng Việt của server (ảnh quá 5 MB, chưa cấu hình Cloudinary...).
      images_file_types: "jpg,jpeg,png,webp,gif",
      images_upload_handler: uploadImage
    });
    return textarea.id;
  };

  // Gọi trước khi đọc nội dung để lưu: đợi mọi ảnh trong các ô soạn thảo tải lên xong. Bấm lưu lúc ảnh
  // đang tải dở thì ảnh còn là chuỗi base64 rất dài nằm trong nội dung, server báo "Nội dung quá dài".
  // Trả về false nếu còn ảnh chưa lên được (TinyMCE đã tự báo lý do và gỡ ảnh đó ra).
  const imagesReady = async () => {
    const editors = window.tinymce ? window.tinymce.get() : [];
    const results = await Promise.all(editors.map((item) => item.uploadImages()));
    return results.flat().every((result) => result.status)
      && editors.every((item) => !/<img[^>]+src="(data|blob):/i.test(item.getContent()));
  };

  // Nội dung HTML của ô soạn thảo (hoặc của textarea thường khi không có TinyMCE).
  const html = (textarea) => {
    const instance = window.tinymce && textarea.id ? window.tinymce.get(textarea.id) : null;
    return instance ? instance.getContent() : textarea.value;
  };

  // Gỡ trình soạn thảo (khi xóa hoặc kéo thả một ngày lịch trình).
  const removeEditor = (textarea) => {
    const instance = window.tinymce && textarea.id ? window.tinymce.get(textarea.id) : null;
    if (instance) {
      instance.save();
      instance.remove();
    }
  };

  // schedule(box, list): khối "Lịch trình từng ngày" (như .inner-schedule của code mẫu):
  // kéo biểu tượng mũi tên để đổi thứ tự (SortableJS), thùng rác để xóa, mũi tên xuống để thu gọn,
  // nút "Thêm ngày". Trả về { get(): [{ title, description }] }.
  const schedule = (box, list) => {
    box.classList.add("sched");
    box.innerHTML = '<div class="inner-schedule-list"></div>'
      + '<button type="button" class="btn btn-light btn-sm inner-schedule-create"><i class="fa-solid fa-plus"></i>Thêm ngày</button>';
    const wrap = box.querySelector(".inner-schedule-list");

    const add = (day, focus) => {
      const item = document.createElement("div");
      item.className = "inner-schedule-item";
      item.innerHTML = '<div class="inner-schedule-head">'
        + '<button type="button" class="inner-schedule-button inner-move" title="Kéo để đổi thứ tự" aria-label="Kéo để đổi thứ tự"><i class="fa-solid fa-arrows-up-down-left-right"></i></button>'
        + '<input type="text" class="form-control" data-title maxlength="200" placeholder="Ví dụ: Ngày 1: Hà Nội – Sa Pa" aria-label="Tiêu đề ngày">'
        + '<button type="button" class="inner-schedule-button inner-remove" title="Xóa ngày này" aria-label="Xóa ngày này"><i class="fa-regular fa-trash-can"></i></button>'
        + '<button type="button" class="inner-schedule-button inner-more" title="Thu gọn / mở rộng" aria-label="Thu gọn hoặc mở rộng"><i class="fa-solid fa-angle-down"></i></button>'
        + '</div><div class="inner-schedule-body"><textarea aria-label="Nội dung ngày"></textarea></div>';
      // Gán bằng .value (không ghép vào chuỗi HTML) để nội dung không chèn được thẻ lạ vào trang.
      item.querySelector("[data-title]").value = day.title || "";
      item.querySelector("textarea").value = day.description || "";
      wrap.appendChild(item);
      editor(item.querySelector("textarea"), { height: 260 });
      if (focus) {
        item.querySelector("[data-title]").focus();
      }
    };

    (list && list.length ? list : [{ title: "Ngày 1: ", description: "" }]).forEach((day) => add(day));
    box.querySelector(".inner-schedule-create").addEventListener("click", () => {
      add({ title: `Ngày ${wrap.children.length + 1}: `, description: "" }, true);
    });
    wrap.addEventListener("click", (event) => {
      const item = event.target.closest(".inner-schedule-item");
      if (!item) {
        return;
      }
      if (event.target.closest(".inner-more")) {
        item.classList.toggle("hidden");
      }
      if (event.target.closest(".inner-remove")) {
        if (wrap.children.length <= 1) {
          window.AdminUI.toast("Lịch trình cần ít nhất một ngày.", "warning");
          return;
        }
        removeEditor(item.querySelector("textarea"));
        item.remove();
      }
    });

    if (window.Sortable) {
      // TinyMCE nằm trong iframe, kéo thả làm mất nội dung nên gỡ trình soạn thảo khi bắt đầu kéo
      // rồi gắn lại khi thả (như code mẫu).
      new window.Sortable(wrap, {
        handle: ".inner-move",
        animation: 150,
        onStart: (event) => removeEditor(event.item.querySelector("textarea")),
        onEnd: (event) => editor(event.item.querySelector("textarea"), { height: 260 })
      });
    } else {
      wrap.querySelectorAll(".inner-move").forEach((button) => {
        button.hidden = true;
      });
    }

    return {
      get: () => [...wrap.children].map((item) => ({
        title: item.querySelector("[data-title]").value.trim(),
        description: html(item.querySelector("textarea"))
      }))
    };
  };

  return { image: image, editor: editor, html: html, imagesReady: imagesReady, removeEditor: removeEditor, schedule: schedule };
})();
