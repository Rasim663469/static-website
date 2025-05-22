document.addEventListener("DOMContentLoaded", () => {
      fetchReservations();
});
function fetchReservations() {
  const token = localStorage.getItem("auth_token");

  fetch("http://localhost:3000/admin/reservations", {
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
          <td>${res.voyage_id}</td>
          <td>${res.date_depart}</td>
          <td>${res.date_retour}</td>
          <td>${res.nb_adultes}</td>
          <td>${res.nb_enfants}</td>
          <td>${res.statut}</td>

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