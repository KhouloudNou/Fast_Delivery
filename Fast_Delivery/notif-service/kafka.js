'use strict';
const { Kafka } = require('kafkajs');

const kafka = new Kafka({
  clientId: process.env.KAFKA_CLIENT_ID || 'my-service',
  brokers: [process.env.KAFKA_BROKER || 'kafka:9092'],
});

const producer = kafka.producer();
const consumer = (groupId) => kafka.consumer({ groupId });

const connectKafka = async () => {
  try {
    await producer.connect();
    console.log('Kafka Producer connecté');
  } catch (err) {
    console.error('Erreur Kafka Producer:', err.message);
  }
};

module.exports = { producer, consumer, connectKafka };