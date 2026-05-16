'use strict';
const { Kafka } = require('kafkajs');

const kafka = new Kafka({
  clientId: 'order-service',
  brokers: [process.env.KAFKA_BROKER || 'kafka:9092'],
});

const producer = kafka.producer();

const connectKafka = async () => {
  try {
    await producer.connect();
    console.log('Kafka Order Producer connecté');
  } catch (err) {
    console.error('Erreur Kafka Order:', err.message);
  }
};

module.exports = { producer, connectKafka };