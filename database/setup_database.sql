-- Suppression des tables si elles existent (pour recommencer proprement)
DROP VIEW IF EXISTS reservation_prix_total CASCADE;
DROP TABLE IF EXISTS reservation_services CASCADE;
DROP TABLE IF EXISTS reservations CASCADE;
DROP TABLE IF EXISTS clients CASCADE;
DROP TABLE IF EXISTS voyages CASCADE;
DROP TABLE IF EXISTS tarifs_services CASCADE;
DROP TABLE IF EXISTS services CASCADE;
DROP TABLE IF EXISTS pays CASCADE;
DROP TABLE IF EXISTS messages_chat CASCADE;


-- Table admin
CREATE TABLE clients (
    client_id SERIAL PRIMARY KEY,
    nom VARCHAR(100) NOT NULL,
    prenom VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    mot_de_passe VARCHAR(255) NOT NULL,
    telephone VARCHAR(20),
    adresse TEXT,
    ville VARCHAR(100),
    code_postal VARCHAR(20),
    pays VARCHAR(100),
    date_inscription TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    newsletter BOOLEAN DEFAULT TRUE,
    isAdmin BOOLEAN DEFAULT FALSE -- true pour admin, false pour client normal
);

-- Table pays
CREATE TABLE pays (
    pays_id SERIAL PRIMARY KEY,
    nom VARCHAR(100) NOT NULL

);

-- Table services
CREATE TABLE services (
    service_id SERIAL PRIMARY KEY,
    nom VARCHAR(100) NOT NULL
);

-- Tarifs des services par pays (prix adulte/enfant)
CREATE TABLE tarifs_services (
    service_id INTEGER REFERENCES services(service_id) ON DELETE CASCADE,
    pays_id INTEGER REFERENCES pays(pays_id) ON DELETE CASCADE,
    prix_adulte NUMERIC(10,2) NOT NULL,
    prix_enfant NUMERIC(10,2) NOT NULL,
    PRIMARY KEY (service_id, pays_id)
);

-- Table voyages
CREATE TABLE voyages (
    voyage_id SERIAL PRIMARY KEY,
    titre VARCHAR(100) NOT NULL,
    description TEXT,
    image_url TEXT,
    pays_id INTEGER REFERENCES pays(pays_id)
);

-- Table réservations
CREATE TABLE reservations (
    reservation_id SERIAL PRIMARY KEY,
    client_id INTEGER REFERENCES clients(client_id),
    voyage_id INTEGER REFERENCES voyages(voyage_id),
    date_depart DATE,
    date_retour DATE,
    nb_adultes INTEGER CHECK (nb_adultes >= 0),
    nb_enfants INTEGER CHECK (nb_enfants >= 0),
    statut VARCHAR(100) NOT NULL
);

-- Services choisis par réservation
CREATE TABLE reservation_services (
    reservation_id INTEGER REFERENCES reservations(reservation_id) ON DELETE CASCADE,
    service_id INTEGER REFERENCES services(service_id),
    PRIMARY KEY (reservation_id, service_id)
);

CREATE TABLE messages_chat (
    message_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    client_id INTEGER REFERENCES clients(client_id),
    est_client BOOLEAN NOT NULL,
    contenu TEXT NOT NULL,
    date_message TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Vue calculant le prix total d'une réservation
CREATE VIEW reservation_prix_total AS
SELECT
    r.reservation_id,
    c.nom AS client_nom,
    v.titre AS voyage,
    p.nom AS pays,
    r.nb_adultes,
    r.nb_enfants,
    COALESCE(SUM(
        ts.prix_adulte * r.nb_adultes +
        ts.prix_enfant * r.nb_enfants
    ), 0) AS prix_total
FROM reservations r
JOIN clients c ON r.client_id = c.client_id
JOIN voyages v ON r.voyage_id = v.voyage_id
JOIN pays p ON v.pays_id = p.pays_id
LEFT JOIN reservation_services rs ON rs.reservation_id = r.reservation_id
LEFT JOIN tarifs_services ts ON ts.service_id = rs.service_id AND ts.pays_id = v.pays_id
GROUP BY r.reservation_id, c.nom, v.titre, p.nom, r.nb_adultes, r.nb_enfants;

-- ===== Données de test =====
-- Pays
INSERT INTO pays (nom) VALUES
('Bora Bora'),
('Maldives'),
('Seychelles');

-- Services
INSERT INTO services (nom) VALUES
('Assurance voyage'),
('Transfert aéroport'),
('Visites guidées'),
('Repas enfants');

-- Tarifs services (exemple)
-- Assurance voyage
INSERT INTO tarifs_services (service_id, pays_id, prix_adulte, prix_enfant) VALUES
(1, 1, 50.00, 25.00),
(1, 2, 55.00, 28.00),
(1, 3, 60.00, 30.00);

-- Transfert aéroport
INSERT INTO tarifs_services (service_id, pays_id, prix_adulte, prix_enfant) VALUES
(2, 1, 30.00, 15.00),
(2, 2, 35.00, 17.50),
(2, 3, 32.00, 16.00);

-- Visites guidées
INSERT INTO tarifs_services (service_id, pays_id, prix_adulte, prix_enfant) VALUES
(3, 1, 70.00, 35.00),
(3, 2, 65.00, 32.50),
(3, 3, 80.00, 40.00);

-- Repas enfants
INSERT INTO tarifs_services (service_id, pays_id, prix_adulte, prix_enfant) VALUES
(4, 1, 0.00, 20.00),
(4, 2, 0.00, 22.00),
(4, 3, 0.00, 25.00);

-- Voyages
INSERT INTO voyages (titre, description, image_url, pays_id) VALUES
('Séjour culturel en Bora Bora', 'Découverte des châteaux de la Loire', 'url_image1.jpg', 1),
('Vacances plage aux Maldives', 'Soleil et détente à Barcelone', 'url_image2.jpg', 2),
('Tour gastronomique en Seychelles', 'Dégustation et visite des vignobles', 'url_image3.jpg', 3);

-- Clients
INSERT INTO clients (nom, prenom, email, mot_de_passe, telephone, adresse, ville, code_postal, pays)
VALUES
('Lemoine', 'Julie', 'julie.lemoine@mail.com', '$2y$10$sJgIKkgD5f1iUBh.O/trg.8AKzg1dHPXrDFUgcE0FgBYf/mrEifS.', '0123456789', '12 rue des Fleurs', 'Paris', '75001', 'France'),
('Garcia', 'Carlos', 'carlos.garcia@mail.com', 'passCarlos2025', '0987654321', '45 avenue de Madrid', 'Madrid', '28001', 'Espagne');

INSERT INTO clients (nom, prenom, email, mot_de_passe, isAdmin)
VALUES ('Erben', 'Rasim', 'rasim.admin@gmail.com', '$2y$10$sJgIKkgD5f1iUBh.O/trg.8AKzg1dHPXrDFUgcE0FgBYf/mrEifS.', true);


-- Réservations
INSERT INTO reservations (client_id, voyage_id, date_depart, date_retour, nb_adultes, nb_enfants, statut)
VALUES
(1, 1, '2025-07-01', '2025-07-10', 2, 1,'Confirmée'),
(2, 2, '2025-08-15', '2025-08-22', 1, 2,'En attente');

-- Services choisis pour les réservations
INSERT INTO reservation_services (reservation_id, service_id) VALUES
(1, 1), -- Assurance voyage pour réservation 1
(1, 3), -- Visites guidées pour réservation 1
(2, 2), -- Transfert aéroport pour réservation 2
(2, 4); -- Repas enfants pour réservation 2

-- Test de la vue :
-- Pour voir les prix totaux calculés :
-- SELECT * FROM reservation_prix_total;

