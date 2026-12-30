# Fast Delivery : déploiement sur AWS

## 1. Architecture
```mermaid
graph LR
  Dev[GitHub] --> J[Jenkins : build, tests, Trivy] --> ECR[Amazon ECR]
  Dev --> A[ArgoCD]
  U[Utilisateur] --> LB[Load Balancer AWS] --> F[frontend Nginx]
  subgraph EKS [Cluster EKS, 2 x t3.large, us-east-1]
    A --> F
    F --> G[api-gateway]
    G -- gRPC --> O[order-service]
    G -- gRPC --> D[delivery-service]
    G -- gRPC --> N[notif-service]
    O --> K[Kafka KRaft]
    D <--> K
    K --> N
    P[Prometheus] --> G & O & D & N
    Gr[Grafana] --> P
  end
  ECR --> EKS
```

## 2. Prérequis
Compte AWS Academy Learner Lab (région us-east-1), AWS CloudShell, dépôt Git, images publiées dans ECR par Jenkins
(dépôts : order-service, delivery-service, notif-service, api-gateway, frontend).

Credentials Jenkins (Secret text) : aws-account-id, aws-access-key-id, aws-secret-access-key, aws-session-token.
Les clés du lab expirent avec la session : les mettre à jour avant chaque build.

## 3. Déploiement
    git clone <URL du dépôt> && cd <dossier>
    bash eks/1-create-cluster.sh
    bash eks/2-deploy.sh
    MY_IP=x.x.x.x bash eks/3-monitoring.sh
    MY_IP=x.x.x.x bash eks/4-argocd.sh

Nouvelle version : lancer Jenkins, mettre le nouveau tag dans helm/fast-delivery/values.yaml, commit, push.
ArgoCD synchronise automatiquement (ne plus utiliser helm upgrade après son installation).

## 4. Tests
- `kubectl get pods,svc` : tous les pods Running et Ready.
- Dans l'interface : créer une commande, attendre quelques secondes, assigner un livreur, ouvrir les notifications.
- Grafana : dashboard "Fast Delivery".
- ArgoCD : application Synced / Healthy.

## 5. Sécurité et coûts
- Aucune clé AWS dans Git. Conteneurs applicatifs non-root. Images scannées par Trivy.
- Secret Kubernetes `grafana-admin` généré au déploiement. Grafana et ArgoCD limités à l'IP de l'administrateur.
- IAM : le Learner Lab interdit de créer des rôles ; les rôles du lab sont réutilisés (limite au moindre privilège).
- AWS Budgets : Billing > Budgets > Create budget, 10 USD, alerte e-mail à 80 %.
  Si le lab refuse l'accès, joindre la capture du refus et celle du budget affiché par le lab.

## 6. Suppression des ressources
    bash eks/9-destroy.sh
À faire après chaque séance : le cluster EKS reste facturé même quand la session du lab est terminée.
Vérifier ensuite dans la console : EKS, EC2 (instances et Load Balancers).

## 7. Limites
SQLite et les notifications en mémoire : les données sont perdues si un pod est recréé. Kafka mono-nœud.

## 8. Captures à insérer
Pipeline Jenkins réussi, rapports Trivy, dépôts ECR, cluster EKS et nœuds, `kubectl get pods,svc`,
application, targets Prometheus, dashboard Grafana, ArgoCD, alerte de budget.
