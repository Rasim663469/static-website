document.addEventListener("DOMContentLoaded", () => {
  fetchClients();
});
function fetchClients() {
  const token = localStorage.getItem("auth_token");

  fetch("http://localhost:3000/admin/clients", {
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    credentials: "include"
  })
  .then(res => {
    if (!res.ok) throw new Error(`Erreur HTTP ${res.status}`);
    return res.json();
  })
  .then(data => {
    const tbody = document.getElementById("clientsTableBody");
    tbody.innerHTML = "";

    if (!data || data.length === 0) {
      tbody.innerHTML = '<tr><td colspan="11">Aucun client trouvé</td></tr>';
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
          <td>${client.newsletter ||''}</td>
          <td>${client.isAdmin ? 'Admin' : 'Client'}</td>
        </tr>
      `;
      tbody.innerHTML += row;
    });
  })
  .catch(err => {
    console.error("Erreur lors du chargement des clients :", err);
    const tbody = document.getElementById("clientsTableBody");
    tbody.innerHTML = '<tr><td colspan="11">Erreur de chargement</td></tr>';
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