#!/usr/bin/env node
//
// Faux moteur Piston pour tester la file d'exécution en local, sans lancer
// l'image Docker de Piston (~1 Go).
//
//   node scripts/mock-piston.js
//   PISTON_URL=http://localhost:2000 npm run start:prod --workspace @esgishub/api
//
// Le code source contenant "FAIL" renvoie une erreur 500, celui contenant
// "SLOW" répond après 3 s (utile pour vérifier EXECUTION_TIMEOUT_MS).
const http = require('node:http');

const PORT = Number(process.env.MOCK_PISTON_PORT ?? 2000);

const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', (chunk) => (body += chunk));
  req.on('end', () => {
    if (!req.url.startsWith('/api/v2/execute')) {
      res.statusCode = 404;
      return res.end('{}');
    }

    let payload = {};
    try {
      payload = JSON.parse(body);
    } catch {
      // corps invalide : on répond quand même, comme un moteur réel.
    }

    const code = payload.files?.[0]?.content ?? '';

    if (code.includes('FAIL')) {
      res.statusCode = 500;
      return res.end('mock failure');
    }

    if (code.includes('SLOW')) {
      setTimeout(() => {
        res.setHeader('content-type', 'application/json');
        res.end(
          JSON.stringify({ run: { stdout: 'slow\n', stderr: '', code: 0 } }),
        );
      }, 3000);
      return;
    }

    res.setHeader('content-type', 'application/json');
    res.end(
      JSON.stringify({
        run: { stdout: 'Hello from mock\n', stderr: '', code: 0, signal: null },
      }),
    );
  });
});

server.listen(PORT, () =>
  console.log(`Faux moteur Piston en écoute sur http://localhost:${PORT}`),
);
