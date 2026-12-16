// Match the D1 methods used by the Worker in preview and in-memory tests.
export function localDatabase(db, onQuery = () => {}) {
  return {
    batch(statements) {
      db.exec("SAVEPOINT local_batch");
      try {
        const results = statements.map((statement) => statement.all());
        db.exec("RELEASE local_batch");
        return results;
      } catch (error) {
        db.exec("ROLLBACK TO local_batch; RELEASE local_batch");
        throw error;
      }
    },
    prepare(sql) {
      const statement = db.prepare(sql);
      function bind(...args) {
        return {
          bind,
          run() {
            onQuery(sql);
            return statement.run(...args);
          },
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
