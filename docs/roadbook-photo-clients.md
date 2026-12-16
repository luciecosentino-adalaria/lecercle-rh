# Photo des clients · Roadbook

Dans **Traiteur → fiche de la prestation → Roadbook → Photo des clients**, le responsable du dossier peut ajouter, afficher, remplacer ou retirer une seule photo. Sur la fiche, le panneau est replié par défaut ; rien ne se télécharge tant qu’il n’est pas ouvert.

L’administration Traiteur et le Leader expérience attribué à ce dossier sont les seuls à pouvoir lire ou écrire la photo. Un lien des mariés ne l’autorise jamais, même dans un navigateur déjà connecté à l’équipe. Le navigateur transforme une image JPEG, PNG ou WebP jusqu’à 20 Mo en un JPEG redimensionné (1280 px maximum) et ne transmet ni le nom du fichier ni les métadonnées originales. Le serveur vérifie le format et limite le flux à 1 Mio.

L’image réside uniquement dans la table D1 `dossier_client_photos`, créée au premier accès autorisé. Elle est absente des états partagés, de la fiche des mariés, des PDF, des contrats et des journaux de dossier. Il n’y a pas d’URL publique de partage. Les réponses ne sont pas mises en cache. En cas de conflit, actualiser la photo ; une image remplacée ou retirée ne peut pas réapparaître par écrasement d’une version périmée. Le retrait met les octets à NULL dans la table active, sans modifier les sauvegardes techniques du service. L’archivage ferme l’accès : retirer la photo avant d’archiver si elle ne doit pas être conservée.

Test ciblé (Node 24) : `node --experimental-transform-types --test lib/dossier-photo.test.mjs`. La simulation utilise une base SQLite en mémoire et ne lit ou n’écrit aucun dossier de production.
