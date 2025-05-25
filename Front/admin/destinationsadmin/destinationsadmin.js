document.addEventListener("DOMContentLoaded", () => {
     fetchDestinations();
});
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
      tbody.innerHTML = '<tr><td colspan="2">Aucune destination trouvée</td></tr>';
      return;
    }
    console.log("Données des destinations :", data);
    data.forEach(dest => {
      const row = `
        <tr>
          <td>${dest.id}</td>
          <td>${dest.nom}</td>
          <td>${dest.prix_sejour}</td>
          <td>${dest.image_url}</td>
          <td>${dest.description || ''}</td>
          <td>${dest.estpopulaire}</td>
        </tr>
      `;
      tbody.innerHTML += row;
    });
  })
  .catch(err => {
    console.error("Erreur lors du chargement des destinations :", err);
    const tbody = document.getElementById("destinationsTableBody");
    tbody.innerHTML = '<tr><td colspan="2">Erreur de chargement</td></tr>';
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

