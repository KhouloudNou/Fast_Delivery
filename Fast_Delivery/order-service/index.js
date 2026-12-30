'use strict';
const path = require('path');
const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const { HealthImplementation } = require('grpc-health-check');
const observability = require('../common/observability');
const { instrument, startHttp } = observability(require('prom-client'), 'order-service');
const Database = require('better-sqlite3');
const { producer, connectKafka } = require('./kafka'); 

const PROTO_PATH = path.join(__dirname, '../proto/order.proto');
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true, longs: String, enums: String, defaults: true, oneofs: true
});
const orderProto = grpc.loadPackageDefinition(packageDefinition).order;

const db = new Database(process.env.DB_PATH || 'orders.db');
db.exec(`
  CREATE TABLE IF NOT EXISTS orders (
    orderId  TEXT PRIMARY KEY,
    clientId TEXT NOT NULL,
    adresse  TEXT NOT NULL,
    items    TEXT NOT NULL,
    status   TEXT DEFAULT 'EN_ATTENTE'
  )
`);

function generateId() { return 'ORD-' + Date.now(); }

const orderService = {

  createOrder: async (call, callback) => {
    const { clientId, adresse, items } = call.request;
    const orderId = generateId();
    try {
      db.prepare(`
        INSERT INTO orders (orderId, clientId, adresse, items, status)
        VALUES (?, ?, ?, ?, ?)
      `).run(orderId, clientId, adresse, items, 'EN_ATTENTE');

      console.log(`Commande créée: ${orderId}`);

      try {
        await connectKafka(); 
        await producer.send({
          topic: 'commande-creee',
          messages: [{
            value: JSON.stringify({ orderId, clientId, adresse, items, status: 'EN_ATTENTE' })
          }]
        });
        console.log(`Événement 'commande-creee' envoyé`);
      } catch (kafkaErr) {
        console.error(`Erreur Kafka: ${kafkaErr.message}`);
      }

      callback(null, { orderId, clientId, adresse, items, status: 'EN_ATTENTE' });

    } catch (err) {
      callback({ code: grpc.status.INTERNAL, message: err.message });
    }
  },

  getOrder: (call, callback) => {
    try {
      const order = db.prepare(
        `SELECT * FROM orders WHERE orderId = ?`
      ).get(call.request.orderId);

      if (order) callback(null, order);
      else callback({ code: grpc.status.NOT_FOUND, message: 'Commande non trouvée' });
    } catch (err) {
      callback({ code: grpc.status.INTERNAL, message: err.message });
    }
  },

  updateOrder: (call, callback) => {
    const { orderId, status } = call.request;
    try {
      const existing = db.prepare(
        `SELECT * FROM orders WHERE orderId = ?`
      ).get(orderId);

      if (!existing) {
        return callback({ code: grpc.status.NOT_FOUND, message: 'Commande non trouvée' });
      }

      db.prepare(`UPDATE orders SET status = ? WHERE orderId = ?`).run(status, orderId);

      const updated = db.prepare(
        `SELECT * FROM orders WHERE orderId = ?`
      ).get(orderId);

      callback(null, updated);
    } catch (err) {
      callback({ code: grpc.status.INTERNAL, message: err.message });
    }
  },

  deleteOrder: (call, callback) => {
    const { orderId } = call.request;
    try {
      const existing = db.prepare(
        `SELECT * FROM orders WHERE orderId = ?`
      ).get(orderId);

      if (!existing) {
        return callback({ code: grpc.status.NOT_FOUND, message: 'Commande non trouvée' });
      }

      db.prepare(`DELETE FROM orders WHERE orderId = ?`).run(orderId);
      console.log(`Commande supprimée: ${orderId}`);
      callback(null, { message: `Commande ${orderId} supprimée avec succès` });

    } catch (err) {
      callback({ code: grpc.status.INTERNAL, message: err.message });
    }
  }
};

async function main() {
  await connectKafka(); 

  const server = new grpc.Server();
  server.addService(orderProto.OrderService.service, instrument(orderService));

  const health = new HealthImplementation({ '': 'NOT_SERVING' });
  health.addToServer(server);

  let ready = false;
  startHttp(process.env.METRICS_PORT || 9100, () => ready);

  const PORT = process.env.PORT || 50051;
  server.bindAsync(
    `0.0.0.0:${PORT}`,
    grpc.ServerCredentials.createInsecure(),
    (err, port) => {
      if (err) {
        console.error(err);
        process.exit(1);
      }
      ready = true;
      health.setStatus('', 'SERVING');
      console.log(`Order-Service prêt sur le port ${port}`);
    }
  );

  // Arrêt propre quand Docker / Kubernetes envoie SIGTERM
  process.on('SIGTERM', () => {
    health.setStatus('', 'NOT_SERVING');
    server.tryShutdown(() => process.exit(0));
  });
}

main().catch(err => {
  console.error('Fatal:', err.message);
  process.exit(1);
});
