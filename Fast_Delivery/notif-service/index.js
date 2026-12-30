'use strict';

const path = require('path');
const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const { HealthImplementation } = require('grpc-health-check');
const observability = require('../common/observability');
const { instrument, startHttp } = observability(require('prom-client'), 'notif-service');
const { Kafka } = require('kafkajs');


const PROTO_PATH = path.join(__dirname, '../proto/notif.proto');
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true, longs: String, enums: String, defaults: true, oneofs: true
});
const notifProto = grpc.loadPackageDefinition(packageDefinition).notif;


let notifsCollection = null;

async function initDB() {
  if (notifsCollection) return;

  const { createRxDatabase } = await import('rxdb');
  const { getRxStorageMemory } = await import('rxdb/plugins/storage-memory');

 
  const dbName = `notifsdb_${process.pid}`;

  const db = await createRxDatabase({
    name:          dbName,
    storage:       getRxStorageMemory(),
    multiInstance: false
  });

  const collections = await db.addCollections({
    notifs: {
      schema: {
        version: 0,
        primaryKey: 'notifId',
        type: 'object',
        properties: {
          notifId:  { type: 'string', maxLength: 100 },
          clientId: { type: 'string' },
          message:  { type: 'string' },
          type:     { type: 'string' }
        },
        required: ['notifId', 'clientId', 'message', 'type']
      }
    }
  });

  notifsCollection = collections.notifs;
  console.log(`RxDB initialisée: ${dbName}`);
}


const kafka = new Kafka({
  clientId: 'notif-service',
  brokers: [process.env.KAFKA_BROKER || 'kafka:9092']
});

async function runConsumer() {
  const admin = kafka.admin();
  await admin.connect();
  await admin.createTopics({ topics: [{ topic: 'livreur-assigne' }, { topic: 'commande-livree' }] });
  await admin.disconnect();

  const consumer = kafka.consumer({ groupId: 'notif-group' });
  await consumer.connect();
  await consumer.subscribe({
    topics: ['livreur-assigne', 'commande-livree'],
    fromBeginning: true
  });

  await consumer.run({
    eachMessage: async ({ topic, message }) => {
      const data    = JSON.parse(message.value.toString());
      const notifId = 'NOT-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);

      let msg, type;
      if (topic === 'livreur-assigne') {
        msg  = `Votre commande ${data.orderId} a été prise en charge par un livreur.`;
        type = 'ASSIGNATION';
      } else {
        msg  = `Votre commande ${data.orderId} a été livrée !`;
        type = 'LIVRAISON';
      }

      try {
        await notifsCollection.insert({ notifId, clientId: data.clientId, message: msg, type });
        console.log(`Notif créée pour client ${data.clientId} — ${type}`);
      } catch (err) {
        console.error('Erreur insertion notif RxDB:', err.message);
      }
    }
  });
}


const notifService = {

  sendNotif: async (call, callback) => {
    const { clientId, message, type } = call.request;
    const notifId = 'NOT-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
    try {
      await notifsCollection.insert({ notifId, clientId, message, type });
      callback(null, { notifId, clientId, message, type });
    } catch (err) {
      callback({ code: grpc.status.INTERNAL, message: err.message });
    }
  },

  getNotifs: async (call, callback) => {
    try {
      const docs   = await notifsCollection
        .find({ selector: { clientId: call.request.clientId } })
        .exec();
      const notifs = docs.map(d => d.toJSON());
      callback(null, { notifs });
    } catch (err) {
      callback({ code: grpc.status.INTERNAL, message: err.message });
    }
  }
};


async function main() {
  await initDB();

  try {
    await runConsumer();
    console.log('Kafka Consumer connecté');
  } catch (err) {
    console.error('Kafka consumer failed:', err.message);
    process.exit(1);
  }

  const server = new grpc.Server();
  server.addService(notifProto.NotifService.service, instrument(notifService));

  const health = new HealthImplementation({ '': 'NOT_SERVING' });
  health.addToServer(server);

  let ready = false;
  startHttp(process.env.METRICS_PORT || 9100, () => ready);

  const PORT = process.env.PORT || 50053;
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
      console.log(`Notif-Service prêt sur le port ${port}`);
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
