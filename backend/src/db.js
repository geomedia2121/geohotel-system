import mysql from 'mysql2/promise';
import 'dotenv/config';

export const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'geohotel',
  waitForConnections: true,
  connectionLimit: 10,
  // CRITICAL: This allows the :variable syntax used in your server.js
  namedPlaceholders: true 
});