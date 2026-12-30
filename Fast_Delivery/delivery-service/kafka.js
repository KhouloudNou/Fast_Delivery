'use strict';

const { Kafka } = require('kafkajs');

const kafka = new Kafka({
  clientId: 'delivery-service',
  brokers: [process.env.KAFKA_BROKER || 'kafka:9092'],
});

const producer = kafka.producer();
let producerConnected = false;

const consumer = (groupId) => kafka.consumer({ groupId });

const connectKafka = async () => {
  if (!producerConnected) {
    await producer.connect();
    producerConnected = true;
    console.log('Kafka Producer connecté');
  }
};

producer.on('producer.disconnect', () => {
  producerConnected = false;
  console.warn('Producer déconnecté');
});

module.exports = { kafka, producer, consumer, connectKafka };
