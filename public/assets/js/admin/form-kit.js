// Công cụ form quản trị dùng chung, chuyển từ FE-preview/assets/js/admin/form-kit.js
// (giống public/admin/assets/js/script.js của code mẫu):
// - FilePond: ô tải ảnh đơn (ảnh đại diện, logo) và album ảnh kéo thả đổi thứ tự.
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

  // image(input, { multi, max, defaults: [đường dẫn ảnh đang có] }) trả về:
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
      acceptedFileTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"],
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

  return { image: image };
})();
