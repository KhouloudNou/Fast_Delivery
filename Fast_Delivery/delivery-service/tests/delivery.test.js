const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const path = require('path');

const options = {
    keepCase: true,
    longs: String,
    enums: String,
    defaults: true,
    oneofs: true
};

function loadProto(file, packageName) {
    const definition = protoLoader.loadSync(
        path.join(__dirname, '../../proto', file),
        options
    );

    return grpc.loadPackageDefinition(definition)[packageName];
}

const orderProto = loadProto('order.proto', 'order');
const deliveryProto = loadProto('delivery.proto', 'delivery');

const orderClient = new orderProto.OrderService(
    process.env.ORDER_SERVICE_URL || 'localhost:50051',
    grpc.credentials.createInsecure()
);

const deliveryClient = new deliveryProto.DeliveryService(
    process.env.DELIVERY_SERVICE_URL || 'localhost:50052',
    grpc.credentials.createInsecure()
);

function grpcCall(client, method, request) {
    return new Promise((resolve, reject) => {
        client[method](request, (error, response) => {
            if (error) reject(error);
            else resolve(response);
        });
    });
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

describe('Delivery Service - Integration Tests', () => {

    let deliveryId;
    let orderId;

    jest.setTimeout(30000);

    afterAll(() => {
        orderClient.close();
        deliveryClient.close();
    });

    test('CreateOrder - doit déclencher la création automatique de livraison', async () => {
        const order = await grpcCall(orderClient, 'createOrder', {
            clientId: 'TEST_DELIVERY_CLIENT',
            adresse: 'Tunis',
            items: 'Commande test livraison'
        });

        orderId = order.orderId;

        expect(orderId).toMatch(/^ORD-/);
        expect(order.status).toBe('EN_ATTENTE');
    });

    test('AssignDelivery - doit affecter un livreur', async () => {
        let response;

        for (let attempt = 0; attempt < 15; attempt++) {
            try {
                response = await grpcCall(
                    deliveryClient,
                    'assignDelivery',
                    {
                        orderId,
                        livreurId: 'LIVREUR_TEST',
                        adresse: 'Tunis'
                    }
                );
                break;
            } catch (error) {
                if (error.code !== grpc.status.NOT_FOUND) {
                    throw error;
                }

                await wait(1000);
            }
        }

        expect(response).toBeDefined();

        deliveryId = response.deliveryId;

        expect(response.orderId).toBe(orderId);
        expect(response.livreurId).toBe('LIVREUR_TEST');
        expect(response.status).toBe('ASSIGNE');
    });

    test('UpdateStatus - doit modifier le statut à LIVRE', async () => {
        const response = await grpcCall(
            deliveryClient,
            'updateStatus',
            {
                deliveryId,
                status: 'LIVRE'
            }
        );

        expect(response.deliveryId).toBe(deliveryId);
        expect(response.status).toBe('LIVRE');
    });

    test('GetDelivery - doit récupérer la livraison', async () => {
        const response = await grpcCall(
            deliveryClient,
            'getDelivery',
            { deliveryId }
        );

        expect(response.deliveryId).toBe(deliveryId);
        expect(response.orderId).toBe(orderId);
        expect(response.status).toBe('LIVRE');
    });

});
