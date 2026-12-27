
const request = require('supertest');

process.env.ORDER_SERVICE_URL = process.env.ORDER_SERVICE_URL || 'localhost:50051';
process.env.DELIVERY_SERVICE_URL = process.env.DELIVERY_SERVICE_URL || 'localhost:50052';
process.env.NOTIF_SERVICE_URL = process.env.NOTIF_SERVICE_URL || 'localhost:50053';

const app = require('../index');

describe('API Gateway - Integration Tests', () => {
    let orderId;

    const clientId = `TEST-${Date.now()}`;

    test('POST /orders - Create an order', async () => {
        const response = await request(app)
            .post('/orders')
            .send({
                clientId,
                adresse: 'Tunis',
                items: 'Test Product'
            });

        expect(response.status).toBe(201);
        expect(response.body.orderId).toBeDefined();

        orderId = response.body.orderId;
    });

    test('GET /orders/:orderId - Get an order', async () => {
        const response = await request(app)
            .get(`/orders/${orderId}`);

        expect(response.status).toBe(200);
        expect(response.body.orderId).toBe(orderId);
    });

    test('PUT /orders/:orderId - Update order status', async () => {
        const response = await request(app)
            .put(`/orders/${orderId}`)
            .send({ status: 'EN_PREPARATION' });

        expect(response.status).toBe(200);
    });

    test('DELETE /orders/:orderId - Delete an order', async () => {
        const response = await request(app)
            .delete(`/orders/${orderId}`);

        expect(response.status).toBe(200);
    });

    test('GET /orders/:orderId - Deleted order returns 404', async () => {
        const response = await request(app)
            .get(`/orders/${orderId}`);

        expect(response.status).toBe(404);
    });

    test('POST /graphql - Execute a GraphQL query', async () => {
        const response = await request(app)
            .post('/graphql')
            .send({
                query: `
                    query {
                        getNotifs(clientId: "${clientId}") {
                            notifId
                            message
                        }
                    }
                `
            });

        expect(response.status).toBe(200);
        expect(response.body.data).toBeDefined();
        expect(response.body.data.getNotifs).toEqual([]);
    });
});
