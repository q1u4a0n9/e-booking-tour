// Cấu hình ESLint (kiểu "flat config" của ESLint 9 trở lên).
// ESLint đọc code mà không chạy nó, báo lỗi như biến khai báo mà không dùng,
// dùng biến chưa khai báo, so sánh == dễ nhầm... CI chạy "yarn lint" mỗi lần push.
const js = require("@eslint/js");
const globals = require("globals");

module.exports = [
  // Bỏ qua thư mục không phải code của mình.
  { ignores: ["node_modules/", "coverage/"] },

  // Bộ luật khuyên dùng của ESLint.
  js.configs.recommended,

  // Code server: Node.js, kiểu module CommonJS (require / module.exports).
  {
    files: ["**/*.js"],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: "commonjs",
      globals: { ...globals.node }
    },
    rules: {
      eqeqeq: "error",       // bắt buộc === thay vì == (tránh "1" == 1 là true)
      "no-var": "error",     // dùng let/const thay cho var
      "prefer-const": "error" // biến không gán lại thì khai báo const
    }
  },

  // JS chạy trên trình duyệt (public/): có document, window...; nạp bằng thẻ <script> thường.
  {
    files: ["public/**/*.js"],
    languageOptions: {
      sourceType: "script",
      // JustValidate: thư viện kiểm tra form nạp từ CDN trong layout quản trị (như code mẫu).
      globals: { ...globals.browser, JustValidate: "readonly" }
    }
  },

  // File test: cho phép các hàm toàn cục của Jest (describe, test, expect, jest).
  {
    files: ["tests/**/*.js"],
    languageOptions: {
      globals: { ...globals.jest }
    }
  }
];
