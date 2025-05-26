# Projet-webGit

Mirage_Bleue - Agence de voyages en ligne
Description

Mirage_Bleue est une agence de voyages spécialisée dans les séjours sur des îles, proposant des services supplémentaires adaptés au nombre d’enfants, avec des tarifs ajustés en conséquence. Le projet comprend un site web front-end, un serveur back-end en Deno, une base de données PostgreSQL, et un système de chat via WebSocket.

Fonctionnalités principales:

    Gestion des clients, réservations, pays, services et tarifs via une base PostgreSQL.

    Interface admin dédiée pour manipuler la base de données via des commandes fetch sécurisées.

    Chat en temps réel avec WebSocket, relié à la base via un pool de connexions PostgreSQL.

    Confirmation de paiement intégrée.

    Chargement dynamique des données, notamment des images des destinations.

    Serveur sécurisé avec support HTTPS via certificats TLS.


Problèmes rencontrés :

    Tokens visibles dans la console :
    Lors des échanges, certains tokens sensibles peuvent apparaître dans la console, ce qui pose un risque de sécurité. En production, il faut impérativement gérer ces secrets via des variables d’environnement et éviter de les exposer.

    Problèmes réseau / WebSocket :
    Le WebSocket peut nécessiter un rafraîchissement manuel de la page pour s’établir correctement. Ce comportement est lié à la gestion des connexions et au timing entre front-end et back-end.

    Bouton logout qui est dur à manipuler.


Base de données:
D'abord sur SQLite puis passage à PostGre,

La base PostgreSQL contient les tables suivantes :

    clients : gestion des utilisateurs et admins.

    donnees_bancaires : informations bancaires liées aux clients.

    pays : données des destinations (prix, description, images).

    services : services proposés (ex : excursions, repas).

    tarifs_services : prix des services par pays, adultes/enfants.

    reservations : réservations clients, nombre d’adultes/enfants, dates.

    reservation_services : services associés à une réservation.

    messages_chat : messages échangés dans le chat en temps réel.

Lancement:
Back-end:

"deno run --allow-env --allow-net --allow-read back_server.ts 3000 localhost.pem localhost-key.pem"

Lance le serveur backend sur le port 3000 avec accès aux variables d’environnement, réseau et lecture de fichiers.

Utilisation des certificats TLS pour HTTPS.

Front-end:

"deno run --allow-net --allow-env --allow-read server.ts 8080 localhost.pem localhost-key.pem"

Lance le serveur frontend sur le port 8080 avec les mêmes permissions.

Serveur statique des fichiers web, et gestion WebSocket.

Notes:

Assurez-vous que PostgreSQL est configuré et accessible.

Placez les certificats TLS (localhost.pem et localhost-key.pem) dans le répertoire du projet.

Adaptez les variables de connexion à la base dans le code selon votre environnement.
L'intégralité du dossier doit être complet sans élément manquant pour le bon fonctionnement des insertions dynamique ou autre fonction;
