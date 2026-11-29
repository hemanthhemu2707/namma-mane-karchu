// Suppress Node.js root CA chain verification for cloud databases / self-signed TLS certs
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

// Explicit references for Vercel NFT bundler
try {
  require.resolve('@whiskeysockets/baileys');
  require.resolve('qrcode');
} catch (_traceErr) {}

let appInstance: any = null;
let initError: any = null;

try {
  // Use compiled dist if available, else fallback to src
  let appModule: any;
  try {
    appModule = require('../server/dist/app');
  } catch (_distErr) {
    appModule = require('../server/src/app');
  }
  appInstance = appModule.default || appModule.app || appModule;
} catch (err: any) {
  console.error('Fatal API initialization error:', err);
  initError = {
    message: err?.message || String(err),
    stack: err?.stack,
    name: err?.name
  };
}

export default function handler(req: any, res: any) {
  if (initError) {
    return res.status(500).json({
      success: false,
      error: 'API Initialization Failed',
      details: initError
    });
  }

  if (!appInstance) {
    return res.status(500).json({
      success: false,
      error: 'App instance unavailable'
    });
  }

  return appInstance(req, res);
}
