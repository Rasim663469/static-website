document.addEventListener("DOMContentLoaded", async () => {
  const token = localStorage.getItem("auth_token");
  if (!token) {
    window.location.href = "/login.html";
    return;
  }

  const container = document.getElementById("reservation-list");
  const totalsContainer = document.querySelector(".summary-totals");

  let reservations = [];
  let total = 0;

  // Fonction pour mettre à jour les totaux
  function updateTotals() {
    total = reservations.reduce((acc, res) => acc + parseFloat(res.prix_total), 0);
    const tva = total * 0.2;
    const grandTotal = total + tva;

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
    const response = await fetch("https://localhost:3000/client/reservationsAttente", {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json"
      }
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || "Réservations non récupérées");
    }

    const data = await response.json();
    reservations = data.reservations;

    if (!reservations || reservations.length === 0) {
      container.innerHTML = "<p>Vous n'avez aucune réservation en attente.</p>";
      updateTotals();
      return;
    }

    container.innerHTML = "";

    reservations.forEach((res, index) => {
      const personnes = `${res.nb_adultes} adulte(s)` + (res.nb_enfants > 0 ? `, ${res.nb_enfants} enfant(s)` : "");

      const item = document.createElement("div");
      item.className = "summary-item";
      item.innerHTML = `
        <div class="item-image">
          <img src="${res.image || '/Images/default.jpeg'}" alt="${res.destination}">
        </div>
        <div class="item-details">
          <h3>Résérvation n°${res.reservation_id}</h3>
          <p>Du ${new Date(res.date_depart).toLocaleDateString()} au ${new Date(res.date_retour).toLocaleDateString()}</p>
          <p>Destination: ${res.destination}</p>
          <p>${personnes}</p>
          <p class="item-price">${res.prix_total}€</p>
        </div>
        <button class="item-remove" data-id="${res.reservation_id}" aria-label="Supprimer">
          <i class="fas fa-times"></i>
        </button>
      `;

      // Bouton suppression
      item.querySelector(".item-remove").addEventListener("click", async (e) => {
        const reservationId = e.currentTarget.dataset.id;

        try {
          const response = await fetch(`https://localhost:3000/api/reservations/${reservationId}`, {
            method: "DELETE",
            headers: {
              "Authorization": `Bearer ${token}`,
              "Content-Type": "application/json"
            }
          });

          const resultText = await response.text();

          if (!response.ok) {
            console.error("Échec suppression. Statut:", response.status, "Réponse:", resultText);
            alert("La réservation n'a pas pu être supprimée côté serveur.");
          } else {
            // 1. Supprimer côté client (liste + DOM)
            item.remove();
            reservations = reservations.filter(r => r.reservation_id != reservationId);

            // 2. Mettre à jour les totaux
            updateTotals();

            // 3. Message si plus aucune réservation
            if (reservations.length === 0) {
              container.innerHTML = "<p>Vous n'avez aucune réservation en attente.</p>";
            }

            console.log("Réservation supprimée:", resultText);
          }

        } catch (err) {
          console.error("Erreur réseau suppression :", err);
          alert("Erreur réseau lors de la suppression.");
        }
      });

      container.appendChild(item);
    });

    updateTotals();
  } catch (error) {
    console.error("Erreur chargement réservations :", error);
    container.innerHTML = `<p class="error-message">Erreur lors du chargement de vos réservations: ${error.message}</p>`;
  }
});
document.getElementById('payment-form').addEventListener('submit', async function(event) {
  event.preventDefault();

  const token = localStorage.getItem("auth_token");
  if (!token) {
    window.location.href = "/login.html";
    return;
  }

  // Fonction simple pour décoder la partie payload du JWT (sans validation)
  function parseJwt(token) {
    try {
      const base64Payload = token.split('.')[1];
      const payload = atob(base64Payload);
      return JSON.parse(payload);
    } catch (e) {
      return null;
    }
  }

  const payload = parseJwt(token);
  if (!payload || !payload.userId) {
    alert("Token invalide ou client non identifié");
    return;
  }

  const clientId = payload.userId;

  try {
    const response = await fetch('https://localhost:3000/confirm-reservations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_id: clientId })
    });

    if (!response.ok) {
      const error = await response.json();
      alert('Erreur : ' + error.error);
      return;
    }

    const data = await response.json();
    alert(data.message); // Réservations confirmées
  } catch (e) {
    alert('Erreur réseau');
  }
});

