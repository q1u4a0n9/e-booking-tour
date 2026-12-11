// Ngân hàng nhận chuyển khoản (ô chọn ở Cài đặt → Thông tin website, UC26). Mỗi ngân hàng kèm mã BIN
// của NAPAS để GĐ5 tạo mã VietQR (khách quét là có sẵn số tiền và nội dung mã đơn, chốt 26/11/2026).
module.exports.BANKS = [
  { name: "Vietcombank", bin: "970436" },
  { name: "VietinBank", bin: "970415" },
  { name: "BIDV", bin: "970418" },
  { name: "Agribank", bin: "970405" },
  { name: "Techcombank", bin: "970407" },
  { name: "MB Bank", bin: "970422" },
  { name: "ACB", bin: "970416" },
  { name: "VPBank", bin: "970432" },
  { name: "TPBank", bin: "970423" },
  { name: "Sacombank", bin: "970403" },
  { name: "HDBank", bin: "970437" },
  { name: "VIB", bin: "970441" },
  { name: "SHB", bin: "970443" },
  { name: "Eximbank", bin: "970431" },
  { name: "MSB", bin: "970426" },
  { name: "OCB", bin: "970448" },
  { name: "SeABank", bin: "970440" },
  { name: "LPBank", bin: "970449" }
];

module.exports.BANK_NAMES = module.exports.BANKS.map((bank) => bank.name);
