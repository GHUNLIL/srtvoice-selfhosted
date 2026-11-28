import { DatabaseSync } from 'node:sqlite';

// The shared account and payment code uses this subset of the D1 API.
export function openDatabase(path) {
  const connection = new DatabaseSync(path);
  connection.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL');

  function prepare(sql, parameters = []) {
    return {
      bind: (...values) => prepare(sql, values),
      first: () => connection.prepare(sql).get(...parameters) ?? null,
      all: () => ({ results: connection.prepare(sql).all(...parameters) }),
      run: () => connection.prepare(sql).run(...parameters)
    };
  }

  return {
    prepare,
    close: () => connection.close(),
    batch(statements) {
      connection.exec('BEGIN IMMEDIATE');
      try {
        const results = statements.map(statement => statement.run());
        connection.exec('COMMIT');
        return results;
      } catch (error) {
        connection.exec('ROLLBACK');
        throw error;
      }
    }
  };
}
