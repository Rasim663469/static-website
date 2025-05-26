// Récupération de l'ID depuis l'URL
function getDestinationIdFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get('id');
}

// Chargement des données
async function loadDestinationData() {
  const destinationId = getDestinationIdFromUrl();


  fetch(`https://localhost:3000/destination/${destinationId}`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json"
    },
    credentials: "include"
  })
  .then(response => {
    console.log("Réponse du serveur:", response);
    if (!response.ok) {
      throw new Error(`Erreur HTTPS ${response.status}: ${response.statusText}`);
    }
    return response.json();
  })
  .then(data => {
    console.log("Données reçues:", data);
    if (!data.destination || !data.services) {
      throw new Error("Structure de données invalide");
    }
    displayDestinationData(data);
  })
  .catch(error => {
    console.error("Erreur lors du chargement:", error);
    displayError(`Erreur: ${error.message}`);
  });

}


// Affichage des données
function displayDestinationData(data) {
  const { destination, services } = data;
  console.log("Destination:", data);

  // 1. Mise à jour de la section hero
  const heroTitle = document.getElementById('destination-title');
  const heroSubtitle = document.getElementById('destination-subtitle');
  const heroImage = document.getElementById('destination-hero');
  
  if (heroTitle) heroTitle.textContent = destination.nom;
  if (heroSubtitle) heroSubtitle.textContent = destination.description;
  if (heroImage && destination.images_url) {
    heroImage.style.backgroundImage = `url(../Images/'${destination.image}')`;
  }

  // 2. Mise à jour de la description
  const descName = document.getElementById('destination-name');
  const descText = document.getElementById('destination-description');
  
  if (descName) descName.textContent = destination.nom;
  if (descText) descText.textContent = destination.description;

  // 3. Insertion de l'image dans la section détails
  const detailsContainer = document.querySelector('.details-container');
  const highlightsList = document.querySelector('.destination-highlights');

  // Mise à jour du prix du séjour
  const stayPriceElement = document.getElementById('stay-price');
  if (stayPriceElement && destination.prix_sejour) {
    stayPriceElement.textContent = `${parseFloat(destination.prix_sejour).toFixed(2)}€`;
  }

  if (detailsContainer && highlightsList && destination.image) {
    const imageElement = document.createElement('img');
    imageElement.src = destination.image;
    imageElement.alt = `Image de ${destination.nom}`;
    imageElement.classList.add('destination-detail-image');
    detailsContainer.insertBefore(imageElement, highlightsList);
  }

  // 4. Afficher les services IMMÉDIATEMENT
  renderServices(services);

  // 5. Gestion des dates (optionnel - seulement si nécessaire pour le calcul du prix)
  const prixParNuit = parseFloat(destination.prix_sejour);
  document.getElementById('departure-date').addEventListener('change', () => updateStayPrice(prixParNuit));
  document.getElementById('return-date').addEventListener('change', () => updateStayPrice(prixParNuit));
  updateStayPrice(prixParNuit); // Mise à jour initiale du prix
}

// Fonction pour calculer le nombre de nuits et mettre à jour le prix du séjour
function updateStayPrice(prixParNuit) {
  const departureDate = new Date(document.getElementById('departure-date').value);
  const returnDate = new Date(document.getElementById('return-date').value);

  if (isNaN(departureDate) || isNaN(returnDate) || returnDate <= departureDate) {
    document.getElementById('stay-price').textContent = "€€€";
    document.getElementById('total-global-price').textContent = "€€€";
    return;
  }

  const timeDiff = returnDate - departureDate;
  const nights = Math.ceil(timeDiff / (1000 * 60 * 60 * 24));

  const totalStayPrice = nights * prixParNuit;

  // Affichage du prix du séjour
  const stayPriceElement = document.getElementById('stay-price');
  if (stayPriceElement) {
    stayPriceElement.textContent = `${totalStayPrice.toFixed(2)}€`;
  }
  

  // Mise à jour du total global
  updateSelectedServicesDisplay();
}


// Affichage des services
function renderServices(services) {
  const servicesContainer = document.getElementById('services-grid-pays');
  console.log("Conteneur des services:", servicesContainer);
  
  if (!servicesContainer) {
    console.error("Conteneur des services non trouvé");
    return;
  }

  servicesContainer.innerHTML = services.map(service => `
    <div class="service-card-pays">
      <h3>${service.nom}</h3>
      <div class="service-prices">
        <span>Adulte: ${service.prix_adulte}€</span>
        <span>Enfant: ${service.prix_enfant}€</span>
      </div>
      <button class="add-service-btn-pays" 
              data-id="${service.id}"
              data-name="${service.nom}"
              data-prix-adulte="${service.prix_adulte}"
              data-prix-enfant="${service.prix_enfant}">
        <i class="fas fa-plus"></i> Ajouter
      </button>
    </div>
  `).join('');
  console.log("Services affichés:", servicesContainer.innerHTML);
}



// Au chargement de la page
document.addEventListener('DOMContentLoaded', () => {
  console.log("DOM chargé - début du chargement des données");
  loadDestinationData();

});
// Stockage des services sélectionnés
let selectedServices = [];

document.addEventListener('click', function (event) {
  if (event.target.closest('.add-service-btn-pays')) {
    const button = event.target.closest('.add-service-btn-pays');
    const serviceId = button.getAttribute('data-id');

    // Empêche les doublons
    if (selectedServices.find(s => s.id === serviceId)) {
      alert("Ce service est déjà sélectionné.");
      return;
    }

    const service = {
      id: serviceId,
      nom: button.getAttribute('data-name'),
      prixAdulte: parseFloat(button.getAttribute('data-prix-adulte')),
      prixEnfant: parseFloat(button.getAttribute('data-prix-enfant'))
    };

    selectedServices.push(service);
    updateSelectedServicesDisplay();
  }

  // Suppression d’un service
  if (event.target.classList.contains('remove-service-btn')) {
    const serviceId = event.target.getAttribute('data-id');
    selectedServices = selectedServices.filter(s => s.id !== serviceId);
    updateSelectedServicesDisplay();
  }
});

// Recalcul automatique quand le nombre d’adultes ou d’enfants change
document.getElementById('adults').addEventListener('input', updateSelectedServicesDisplay);
document.getElementById('children').addEventListener('input', updateSelectedServicesDisplay);

// Fonction d'affichage mise à jour
function updateSelectedServicesDisplay() {
  const container = document.getElementById('selected-services');
  container.innerHTML = '';

  const nbAdultes = parseInt(document.getElementById('adults').value) || 0;
  const nbEnfants = parseInt(document.getElementById('children').value) || 0;

  selectedServices.forEach(service => {
    const total = (service.prixAdulte * nbAdultes) + (service.prixEnfant * nbEnfants);

    const serviceElement = document.createElement('div');
    serviceElement.classList.add('selected-service-item');
    serviceElement.id = `selected-service-${service.id}`;
    serviceElement.innerHTML = `
      <strong>${service.nom}</strong><br>
      Adultes: ${nbAdultes} × ${service.prixAdulte}€ | Enfants: ${nbEnfants} × ${service.prixEnfant}€<br>
      <strong>Total: ${total.toFixed(2)}€</strong>
      <button class="remove-service-btn" data-id="${service.id}">❌</button>
    `;

    container.appendChild(serviceElement);
      // Calcul du total général
    const totalGeneral = selectedServices.reduce((sum, service) => {
      return sum + (service.prixAdulte * nbAdultes) + (service.prixEnfant * nbEnfants);
    }, 0);

    // Mise à jour de l'affichage du total
    const totalDisplay = document.getElementById('services-price');
    if (totalDisplay) {
      totalDisplay.textContent = `${totalGeneral.toFixed(2)}€`;
    }
      // Récupération du prix du séjour
  const stayPrice = parseFloat(document.getElementById('stay-price')?.textContent?.replace('€', '')) || 0;

  // Calcul du total global
  const totalGlobal = totalGeneral + stayPrice;

  // Mise à jour de l'affichage du total global
  const totalGlobalDisplay = document.getElementById('total-global-price');
  if (totalGlobalDisplay) {
    totalGlobalDisplay.textContent = `${totalGlobal.toFixed(2)}€`;
  }

  // ✅ Mise à jour du prix total final (séjour + services)
  const totalPriceDisplay = document.getElementById('total-price');
  if (totalPriceDisplay) {
    totalPriceDisplay.textContent = `${totalGlobal.toFixed(2)}€`;
  }


  });
}
document.getElementById('reserve-button').addEventListener('click', async function (e) {
  e.preventDefault();

  try {
    // Vérifier si l'utilisateur est connecté
    const authResponse = await fetch('https://localhost:3000/client/check-auth', {
      method: 'GET',
      credentials: 'include'
    });

    if (!authResponse.ok) {
      // Rediriger vers la page de connexion si non connecté
      window.location.href = '../login.html';
      return;
    }

    const authData = await authResponse.json();
    console.log("Données d'authentification:", authData);
    const clientId = authData.user.id;

    // Récupérer les données de réservation
    const paysId = new URLSearchParams(window.location.search).get('id');
    const dateDepart = document.getElementById('departure-date').value;
    const dateRetour = document.getElementById('return-date').value;
    const nbAdultes = parseInt(document.getElementById('adults').value) || 0;
    const nbEnfants = parseInt(document.getElementById('children').value) || 0;
    const prixTotal = parseFloat(document.getElementById('total-price').textContent.replace('€', '')) || 0;

    // Vérification des champs requis
    if (!dateDepart || !dateRetour || !paysId || prixTotal === 0) {
      alert("Veuillez remplir toutes les informations nécessaires.");
      return;
    }

    // Envoi de la réservation
    const reservationResponse = await fetch('https://localhost:3000/api/reservations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      credentials: 'include',
      body: JSON.stringify({
        client_id: clientId,
        pays_id: paysId,
        date_depart: dateDepart,
        date_retour: dateRetour,
        nb_adultes: nbAdultes,
        nb_enfants: nbEnfants,
        prix_total: prixTotal,
        statut: 'En attente'
      })
    });
    console.log("Réponse de la réservation:", reservationResponse);

    if (!reservationResponse.ok) {
      throw new Error("Erreur lors de l'enregistrement de la réservation.");
    }

    const result = await reservationResponse.json();
    alert("Réservation ajoutée avec succès !");
    // Redirection ou mise à jour de l'interface ici si besoin

  } catch (error) {
    console.error("Erreur :", error);
    alert("Une erreur est survenue. Veuillez réessayer.");
  }
});
