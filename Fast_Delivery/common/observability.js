'use strict';
const http = require('http');

// prom-client est passé en paramètre : il est installé dans chaque service, pas dans common/
module.exports = function observability(client, serviceName) {
  const registry = new client.Registry();
  registry.setDefaultLabels({ service: serviceName });
  client.collectDefaultMetrics({ register: registry });

  const requests = new client.Counter({
    name: 'grpc_requests_total', help: 'Nombre de requêtes gRPC',
    labelNames: ['method', 'code'], registers: [registry]
  });
  const duration = new client.Histogram({
    name: 'grpc_request_duration_seconds', help: 'Durée des requêtes gRPC',
    labelNames: ['method'], registers: [registry]
  });

  // Ajoute les métriques autour de chaque handler gRPC
  function instrument(handlers) {
    return Object.fromEntries(Object.entries(handlers).map(([method, handler]) => [
      method,
      (call, callback) => {
        const end = duration.startTimer({ method });
        handler(call, (err, response) => {
          end();
          requests.inc({ method, code: err ? String(err.code) : '0' });
          callback(err, response);
        });
      }
    ]));
  }

  // Petit serveur HTTP : /metrics (Prometheus) et /health (healthcheck Docker)
  function startHttp(port, isReady) {
    return http.createServer(async (req, res) => {
      if (req.url === '/metrics') {
        res.setHeader('Content-Type', registry.contentType);
        return res.end(await registry.metrics());
      }
      if (req.url === '/health') {
        res.statusCode = isReady() ? 200 : 503;
        return res.end(isReady() ? 'OK' : 'NOT_READY');
      }
      res.statusCode = 404;
      res.end();
    }).listen(port);
  }

  return { instrument, startHttp };
};
