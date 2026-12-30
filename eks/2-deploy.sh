#!/usr/bin/env bash
# Déploie l'application avec Helm
source "$(dirname "$0")/env.sh"
CHART="$ROOT/helm/fast-delivery"
TAG=$(awk '/^tag:/{print $2}' "$CHART/values.yaml")

# Vérifie que les 5 images existent dans ECR
for r in order-service delivery-service notif-service api-gateway frontend; do
  aws ecr describe-images --repository-name $r --image-ids imageTag=$TAG >/dev/null \
    || { echo "Image manquante : $r:$TAG"; exit 1; }
done

helm lint "$CHART"
helm upgrade --install fd "$CHART" --wait --timeout 8m
kubectl get pods
echo "Adresse du frontend (DNS prêt après 2 à 3 min) :"
kubectl get svc frontend -o jsonpath='http://{.status.loadBalancer.ingress[0].hostname}{"\n"}'
