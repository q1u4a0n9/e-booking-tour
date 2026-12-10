// Làm sạch HTML do TinyMCE soạn (mô tả danh mục, thông tin tour, lịch trình) trước khi lưu.
// Nội dung này sau đó được hiện nguyên dạng HTML ở trang khách (GĐ4), nên nếu không lọc thì
// ai gửi thẳng request có thẻ <script> hay onerror="..." sẽ chạy được mã trên máy khách (XSS lưu trữ).
// Dùng thư viện xss (js-xss) theo kiểu "danh sách cho phép": chỉ giữ thẻ, thuộc tính TinyMCE dùng
// để định dạng chữ, bảng, ảnh, liên kết; mọi thứ khác bị bỏ.
const xss = require("xss");

const TEXT = ["style"];
const WHITE_LIST = {
  p: TEXT, br: [], hr: [], span: TEXT, div: TEXT, blockquote: TEXT, pre: [], code: [],
  h1: TEXT, h2: TEXT, h3: TEXT, h4: TEXT, h5: TEXT, h6: TEXT,
  strong: [], b: [], em: [], i: [], u: [], s: [], sub: [], sup: [],
  ul: TEXT, ol: TEXT, li: TEXT,
  a: ["href", "target", "rel", "title"],
  img: ["src", "alt", "width", "height"],
  figure: [], figcaption: [],
  table: ["style", "border"], thead: [], tbody: [], tfoot: [], tr: TEXT,
  th: ["colspan", "rowspan", "style"], td: ["colspan", "rowspan", "style"], caption: []
};

const filter = new xss.FilterXSS({
  whiteList: WHITE_LIST,
  stripIgnoreTag: true,                  // thẻ không có trong danh sách: bỏ thẻ, giữ chữ bên trong
  stripIgnoreTagBody: ["script", "style"], // riêng script, style: bỏ cả nội dung
  // Chỉ giữ vài kiểu CSS định dạng (căn lề, màu chữ, độ rộng bảng), bỏ mọi kiểu khác.
  css: { whiteList: { "text-align": true, color: true, "background-color": true, width: true } },
  // Ảnh chỉ nhận đường dẫn https (ảnh tải lên Cloudinary). Thư viện đã tự bỏ "javascript:" trong href, src.
  safeAttrValue: (tag, name, value, cssFilter) => {
    const safe = xss.safeAttrValue(tag, name, value, cssFilter);
    if (tag === "img" && name === "src" && !/^https:\/\//i.test(safe)) {
      return "";
    }
    return safe;
  }
});

module.exports.cleanHtml = (html) => filter.process(String(html || ""));
