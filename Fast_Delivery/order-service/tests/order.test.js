const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const path = require('path');

const PROTO_PATH = path.join(__dirname, '../../proto/order.proto');

const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
    keepCase: true,
    longs: String,
    enums: String,
    defaults: true,
    oneofs: true
});

const orderProto = grpc.loadPackageDefinition(packageDefinition).order;

const client = new orderProto.OrderService(
    process.env.ORDER_SERVICE_URL || 'localhost:50051',
    grpc.credentials.createInsecure()
);

describe('Order Service - Integration Tests', () => {

    let orderId;

    afterAll(() => {
        client.close();
    });

    test('CreateOrder - doit créer une commande', async () => {
        const request = {
            clientId: 'TEST_CLIENT',
            adresse: 'Tunis',
            items: 'Produit test'
        };

        const response = await new Promise((resolve, reject) => {
            client.CreateOrder(request, (error, result) => {
                if (error) reject(error);
                else resolve(result);
            });
        });

        orderId = response.orderId;

        expect(response.orderId).toMatch(/^ORD-/);
        expect(response.clientId).toBe('TEST_CLIENT');
        expect(response.status).toBe('EN_ATTENTE');
    });

    test('GetOrder - doit récupérer la commande', async () => {
        const response = await new Promise((resolve, reject) => {
            client.GetOrder({ orderId }, (error, result) => {
                if (error) reject(error);
                else resolve(result);
            });
        });

        expect(response.orderId).toBe(orderId);
    });

    test('UpdateOrder - doit modifier le statut', async () => {
        const response = await new Promise((resolve, reject) => {
            client.UpdateOrder(
                { orderId, status: 'EN_COURS' },
                (error, result) => {
                    if (error) reject(error);
                    else resolve(result);
                }
            );
        });

        expect(response.status).toBe('EN_COURS');
    });

    test('DeleteOrder - doit supprimer la commande', async () => {
        const response = await new Promise((resolve, reject) => {
            client.DeleteOrder({ orderId }, (error, result) => {
                if (error) reject(error);
                else resolve(result);
            });
        });

        expect(response.message).toContain(orderId);
    });

    test('GetOrder - doit retourner NOT_FOUND après suppression', async () => {
        await expect(
            new Promise((resolve, reject) => {
                client.GetOrder({ orderId }, (error, result) => {
                    if (error) reject(error);
                    else resolve(result);
                });
            })
        ).rejects.toMatchObject({
            code: grpc.status.NOT_FOUND
        });
    });
});
