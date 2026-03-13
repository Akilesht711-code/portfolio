// server.js — Akilesh T Portfolio Server
const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = 3000;
const FEEDBACK_FILE = path.join(__dirname, 'feedback.json');

// ── Module: MIME types ──────────────────────────────────────────────────────
const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

// ── Module: Feedback store ──────────────────────────────────────────────────
function readFeedback(callback) {
  fs.readFile(FEEDBACK_FILE, 'utf8', (err, data) => {
    if (err) return callback(null, []);          // first run – no file yet
    try { callback(null, JSON.parse(data)); }
    catch (e) { callback(null, []); }
  });
}

function writeFeedback(entries, callback) {
  fs.writeFile(FEEDBACK_FILE, JSON.stringify(entries, null, 2), 'utf8', callback);
}

function addFeedback(newEntry, callback) {
  readFeedback((err, entries) => {
    entries.push({ ...newEntry, timestamp: new Date().toISOString() });
    writeFeedback(entries, (writeErr) => {
      callback(writeErr, entries);
    });
  });
}

// ── Module: Static file server ──────────────────────────────────────────────
function serveStatic(reqPath, res) {
  const filePath = path.join(__dirname, 'public', reqPath === '/' ? 'index.html' : reqPath);
  const ext = path.extname(filePath);
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 Not Found');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
}

// ── Module: JSON body parser ────────────────────────────────────────────────
function parseBody(req, callback) {
  let body = '';
  req.on('data', chunk => { body += chunk; });
  req.on('end', () => {
    try { callback(null, JSON.parse(body)); }
    catch (e) { callback(new Error('Invalid JSON')); }
  });
}

// ── HTTP Server ─────────────────────────────────────────────────────────────
const server = http.createServer((req, res) => {
  const { pathname } = url.parse(req.url);

  // CORS headers for local dev
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  // API: POST /api/feedback
  if (pathname === '/api/feedback' && req.method === 'POST') {
    parseBody(req, (err, body) => {
      if (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Invalid JSON' }));
      }
      const { name, email, message } = body;
      if (!name || !message) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Name and message are required.' }));
      }
      addFeedback({ name, email: email || '', message }, (writeErr, all) => {
        if (writeErr) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ error: 'Could not save feedback.' }));
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, total: all.length }));
      });
    });
    return;
  }

  // API: GET /api/feedback
  if (pathname === '/api/feedback' && req.method === 'GET') {
    readFeedback((err, entries) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(entries));
    });
    return;
  }

  // Static files
  serveStatic(pathname, res);
});

server.listen(PORT, () => {
  console.log(`✅  Portfolio running → http://localhost:${PORT}`);
});
