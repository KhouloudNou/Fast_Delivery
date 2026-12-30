#!/usr/bin/env bash
# Supprime tout ce qui coûte de l'argent (les images ECR sont conservées)
source "$(dirname "$0")/env.sh"
set +e
aws eks update-kubeconfig --name $CLUSTER
kubectl -n argocd delete application fast-delivery
kubectl delete namespace argocd
helm uninstall monitoring -n monitoring
helm uninstall fd
kubectl delete svc frontend --ignore-not-found
echo "Attente de la suppression des Load Balancers..."; sleep 90
aws eks delete-nodegroup --cluster-name $CLUSTER --nodegroup-name $NODEGROUP
aws eks wait nodegroup-deleted --cluster-name $CLUSTER --nodegroup-name $NODEGROUP
aws eks delete-cluster --name $CLUSTER
aws eks wait cluster-deleted --name $CLUSTER
echo "Clusters restants :"; aws eks list-clusters
echo "Load Balancers restants :"; aws elb describe-load-balancers --query "LoadBalancerDescriptions[].LoadBalancerName"
