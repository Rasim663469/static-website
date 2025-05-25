document.addEventListener("DOMContentLoaded", async () => {
  // Récupération du token d'authentification
  const token = localStorage.getItem("auth_token");
  if (!token) {
    window.location.href = "/login.html";
    return;
  }

  // Sélecteurs dans le DOM
  const container = document.getElementById("reservations-container");
  const totalsContainer = document.querySelector(".summary-totals");

  // Stockage des réservations et total à calculer
  let reservations = [];
  let total = 0;

  // Fonction pour mettre à jour les totaux (optionnel si tu veux afficher un résumé)
  function updateTotals() {
    total = reservations.reduce((acc, res) => acc + parseFloat(res.prix), 0);
    const tva = total * 0.2;
    const grandTotal = total + tva;

    if (!totalsContainer) return; // Si pas d'élément prévu, on sort

    totalsContainer.innerHTML = `
      <div class="total-row">
        <span>Sous-total</span>
        <span>${total.toFixed(2)}€</span>
      </div>
      <div class="total-row">
        <span>TVA 20%</span>
        <span>${tva.toFixed(2)}€</span>
      </div>
      <div class="total-row grand-total">
        <span>Total</span>
        <span>${grandTotal.toFixed(2)}€</span>
      </div>`;
  }

  try {
    // Requête API pour récupérer les réservations confirmées
    const response = await fetch("https://localhost:3000/client/reservationsConfirmées", {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json"
      }
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || "Erreur lors de la récupération des réservations");
    }

    const data = await response.json();
    reservations = data.reservations;

    if (!reservations || reservations.length === 0) {
      container.innerHTML = "<p>Vous n'avez aucune réservation confirmée.</p>";
      updateTotals();
      return;
    }

    container.innerHTML = "";

    // Insertion de chaque réservation dans le DOM
    reservations.forEach((res) => {
      const personnes = `${res.nb_adultes} adulte(s)` + (res.nb_enfants > 0 ? `, ${res.nb_enfants} enfant(s)` : "");

      const item = document.createElement("article");
      item.className = "reservation-card";
      item.innerHTML = `
        <h3>${res.destination}</h3>
        <p><strong>Dates :</strong> ${new Date(res.date_depart).toLocaleDateString()} au ${new Date(res.date_retour).toLocaleDateString()}</p>
        <p><strong>Personnes :</strong> ${personnes}</p>
        <p><strong>Prix :</strong> ${res.prix_total} €</p>
        <p class="status confirmed">${res.statut}</p>
      `;

      container.appendChild(item);
    });

    updateTotals();

  } catch (error) {
    console.error("Erreur chargement réservations :", error);
    container.innerHTML = `<p class="error-message">Erreur lors du chargement de vos réservations: ${error.message}</p>`;
  }
});
