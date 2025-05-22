document.addEventListener("DOMContentLoaded", () => {
    fetchVoyages();
});

function fetchVoyages() {
  const token = localStorage.getItem("auth_token");

  fetch("http://localhost:3000/admin/voyages", {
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
    const tbody = document.getElementById("voyagesTableBody");
    tbody.innerHTML = "";

    if (!data || data.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6">Aucun voyage trouvé</td></tr>';
      return;
    }

    data.forEach(voyage => {
      const row = `
        <tr>
          <td>${voyage.id}</td>
          <td>${voyage.titre}</td>
          <td>${voyage.description}</td>
          <td><img src="${voyage.image_url}" alt="Image" style="max-width: 100px;"></td>
          <td>${voyage.pays_id}</td>
        </tr>
      `;
      tbody.innerHTML += row;
    });
  })
  .catch(err => {
    console.error("Erreur lors du chargement des voyages :", err);
    const tbody = document.getElementById("voyagesTableBody");
    tbody.innerHTML = '<tr><td colspan="6">Erreur de chargement</td></tr>';
  });
}

function filterVoyages() {
  const input = document.getElementById("searchInput").value.toLowerCase();
  const rows = document.querySelectorAll("#voyagesTableBody tr");
  rows.forEach(row => {
    const text = row.textContent.toLowerCase();
    row.style.display = text.includes(input) ? "" : "none";
  });
}