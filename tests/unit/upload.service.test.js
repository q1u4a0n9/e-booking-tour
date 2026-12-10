// Unit test UploadService (CLS-05): Cloudinary giả, không gọi mạng.
jest.mock("cloudinary", () => ({ v2: { config: jest.fn(), uploader: { upload_stream: jest.fn() } } }));

const cloudinary = require("cloudinary").v2;
const uploadService = require("../../services/upload.service");

const ENV_KEYS = ["CLOUDINARY_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"];
const saved = {};
const file = (name = "anh.jpg") => ({ originalname: name, mimetype: "image/jpeg", buffer: Buffer.from("anh") });

// upload_stream giả: gọi callback với kết quả cho trước khi stream.end() được gọi.
const mockStream = (error, result) => {
  cloudinary.uploader.upload_stream.mockImplementation((options, callback) => ({
    end: jest.fn(() => callback(error, result))
  }));
};

beforeAll(() => ENV_KEYS.forEach((key) => {
  saved[key] = process.env[key];
}));
afterAll(() => ENV_KEYS.forEach((key) => {
  if (saved[key] === undefined) {
    delete process.env[key];
  } else {
    process.env[key] = saved[key];
  }
}));

beforeEach(() => {
  jest.clearAllMocks();
  process.env.CLOUDINARY_NAME = "demo";
  process.env.CLOUDINARY_API_KEY = "key";
  process.env.CLOUDINARY_API_SECRET = "secret";
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => console.error.mockRestore());

describe("UploadService.upload", () => {
  test("upload_DuBienMoiTruong_TraDuongDanHttpsVaLuuDungThuMuc", async () => {
    // Arrange
    mockStream(null, { secure_url: "https://res.cloudinary.com/demo/a.jpg" });

    // Act
    const url = await uploadService.upload(file(), "avatars");

    // Assert
    expect(url).toBe("https://res.cloudinary.com/demo/a.jpg");
    expect(cloudinary.config).toHaveBeenCalledWith(expect.objectContaining({ cloud_name: "demo", secure: true }));
    expect(cloudinary.uploader.upload_stream).toHaveBeenCalledWith(
      { folder: "e-booking-tour/avatars", resource_type: "image" }, expect.any(Function)
    );
  });

  test("upload_ThieuBienCloudinary_Bao503VaKhongGoiCloudinary", async () => {
    // Arrange
    delete process.env.CLOUDINARY_API_SECRET;

    // Act
    const error = await uploadService.upload(file()).catch((e) => e);

    // Assert
    expect(error.status).toBe(503);
    expect(error.message).toContain("CLOUDINARY");
    expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
  });

  test("upload_CloudinaryTraLoi_Bao502CauTiengViet", async () => {
    // Arrange
    mockStream(new Error("Invalid image file"));

    // Act
    const error = await uploadService.upload(file()).catch((e) => e);

    // Assert
    expect(error.status).toBe(502);
    expect(error.message).toBe("Không tải được ảnh lên, vui lòng thử lại.");
  });
});

describe("UploadService.resolveImage", () => {
  const current = "https://res.cloudinary.com/demo/cu.jpg";

  test("resolveImage_CoFileMoi_TaiLenVaDungAnhMoi", async () => {
    // Arrange
    mockStream(null, { secure_url: "https://res.cloudinary.com/demo/moi.jpg" });

    // Act
    const url = await uploadService.resolveImage(file(), current, current, "avatars");

    // Assert
    expect(url).toBe("https://res.cloudinary.com/demo/moi.jpg");
  });

  test.each([
    ["KhongGuiTruongAnh_GiuAnhCu", undefined, current],
    ["GuiLaiDungAnhCu_GiuAnhCu", current, current],
    ["GuiChuoiRong_BoAnh", "", ""],
    ["GuiDuongDanLa_BoAnhKhongNhanDuongDanLa", "https://web-khac.vn/x.jpg", ""]
  ])("resolveImage_%s", async (name, kept, expected) => {
    // Act
    const url = await uploadService.resolveImage(undefined, kept, current);

    // Assert
    expect(url).toBe(expected);
    expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
  });
});

describe("UploadService.resolveImages", () => {
  const a = "https://res.cloudinary.com/demo/a.jpg";
  const b = "https://res.cloudinary.com/demo/b.jpg";

  test("resolveImages_XenAnhCuVaMoi_GiuDungThuTuDangHien", async () => {
    // Arrange: hai file mới được tải theo thứ tự
    let n = 0;
    cloudinary.uploader.upload_stream.mockImplementation((options, callback) => ({
      end: jest.fn(() => callback(null, { secure_url: `https://res.cloudinary.com/demo/moi${++n}.jpg` }))
    }));

    // Act
    const list = await uploadService.resolveImages([file("1.jpg"), file("2.jpg")], ["new", b, "new", a], [a, b], "tours");

    // Assert
    expect(list).toEqual([
      "https://res.cloudinary.com/demo/moi1.jpg", b, "https://res.cloudinary.com/demo/moi2.jpg", a
    ]);
  });

  test("resolveImages_CoDuongDanKhongThuocTour_BoQua", async () => {
    // Act
    const list = await uploadService.resolveImages([], [a, "https://web-khac.vn/x.jpg"], [a, b]);

    // Assert: b bị bỏ (người dùng đã xóa), ảnh lạ bị bỏ
    expect(list).toEqual([a]);
  });

  test("resolveImages_SoChuNewKhacSoFile_Bao400", async () => {
    // Act
    const error = await uploadService.resolveImages([file()], ["new", "new"], []).catch((e) => e);

    // Assert
    expect(error.status).toBe(400);
    expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
  });

  test("resolveImages_KhongGuiDanhSach_GiuNguyenAlbum", async () => {
    // Act
    const list = await uploadService.resolveImages([], undefined, [a, b]);

    // Assert
    expect(list).toEqual([a, b]);
  });
});
