import { migrate } from './index.js';
import { pool } from '../config/db.js';
try {
  await migrate(process.argv.includes('--rollback'));
} finally {
  await pool.promise().end();
}
