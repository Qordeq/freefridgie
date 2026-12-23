// Застосунок у браузері на ПК, у рамці телефона: npm run phone → http://localhost:8082/phone
//
// SQLite у вебі потребує SharedArrayBuffer, тобто заголовків COOP/COEP на HTML-сторінці.
// Expo віддає HTML раніше, ніж спрацьовує middleware з metro.config.js, тому заголовки
// додає цей проксі перед сервером розробки.
const http = require('node:http');
const net = require('node:net');
const { spawn } = require('node:child_process');

const HOST = 'localhost';
const EXPO_PORT = 8081;
const PORT = 8082;
const PHONE_URL = `http://${HOST}:${PORT}/phone`;
const ISOLATION = {
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-embedder-policy': 'credentialless',
};

const PHONE_PAGE = `<!doctype html>
<html lang="uk">
<meta charset="utf-8">
<title>FreeFridgie — телефон</title>
<style>
  body { margin: 0; height: 100vh; display: grid; place-items: center; background: #1b222b; overflow: hidden; }
  iframe {
    width: 390px; height: 844px; border: 12px solid #000; border-radius: 48px; background: #07111a;
    box-shadow: 0 0 0 2px #3a4450, 0 30px 80px rgba(0, 0, 0, .6); zoom: var(--fit, 1);
  }
</style>
<iframe src="/" title="FreeFridgie" allow="camera; cross-origin-isolated; clipboard-read; clipboard-write"></iframe>
<script>
  const fit = () => document.body.style.setProperty('--fit', Math.min(1, innerHeight / 900));
  addEventListener('resize', fit);
  fit();
</script>
</html>`;

/** Заголовки для Expo: він перевіряє, що запит прийшов з його власної адреси. */
function toExpo(headers) {
  const next = { ...headers, host: `${HOST}:${EXPO_PORT}` };
  if (next.origin) next.origin = `http://${HOST}:${EXPO_PORT}`;
  return next;
}

const proxy = http.createServer((req, res) => {
  if (req.url === '/phone') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', ...ISOLATION });
    res.end(PHONE_PAGE);
    return;
  }
  const upstream = http.request(
    { host: HOST, port: EXPO_PORT, method: req.method, path: req.url, headers: toExpo(req.headers) },
    (reply) => {
      res.writeHead(reply.statusCode, { ...reply.headers, ...ISOLATION });
      reply.pipe(res);
    },
  );
  upstream.on('error', () => {
    if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Сервер Expo ще не запустився. Оновіть сторінку за кілька секунд.');
  });
  res.on('close', () => upstream.destroy());
  req.pipe(upstream);
});

// WebSocket: оновлення застосунку одразу після збереження коду.
proxy.on('upgrade', (req, socket, head) => {
  const upstream = net.connect(EXPO_PORT, HOST, () => {
    const headers = Object.entries(toExpo(req.headers)).map(([name, value]) => `${name}: ${value}`);
    upstream.write(`${req.method} ${req.url} HTTP/1.1\r\n${headers.join('\r\n')}\r\n\r\n`);
    upstream.write(head);
    upstream.pipe(socket);
    socket.pipe(upstream);
  });
  upstream.on('error', () => socket.destroy());
  socket.on('error', () => upstream.destroy());
});

function isExpoUp() {
  return new Promise((resolve) => {
    http
      .get({ host: HOST, port: EXPO_PORT, path: '/status' }, (reply) => {
        reply.resume();
        resolve(true);
      })
      .on('error', () => resolve(false));
  });
}

function openBrowser() {
  if (process.env.BROWSER === 'none') return;
  const [command, args] =
    process.platform === 'win32'
      ? ['cmd', ['/c', 'start', '', PHONE_URL]]
      : [process.platform === 'darwin' ? 'open' : 'xdg-open', [PHONE_URL]];
  spawn(command, args, { stdio: 'ignore' }).on('error', () => {});
}

proxy.on('error', (error) => {
  console.error(
    error.code === 'EADDRINUSE'
      ? `Порт ${PORT} зайнятий. Можливо, npm run phone уже запущено: ${PHONE_URL}`
      : error,
  );
  process.exit(1);
});

proxy.listen(PORT, HOST, async () => {
  if (!(await isExpoUp())) {
    const expo = spawn(
      process.execPath,
      [require.resolve('expo/bin/cli'), 'start', '--port', String(EXPO_PORT)],
      { stdio: 'inherit' },
    );
    expo.on('exit', (code) => process.exit(code ?? 0));
    while (!(await isExpoUp())) await new Promise((resolve) => setTimeout(resolve, 500));
  }
  console.log(`\nFreeFridgie у рамці телефона: ${PHONE_URL}\n`);
  openBrowser();
});
