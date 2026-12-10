// TourAdminController (CLS-05): quản lý tour ở trang quản trị (UC15, màn hình A5, A6).
// list/create/update/softDelete/restore/destroy theo sơ đồ lớp; createPage/editPage là trang form (GET);
// changeMulti là đổi trạng thái hoặc xóa nhiều, trash là trang thùng rác (bản Thiết kế mục 4.2).
const catalogService = require("../../services/catalog.service");
const departureService = require("../../services/departure.service");
const { queryString } = require("../../helpers/pagination.helper");
const { FORBIDDEN_MESSAGE } = require("../../middlewares/permission.middleware");

const LIST_URL = "/admin/tour/list";
const str = (value) => (typeof value === "string" ? value : "");

// Nút nào được hiện trên trang (server vẫn kiểm quyền ở từng route).
const buttons = (account) => ({
  create: account.can("tour-create"),
  edit: account.can("tour-edit"),
  delete: account.can("tour-delete"),
  trash: account.can("tour-trash"),
  departures: account.can("departure-view")
});

// GET /admin/tour/list?keyword=&categoryId=&status=&createdBy=&dateFrom=&dateTo=&page=
module.exports.list = async (req, res) => {
  const filter = {
    keyword: str(req.query.keyword),
    categoryId: str(req.query.categoryId),
    status: str(req.query.status),
    createdBy: str(req.query.createdBy),
    dateFrom: str(req.query.dateFrom),
    dateTo: str(req.query.dateTo)
  };
  const [{ tours, pagination }, categoryOptions, creators] = await Promise.all([
    catalogService.listTours({ ...filter, page: str(req.query.page) }),
    catalogService.categoryOptions(),
    catalogService.tourCreators()
  ]);
  // Cột "Lịch khởi hành": số lịch đang mở bán / tổng số lịch, ngày đi gần nhất (như FE-preview).
  const summary = await departureService.summaryByTours(tours.map((t) => t._id));

  res.render("admin/pages/tour-list", {
    pageTitle: "Quản lý tour",
    activeMenu: "tour",
    tours,
    summary,
    pagination,
    filter,
    baseQuery: queryString(filter),
    categoryOptions,
    creators,
    can: buttons(req.account)
  });
};

const renderForm = async (res, { title, tourData, formAction, formMethod, canDepartures }) => {
  const [categoryOptions, cities] = await Promise.all([catalogService.categoryOptions(), catalogService.cityOptions()]);
  res.render("admin/pages/tour-form", {
    pageTitle: title,
    activeMenu: "tour",
    tourData,
    categoryOptions,
    cities,
    formAction,
    formMethod,
    canDepartures
  });
};

// GET /admin/tour/create
module.exports.createPage = (req, res) => renderForm(res, {
  title: "Thêm tour",
  tourData: {
    code: "", name: "", categoryId: "", status: "active", position: "", locations: [], destination: "",
    time: "", vehicle: "", domestic: true, avatar: "", images: [], information: "",
    schedules: [{ title: "Ngày 1: ", description: "" }]
  },
  formAction: "/admin/tour/create",
  formMethod: "POST",
  canDepartures: false
});

// POST /admin/tour/create (body đã qua Joi; req.files: avatar, images)
// Tạo xong: người được thêm lịch thì chuyển sang trang lịch khởi hành của tour và mở hộp thoại
// "Thêm lịch" (tour chỉ mở bán khi có lịch, như FE-preview); người khác về danh sách tour.
module.exports.create = async (req, res) => {
  const tour = await catalogService.saveTour(req.body, req.account, null, req.files);
  const canAddDeparture = req.account.can("departure-edit");
  res.json({
    code: "success",
    message: canAddDeparture ? `Đã tạo tour ${tour.code}. Thêm lịch khởi hành để mở bán.` : `Đã tạo tour ${tour.code}.`,
    redirect: canAddDeparture ? `/admin/tour/${tour._id}/departures?add=1` : LIST_URL
  });
};

// GET /admin/tour/edit/:id
module.exports.editPage = async (req, res) => {
  const tour = await catalogService.getTour(req.params.id);
  await renderForm(res, {
    title: "Sửa tour",
    tourData: tour,
    formAction: `/admin/tour/edit/${tour._id}`,
    formMethod: "PATCH",
    canDepartures: req.account.can("departure-view")
  });
};

// PATCH /admin/tour/edit/:id
module.exports.update = async (req, res) => {
  const tour = await catalogService.saveTour(req.body, req.account, req.params.id, req.files);
  res.json({ code: "success", message: `Đã lưu tour ${tour.code}.`, redirect: LIST_URL });
};

// PATCH /admin/tour/delete/:id: chuyển vào thùng rác (xóa mềm).
module.exports.softDelete = async (req, res) => {
  const tour = await catalogService.softDelete(req.params.id, req.account);
  res.json({ code: "success", message: `Đã chuyển tour ${tour.code} vào thùng rác.` });
};

// PATCH /admin/tour/change-multi { action: "active" | "inactive" | "delete", ids }
// Route cho qua khi có tour-edit HOẶC tour-delete; ở đây kiểm đúng quyền của từng hành động.
module.exports.changeMulti = async (req, res) => {
  const { action, ids } = req.body;
  const needed = action === "delete" ? "tour-delete" : "tour-edit";
  if (!req.account.can(needed)) {
    return res.status(403).json({ code: "error", message: FORBIDDEN_MESSAGE });
  }
  const count = await catalogService.changeMultiTour(action, ids, req.account);
  const done = { active: "chuyển sang Hoạt động", inactive: "chuyển sang Dừng hoạt động", delete: "chuyển vào thùng rác" }[action];
  return res.json({ code: "success", message: `Đã ${done} ${count} tour.` });
};

// GET /admin/tour/trash?keyword=&page=: thùng rác (A7).
module.exports.trash = async (req, res) => {
  const keyword = str(req.query.keyword);
  const { tours, pagination } = await catalogService.listTrash({ keyword, page: str(req.query.page) });
  res.render("admin/pages/tour-trash", {
    pageTitle: "Thùng rác tour",
    activeMenu: "tour",
    tours,
    pagination,
    keyword,
    baseQuery: queryString({ keyword })
  });
};

// PATCH /admin/tour/undo/:id { status?: "inactive" }: khôi phục (và dừng hoạt động nếu chọn).
module.exports.restore = async (req, res) => {
  const tour = await catalogService.restore(req.params.id, req.account, req.body.status);
  const message = req.body.status === "inactive"
    ? `Đã khôi phục tour ${tour.code} và chuyển sang Dừng hoạt động.`
    : `Đã khôi phục tour ${tour.code}.`;
  res.json({ code: "success", message });
};

// PATCH /admin/tour/delete-destroy/:id: xóa vĩnh viễn (R08: tour đã có đơn thì 409).
module.exports.destroy = async (req, res) => {
  const tour = await catalogService.destroy(req.params.id);
  res.json({ code: "success", message: `Đã xóa vĩnh viễn tour ${tour.code} và các lịch khởi hành của tour.` });
};
