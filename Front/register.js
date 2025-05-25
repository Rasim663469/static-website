// Correction pour register.js - Version simplifiée mais robuste
function register() {
    // Récupération des valeurs des champs
    const nom = document.getElementById('nom').value.trim();
    const prenom = document.getElementById('prenom').value.trim();
    const email = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value.trim();
    const telephone = document.getElementById('telephone').value.trim();
    const adresse = document.getElementById('adresse').value.trim();
    const ville = document.getElementById('ville').value.trim();
    const code_postal = document.getElementById('cp').value.trim();
    const pays = document.getElementById('pays').value.trim();
  
    // Validation des champs obligatoires
    if (!prenom || !email || !password || !telephone || !adresse || !ville || !code_postal || !pays) {
      alert('Veuillez remplir tous les champs obligatoires.');
      return;
    }
  
    // Préparation des données à envoyer
    const userData = {
      nom,
      prenom,
      email,
      password,
      telephone,
      adresse,
      ville,
      code_postal,
      pays
    };
  
    console.log("Données envoyées:", userData);
  
    
    fetch('https://localhost:3000/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(userData)
    })
    .then(response => {
      return response.text();
    })
    .then(text => {
      // Tenter de parser le JSON tout en gérant les erreurs
      let data;
      try {
        data = text ? JSON.parse(text) : {};
      } catch (e) {
        console.error("Réponse non-JSON:", text);
        alert('Inscription traitée, mais la réponse du serveur est incorrecte.');
        window.location.href = '/login.html';
        return;
      }
      
      if (data.error) {
        throw new Error(data.error);
      }
      
      alert('Inscription réussie ! Vous pouvez maintenant vous connecter.');
      window.location.href = '/login.html';
    })
    .catch(error => {
      console.error('Erreur:', error);
      alert('Erreur lors de l\'inscription: ' + error.message);
    });
}
  
document.addEventListener('DOMContentLoaded', function() {
    const form = document.querySelector('.login-form');
    if (form) {
      form.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          register();
        }
      });
    }
});