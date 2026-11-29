require('dotenv').config({ path: 'server/.env' });
try {
  const app = require('../../dist/app');
  console.log('App loaded successfully from dist/app!');
} catch (err) {
  console.error('Failed to require dist/app:', err);
}
