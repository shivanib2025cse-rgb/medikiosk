// Vercel serverless function: every /api/* request is rewritten here (see vercel.json).
const { handleApi } = require('../lib/core');

module.exports = async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  // vercel.json passes the original path as ?route=...
  const route = url.searchParams.get('route');
  const pathname = route ? `/api/${route.replace(/^\/+/, '')}` : url.pathname;
  url.searchParams.delete('route');

  try {
    await handleApi(req, res, pathname, url.searchParams);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ success: false, error: 'Internal server error.' }));
    }
  }
};
