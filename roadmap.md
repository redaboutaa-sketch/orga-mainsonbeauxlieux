# Feuille de route

## Fait
- [x] Invitations : création du mot de passe, demande d’accès, validation dans Équipe ; données bloquées avant validation
- [x] Écrans principaux, logo officiel, comptes, invitations, droits, enregistrement durable
- [x] Exports PDF et Excel (statistiques, dépenses de matériel)
- [x] Deux menus (collaborateur / direction), sous-menus repliables, barre du bas sur téléphone
- [x] Tableaux de bord collaborateur (cartes, quatre raccourcis) et direction (indicateurs cliquables, filtres)
- [x] Nouvelle mission en quatre champs, options avancées, attribution à plusieurs personnes, bibliothèque de 13 modèles
- [x] Statut « Annulée », bouton « Terminer et soumettre », commentaire complémentaire
- [x] Pièces jointes sur les missions (photos, vidéos, PDF, Word, Excel) dans un espace sécurisé
- [x] Validations en trois sections (missions, matériel, historique)
- [x] Demande de matériel simplifiée et suivi par étapes ; demandeur prévenu à la commande et à la réception
- [x] Accès aux activités réglable par collaborateur (onglet Équipe)
- [x] Police Nunito et couleurs de sens (vert, orange, rouge, bleu)
- [x] Messagerie entre services (une discussion par service + toute l'équipe, vue d'ensemble pour la direction)

## À faire
- [ ] Boîtes Gmail personnelles : lire et répondre dans l'outil, sans accès aux e-mails des autres même pour la direction — attend la configuration et la liaison de l'application OAuth Google ; carte de connexion non finalisée le 21/12
- [ ] Onglet pour Albane (missions pour les collaborateurs) — attend la réponse à la question posée le 21/12
- [ ] Messagerie : contrôler la vue d'ensemble avec un compte direction ; ajuster qui lit quoi selon la réponse à la question posée le 21/12
- [ ] Confirmer l'ouverture du lien d'invitation reçu par e-mail et l'enregistrement du mot de passe avec une vraie boîte mail — le reste du parcours (demande, blocage des données, validation dans Équipe, accès) a été vérifié avec un compte d'essai le 19/12
- [ ] Vérifier dans l'application le parcours complet (soumission avec pièce jointe, validations, annulation, modèles, matériel, téléphone) — l'essai automatique s'est arrêté après le menu et le formulaire rapide ; script prêt dans /tmp/browser/optim (remplacer get_by_text("Options avancées") par exact=True)
- [ ] E-mails automatiques (attribution, soumission, validation, correction, refus, retard, matériel) — attend le choix d'un nom de domaine pour l'expéditeur
- [ ] Relance automatique après 24 h, alerte de mission en retard, récapitulatif quotidien pour Nasser et Clothilde, préférences et horaires de notification
- [ ] Lien direct des notifications vers la mission ou la demande précise (aujourd'hui : vers la page)
- [ ] Photo jointe à une demande de matériel (aujourd'hui : lien fournisseur)
- [ ] Inviter Marie, Albane, Lily et Mountaz depuis l'onglet Équipe — attend leurs adresses e-mail
- [ ] Relier le projet « Formation esthétique près de Lille … » — attend son lien
- [ ] Publier l'application pour que l'équipe y accède
