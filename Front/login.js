function Login() {
  let username = document.getElementById("username").value;
  let password = document.getElementById("password").value;

  // Validation basique côté client
  if (!username || !password) {
    alert("Veuillez remplir tous les champs");
    return;
  }

  const data = {
    email: username,
    password: password,
  };

  // Version corrigée de la partie critique de login.js

  // Version avec débogage détaillé pour login.js

  fetch("http://localhost:3000/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    mode: "cors",
    credentials: "include",
    body: JSON.stringify(data),
  })
  .then((response) => {
    if (!response.ok) {
      throw new Error(`Erreur ${response.status}: ${response.statusText}`);
    }
    return response.json();
  })
  .then((result) => {
    // Affichage détaillé pour le débogage
    console.log("Réponse complète du serveur:", JSON.stringify(result, null, 2));
    console.log("result.client:", result.client);
    console.log("result.client.isAdmin:", result.client ? result.client.isAdmin : "client undefined");
    
    // Vérifier si l'utilisateur est admin
    const isAdmin = result.client && result.client.isAdmin === true;
    console.log("Valeur de isAdmin après évaluation:", isAdmin);
    
    const userData = result.client;
    console.log("userData:", userData);
    
    // Vérification des données
    if (!userData) {
      throw new Error("Données utilisateur manquantes dans la réponse");
    }
    
    // Stocker dans localStorage
    localStorage.setItem("user_id", userData.id);
    localStorage.setItem("username", userData.nom + " " + userData.prenom);
    localStorage.setItem("user_email", userData.email);
    localStorage.setItem("is_admin", isAdmin.toString());
    localStorage.setItem("user_role", isAdmin ? "admin" : "client");
    console.log("Données stockées dans localStorage:", {
      user_id: localStorage.getItem("user_id"),
      username: localStorage.getItem("username"),
      user_email: localStorage.getItem("user_email"),
      is_admin: localStorage.getItem("is_admin"),
      user_role: localStorage.getItem("user_role")
    });
    
    // Stockage du token
    if (result.auth_token) {
      localStorage.setItem("auth_token", result.auth_token);
      console.log("Token stocké dans localStorage");
    }
    
    // Redirection
    if (isAdmin) {
      console.log("Redirection vers /admin/dashboard.html");
      window.location.href = "/admin/dashboard.html";
    } else {
      console.log("Redirection vers /client/dashboard.html");
      window.location.href = "/client/dashboard.html";
    }
  })
  .catch((error) => {
    console.error("Erreur de connexion:", error);
    alert("Erreur de connexion : " + error.message);
  });
}