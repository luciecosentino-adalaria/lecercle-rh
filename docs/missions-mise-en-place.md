# Le Cercle : missions « Mise en place » au Labo

## Règles métier (16 décembre 2026)

- À la signature d'une prestation, ouvrir une mission « Mise en place » au Labo de Hyères chaque jour de J−4 à J−1, une place par mission.
- Pour une prestation sur plusieurs jours, J est le premier jour réel de la prestation. Ne rien créer dans le passé (date de Paris), le jour J ou après.
- Laisser les horaires et les affectations vides : seuls les pointages réels alimentent les heures. Ces missions ne remplacent pas les postes de service du jour J et ne lancent ni GO ni production.
- Une mission de même rôle, pour la même prestation et le même jour, est conservée à l'identique, qu'elle soit manuelle ou automatique. Si un atelier occupe déjà le Labo, ne le déplacer ni le supprimer : signaler le créneau bloqué dans l'administration.
- Sur le planning Équipe, la mission indique « Labo · Hyères » et reprend la géolocalisation du Labo au pointage.

## Reprise des dossiers déjà signés

Après le déploiement, ouvrir **Administration Traiteur**, lire le nombre de missions manquantes et l'éventuel nombre bloqué, puis choisir **Ouvrir les missions de mise en place**. Ce bouton est réservé à l'administration et ne touche ni au personnel du jour de la prestation, ni aux pointages, ni aux ateliers, ni à la production. Une deuxième exécution ne crée pas de doublon. Contrôler ensuite les dates et le lieu dans **Équipe → Mon planning → Un coup de main ?**.

Exemple : prestation les 2 et 3 janvier, missions les 29, 30, 31 décembre et le 1er janvier. Les deux jours de prestation gardent leurs propres missions de service.

## Navigation

- **Espace expérience culinaire** : même nom dans le menu et en titre sur `/traiteur` ; le Leader y suit les dossiers qu'il pilote.
- **Administration Traiteur** : vue globale du Responsable, contrats PDF et actions en lot sur `/geoffroy`.
- **Espace Équipe** : vue opérationnelle sur `/`, notamment pour le planning et les pointages ; aucune étiquette « Saison » dans la navigation, sans modifier la datation du planning.

## Tests

`node --experimental-transform-types --test lib/*.test.mjs` : signature, passage d'année, dossiers sur plusieurs jours, reprise sans doublon, permissions, atelier en conflit et conservation du service existant.

## Passation Codex : accès, dégustations et vue client

- Dans **Espace expérience culinaire**, toute personne disposant d'un compte d'équipe actif consulte le déroulé opérationnel de tous les dossiers non archivés, y compris les brouillons. Les accès privés, contrats, historiques et champs pouvant contenir des coordonnées ou codes restent réservés au périmètre prévu.
- Seuls Geoffroy (compte `geoffroy` avec rôle Responsable) et le Leader actif attribué peuvent modifier un dossier. Geoffroy sélectionne un Leader actif dans le dossier. Un dossier importé sans Leader est en lecture seule pour les autres ; aucune attribution en masse n'est déduite des noms.
- **Dégustation** : prestation offerte hors circuit commercial. Quand elle est planifiée, aucun devis, signature, accord client, GO production ni mission automatique n'est créé. Les anciennes écritures ne sont pas effacées ou reclassées en lot.
- **Côté mariés** : après finalisation, afficher « Dossier finalisé » et « On se retrouve dans X jours pour votre mariage ! », calculé par date civile à Paris. Pas de jargon interne ; le jour J affiche « C’est le grand jour ! ». Aucun compte à rebours pour les autres prestations ni après la date.
- Pour la démo de recette : utiliser des dossiers fictifs séparés, vérifier les droits avec deux profils internes et un lien client, ne montrer aucun dossier client réel.
