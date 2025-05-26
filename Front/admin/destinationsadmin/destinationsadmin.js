// Assurez-vous que cette fonction est appelée au chargement
document.addEventListener("DOMContentLoaded", () => {
  fetchDestinations();
  initPaysModal();
});

// ... le reste de votre code existant ...

// Ajoutez cette fonction si vous voulez garder l'appel onclick="openModal()" dans le HTML
function openModal() {
  openPaysModal();
}
function fetchDestinations() {
  const token = localStorage.getItem("auth_token");

  fetch("https://localhost:3000/admin/destinations", {
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    credentials: "include"
  })
    .then(res => {
      console.log("Réponse brute :", res);
      if (!res.ok) throw new Error(`Erreur HTTPS ${res.status}`);
      return res.json();
    })
    .then(data => {
      const tbody = document.getElementById("destinationsTableBody");
      tbody.innerHTML = "";

      if (!data || data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7">Aucune destination trouvée</td></tr>';
        return;
      }

      console.log("Données des destinations :", data);
      data.forEach(dest => {
        const row = `
          <tr>
            <td>${dest.id}</td>
            <td>${dest.nom}</td>
            <td>${dest.prix_sejour}</td>
            <td>${dest.images_url}</td>
            <td>${dest.description || ''}</td>
            <td>${dest.estpopulaire ? 'Oui' : 'Non'}</td>
            <td class="actions-container">
              <button class="action-icon delete-btn" onclick="deleteDestination(${dest.id})">
                <i class="fas fa-trash"></i>
              </button>
            </td>
          </tr>
        `;
        tbody.innerHTML += row;
      });
    })
    .catch(err => {
      console.error("Erreur lors du chargement des destinations :", err);
      const tbody = document.getElementById("destinationsTableBody");
      tbody.innerHTML = '<tr><td colspan="7">Erreur de chargement</td></tr>';
    });
}



function filterDestinations() {
  const input = document.getElementById("searchInput").value.toLowerCase();
  const rows = document.querySelectorAll("#destinationsTableBody tr");
  rows.forEach(row => {
    const text = row.textContent.toLowerCase();
    row.style.display = text.includes(input) ? "" : "none";
  });
}

function deleteDestination(id) {
  if (!confirm("Êtes-vous sûr de vouloir supprimer cette destination ?")) {
    return;
  }

  const token = localStorage.getItem("auth_token");

  fetch(`https://localhost:3000/admin/destinations/${id}`, {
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
      fetchDestinations(); // Recharge la liste
      alert("Destination supprimée avec succès");
    })
    .catch(error => {
      console.error("Erreur lors de la suppression de la destination :", error);
      alert("Impossible de supprimer cette destination.");
    });
}
// Fonctions pour gérer le modal d'ajout de destination
function initPaysModal() {
  // Gestion de l'ouverture du modal
  document.querySelector('.btn-ajouter-pays').addEventListener('click', openPaysModal);
  
  // Gestion de la fermeture du modal
  document.querySelectorAll('.close-modal, .cancel-btn').forEach(button => {
    button.addEventListener('click', closePaysModal);
  });
  
  // Gestion de la soumission du formulaire
  document.getElementById('paysForm').addEventListener('submit', handlePaysSubmit);
}

function openPaysModal() {
  const modal = document.getElementById('paysModal');
  modal.style.display = 'flex';
  document.body.style.overflow = 'hidden';
  document.getElementById('paysForm').reset();
  document.getElementById('paysForm').dataset.mode = 'add';
}

function closePaysModal() {
  const modal = document.getElementById('paysModal');
  modal.style.display = 'none';
  document.body.style.overflow = 'auto';
}

function handlePaysSubmit(e) {
  e.preventDefault();
  
  const form = document.getElementById('paysForm');
  const isEditMode = form.dataset.mode === 'edit';
  const paysId = form.dataset.paysId;
  
  // Récupération des valeurs du formulaire
  const paysData = {
    nom: document.getElementById('paysNom').value,
    prix_sejour: parseFloat(document.getElementById('paysPrixSejour').value),
    images_url: document.getElementById('paysImageURL').value,
    description: document.getElementById('paysDescription').value,
    estpopulaire: document.getElementById('paysEstPopulaire').checked
  };

  // Validation des données
  if (!paysData.nom || isNaN(paysData.prix_sejour)) {
    alert('Veuillez remplir tous les champs obligatoires');
    return;
  }

  // Envoi des données au serveur
  const token = localStorage.getItem("auth_token");
  const url = isEditMode 
    ? `https://localhost:3000/admin/destinations/${paysId}`
    : "https://localhost:3000/admin/destinations";
  const method = isEditMode ? "PUT" : "POST";

  fetch(url, {
    method: method,
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    credentials: "include",
    body: JSON.stringify(paysData)
  })
  .then(response => {
    if (!response.ok) {
      return response.json().then(err => { throw new Error(err.message || 'Erreur lors de l\'opération'); });
    }
    return response.json();
  })
  .then(() => {
    alert(`Destination ${isEditMode ? 'modifiée' : 'ajoutée'} avec succès`);
    closePaysModal();
    fetchDestinations();
  })
  .catch(error => {
    console.error(`Erreur lors de ${isEditMode ? 'la modification' : 'l\'ajout'} de la destination :`, error);
    alert(error.message || `Une erreur est survenue lors de ${isEditMode ? 'la modification' : 'l\'ajout'} de la destination`);
  });
}

function editPays(paysId) {
  const token = localStorage.getItem("auth_token");

  fetch(`https://localhost:3000/admin/destinations/${paysId}`, {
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
  .then(pays => {
    // Remplir le formulaire avec les données du pays
    document.getElementById('paysNom').value = pays.nom;
    document.getElementById('paysPrixSejour').value = pays.prix_sejour;
    document.getElementById('paysImageURL').value = pays.images_url || '';
    document.getElementById('paysDescription').value = pays.description || '';
    document.getElementById('paysEstPopulaire').checked = pays.estpopulaire;
    
    // Configurer le formulaire pour le mode édition
    const form = document.getElementById('paysForm');
    form.dataset.mode = 'edit';
    form.dataset.paysId = paysId;
    
    // Ouvrir le modal
    openPaysModal();
  })
  .catch(err => {
    console.error("Erreur lors du chargement de la destination :", err);
    alert("Impossible de charger les données de la destination");
  });
}