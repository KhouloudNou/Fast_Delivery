'use strict';
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const { buildSchema } = require('graphql');
const { createHandler } = require('graphql-http/lib/use/express');

const app = express();
app.use(cors());
app.use(express.json());

const client = require('prom-client');
client.collectDefaultMetrics();
const httpDuration = new client.Histogram({
    name: 'http_request_duration_seconds',
    help: 'Durée des requêtes HTTP',
    labelNames: ['method', 'route', 'status']
});

app.use((req, res, next) => {
    const end = httpDuration.startTimer({ method: req.method });
    res.on('finish', () => end({ route: req.route?.path || 'unmatched', status: res.statusCode }));
    next();
});

app.get('/health', (req, res) => res.json({ status: 'OK' }));
app.get('/metrics', async (req, res) => {
    res.set('Content-Type', client.register.contentType);
    res.end(await client.register.metrics());
});

function loadProto(protoFile, packageName) {
    const PROTO_PATH = path.join(__dirname, '../proto', protoFile);
    const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
        keepCase: true,
        longs: String,
        enums: String,
        defaults: true,
        oneofs: true
    });
    return grpc.loadPackageDefinition(packageDefinition)[packageName];
}

const orderProto    = loadProto('order.proto',    'order');
const deliveryProto = loadProto('delivery.proto', 'delivery');
const notifProto    = loadProto('notif.proto',    'notif');

const orderClient = new orderProto.OrderService(
    process.env.ORDER_SERVICE_URL || 'order-service:50051',
    grpc.credentials.createInsecure()
);
const deliveryClient = new deliveryProto.DeliveryService(
    process.env.DELIVERY_SERVICE_URL || 'delivery-service:50052',
    grpc.credentials.createInsecure()
);
const notifClient = new notifProto.NotifService(
    process.env.NOTIF_SERVICE_URL || 'notif-service:50053',
    grpc.credentials.createInsecure()
);

function grpcCall(client, method, data) {
    return new Promise((resolve, reject) => {
        client[method](data, (err, response) => {
            if (err) reject(err);
            else resolve(response);
        });
    });
}


app.post('/orders', async (req, res) => {
    try {
        const response = await grpcCall(orderClient, 'createOrder', req.body);
        res.status(201).json(response);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


app.get('/orders/:orderId', async (req, res) => {
    try {
        const response = await grpcCall(orderClient, 'getOrder', {
            orderId: req.params.orderId
        });
        res.json(response);
    } catch (err) {
        res.status(404).json({ error: err.message });
    }
});


app.put('/orders/:orderId', async (req, res) => {
    try {
        const response = await grpcCall(orderClient, 'updateOrder', {
            orderId: req.params.orderId,
            status: req.body.status
        });
        res.json(response);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


app.delete('/orders/:orderId', async (req, res) => {
    try {
        const response = await grpcCall(orderClient, 'deleteOrder', {
            orderId: req.params.orderId
        });
        res.json(response);
    } catch (err) {
        res.status(404).json({ error: err.message });
    }
});


app.post('/deliveries/assign', async (req, res) => {
    try {
        const response = await grpcCall(deliveryClient, 'assignDelivery', req.body);
        res.status(201).json(response);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


app.get('/deliveries/:deliveryId', async (req, res) => {
    try {
        const response = await grpcCall(deliveryClient, 'getDelivery', {
            deliveryId: req.params.deliveryId
        });
        res.json(response);
    } catch (err) {
        res.status(404).json({ error: err.message });
    }
});


app.patch('/deliveries/:deliveryId/status', async (req, res) => {
    try {
        const response = await grpcCall(deliveryClient, 'updateStatus', {
            deliveryId: req.params.deliveryId,
            status: req.body.status
        });
        res.json(response);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


app.get('/notifs/:clientId', async (req, res) => {
    try {
        const response = await grpcCall(notifClient, 'getNotifs', {
            clientId: req.params.clientId
        });
        res.json(response);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


const rootValue = {
    getOrder: async ({ orderId }) => {
        return await grpcCall(orderClient, 'getOrder', { orderId });
    },
    getDelivery: async ({ deliveryId }) => {
        return await grpcCall(deliveryClient, 'getDelivery', { deliveryId });
    },
    getNotifs: async ({ clientId }) => {
        const response = await grpcCall(notifClient, 'getNotifs', { clientId });
        return response.notifs;
    },
    dashboard: async ({ orderId, deliveryId, clientId }) => {
        const [order, delivery, notifsResponse] = await Promise.all([
            grpcCall(orderClient, 'getOrder', { orderId }),
            grpcCall(deliveryClient, 'getDelivery', { deliveryId }),
            grpcCall(notifClient, 'getNotifs', { clientId })
        ]);
        return {
            order,
            delivery,
            notifs: notifsResponse.notifs
        };
    },

    
    createOrder: async ({ clientId, adresse, items }) => {
        return await grpcCall(orderClient, 'createOrder', { clientId, adresse, items });
    },
    assignDelivery: async ({ orderId, livreurId, adresse }) => {
        return await grpcCall(deliveryClient, 'assignDelivery', { orderId, livreurId, adresse });
    },
    updateOrderStatus: async ({ orderId, status }) => {
        return await grpcCall(orderClient, 'updateOrder', { orderId, status });
    },
    updateDeliveryStatus: async ({ deliveryId, status }) => {
        return await grpcCall(deliveryClient, 'updateStatus', { deliveryId, status });
    }
};


const schema = buildSchema(
    fs.readFileSync(path.join(__dirname, 'schema.gql'), 'utf8')
);

app.all('/graphql', createHandler({ schema, rootValue }));
if (require.main === module) {
    const PORT = process.env.PORT || 3000;

    process.on('SIGTERM', () => process.exit(0));

    app.listen(PORT, () => {
        console.log(`API Gateway démarré sur http://localhost:${PORT}`);
        console.log(`REST:    http://localhost:${PORT}/orders`);
        console.log(`GraphQL: http://localhost:${PORT}/graphql`);
    });
}

module.exports = app;
