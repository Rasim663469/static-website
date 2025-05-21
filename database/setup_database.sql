-- Table admin
CREATE TABLE admin (
    admin_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nom VARCHAR(100) NOT NULL,
    prenom VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    mot_de_passe VARCHAR(255) NOT NULL,
    telephone VARCHAR(20),
    date_inscription TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Table clients
CREATE TABLE clients (
    client_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nom VARCHAR(100) NOT NULL,
    prenom VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    mot_de_passe VARCHAR(255) NOT NULL,
    telephone VARCHAR(20),
    adresse TEXT,
    ville VARCHAR(100),
    code_postal VARCHAR(20),
    pays VARCHAR(100),
    date_inscription TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    newsletter BOOLEAN DEFAULT TRUE
);

-- Table destinations
CREATE TABLE destinations (
    destination_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nom VARCHAR(100) NOT NULL,
    pays VARCHAR(100) NOT NULL,
    description TEXT,
    image_principale VARCHAR(255),
    prix_a_partir_de NUMERIC(10,2),
    est_populaire BOOLEAN DEFAULT FALSE,
    est_actif BOOLEAN DEFAULT TRUE
);

-- Table services
CREATE TABLE services (
    service_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    categorie VARCHAR(100) NOT NULL,
    nom VARCHAR(150) NOT NULL,
    description TEXT,
    icone VARCHAR(100),
    est_actif BOOLEAN DEFAULT TRUE
);

-- Table voyages
CREATE TABLE voyages (
    voyage_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    destination_id INTEGER REFERENCES destinations(destination_id),
    titre VARCHAR(200) NOT NULL,
    description TEXT,
    duree INTEGER NOT NULL,
    prix_adulte NUMERIC(10,2) NOT NULL,
    prix_enfant NUMERIC(10,2),
    promotion NUMERIC(5,2) DEFAULT 0,
    date_debut_validite DATE,
    date_fin_validite DATE,
    est_actif BOOLEAN DEFAULT TRUE
);

-- Table reservations
CREATE TABLE reservations (
    reservation_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    client_id INTEGER NOT NULL REFERENCES clients(client_id),
    voyage_id INTEGER NOT NULL REFERENCES voyages(voyage_id),
    date_depart DATE NOT NULL,
    date_retour DATE NOT NULL,
    nb_adultes INTEGER NOT NULL DEFAULT 1,
    nb_enfants INTEGER DEFAULT 0,
    prix_total NUMERIC(10,2) NOT NULL,
    statut VARCHAR(50) DEFAULT 'En attente',
    date_reservation TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    commentaires TEXT
);

-- Table voyage_services
CREATE TABLE voyage_services (
    voyage_service_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    voyage_id INTEGER NOT NULL REFERENCES voyages(voyage_id),
    service_id INTEGER NOT NULL REFERENCES services(service_id),
    est_inclus BOOLEAN DEFAULT TRUE,
    supplement NUMERIC(10,2) DEFAULT 0
);

-- Table temoignages
CREATE TABLE temoignages (
    temoignage_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    client_id INTEGER REFERENCES clients(client_id),
    destination_id INTEGER REFERENCES destinations(destination_id),
    titre VARCHAR(200),
    contenu TEXT NOT NULL,
    note INTEGER CHECK (note BETWEEN 1 AND 5),
    date_publication TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    est_approuve BOOLEAN DEFAULT FALSE
);

-- Table messages_chat
CREATE TABLE messages_chat (
    message_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    client_id INTEGER REFERENCES clients(client_id),
    est_client BOOLEAN NOT NULL,
    contenu TEXT NOT NULL,
    date_message TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Création d'indices pour optimiser les performances
CREATE INDEX idx_voyages_destination ON voyages(destination_id);
CREATE INDEX idx_reservations_client ON reservations(client_id);
CREATE INDEX idx_reservations_voyage ON reservations(voyage_id);
CREATE INDEX idx_voyage_services_voyage ON voyage_services(voyage_id);
CREATE INDEX idx_voyage_services_service ON voyage_services(service_id);
CREATE INDEX idx_temoignages_client ON temoignages(client_id);
CREATE INDEX idx_temoignages_destination ON temoignages(destination_id);
CREATE INDEX idx_messages_chat_client ON messages_chat(client_id);
CREATE INDEX idx_destinations_pays ON destinations(pays);
CREATE INDEX idx_destinations_populaire ON destinations(est_populaire) WHERE est_populaire = TRUE;
CREATE INDEX idx_voyages_actifs ON voyages(est_actif) WHERE est_actif = TRUE;
CREATE INDEX idx_reservations_dates ON reservations(date_depart, date_retour);

-- Données de test
INSERT INTO admin (nom, prenom, email, mot_de_passe, telephone)
VALUES 
('Rasim', 'Erben', 'rasim@gmail.com', '$2y$10$XSa4Gq.z7lqT8NXoVPVn3ewONRuAU.x5lYEQ.LRPFHNW8PRmf2V0m', '+33612345678');

INSERT INTO destinations (nom, pays, description, image_principale, prix_a_partir_de, est_populaire) 
VALUES 
('Maldives', 'République des Maldives', 'Plages de sable blanc et eaux cristallines', '/Images/destinations/maldives.jpg', 1499.99, TRUE),
('Bora Bora', 'Polynésie française', 'L''île romantique par excellence', '/Images/destinations/bora-bora.jpg', 1899.99, TRUE),
('Seychelles', 'République des Seychelles', 'Un archipel de rêve dans l''océan Indien', '/Images/destinations/seychelles.jpg', 1599.99, TRUE),
('Fiji', 'République des Fidji', 'Paradis tropical du Pacifique Sud', '/Images/destinations/fiji.jpg', 1399.99, FALSE),
('Zanzibar', 'Tanzanie', 'Île aux épices et plages idylliques', '/Images/destinations/zanzibar.jpg', 1199.99, FALSE);

INSERT INTO services (categorie, nom, description, icone) 
VALUES 
('Transport', 'Vols Exclusifs', 'Voyagez confortablement vers toutes nos destinations', 'fa-plane'),
('Hébergement', 'Hébergements de Luxe', 'Séjournez dans les plus beaux hôtels et resorts', 'fa-hotel'),
('Activité', 'Activités Aquatiques', 'Plongée, snorkeling, paddle et bien plus', 'fa-umbrella-beach'),
('Restauration', 'Expériences Culinaires', 'Découvrez les saveurs locales authentiques', 'fa-utensils'),
('Service', 'Transferts privés', 'Transferts aéroport-hôtel en véhicule privé', 'fa-car');

INSERT INTO voyages (destination_id, titre, description, duree, prix_adulte, prix_enfant, promotion) 
VALUES 
(1, 'Évasion Maldivienne', 'Une semaine au paradis des Maldives', 7, 2499.99, 1799.99, 0),
(2, 'Romance à Bora Bora', 'Séjour romantique dans le lagon bleu', 10, 3299.99, 2499.99, 5),
(3, 'Découverte des Seychelles', 'Circuit complet pour découvrir les plus belles îles', 12, 2899.99, 2199.99, 0),
(4, 'Aventure à Fiji', 'Mélange parfait entre détente et aventure', 9, 2399.99, 1799.99, 10),
(5, 'Magie de Zanzibar', 'Entre culture et farniente', 8, 1999.99, 1499.99, 0);

INSERT INTO clients (nom, prenom, email, mot_de_passe, telephone, pays, newsletter) 
VALUES 
('Dubois', 'Marie', 'marie.dubois@example.com', 'motdepassehashé', '+33612345678', 'France', TRUE),
('Rasim', 'Erben', 'rasim@gmail.com', '$2y$10$XSa4Gq.z7lqT8NXoVPVn3ewONRuAU.x5lYEQ.LRPFHNW8PRmf2V0m', '+33612345678', 'France', TRUE);

INSERT INTO reservations (client_id, voyage_id, date_depart, date_retour, nb_adultes, nb_enfants, prix_total, statut) 
VALUES 
(1, 2, '2025-07-15', '2025-07-25', 2, 0, 6599.98, 'Confirmée');

INSERT INTO temoignages (client_id, destination_id, titre, contenu, note, est_approuve) 
VALUES 
(1, 2, 'Séjour de rêve', 'Des conseillers à l''écoute et des prestations de qualité. Nous avons passé deux semaines de rêve à Bora Bora grâce à Mirage Voyages.', 5, TRUE);

INSERT INTO voyage_services (voyage_id, service_id, est_inclus, supplement) 
VALUES 
(1, 1, TRUE, 0),
(1, 2, TRUE, 0),
(1, 3, TRUE, 0),
(1, 4, TRUE, 0),
(2, 1, TRUE, 0),
(2, 2, TRUE, 0),
(2, 3, TRUE, 0),
(2, 4, TRUE, 0),
(2, 5, TRUE, 0);

-- Vérification
SELECT 'La base de données a été configurée avec succès!' AS message;
