document.addEventListener("DOMContentLoaded", async () => {
  const token = localStorage.getItem("auth_token");
  if (!token) {
    window.location.href = "/login.html";
    return;
  }
  try {
    const response = await fetch("http://localhost:3000/client/reservations", {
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
    
    const { reservations } = await response.json();
    const container = document.getElementById("reservation-list");
    
    if (!reservations || reservations.length === 0) {
      container.innerHTML = "<p>Vous n'avez aucune réservation en attente.</p>";
      return;
    }
    
    let total = 0;
    container.innerHTML = "";
    
    reservations.forEach(res => {
        const personnes = `${res.nb_adultes} adulte(s)` + (res.nb_enfants > 0 ? `, ${res.nb_enfants} enfant(s)` : "");
        total += parseFloat(res.prix_total);

        container.innerHTML += `
          <div class="summary-item">
            <div class="item-image">
              <img src="${res.image_url || '/Images/default.jpeg'}" alt="${res.destination}">
            </div>
            <div class="item-details">
              <h3>${res.hotel}</h3>
              <p>Du ${new Date(res.date_depart).toLocaleDateString()} au ${new Date(res.date_retour).toLocaleDateString()}</p>
              <p>Destination: ${res.destination}</p>
              <p>${personnes}</p>
              <p class="item-price">${res.prix_total}€</p>
            </div>
            <button class="item-remove" aria-label="Supprimer">
              <i class="fas fa-times"></i>
            </button>
          </div>`;
    });

    document.querySelector(".summary-totals").innerHTML = `
      <div class="total-row">
        <span>Sous-total</span>
        <span>${total.toFixed(2)}€</span>
      </div>
      <div class="total-row">
        <span>Frais de service</span>
        <span>49€</span>
      </div>
      <div class="total-row grand-total">
        <span>Total</span>
        <span>${(total + 49).toFixed(2)}€</span>
      </div>`;
  } catch (error) {
    console.error("Erreur chargement réservations :", error);
    document.getElementById("reservation-list").innerHTML = `
      <p class="error-message">Erreur lors du chargement de vos réservations: ${error.message}</p>`;
  }
});