-- Active les clés étrangères
PRAGMA foreign_keys = ON;

-- Supprime les tables si elles existent déjà pour partir sur une base propre
DROP TABLE IF EXISTS messages_chat;
DROP TABLE IF EXISTS temoignages;
DROP TABLE IF EXISTS voyage_services;
DROP TABLE IF EXISTS reservations;
DROP TABLE IF EXISTS voyages;
DROP TABLE IF EXISTS services;
DROP TABLE IF EXISTS destinations;
DROP TABLE IF EXISTS clients;
DROP TABLE IF EXISTS admin;


-- Création de la table admin
CREATE TABLE admin (
    admin_id INTEGER PRIMARY KEY AUTOINCREMENT,
    nom VARCHAR(100) NOT NULL,
    prenom VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    mot_de_passe VARCHAR(255) NOT NULL,
    telephone VARCHAR(20),
    date_inscription DATETIME DEFAULT CURRENT_TIMESTAMP
);
-- Création de la table clients
CREATE TABLE clients (
    client_id INTEGER PRIMARY KEY AUTOINCREMENT,
    nom VARCHAR(100)NOT NULL,
    prenom VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    mot_de_passe VARCHAR(255) NOT NULL,
    telephone VARCHAR(20),
    adresse TEXT,
    ville VARCHAR(100),
    code_postal VARCHAR(20),
    pays VARCHAR(100),
    date_inscription DATETIME DEFAULT CURRENT_TIMESTAMP,
    newsletter BOOLEAN DEFAULT 1
);

-- Création de la table destinations
CREATE TABLE destinations (
    destination_id INTEGER PRIMARY KEY AUTOINCREMENT,
    nom VARCHAR(100) NOT NULL,
    pays VARCHAR(100) NOT NULL,
    description TEXT,
    image_principale VARCHAR(255),
    prix_a_partir_de DECIMAL(10,2),
    est_populaire BOOLEAN DEFAULT 0,
    est_actif BOOLEAN DEFAULT 1
);

-- Création de la table services
CREATE TABLE services (
    service_id INTEGER PRIMARY KEY AUTOINCREMENT,
    categorie VARCHAR(100) NOT NULL,
    nom VARCHAR(150) NOT NULL,
    description TEXT,
    icone VARCHAR(100),
    est_actif BOOLEAN DEFAULT 1
);

-- Création de la table voyages
CREATE TABLE voyages (
    voyage_id INTEGER PRIMARY KEY AUTOINCREMENT,
    destination_id INTEGER,
    titre VARCHAR(200) NOT NULL,
    description TEXT,
    duree INTEGER NOT NULL,
    prix_adulte DECIMAL(10,2) NOT NULL,
    prix_enfant DECIMAL(10,2),
    promotion DECIMAL(5,2) DEFAULT 0,
    date_debut_validite DATE,
    date_fin_validite DATE,
    est_actif BOOLEAN DEFAULT 1,
    FOREIGN KEY (destination_id) REFERENCES destinations(destination_id)
);

-- Création de la table reservations
CREATE TABLE reservations (
    reservation_id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER NOT NULL,
    voyage_id INTEGER NOT NULL,
    date_depart DATE NOT NULL,
    date_retour DATE NOT NULL,
    nb_adultes INTEGER NOT NULL DEFAULT 1,
    nb_enfants INTEGER DEFAULT 0,
    prix_total DECIMAL(10,2) NOT NULL,
    statut VARCHAR(50) DEFAULT 'En attente',
    date_reservation DATETIME DEFAULT CURRENT_TIMESTAMP,
    commentaires TEXT,
    FOREIGN KEY (client_id) REFERENCES clients(client_id),
    FOREIGN KEY (voyage_id) REFERENCES voyages(voyage_id)
);

-- Création de la table voyage_services
CREATE TABLE voyage_services (
    voyage_service_id INTEGER PRIMARY KEY AUTOINCREMENT,
    voyage_id INTEGER NOT NULL,
    service_id INTEGER NOT NULL,
    est_inclus BOOLEAN DEFAULT 1,
    supplement DECIMAL(10,2) DEFAULT 0,
    FOREIGN KEY (voyage_id) REFERENCES voyages(voyage_id),
    FOREIGN KEY (service_id) REFERENCES services(service_id)
);

-- Création de la table temoignages
CREATE TABLE temoignages (
    temoignage_id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER,
    destination_id INTEGER,
    titre VARCHAR(200),
    contenu TEXT NOT NULL,
    note INTEGER CHECK(note BETWEEN 1 AND 5),
    date_publication DATETIME DEFAULT CURRENT_TIMESTAMP,
    est_approuve BOOLEAN DEFAULT 0,
    FOREIGN KEY (client_id) REFERENCES clients(client_id),
    FOREIGN KEY (destination_id) REFERENCES destinations(destination_id)
);

-- Création de la table messages_chat
CREATE TABLE messages_chat (
    message_id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER,
    est_client BOOLEAN NOT NULL,
    contenu TEXT NOT NULL,
    date_message DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (client_id) REFERENCES clients(client_id)
);

-- Création d'index pour améliorer les performances
CREATE INDEX idx_clients_email ON clients(email);
CREATE INDEX idx_destinations_pays ON destinations(pays);
CREATE INDEX idx_voyages_destination ON voyages(destination_id);
CREATE INDEX idx_reservations_client ON reservations(client_id);
CREATE INDEX idx_reservations_voyage ON reservations(voyage_id);
CREATE INDEX idx_temoignages_client ON temoignages(client_id);
CREATE INDEX idx_temoignages_destination ON temoignages(destination_id);

-- ===== INSERTION DES DONNÉES DE TEST =====
--Insertion d'un administrateur de test
INSERT INTO admin (nom, prenom, email, mot_de_passe, telephone)
VALUES 
('Rasim', 'Erben', 'rasim@gmail.com','$2y$10$XSa4Gq.z7lqT8NXoVPVn3ewONRuAU.x5lYEQ.LRPFHNW8PRmf2V0m','+33612345678');

-- Insertion de destinations
INSERT INTO destinations (nom, pays, description, image_principale, prix_a_partir_de, est_populaire) 
VALUES 
('Maldives', 'République des Maldives', 'Plages de sable blanc et eaux cristallines', '/Images/destinations/maldives.jpg', 1499.99, 1),
('Bora Bora', 'Polynésie française', 'L''île romantique par excellence', '/Images/destinations/bora-bora.jpg', 1899.99, 1),
('Seychelles', 'République des Seychelles', 'Un archipel de rêve dans l''océan Indien', '/Images/destinations/seychelles.jpg', 1599.99, 1),
('Fiji', 'République des Fidji', 'Paradis tropical du Pacifique Sud', '/Images/destinations/fiji.jpg', 1399.99, 0),
('Zanzibar', 'Tanzanie', 'Île aux épices et plages idylliques', '/Images/destinations/zanzibar.jpg', 1199.99, 0);

-- Insertion de services
INSERT INTO services (categorie, nom, description, icone) 
VALUES 
('Transport', 'Vols Exclusifs', 'Voyagez confortablement vers toutes nos destinations', 'fa-plane'),
('Hébergement', 'Hébergements de Luxe', 'Séjournez dans les plus beaux hôtels et resorts', 'fa-hotel'),
('Activité', 'Activités Aquatiques', 'Plongée, snorkeling, paddle et bien plus', 'fa-umbrella-beach'),
('Restauration', 'Expériences Culinaires', 'Découvrez les saveurs locales authentiques', 'fa-utensils'),
('Service', 'Transferts privés', 'Transferts aéroport-hôtel en véhicule privé', 'fa-car');

-- Insertion de voyages
INSERT INTO voyages (destination_id, titre, description, duree, prix_adulte, prix_enfant, promotion) 
VALUES 
(1, 'Évasion Maldivienne', 'Une semaine au paradis des Maldives', 7, 2499.99, 1799.99, 0),
(2, 'Romance à Bora Bora', 'Séjour romantique dans le lagon bleu', 10, 3299.99, 2499.99, 5),
(3, 'Découverte des Seychelles', 'Circuit complet pour découvrir les plus belles îles', 12, 2899.99, 2199.99, 0),
(4, 'Aventure à Fiji', 'Mélange parfait entre détente et aventure', 9, 2399.99, 1799.99, 10),
(5, 'Magie de Zanzibar', 'Entre culture et farniente', 8, 1999.99, 1499.99, 0);

-- Insertion d'un client de test
INSERT INTO clients (nom, prenom, email, mot_de_passe, telephone, pays, newsletter) 
VALUES 
('Dubois', 'Marie', 'marie.dubois@example.com', 'motdepassehashé', '+33612345678', 'France', 1),
('Rasim', 'Erben', 'rasim@gmail.com', '$2y$10$XSa4Gq.z7lqT8NXoVPVn3ewONRuAU.x5lYEQ.LRPFHNW8PRmf2V0m', '+33612345678', 'France', 1);

-- Insertion d'une réservation de test
INSERT INTO reservations (client_id, voyage_id, date_depart, date_retour, nb_adultes, nb_enfants, prix_total, statut) 
VALUES 
(1, 2, '2025-07-15', '2025-07-25', 2, 0, 6599.98, 'Confirmée');

-- Insertion de témoignages
INSERT INTO temoignages (client_id, destination_id, titre, contenu, note, est_approuve) 
VALUES 
(1, 2, 'Séjour de rêve', 'Des conseillers à l''écoute et des prestations de qualité. Nous avons passé deux semaines de rêve à Bora Bora grâce à Mirage Voyages.', 5, 1);

-- Association de services aux voyages
INSERT INTO voyage_services (voyage_id, service_id, est_inclus, supplement) 
VALUES 
(1, 1, 1, 0),
(1, 2, 1, 0),
(1, 3, 1, 0),
(1, 4, 1, 0),
(2, 1, 1, 0),
(2, 2, 1, 0),
(2, 3, 1, 0),
(2, 4, 1, 0),
(2, 5, 1, 0);

-- Vérification que tout s'est bien passé
SELECT 'La base de données a été configurée avec succès!' AS message;