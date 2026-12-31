# Compte Leader Home

Le rôle **Leader Home** est exclusif : il ne peut pas être cumulé avec un rôle d'équipe, de gestion, d'expérience ou d'administration. Le compte dispose d'une page dédiée après connexion :

- calendrier mensuel des prestations et visibilité des dates, lieux et états ;
- expérience culinaire en consultation (les choix de menu, sans les dossiers complets, pièces financières, coordonnées clients et données nominatives de régimes alimentaires) ;
- modification des fiches de lieux de réception et de leurs photos.

L'association d'un lieu à un dossier et les codes d'accès spécifiques à une prestation restent des écritures de dossier réservées à ses responsables.

## Création du compte Yann après déploiement

Aucune migration de base de données : les rôles sont stockés en JSON et l'identifiant dans la colonne `username` existante. Les adresses e-mail sont désormais valides comme identifiants de connexion.

1. Un administrateur ouvre l'espace Équipe → Comptes → Créer un compte.
2. Nom à afficher : **Yann**.
3. Identifiant : **home@lecercle-project.fr**.
4. Cocher uniquement **Leader Home**.
5. Saisir un mot de passe initial robuste choisi et transmis de façon privée, hors du dépôt et des journaux, puis créer le compte.
6. Yann se connecte sur la page d'accueil habituelle et rejoint automatiquement `/leader-home`.

Vérifier préalablement qu'aucun compte actif ou désactivé n'existe déjà sous cet identifiant. En cas de doublon ne pas le convertir automatiquement ; contrôler son identité et ses droits actuels.
