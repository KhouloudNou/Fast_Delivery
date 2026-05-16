Markdown
# Fast Delivery

Application de gestion de commandes et de livraisons en temps réel basée sur une architecture microservices en Node.js, avec une interface utilisateur développée sous Angular.

## Table des matières
1. Description du projet
2. Architecture du système
3. Technologies utilisées
4. Structure du projet
5. Prérequis et Installation
6. API REST (Endpoints)
7. API GraphQL
8. Contrats d'interface gRPC
9. Gestion des événements Kafka
10. Spécifications des bases de données

---

## 1. Description du projet
Fast Delivery est une plateforme logistique qui permet de centraliser la création de commandes, l'attribution des livreurs et le suivi des notifications d'état. 

Le projet implémente les concepts clés des architectures orientées services (SOA) :
- **Autonomie :** Chaque microservice gère sa propre logique et sa propre base de données.
- **Performance :** Communication interne synchrone via gRPC (HTTP/2).
- **Découplage :** Communication inter-services asynchrone guidée par les événements avec Apache Kafka.
- **Passerelle unique :** Une API Gateway qui unifie les interfaces REST et GraphQL pour le client.

---

## 2. Architecture du système

Le schéma ci-dessous représente la topologie de l'application. La communication descendante se fait via gRPC, tandis que la synchronisation métier se fait par événements Kafka.

```mermaid
graph TD
    Angular[Frontend Angular :4200] -->|HTTP REST / GraphQL| Gateway[API Gateway :3000]
    
    Gateway -->|gRPC :50051| OrderService[Order Service]
    Gateway -->|gRPC :50052| DeliveryService[Delivery Service]
    Gateway -->|gRPC :50053| NotifService[Notif Service]
    
    OrderService -->|SQLite3| DB1[(orders.db)]
    DeliveryService -->|SQLite3| DB2[(deliveries.db)]
    NotifService -->|RxDB| DB3[(In-Memory NoSQL)]
    
    OrderService -.->|Publish| Kafka[Apache Kafka :9092]
    DeliveryService -.->|Publish / Consume| Kafka
    Kafka -.->|Consume| NotifService


Flux nominal des données
Le frontend Angular effectue des requêtes REST (opérations CRUD) ou GraphQL (requête combinée pour le tableau de bord) vers l'API Gateway.

L'API Gateway traduit ces requêtes et interroge le microservice approprié de manière synchrone via gRPC.

Lors d'un changement d'état comme validation d'une commande, le service concerné publie un message sur un topic Kafka. Les autres services connectés consomment cet événement pour mettre à jour leur propre état ou notifier l'utilisateur.

3. Technologies utilisées
Backend : Node.js (CommonJS)

Frontend : Angular 17+

API Gateway : Express.js & graphql-http

Transport Synchrone : gRPC / Protocol Buffers

Transport Asynchrone : Apache Kafka (kafkajs)

Bases de données SQL : SQLite3 (better-sqlite3)

Base de données NoSQL : RxDB (storage-memory)

Conteneurisation : Docker / Docker Compose

4. Structure du projet
Plaintext
delivery-microservices/
├── proto/                        # Fichiers de contrats .proto partagés
│   ├── order.proto
│   ├── delivery.proto
│   └── notif.proto
├── api-gateway/                  # Point d'entrée unique (REST + GraphQL)
├── order-service/                # Gestion des commandes (Persistance SQLite3)
├── delivery-service/             # Gestion des livreurs (Persistance SQLite3)
├── notif-service/                # Gestion des notifications (Persistance RxDB)
├── frontend/                     # Application cliente Angular
└── docker-compose.yml            # Définition de l'infrastructure globale

5. Prérequis et Installation Prérequis

Node.js v18 ou version supérieure
Docker et Docker Compose installés sur  machine
Angular CLI v17+ installé globalement (npm install -g @angular/cli)
Démarrage de l'infrastructure Backend

Placez-vous à la racine du projet et exécutez la commande suivante pour lancer tous les conteneurs :
Bash
docker-compose up --build
Note : Attendez que le broker Kafka soit totalement initialisé avant de lancer l'interface utilisateur.

Démarrage du Frontend Angular
Ouvrez un nouveau terminal indépendant, installez les dépendances locales et lancez le serveur de développement :

Bash
cd frontend
npm install
ng serve
L'interface graphique est alors accessible à l'adresse : http://localhost:4200

6. API REST — Endpoints (Exposés sur le port 3000)

Gestion des Commandes (Orders)
POST /orders : Enregistrer une nouvelle commande.

Body (JSON) : {"clientId": "string", "adresse": "string", "items": "string"}

GET /orders/:orderId : Récupérer les informations d'une commande spécifique.

PUT /orders/:orderId : Mettre à jour l'état d'une commande (Body : {"status": "string"}).

DELETE /orders/:orderId : Supprimer une commande de la base.

Gestion des Livraisons (Deliveries)
POST /deliveries/assign : Assigner un coursier à une commande en attente.

Body (JSON) : {"orderId": "string", "livreurId": "string", "adresse": "string"}

GET /deliveries/:deliveryId : Consulter les détails d'une course.

PATCH /deliveries/:deliveryId/status : Modifier uniquement le statut de la livraison (Body : {"status": "string"}).

Flux de Notifications
GET /notifs/:clientId : Récupérer l'historique complet des notifications envoyées à un client spécifique.

7. API GraphQL (Exposée sur http://localhost:3000/graphql)

L'interface GraphQL résout le problème de sur-récupération de données (over-fetching). Elle permet notamment d'alimenter le tableau de bord de l'utilisateur final en regroupant les informations de trois microservices distincts via une seule requête HTTP.

Exemple de Query (Dashboard )
GraphQL
query GetDashboard($orderId: String!, $deliveryId: String!, $clientId: String!) {
  dashboard(orderId: $orderId, deliveryId: $deliveryId, clientId: $clientId) {
    order {
      orderId
      status
      items
    }
    delivery {
      deliveryId
      status
      livreurId
    }
    notifs {
      message
      type
    }
  }
}
8. Contrats d'interface gRPC

Les microservices exposent uniquement une interface gRPC basée sur HTTP/2 pour garantir des performances optimales lors des appels internes provenant de la Gateway.

Order Service (localhost:50051) : Gère les procédures CreateOrder, GetOrder, UpdateOrder, et DeleteOrder.

Delivery Service (localhost:50052) : Gère les procédures AssignDelivery, GetDelivery, et UpdateStatus.

Notif Service (localhost:50053) : Gère les procédures SendNotif et GetNotifs.

Les contrats de données (structures Request et Response) sont modélisés de façon stricte dans le répertoire racine /proto.

9. Gestion des événements Kafka
La communication asynchrone et événementielle s'articule autour de trois topics Kafka clés :

commande-creee

Producteur : Order Service

Consommateur : Delivery Service

Effet : Dès qu'une commande est validée, le service de livraison intercepte l'événement et planifie une course au statut A_ASSIGNER.

livreur-assigne

Producteur : Delivery Service

Consommateur : Notif Service

Effet : Génère instantanément une alerte pour avertir le client qu'un livreur a pris en charge son colis.

commande-livree

Producteur : Delivery Service

Consommateur : Notif Service

Effet : Déclenche la notification de fin de course confirmant la bonne réception.

10. Spécifications des bases de données
L'application respecte le paradigme d'isolation des données (une base par service) :

Service Commandes : Persistance relationnelle locale via un fichier SQLite3 (orders.db).

Service Livraisons : Persistance relationnelle locale via un fichier SQLite3 (deliveries.db).

Service Notifications : Base de données NoSQL orientée documents utilisant RxDB avec un stockage volatil en mémoire vive (storage-memory), idéal pour les files d'attente de messages et les alertes éphémères.