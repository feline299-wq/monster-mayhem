require('dotenv').config();

const mysql = require('mysql2/promise');

const host = process.env.DB_HOST || '127.0.0.1';

const pool = mysql.createPool({
    host: host,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    connectionLimit: 10,
    allowPublicKeyRetrieval: host === '127.0.0.1'
});

async function tx(fn, write = true) {
    const c = await pool.getConnection();

    try {
        await c.beginTransaction();

        if (write) {
            await c.execute(
                'SELECT id FROM write_lock WHERE id=1 FOR UPDATE'
            );
        }

        const result = await fn(c);
        await c.commit();

        return result;
    } catch (e) {
        await c.rollback();
        throw e;
    } finally {
        c.release();
    }
}

module.exports = { pool, tx };