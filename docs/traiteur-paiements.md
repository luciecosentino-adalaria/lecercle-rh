# Suivi des paiements Traiteur

- Visibilité : administrateurs Traiteur uniquement ; aucune exposition aux accès mariés, à Équipe, aux PDF, à l’état partagé ou à l’historique client.
- Dans Traiteur, ouvrir un dossier habituel puis **Paiements**. Les dossiers archivés, dégustations et ateliers sont exclus. La signature métier reste dans **Validation**.
- Renseigner la date réelle figurant sur le devis signé. Le timestamp d’enregistrement de la signature (parfois une reprise par lot) n’est pas utilisé. Aucun encaissement historique n’est présumé.
- 30 % à la signature, 40 % à J−60, 30 % à J−30, en jours calendaires. Une échéance théorique antérieure à la signature est signalée à vérifier, sans la déplacer ni la compter en retard automatiquement. Sans date réelle de signature, les échéances non reçues restent à vérifier.
- Un administrateur peut confirmer la réception (date facultative, sans valeur par défaut) ou annuler ce marquage ; aucun virement, remboursement, montant, donnée bancaire ni envoi. Si la date d’un paiement reçu est erronée, annuler puis le renseigner.
- Table D1 indépendante créée à la demande et concurrence vérifiée sur le dossier et le suivi ; aucun changement de statut, d’affectation ou de production.
- Vérification synthétique : Node 24, `node --test lib/dossier-payments.test.mjs`.
- Dans Administration Traiteur, ouvrir **Vue d’ensemble des paiements**. Une ligne par dossier actif éligible, trois colonnes. Dossiers urgents d’abord ; rechercher par nom ou date, filtrer, actualiser la lecture ou cliquer sur un dossier pour ouvrir son onglet Paiements.
- Vert : reçu ou à plus de 7 jours. Orange : échéance aujourd’hui ou dans les 7 jours calendaires. Rouge : non reçu après l’échéance. Gris : à vérifier (par exemple date réelle de signature inconnue). Aucun marquage ni rapprochement Pennylane depuis la vue.
