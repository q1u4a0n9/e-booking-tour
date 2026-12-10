// Câu truy vấn Mongoose giả: gọi nối .populate().sort().select()... rồi await ra kết quả cho trước.
// Dùng trong jest.mock của model: find: jest.fn(() => chain([...]))
const METHODS = ["populate", "sort", "select", "skip", "limit", "lean", "session"];

const chain = (result) => {
  const query = {
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
    catch: (reject) => Promise.resolve(result).catch(reject)
  };
  METHODS.forEach((method) => {
    query[method] = jest.fn(() => query);
  });
  return query;
};

// Document giả có save() trả về chính nó và softDelete/restore như plugin audit.
const doc = (fields) => ({
  ...fields,
  save: jest.fn(function () {
    return Promise.resolve(this);
  }),
  softDelete: jest.fn(function (by) {
    this.deleted = true;
    this.deletedBy = by;
    return Promise.resolve(this);
  }),
  restore: jest.fn(function () {
    this.deleted = false;
    return Promise.resolve(this);
  })
});

module.exports = { chain, doc };
