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

  // Ajout de destination
  const addDestinationBtn = document.getElementById("addDestinationBtn");
  if (addDestinationBtn) {
    addDestinationBtn.addEventListener("click", () => {
      // Remplacer par une modal ou un formulaire
      alert("Fonction Ajouter une destination (à implémenter)");
    });
  }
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
      // Si non autorisé, rediriger vers la page de connexion
      localStorage.removeItem("auth_token"); // Supprimer le token invalide
      window.location.href = "/login.html";
      return;
    }
    return response.json();
  })
  .then(data => {
    if (data && data.authenticated) {
      console.log("Utilisateur admin authentifié avec succès");
      // Afficher le nom de l'utilisateur si nécessaire
      const userNameElement = document.getElementById("userName");
      if (userNameElement && data.user) {
        userNameElement.textContent = `${data.user.prenom} ${data.user.nom}`;
      }
    } else {
      // Si non autorisé, rediriger vers la page de connexion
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

// Version corrigée de loadDashboardStats()
function loadDashboardStats() {
  // Récupérer le token d'authentification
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
    credentials: "include"  // Important pour envoyer les cookies
  })
  .then(response => {
    if (!response.ok) {
      // Si 401 ou 403, rediriger vers la page de connexion
      if (response.status === 401 || response.status === 403) {
        console.error("Non autorisé, redirection vers la page de connexion");
        localStorage.removeItem("auth_token");
        window.location.href = "/login.html";
        return;
      }
      return response.text().then(text => {  // Obtenir le corps de la réponse pour le débogage
        console.error(`Erreur ${response.status}: ${response.statusText}`, text);
        throw new Error(`Erreur ${response.status}: ${response.statusText} - ${text}`);
      });
    }
    return response.json();
  })
  .then(data => {
    // Mettre à jour l'interface avec les données reçues
    document.getElementById("totalReservations").textContent = data.totalReservations;
    document.getElementById("totalClients").textContent = data.totalClients;
    document.getElementById("totalDestinations").textContent = data.totalDestinations;
    document.getElementById("totalRevenues").textContent = `${data.totalRevenues} €`;
  })
  .catch(err => {
    console.error("Erreur lors du chargement des statistiques:", err);
    // Message d'alerte pour le débogage
    alert("Erreur détaillée: " + err.message);
    
    // Utiliser des données statiques en cas d'erreur pour éviter une interface vide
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
  });
}

// Chargement des réservations récentes
function loadRecentReservations() {
  // Récupérer le token d'authentification depuis localStorage
  const token = localStorage.getItem("auth_token");
  
  // Vérifier si le token existe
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
    credentials: "include" // Important pour envoyer les cookies avec la requête
  })
  .then(response => {
    if (!response.ok) {
      // Capturer le corps de l'erreur pour plus de détails
      return response.text().then(errorText => {
        let errorMessage = `Erreur ${response.status}: ${response.statusText}`;
        try {
          // Essayer de parser le message d'erreur comme JSON
          const errorJson = JSON.parse(errorText);
          errorMessage += ` - ${JSON.stringify(errorJson)}`;
        } catch (e) {
          // Si ce n'est pas du JSON, utiliser le texte brut
          if (errorText) {
            errorMessage += ` - ${errorText}`;
          }
        }
        
        // Gérer spécifiquement les erreurs d'authentification
        if (response.status === 401 || response.status === 403) {
          console.error("Erreur d'authentification:", errorMessage);
          localStorage.removeItem("auth_token");
          window.location.href = "/login.html";
          return Promise.reject("Non autorisé");
        }
        
        throw new Error(errorMessage);
      });
    }
    return response.json();
  })
  .then(result => {
    // Maintenant nous travaillons avec la nouvelle structure de réponse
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
  // Récupérer le token d'authentification
  const token = localStorage.getItem("auth_token");
  
  // Vérifier si le token existe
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
    credentials: "include" // Important pour envoyer les cookies
  })
  .then(response => {
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        localStorage.removeItem("auth_token");
        window.location.href = "/login.html";
        return;
      }
      throw new Error(`Erreur ${response.status}: ${response.statusText}`);
    }
    return response.json();
  })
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
    container.innerHTML = '<div class="error-message">Erreur lors du chargement des messages</div>';
  });
}

// Déconnexion
function logoutAdmin() {
  // Récupérer le token d'authentification
  const token = localStorage.getItem("auth_token");
  
  fetch("http://localhost:3000/logout", { 
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    credentials: "include" // Important pour envoyer les cookies
  })
  .then(response => {
    // Même en cas d'erreur, on supprime le token et on redirige
    localStorage.removeItem("auth_token");
    window.location.href = "/login.html";
  })
  .catch(err => {
    console.error("Erreur lors de la déconnexion:", err);
    // Même en cas d'erreur, on supprime le token et on redirige
    localStorage.removeItem("auth_token");
    window.location.href = "/login.html";
  });
}

// Outils de débogage pour les développeurs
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