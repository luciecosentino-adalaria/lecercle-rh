# Labo : mois courant, anniversaires et données de démonstration

- L’entrée dans Labo ouvre le mois et la semaine courants en **Europe/Paris** ; avancer ou reculer dans le calendrier reste possible.
- Un anniversaire **au Labo** se crée dans **Ateliers**, avec son responsable et son vrai début et sa vraie fin. Pas de réservation J−4 à J+2, de devis traiteur ou de mise en place automatique pour un anniversaire au Labo. Un anniversaire dans un autre lieu reste éligible au parcours Traiteur.
- Un ancien anniversaire enregistré dans les prestations apparaît comme atelier dans les calendriers, sans convertir ni effacer sa fiche d’origine. Un intervalle explicite enregistré (par exemple « 14h – 17h30 ») est réutilisé. Sinon, le jour est annoté *Horaires à confirmer* ; aucune demi-journée n’est supposée. Avant d’ajouter un autre atelier ce même jour, vérifier ce créneau.
- Production attend les données du serveur et masque uniquement les quatre lignes de démonstration inchangées `p1`–`p4` (Citronnade, Blinis, Pickles, Cake citron) si elles sont encore rattachées à un événement de démonstration exact `e1`–`e3`, ou si cet événement a déjà été archivé et que la ligne est orpheline. Les lignes enrichies, modifiées ou rattachées à des prestations réelles sont préservées. Aucune suppression en base.

## Reprise des anciens dossiers

Avant de convertir une fiche existante, retrouver la date, les heures exactes et le responsable à partir d’une source vérifiée. Ne pas deviner et ne pas créer un doublon. Une conversion doit préserver les liens, l’historique, les missions réelles, les inscriptions et les pointages. Pour des créneaux de mise en place ajoutés par erreur, vérifier l’événement exact, les IDs et dates, une seule place, aucun horaire, aucun inscrit et aucun pointage. Exiger une prévisualisation et une action ciblée et contrôlée avant tout retrait. Ce correctif n’effectue aucune reprise destructive.
