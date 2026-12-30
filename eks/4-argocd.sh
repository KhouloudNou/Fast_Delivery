#!/usr/bin/env bash
# ArgoCD (GitOps). Usage : MY_IP=x.x.x.x bash eks/4-argocd.sh
source "$(dirname "$0")/env.sh"
: "${MY_IP:?Donner votre IP publique : MY_IP=x.x.x.x}"
REPO_URL=$(git -C "$ROOT" remote get-url origin)
BRANCH=$(git -C "$ROOT" branch --show-current)

kubectl create namespace argocd --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -n argocd --server-side --force-conflicts \
  -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml
kubectl -n argocd rollout status deploy/argocd-server --timeout=5m
kubectl -n argocd patch svc argocd-server \
  -p "{\"spec\":{\"type\":\"LoadBalancer\",\"loadBalancerSourceRanges\":[\"$MY_IP/32\"]}}"
sed -e "s#REPO_URL#$REPO_URL#" -e "s#BRANCH#$BRANCH#" "$ROOT/argocd/application.yaml" | kubectl apply -f -

sleep 20
echo "ArgoCD :"; kubectl -n argocd get svc argocd-server -o jsonpath='https://{.status.loadBalancer.ingress[0].hostname}{"\n"}'
echo "Login admin, mot de passe :"
kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath='{.data.password}' | base64 -d; echo
