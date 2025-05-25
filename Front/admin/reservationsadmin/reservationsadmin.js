document.addEventListener("DOMContentLoaded", () => {
  fetchReservations();
  initReservationModal(); 
});

function fetchReservations() {
  const token = localStorage.getItem("auth_token");

  fetch("https://localhost:3000/api/reservations", {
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
    const tbody = document.getElementById("reservationsTableBody");
    tbody.innerHTML = "";

    if (!data || data.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7">Aucune réservation trouvée</td></tr>';
      return;
    }

    data.forEach(res => {
      const row = `
        <tr>
          <td>${res.id}</td>
          <td>${res.client_id}</td>
          <td>${res.pays_id}</td>
          <td>${res.date_depart}</td>
          <td>${res.date_retour}</td>
          <td>${res.nb_adultes}</td>
          <td>${res.nb_enfants}</td>
          <td>${res.prix_total}</td>
          <td>${res.statut}</td>
          <td class="actions-container">
            <button class="action-icon delete-btn" onclick="deleteReservation(${res.id})">
              <i class="fas fa-trash"></i>
            </button>
          </td>

        </tr>
      `;
      tbody.innerHTML += row;
    });
  })
  .catch(err => {
    console.error("Erreur lors du chargement des réservations :", err);
    const tbody = document.getElementById("reservationsTableBody");
    tbody.innerHTML = '<tr><td colspan="7">Erreur de chargement</td></tr>';
  });
}

function filterReservations() {
  const input = document.getElementById("searchInput").value.toLowerCase();
  const rows = document.querySelectorAll("#reservationsTableBody tr");
  rows.forEach(row => {
    const text = row.textContent.toLowerCase();
    row.style.display = text.includes(input) ? "" : "none";
  });
}

function deleteReservation(reservationID) {
  if (!confirm("Êtes-vous sûr de vouloir supprimer cette résérvation ?")) {
    return;
  }

  const token = localStorage.getItem("auth_token");

  fetch(`https://localhost:3000/api/reservations/${reservationID}`, {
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
    fetchReservations(); // Recharge la liste après suppression
    alert("Réservation supprimée avec succès");
  })
  .catch(error => {
    console.error("Erreur lors de la suppression de la résérvation :", error);
    alert("Impossible de supprimer cette résérvation.");
  });
}


// Fonctions pour gérer le modal d'ajout de client
function initReservationModal() {
  // Gestion de l'ouverture du modal
  document.querySelector('.btn-ajouter-reservation').addEventListener('click', openReservationModal);
  
  // Gestion de la fermeture du modal
  document.querySelectorAll('.close-modal, .cancel-btn').forEach(button => {
    button.addEventListener('click', closeReservationModal);
  });
  
  // Gestion de la soumission du formulaire
  document.getElementById('reservationForm').addEventListener('submit', handleReservationSubmit);
}

function openReservationModal() {
  const modal = document.getElementById('reservationModal');
  modal.style.display = 'flex';
  document.body.style.overflow = 'hidden';
  document.getElementById('reservationForm').reset();
}

function closeReservationModal() {
  const modal = document.getElementById('reservationModal');
  modal.style.display = 'none';
  document.body.style.overflow = 'auto';
}


function handleReservationSubmit(e) {
  e.preventDefault();

  
  // Récupération des valeurs du formulaire
  const clientData = {
    client_id: document.getElementById('reservationClientId').value,
    pays_id: document.getElementById('reservationPaysId').value,
    date_depart: document.getElementById('reservationDateDepart').value,
    date_retour: document.getElementById('reservationDateRetour').value,
    nb_adultes: document.getElementById('reservationNbAdulte').value,
    nb_enfants: document.getElementById('reservationNbEnfant').value,
    prix_total: document.getElementById('reservationPrixTotal').value,
    statut: document.getElementById('reservationStatut').value,
  
  };

  console.log("Données envoyées :", clientData);



  // Envoi des données au serveur
  const token = localStorage.getItem("auth_token");
  
  fetch("https://localhost:3000/api/reservations", {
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
      return response.json().then(err => { throw new Error(err.message || 'Erreur lors de la reservation du client'); });
    }
    return response.json();
  })
  .then(() => {
    alert('Réservation ajoutée avec succès');
    closeReservationModal();
    fetchReservations(); // Rafraîchir la liste des clients
  })
  .catch(error => {
    console.error("Erreur lors de l'ajout de la résérvation :", error);
    alert(error.message || "Une erreur est survenue lors de l'ajout de la résérvation");
  });
}