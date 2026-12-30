'use strict';

const path = require('path');
const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const { HealthImplementation } = require('grpc-health-check');
const observability = require('../common/observability');
const { instrument, startHttp } = observability(require('prom-client'), 'delivery-service');
const Database = require('better-sqlite3');

const { kafka, producer, consumer, connectKafka } = require('./kafka');

const PROTO_PATH = path.join(__dirname, '../proto/delivery.proto');
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true
});
const deliveryProto = grpc.loadPackageDefinition(packageDefinition).delivery;

const db = new Database(process.env.DB_PATH || 'deliveries.db');
db.exec(`
  CREATE TABLE IF NOT EXISTS deliveries (
    deliveryId TEXT PRIMARY KEY,
    orderId    TEXT NOT NULL,
    clientId   TEXT NOT NULL,
    livreurId  TEXT,
    adresse    TEXT,
    status     TEXT DEFAULT 'EN_ATTENTE'
  )
`);

async function runConsumer() {
  const admin = kafka.admin();
  await admin.connect();
  await admin.createTopics({ topics: [{ topic: 'commande-creee' }] });
  await admin.disconnect();

  const deliveryConsumer = consumer('delivery-group');
  await deliveryConsumer.connect();
  await deliveryConsumer.subscribe({
    topic: 'commande-creee',
    fromBeginning: true
  });
  await deliveryConsumer.run({
    eachMessage: async ({ message }) => {
      const data = JSON.parse(message.value.toString());
      console.log(`Nouvelle commande: ${data.orderId}`);
      try {
        const existing = db.prepare(
          `SELECT * FROM deliveries WHERE orderId = ?`
        ).get(data.orderId);

        if (existing) {
          console.log('Livraison existe déjà');
          return;
        }

        db.prepare(`
          INSERT INTO deliveries (deliveryId, orderId, clientId, adresse, status)
          VALUES (?, ?, ?, ?, ?)
        `).run(
          'DEL-' + Date.now(),
          data.orderId,
          data.clientId,
          data.adresse,
          'A_ASSIGNER'
        );

        console.log('Livraison créée automatiquement');
      } catch (err) {
        console.error('Erreur consumer:', err.message);
      }
    }
  });
}

const deliveryService = {

  assignDelivery: async (call, callback) => {
    const { orderId, livreurId } = call.request;
    try {
      const delivery = db.prepare(
        `SELECT * FROM deliveries WHERE orderId = ?`
      ).get(orderId);

      if (!delivery) {
        return callback({
          code: grpc.status.NOT_FOUND,
          message: 'Livraison non trouvée'
        });
      }

      db.prepare(`
        UPDATE deliveries SET livreurId = ?, status = ? WHERE orderId = ?
      `).run(livreurId, 'ASSIGNE', orderId);

      const updated = db.prepare(
        `SELECT * FROM deliveries WHERE orderId = ?`
      ).get(orderId);

      await connectKafka();
      await producer.send({
        topic: 'livreur-assigne',
        messages: [{
          value: JSON.stringify({
            deliveryId: updated.deliveryId,
            orderId:    updated.orderId,
            clientId:   updated.clientId,
            livreurId:  updated.livreurId,
            status:     updated.status
          })
        }]
      });

      console.log('Livreur assigné');
      callback(null, updated);

    } catch (err) {
      callback({ code: grpc.status.INTERNAL, message: err.message });
    }
  },

  updateStatus: async (call, callback) => {
    const { deliveryId, status } = call.request;
    try {
      const delivery = db.prepare(
        `SELECT * FROM deliveries WHERE deliveryId = ?`
      ).get(deliveryId);

      if (!delivery) {
        return callback({
          code: grpc.status.NOT_FOUND,
          message: 'Livraison non trouvée'
        });
      }

      db.prepare(`
        UPDATE deliveries SET status = ? WHERE deliveryId = ?
      `).run(status, deliveryId);

      const updated = db.prepare(
        `SELECT * FROM deliveries WHERE deliveryId = ?`
      ).get(deliveryId);

      if (status === 'LIVRE') {
        await connectKafka();
        await producer.send({
          topic: 'commande-livree',
          messages: [{
            value: JSON.stringify({
              deliveryId: updated.deliveryId,
              orderId:    updated.orderId,
              clientId:   updated.clientId,
              status:     'LIVRE'
            })
          }]
        });
        console.log('commande-livree envoyée');
      }

      callback(null, updated);

    } catch (err) {
      callback({ code: grpc.status.INTERNAL, message: err.message });
    }
  },

  getDelivery: (call, callback) => {
    try {
      const delivery = db.prepare(
        `SELECT * FROM deliveries WHERE deliveryId = ?`
      ).get(call.request.deliveryId);

      if (!delivery) {
        return callback({
          code: grpc.status.NOT_FOUND,
          message: 'Livraison non trouvée'
        });
      }

      callback(null, delivery);
    } catch (err) {
      callback({ code: grpc.status.INTERNAL, message: err.message });
    }
  }
};

async function main() {
  await connectKafka();
  await runConsumer();

  const server = new grpc.Server();
  server.addService(deliveryProto.DeliveryService.service, instrument(deliveryService));

  const health = new HealthImplementation({ '': 'NOT_SERVING' });
  health.addToServer(server);

  let ready = false;
  startHttp(process.env.METRICS_PORT || 9100, () => ready);

  const PORT = process.env.PORT || 50052;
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
      console.log(`Delivery-Service prêt sur le port ${port}`);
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
