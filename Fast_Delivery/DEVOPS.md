# Mise en place AWS ECR (avant le premier push)

## 1. Alerte de budget
Console AWS > Billing and Cost Management > Budgets > Create budget (ex. 10 USD, alerte par e-mail).

## 2. Créer les dépôts ECR (AWS CLI ou CloudShell)
    for s in order-service delivery-service notif-service api-gateway frontend; do
      aws ecr create-repository --repository-name fast-delivery/$s --region eu-west-3
    done

## 3. Utilisateur IAM pour Jenkins (moindre privilège)
Créer un utilisateur `jenkins-ecr` avec cette politique (remplacer ACCOUNT_ID), puis une clé d'accès.

    {
      "Version": "2012-10-17",
      "Statement": [
        { "Effect": "Allow", "Action": "ecr:GetAuthorizationToken", "Resource": "*" },
        { "Effect": "Allow",
          "Action": ["ecr:BatchCheckLayerAvailability", "ecr:InitiateLayerUpload",
                     "ecr:UploadLayerPart", "ecr:CompleteLayerUpload", "ecr:PutImage",
                     "ecr:BatchGetImage"],
          "Resource": "arn:aws:ecr:eu-west-3:ACCOUNT_ID:repository/fast-delivery/*" }
      ]
    }

## 4. Credentials Jenkins (type "Secret text")
`aws-access-key-id`, `aws-secret-access-key`, `aws-account-id`. Jamais dans Git.

## Suppression des ressources
    for s in order-service delivery-service notif-service api-gateway frontend; do
      aws ecr delete-repository --repository-name fast-delivery/$s --force --region eu-west-3
    done
Supprimer aussi la clé d'accès IAM quand elle n'est plus utilisée.
