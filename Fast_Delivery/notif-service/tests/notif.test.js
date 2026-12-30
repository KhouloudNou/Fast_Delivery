
const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const path = require('path');

const PROTO_PATH = path.join(__dirname, '../../proto/notif.proto');

const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
    keepCase: true,
    longs: String,
    enums: String,
    defaults: true,
    oneofs: true
});

const notifProto = grpc.loadPackageDefinition(packageDefinition).notif;

const client = new notifProto.NotifService(
    process.env.NOTIF_SERVICE_URL || 'localhost:50053',
    grpc.credentials.createInsecure()
);

function grpcCall(method, request) {
    return new Promise((resolve, reject) => {
        client[method](request, (error, response) => {
            if (error) reject(error);
            else resolve(response);
        });
    });
}

describe('Notification Service - Integration Tests', () => {

    const clientId = `TEST_CLIENT_${Date.now()}`;

    afterAll(() => {
        client.close();
    });

    test('SendNotif - doit enregistrer une notification', async () => {
        const response = await grpcCall('sendNotif', {
            clientId,
            message: 'Votre commande est en cours de livraison.',
            type: 'ASSIGNATION'
        });

        expect(response.notifId).toMatch(/^NOT-/);
        expect(response.clientId).toBe(clientId);
        expect(response.type).toBe('ASSIGNATION');
    });

    test('GetNotifs - doit récupérer les notifications du client', async () => {
        const response = await grpcCall('getNotifs', {
            clientId
        });

        expect(response.notifs).toHaveLength(1);
        expect(response.notifs[0].clientId).toBe(clientId);
        expect(response.notifs[0].message).toBe(
            'Votre commande est en cours de livraison.'
        );
    });

    test('GetNotifs - ne doit pas retourner les notifications d’un autre client', async () => {
        const response = await grpcCall('getNotifs', {
            clientId: 'CLIENT_INEXISTANT_TEST'
        });

        expect(response.notifs).toHaveLength(0);
    });

});
