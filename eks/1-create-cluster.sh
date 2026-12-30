#!/usr/bin/env bash
# Crée le cluster EKS (AWS Academy : on réutilise les rôles existants du lab)
source "$(dirname "$0")/env.sh"

role() { aws iam list-roles --query "Roles[].Arn" --output text | tr '\t' '\n' | grep "$1" | head -n1 || true; }
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
CLUSTER_ROLE=$(role LabEksClusterRole); CLUSTER_ROLE=${CLUSTER_ROLE:-arn:aws:iam::$ACCOUNT:role/LabRole}
NODE_ROLE=$(role LabEksNodeRole);       NODE_ROLE=${NODE_ROLE:-arn:aws:iam::$ACCOUNT:role/LabRole}

# VPC par défaut (us-east-1e n'est pas supportée par EKS)
SUBNETS=$(aws ec2 describe-subnets --filters Name=default-for-az,Values=true \
  --query "Subnets[?AvailabilityZone!='us-east-1e'].SubnetId" --output text)

aws eks create-cluster --name $CLUSTER --role-arn "$CLUSTER_ROLE" \
  --resources-vpc-config subnetIds=$(echo $SUBNETS | tr ' ' ',') >/dev/null
echo "Création du cluster (10 à 15 min)..."
aws eks wait cluster-active --name $CLUSTER

aws eks create-nodegroup --cluster-name $CLUSTER --nodegroup-name $NODEGROUP \
  --node-role "$NODE_ROLE" --subnets $SUBNETS --instance-types t3.large \
  --scaling-config minSize=2,maxSize=3,desiredSize=2 >/dev/null
echo "Création des nœuds (3 à 5 min)..."
aws eks wait nodegroup-active --cluster-name $CLUSTER --nodegroup-name $NODEGROUP

aws eks update-kubeconfig --name $CLUSTER
kubectl get nodes
