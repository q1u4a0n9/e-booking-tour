const router = require("express").Router();
const homeController = require("../controllers/home.controller");
const clientRoutes = require("./client/index.route");
const adminRoutes = require("./admin/index.route");

// Kiểm tra sức khỏe: Docker, CI hoặc người vận hành gọi để biết app còn sống không.
router.get("/health", homeController.health);

// Trang quản trị: đường dẫn cố định /admin (không dùng global.pathAdmin như code mẫu).
router.use("/admin", adminRoutes);

// Trang khách.
router.use("/", clientRoutes);

module.exports = router;
