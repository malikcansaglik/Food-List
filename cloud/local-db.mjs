// Match the D1 methods used by the Worker in preview and in-memory tests.
export function localDatabase(db, onQuery = () => {}) {
  return {
    prepare(sql) {
      const statement = db.prepare(sql);
      function bind(...args) {
        return {
          bind,
          first() {
            onQuery(sql);
            return statement.get(...args);
          },
          all() {
            onQuery(sql);
            return { results: statement.all(...args) };
          },
        };
      }
      return bind();
    },
  };
}
