const router = require("express").Router();
const homeController = require("../controllers/home.controller");

// Trang chào của khung dự án.
router.get("/", homeController.index);

// Kiểm tra sức khỏe: Docker, CI hoặc người vận hành gọi để biết app còn sống không.
router.get("/health", homeController.health);

module.exports = router;
