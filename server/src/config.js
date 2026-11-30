require('dotenv').config();

const isTest = process.env.NODE_ENV === 'test';

const config = {
  port: Number(process.env.PORT) || 5000,
  databaseUrl: isTest ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET || (isTest ? 'test-secret' : undefined),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  // Used to decide what "today" is for the "no future dates" rule
  timeZone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
};

if (!config.databaseUrl) {
  throw new Error(
    `Missing ${isTest ? 'TEST_DATABASE_URL' : 'DATABASE_URL'}. Copy server/.env.example to server/.env and fill it in.`
  );
}
if (!config.jwtSecret) {
  throw new Error('Missing JWT_SECRET. Copy server/.env.example to server/.env and fill it in.');
}

module.exports = config;
