document.addEventListener("DOMContentLoaded", () => {
  // Vérifier que l'utilisateur est connecté en tant qu'admin
  checkAdminAuthentication();
  
  // Associer la fonction de déconnexion au bouton de logout
  const logoutButton = document.getElementById("logoutButton");
  if (logoutButton) {
    logoutButton.addEventListener("click", logoutAdmin);
  }
  
  // Charger les données du tableau de bord
  loadDashboardStats();
  loadRecentReservations();
  loadRecentMessages();
  
  // Configuration des gestionnaires d'événements pour la gestion des destinations
  setupDestinationManagement();
});

// Vérifier que l'utilisateur est authentifié en tant qu'admin
function checkAdminAuthentication() {
  // Récupérer le token depuis le localStorage
  const token = localStorage.getItem("auth_token");
  
  if (!token) {
    // Rediriger vers la page de connexion si aucun token n'est trouvé
    window.location.href = "/login.html";
    return;
  }
  
  // Vérifier auprès du serveur si le token est valide et appartient à un admin
  fetch("http://localhost:3000/admin/check-auth", {
    method: "GET",
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    credentials: "include" // Important pour envoyer les cookies
  })
  .then(response => {
    if (!response.ok) {
      throw new Error(`Erreur ${response.status}: ${response.statusText}`);
    }
    return response.json();
  })
  .then(data => {
    if (data && data.authenticated) {
      console.log("Utilisateur admin authentifié avec succès");
      // Afficher le nom de l'utilisateur
      const userNameElement = document.getElementById("userName");
      if (userNameElement && data.user) {
        userNameElement.textContent = `${data.user.prenom} ${data.user.nom}`;
      }
    } else {
      console.error("Authentification admin échouée");
      localStorage.removeItem("auth_token");
      window.location.href = "/login.html";
    }
  })
  .catch(err => {
    console.error("Erreur lors de la vérification de l'authentification:", err);
    localStorage.removeItem("auth_token");
    window.location.href = "/login.html";
  });
}

// Chargement des statistiques du tableau de bord
function loadDashboardStats() {
  const token = localStorage.getItem("auth_token");
  
  if (!token) {
    console.error("Aucun token d'authentification trouvé");
    window.location.href = "/login.html";
    return;
  }
  
  fetch("http://localhost:3000/admin/stats", {
    method: "GET",
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    credentials: "include"
  })
  .then(handleResponse)
  .then(data => {
    // Mise à jour des statistiques dans l'interface
    document.getElementById("totalReservations").textContent = data.totalReservations;
    document.getElementById("totalClients").textContent = data.totalClients;
    document.getElementById("totalDestinations").textContent = data.totalDestinations;
    document.getElementById("totalRevenues").textContent = `${data.totalRevenues} €`;
  })
  .catch(err => {
    console.error("Erreur lors du chargement des statistiques:", err);
    // Utiliser des données statiques en cas d'erreur
    setFallbackStats();
  });
}

// Fonction d'aide pour traiter les réponses JSON
function handleResponse(response) {
  if (!response.ok) {
    // Si 401 ou 403, rediriger vers la page de connexion
    if (response.status === 401 || response.status === 403) {
      localStorage.removeItem("auth_token");
      window.location.href = "/login.html";
      throw new Error("Session expirée, veuillez vous reconnecter");
    }
    
    // Sinon, récupérer les détails de l'erreur
    return response.text().then(text => {
      try {
        const errorData = JSON.parse(text);
        throw new Error(errorData.error || `Erreur ${response.status}: ${response.statusText}`);
      } catch (e) {
        throw new Error(`Erreur ${response.status}: ${response.statusText}`);
      }
    });
  }
  return response.json();
}

// Affichage de statistiques par défaut en cas d'erreur
function setFallbackStats() {
  const fallbackData = {
    totalReservations: "N/A",
    totalClients: "N/A",
    totalDestinations: "N/A",
    totalRevenues: "N/A"
  };
  
  document.getElementById("totalReservations").textContent = fallbackData.totalReservations;
  document.getElementById("totalClients").textContent = fallbackData.totalClients;
  document.getElementById("totalDestinations").textContent = fallbackData.totalDestinations;
  document.getElementById("totalRevenues").textContent = fallbackData.totalRevenues;
}

// Chargement des réservations récentes
function loadRecentReservations() {
  const token = localStorage.getItem("auth_token");
  
  if (!token) {
    console.error("Aucun token d'authentification trouvé");
    window.location.href = "/login.html";
    return;
  }
  
  fetch("http://localhost:3000/admin/reservations/recentes", {
    method: "GET",
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    credentials: "include"
  })
  .then(handleResponse)
  .then(result => {
    const reservations = result.data; // Les réservations sont dans le champ data
    const tbody = document.getElementById("recentReservations");
    tbody.innerHTML = "";
    
    if (!reservations || reservations.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center">Aucune réservation récente</td></tr>';
      return;
    }
    
    reservations.forEach(r => {
      const row = `
        <tr>
          <td>${r.id}</td>
          <td>${r.client}</td>
          <td>${r.destination}</td>
          <td>${formatDate(r.date)}</td>
          <td><span class="status-badge ${getStatusClass(r.statut)}">${r.statut}</span></td>
          <td>${r.prix} €</td>
        </tr>
      `;
      tbody.innerHTML += row;
    });
  })
  .catch(err => {
    console.error("Erreur lors du chargement des réservations:", err);
    const tbody = document.getElementById("recentReservations");
    tbody.innerHTML = '<tr><td colspan="6" class="text-center">Erreur lors du chargement des réservations: ' + 
      (err.message || "Problème d'accès au serveur") + '</td></tr>';
  });
}

// Format de date pour l'affichage
function formatDate(dateString) {
  if (!dateString) return "N/A";
  const date = new Date(dateString);
  return date.toLocaleDateString('fr-FR');
}

function getStatusClass(statut) {
  switch(statut?.toLowerCase()) {
    case 'confirmé': 
    case 'confirmée': 
    case 'confirme': return 'status-confirmed';
    case 'en attente': return 'status-pending';
    case 'annulé': 
    case 'annulée': 
    case 'annule': return 'status-cancelled';
    default: return 'status-default';
  }
}

// Chargement des derniers messages
function loadRecentMessages() {
  const token = localStorage.getItem("auth_token");
  
  if (!token) {
    console.error("Aucun token d'authentification trouvé");
    window.location.href = "/login.html";
    return;
  }
  
  fetch("http://localhost:3000/admin/messages/recents", {
    method: "GET",
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    credentials: "include"
  })
  .then(handleResponse)
  .then(messages => {
    const container = document.getElementById("recentMessages");
    container.innerHTML = "";
    
    if (!messages || messages.length === 0) {
      container.innerHTML = '<div class="no-messages">Aucun message récent</div>';
      return;
    }
    
    messages.forEach(m => {
      const messageDate = new Date(m.date).toLocaleString('fr-FR');
      const div = `
        <div class="message-item">
          <div class="message-header">
            <strong>${m.nom}</strong>
            <span class="message-date">${messageDate}</span>
          </div>
          <p class="message-content">${m.contenu}</p>
        </div>
      `;
      container.innerHTML += div;
    });
  })
  .catch(err => {
    console.error("Erreur lors du chargement des messages:", err);
    const container = document.getElementById("recentMessages");
    container.innerHTML = '<div class="error-message">Erreur lors du chargement des messages: ' + 
      (err.message || "Problème d'accès au serveur") + '</div>';
  });
}

// Déconnexion de l'administrateur
function logoutAdmin() {
  const token = localStorage.getItem("auth_token");
  
  fetch("http://localhost:3000/logout", { 
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    credentials: "include"
  })
  .then(() => {
    localStorage.removeItem("auth_token");
    window.location.href = "/login.html";
  })
  .catch(err => {
    console.error("Erreur lors de la déconnexion:", err);
    localStorage.removeItem("auth_token");
    window.location.href = "/login.html";
  });
}

// Configuration des gestionnaires pour la gestion des destinations
function setupDestinationManagement() {
  const addDestinationBtn = document.getElementById("addDestinationBtn");
  if (addDestinationBtn) {
    addDestinationBtn.addEventListener("click", openAddDestinationModal);
  }
  
  // Initialiser les gestionnaires pour le modal (à implémenter)
  initDestinationModal();
}

// Ouvrir le modal d'ajout de destination
function openAddDestinationModal() {
  // Récupérer ou créer l'élément modal
  let modalContainer = document.getElementById("destinationModal");
  
  if (!modalContainer) {
    // Créer le modal s'il n'existe pas
    modalContainer = document.createElement("div");
    modalContainer.id = "destinationModal";
    modalContainer.className = "modal";
    modalContainer.innerHTML = `
      <div class="modal-content">
        <span class="close-modal">&times;</span>
        <h2>Ajouter une nouvelle destination</h2>
        <form id="addDestinationForm">
          <div class="form-group">
            <label for="nomDestination">Nom de la destination</label>
            <input type="text" id="nomDestination" name="nom" required>
          </div>
          <div class="form-group">
            <label for="paysDestination">Pays</label>
            <input type="text" id="paysDestination" name="pays" required>
          </div>
          <div class="form-group">
            <label for="descriptionDestination">Description</label>
            <textarea id="descriptionDestination" name="description" rows="4" required></textarea>
          </div>
          <div class="form-group">
            <label for="imageUrlDestination">URL de l'image</label>
            <input type="text" id="imageUrlDestination" name="image_url">
          </div>
          <div class="form-group">
            <label for="estActifDestination">
              <input type="checkbox" id="estActifDestination" name="est_actif" checked>
              Destination active
            </label>
          </div>
          <div class="form-actions">
            <button type="submit" class="btn btn-primary">Enregistrer</button>
            <button type="button" class="btn btn-secondary cancel-modal">Annuler</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(modalContainer);
  }
  
  // Afficher le modal
  modalContainer.style.display = "block";
}

// Initialiser les gestionnaires d'événements pour le modal
function initDestinationModal() {
  document.addEventListener("click", function(e) {
    if (e.target.classList.contains("close-modal") || e.target.classList.contains("cancel-modal")) {
      const modal = document.getElementById("destinationModal");
      if (modal) {
        modal.style.display = "none";
      }
    }
  });
  
  // Gestionnaire pour le formulaire de création de destination
  document.addEventListener("submit", function(e) {
    if (e.target.id === "addDestinationForm") {
      e.preventDefault();
      submitNewDestination(e.target);
    }
  });
}

// Envoyer une nouvelle destination au serveur
function submitNewDestination(form) {
  const token = localStorage.getItem("auth_token");
  
  if (!token) {
    alert("Vous devez être connecté pour effectuer cette action.");
    window.location.href = "/login.html";
    return;
  }
  
  // Création de l'objet de données à partir du formulaire
  const formData = new FormData(form);
  const destinationData = {
    nom: formData.get("nom"),
    pays: formData.get("pays"),
    description: formData.get("description"),
    image_url: formData.get("image_url") || null,
    est_actif: formData.get("est_actif") === "on" // Convertir en booléen
  };
  
  // Envoyer les données au serveur (endpoint à implémenter côté backend)
  fetch("http://localhost:3000/admin/destinations", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(destinationData),
    credentials: "include"
  })
  .then(handleResponse)
  .then(result => {
    alert("Destination ajoutée avec succès!");
    const modal = document.getElementById("destinationModal");
    if (modal) {
      modal.style.display = "none";
    }
    form.reset();
    
    // Rafraîchir les statistiques pour mettre à jour le nombre de destinations
    loadDashboardStats();
  })
  .catch(err => {
    alert(`Erreur lors de l'ajout de la destination: ${err.message}`);
  });
}

// Outils de débogage pour les développeurs (simplifiés et améliorés)
if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
  const originalFetch = window.fetch;
  window.fetch = function(url, options) {
    console.log(`🔍 Fetching: ${url}`, options);
    return originalFetch(url, options)
      .then(response => {
        console.log(`✅ Response from ${url}:`, response.status, response.statusText);
        return response;
      })
      .catch(error => {
        console.error(`❌ Error in fetch to ${url}:`, error);
        throw error;
      });
  };
}