# Labo : mois courant, anniversaires et données de démonstration

- L’entrée dans Labo ouvre le mois et la semaine courants en **Europe/Paris** ; avancer ou reculer dans le calendrier reste possible.
- Un anniversaire **au Labo** se crée dans **Ateliers**, avec son responsable et son vrai début et sa vraie fin. Pas de réservation J−4 à J+2, de devis traiteur ou de mise en place automatique pour un anniversaire au Labo. Un anniversaire dans un autre lieu reste éligible au parcours Traiteur.
- Un ancien anniversaire enregistré dans les prestations apparaît comme atelier dans les calendriers, sans convertir ni effacer sa fiche d’origine. Un intervalle explicite enregistré (par exemple « 14h – 17h30 ») est réutilisé. Sinon, le jour est annoté *Horaires à confirmer* ; aucune demi-journée n’est supposée. Avant d’ajouter un autre atelier ce même jour, vérifier ce créneau.
- Production attend les données du serveur et masque uniquement les quatre lignes de démonstration inchangées `p1`–`p4` (Citronnade, Blinis, Pickles, Cake citron) si elles sont encore rattachées à un événement de démonstration exact `e1`–`e3`, ou si cet événement a déjà été archivé et que la ligne est orpheline. Les lignes enrichies, modifiées ou rattachées à des prestations réelles sont préservées. Aucune suppression en base.

## Reprise des anciens dossiers

Avant de convertir une fiche existante, retrouver la date, les heures exactes et le responsable à partir d’une source vérifiée. Ne pas deviner et ne pas créer un doublon. Une conversion doit préserver les liens, l’historique, les missions réelles, les inscriptions et les pointages. Pour des créneaux de mise en place ajoutés par erreur, vérifier l’événement exact, les IDs et dates, une seule place, aucun horaire, aucun inscrit et aucun pointage. Exiger une prévisualisation et une action ciblée et contrôlée avant tout retrait. Ce correctif n’effectue aucune reprise destructive.

## Équipe sans données de démonstration

Le chargement initial ne contient plus de prestations ni de profils fictifs. L'état affiché dans toutes les vues Équipe exclut les trois événements d'origine si leur ID, leur nom, leur date et leur lieu correspondent exactement et qu'aucune référence de planning réel n'a été ajoutée : Cocktail des Oliviers (10 septembre 2026), Mariage au domaine (12 septembre 2026), Déjeuner de rentrée (19 septembre 2026). Les lignes de missions, production, frais, analyse et pointages liées ne sont plus présentées. Les vrais comptes demeurent ceux du registre ; aucun compte n'est supprimé par son nom. Les ateliers, leurs fiches et leurs checklists sont strictement inchangés. Un Responsable peut prévisualiser puis archiver les trois démonstrations dans l'import existant.

Un Responsable voit « Retirer cette mise en place » uniquement pour une mission vide (une place, aucun horaire, inscription ou pointage) liée à un anniversaire au Labo ou précédant la fenêtre J−4 d'une prestation. Le bouton confirme le nom et la date ISO. Le serveur contrôle les mêmes conditions, l'identité de la mission et la révision du planning avant de retirer cette seule ligne. Aucun retrait ne se produit au déploiement.

## Gestion des comptes et administration Traiteur

Dans **Équipe → Comptes**, un Responsable ouvre **Ajouter des rôles** sur un compte existant, coche les rôles et les enregistre sans remplacer les rôles déjà attribués. Un changement simultané du compte est refusé pour éviter d'écraser des droits. Le rôle Webmaster est réservé au compte `lucie`, déjà Responsable : il remplace son libellé visible sans effacer le droit Responsable et donne à ce compte les mêmes actions Traiteur réservées à Geoffroy, sans changer l'accès de Geoffroy ni celui des autres Responsables.

**Métiers opérationnels** : Serveur, Maître d’hôtel, Cuisine et Logistique partagent les mêmes accès de base, liés à la connexion et non à un rôle générique. Équipier n’est plus attribuable ou affiché ; un ancien compte qui n’avait que ce rôle garde ses accès et porte la mention Métier à préciser jusqu’à attribution d’un métier. Aucun métier n’est déduit automatiquement.

**Exception explicite** : dans **Équipe → Prestations**, un Responsable ouvre la fiche d’un anniversaire importé au Labo sur une seule date et peut choisir **Réserver la journée entière** pour cette date uniquement, après confirmation. Si un autre atelier y est déjà enregistré, la réservation est refusée et le planning reste intact. Pas de mission ni de blocage des jours voisins.
