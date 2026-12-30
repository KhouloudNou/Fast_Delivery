#!/usr/bin/env bash
# Prometheus + Grafana. Usage : MY_IP=x.x.x.x bash eks/3-monitoring.sh
source "$(dirname "$0")/env.sh"
: "${MY_IP:?Donner votre IP publique : MY_IP=x.x.x.x (voir https://checkip.amazonaws.com)}"

kubectl create namespace monitoring --dry-run=client -o yaml | kubectl apply -f -
# Secret Kubernetes : mot de passe Grafana généré, jamais dans Git
kubectl -n monitoring get secret grafana-admin >/dev/null 2>&1 || \
  kubectl -n monitoring create secret generic grafana-admin \
    --from-literal=admin-user=admin --from-literal=admin-password="$(openssl rand -hex 12)"

helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm upgrade --install monitoring prometheus-community/kube-prometheus-stack -n monitoring \
  -f "$ROOT/monitoring/values.yaml" \
  --set "grafana.service.loadBalancerSourceRanges={$MY_IP/32}" --wait --timeout 10m
kubectl apply -f "$ROOT/monitoring/app-monitoring.yaml"

echo "Grafana :"; kubectl -n monitoring get svc monitoring-grafana -o jsonpath='http://{.status.loadBalancer.ingress[0].hostname}{"\n"}'
echo "Login admin, mot de passe :"
kubectl -n monitoring get secret grafana-admin -o jsonpath='{.data.admin-password}' | base64 -d; echo
