const router = require("express").Router();
const homeController = require("../controllers/home.controller");
const adminRoutes = require("./admin/index.route");

// Trang chào của khung dự án.
router.get("/", homeController.index);

// Kiểm tra sức khỏe: Docker, CI hoặc người vận hành gọi để biết app còn sống không.
router.get("/health", homeController.health);

// Trang quản trị: đường dẫn cố định /admin (không dùng global.pathAdmin như code mẫu).
router.use("/admin", adminRoutes);

module.exports = router;
