document.addEventListener("DOMContentLoaded", () => {
  fetchClients();
  
  // Initialisation du modal et du formulaire
  initClientModal();
});

function fetchClients() {
  const token = localStorage.getItem("auth_token");

  fetch("https://localhost:3000/admin/clients", {
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    credentials: "include"
  })
  .then(res => {
    if (!res.ok) throw new Error(`Erreur HTTPS ${res.status}`);
    return res.json();
  })
  .then(data => {
    const tbody = document.getElementById("clientsTableBody");
    tbody.innerHTML = "";

    if (!data || data.length === 0) {
      tbody.innerHTML = '<tr><td colspan="13">Aucun client trouvé</td></tr>';
      return;
    }

    data.forEach(client => {
      const row = `
        <tr>
          <td>${client.id}</td>
          <td>${client.nom}</td>
          <td>${client.prenom}</td>
          <td>${client.email}</td>
          <td>${client.telephone || ''}</td>
          <td>${client.adresse || ''}</td>
          <td>${client.ville || ''}</td>
          <td>${client.code_postal || ''}</td>
          <td>${client.pays || ''}</td>
          <td>${new Date(client.date_inscription).toLocaleDateString()}</td>
          <td>${client.newsletter ? 'Oui' : 'Non'}</td>
          <td>${client.isAdmin ? 'Admin' : 'Client'}</td>
          <td class="actions-container">
            <button class="action-icon delete-btn" onclick="deleteClient(${client.id})">
              <i class="fas fa-trash"></i>
            </button>
          </td>
        </tr>
      `;
      tbody.innerHTML += row;
    });
  })
  .catch(err => {
    console.error("Erreur lors du chargement des clients :", err);
    const tbody = document.getElementById("clientsTableBody");
    tbody.innerHTML = '<tr><td colspan="13">Erreur de chargement</td></tr>';
  });
}

function filterClients() {
  const input = document.getElementById("searchInput").value.toLowerCase();
  const rows = document.querySelectorAll("#clientsTableBody tr");
  rows.forEach(row => {
    const text = row.textContent.toLowerCase();
    row.style.display = text.includes(input) ? "" : "none";
  });
}

function deleteClient(clientId) {
  if (!confirm("Êtes-vous sûr de vouloir supprimer ce client ?")) {
    return;
  }

  const token = localStorage.getItem("auth_token");

  fetch(`https://localhost:3000/admin/clients/${clientId}`, {
    method: "DELETE",
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    credentials: "include"
  })
  .then(response => {
    if (!response.ok) {
      throw new Error(`Erreur HTTPS ${response.status}`);
    }
    return response.json();
  })
  .then(() => {
    fetchClients(); // Recharge la liste après suppression
    alert("Client supprimé avec succès");
  })
  .catch(error => {
    console.error("Erreur lors de la suppression du client :", error);
    alert("Impossible de supprimer ce client.");
  });
}

// Fonctions pour gérer le modal d'ajout de client
function initClientModal() {
  // Gestion de l'ouverture du modal
  document.querySelector('.btn-ajouter-client').addEventListener('click', openClientModal);
  
  // Gestion de la fermeture du modal
  document.querySelectorAll('.close-modal, .cancel-btn').forEach(button => {
    button.addEventListener('click', closeClientModal);
  });
  
  // Gestion de la soumission du formulaire
  document.getElementById('clientForm').addEventListener('submit', handleClientSubmit);
}

function openClientModal() {
  const modal = document.getElementById('clientModal');
  modal.style.display = 'flex';
  document.body.style.overflow = 'hidden';
  document.getElementById('clientForm').reset();
}

function closeClientModal() {
  const modal = document.getElementById('clientModal');
  modal.style.display = 'none';
  document.body.style.overflow = 'auto';
}

function handleClientSubmit(e) {
  e.preventDefault();
  
  // Récupération des valeurs du formulaire
  const clientData = {
    nom: document.getElementById('clientNom').value,
    prenom: document.getElementById('clientPrenom').value,
    email: document.getElementById('clientEmail').value,
    mot_de_passe: document.getElementById('clientPassword').value,
    telephone: document.getElementById('clientTelephone').value,
    adresse: document.getElementById('clientAdresse').value,
    ville: document.getElementById('clientVille').value,
    code_postal: document.getElementById('clientCodePostal').value,
    pays: document.getElementById('clientPays').value,
    newsletter: document.getElementById('clientNewsletter').checked,
    isAdmin: document.getElementById('clientIsAdmin').checked
  };

  // Validation des mots de passe
  if (clientData.mot_de_passe !== document.getElementById('clientConfirmPassword').value) {
    alert('Les mots de passe ne correspondent pas');
    return;
  }

  // Envoi des données au serveur
  const token = localStorage.getItem("auth_token");
  
  fetch("https://localhost:3000/admin/clients", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    credentials: "include",
    body: JSON.stringify(clientData)
  })
  .then(response => {
    if (!response.ok) {
      return response.json().then(err => { throw new Error(err.message || 'Erreur lors de l\'ajout du client'); });
    }
    return response.json();
  })
  .then(() => {
    alert('Client ajouté avec succès');
    closeClientModal();
    fetchClients(); // Rafraîchir la liste des clients
  })
  .catch(error => {
    console.error("Erreur lors de l'ajout du client :", error);
    alert(error.message || "Une erreur est survenue lors de l'ajout du client");
  });
}


