/**
 * Mirage Voyages - Script principal
 * Ce script gère toutes les interactions utilisateur:
 * - Menu de navigation 
 * - Carrousel de destinations
 * - Fonctionnalité de chat avec WebSocket
 * - Animations au défilement
 * - Formulaire newsletter
 */
document.addEventListener('DOMContentLoaded', function() {

  // ----- Verif
  const cartBtn = document.getElementById("cartButton");
  if (cartBtn) {
    cartBtn.addEventListener("click", async (event) => {
      event.preventDefault(); // Empêche la redirection par défaut

      const isAuthenticated = await checkClientAuthentication();

      if (isAuthenticated) {
        window.location.href = "/commande.html";
      } else {
        localStorage.removeItem("auth_token");
        window.location.href = "/login.html";
      }
    });
  }

  fetch("https://localhost:3000/destinations/populaires")
  .then(response => response.json())
  .then(voyages => {
    const container = document.getElementById("carousel-slide-populaire");
    voyages.forEach(voyage => {
      const card = document.createElement("div");
      card.className = "destination-card";
      card.innerHTML = `
        <img src="${voyage.images_url}" alt="${voyage.nom}" />
        <div class="destination-info">
          <h3>${voyage.nom}</h3>
          <p>${voyage.description || "Découvrez " + voyage.nom + " avec nous"}</p>
          <a href="/destination/pays.html?id=${voyage.id}" class="destination-link">Découvrir</a>
        </div>

      `;
      container.appendChild(card);
    });
  })
  .catch(error => {
    console.error("Erreur lors du chargement des voyages populaires :", error);
  });

  fetch("https://localhost:3000/admin/destinations")
  .then(response => response.json())
  .then(destinations => {
    const container = document.getElementById("carousel-slide-all");
    container.innerHTML = "";

    if (destinations.length === 0) {
      container.innerHTML = '<p>Aucune destination disponible.</p>';
      return;
    }

    destinations.forEach(dest => {
      const card = document.createElement("div");
      card.className = "destination-card";
      card.innerHTML = `
        <img src="${dest.images_url}" alt="${dest.nom}" />
        <div class="destination-info">
          <h3>${dest.nom}</h3>
          <p>${dest.description || "Découvrez " + dest.nom + " avec nous"}</p>
          <a href="/destination/pays.html?id=${dest.id}" class="destination-link">Découvrir</a>
        </div>
      `;
      container.appendChild(card);
    });
  })
  .catch(error => {
    console.error("Erreur lors du chargement des destinations :", error);
  });


  

  updateUserButton();

  


  

  // ----- CARROUSEL DE DESTINATIONS -----
  const carouselSlide = document.querySelector('#carousel-slide-all');

  const prevBtn = document.querySelector('.carousel-control.prev');
  const nextBtn = document.querySelector('.carousel-control.next');
  const cards = document.querySelectorAll('.destination-card');
  
  if (carouselSlide && prevBtn && nextBtn && cards.length > 0) {
    let counter = 0;
    const size = cards[0].clientWidth + 30; // Largeur + gap
    
    // Configurer le style initial pour le défilement horizontal
    carouselSlide.style.display = 'flex';
    carouselSlide.style.transition = 'transform 0.4s ease-in-out';
    
    // Bouton suivant
    nextBtn.addEventListener('click', () => {
      if (counter >= cards.length - 1) return;
      counter++;
      carouselSlide.style.transform = 'translateX(' + (-size * counter) + 'px)';
      carouselSlide.style.transition = 'transform 0.4s ease-in-out';
    });
    
    // Bouton précédent
    prevBtn.addEventListener('click', () => {
      if (counter <= 0) return;
      counter--;
      carouselSlide.style.transform = 'translateX(' + (-size * counter) + 'px)';
      carouselSlide.style.transition = 'transform 0.4s ease-in-out';
    });
    
    // Adaptation pour le responsive
    function resetCarousel() {
      if (window.innerWidth <= 768) {
        // En mobile, reset le carousel
        carouselSlide.style.transform = 'translateX(0)';
        carouselSlide.style.transition = 'none';
        counter = 0;
      }
    }
    
    window.addEventListener('resize', resetCarousel);
  }

  // ----- SYSTÈME DE CHAT AVEC WEBSOCKET -----
  // Vérifier si l'utilisateur est connecté en récupérant le token (si utilisé)
  const token = localStorage.getItem('auth_token');
  
  // Redirection conditionnelle selon le token (si utilisé)
  // if (token) {
  //   window.location.href = '/index.html';  
  // }
  
  // Vérifier si le serveur utilise ws:// ou wss://
  const serverUrl = window.location.protocol === 'https:' 
    ? 'wss://localhost:8080/ws' 
    : 'ws://localhost:8080/ws';
  
  // Créer une connexion WebSocket
  let socket;
  try {
    socket = new WebSocket(serverUrl);
  } catch (error) {
    console.error('Erreur lors de la création de la connexion WebSocket:', error);
  }
  
  // Sélectionner les éléments du DOM pour le chat
  const chatButton = document.getElementById('chat-button');
  const chatContainer = document.getElementById('chat-container');
  const closeChat = document.getElementById('close-chat');
  const chatMessages = document.getElementById('chat-messages');
  const chatInput = document.getElementById('chat-input');
  const sendMessage = document.getElementById('send-message');
  
  // Définir les options de réponses prédéfinies (si utilisées)
  const predefinedResponses = {
    initial: ["Bonjour, j'aimerais des informations", "J'ai un problème technique", "Je voudrais prendre rendez-vous"],
    
    "Bonjour, j'aimerais des informations": ["Sur vos services", "Sur vos tarifs", "Sur vos horaires"],
    
    "Sur vos services": ["Services web", "Services design", "Services mobiles", "Retour"],
    "Sur vos tarifs": ["Tarifs pour particuliers", "Tarifs pour entreprises", "Retour"],
    "Sur vos horaires": ["Horaires en semaine", "Horaires le weekend", "Retour"],
    
    "J'ai un problème technique": ["Problème de connexion", "Bug dans l'application", "Question sur une fonctionnalité", "Retour"],
    
    "Je voudrais prendre rendez-vous": ["Cette semaine", "La semaine prochaine", "Retour"],
    
    "Cette semaine": ["Lundi", "Mercredi", "Vendredi", "Retour"],
    "La semaine prochaine": ["Lundi prochain", "Mercredi prochain", "Vendredi prochain", "Retour"],
    
    // Réponses génériques pour les options terminales
    "Services web": ["Merci pour votre intérêt pour nos services web. Un conseiller vous contactera bientôt.", "Retour"],
    "Services design": ["Merci pour votre intérêt pour nos services design. Un conseiller vous contactera bientôt.", "Retour"],
    "Services mobiles": ["Merci pour votre intérêt pour nos services mobiles. Un conseiller vous contactera bientôt.", "Retour"],
    
    "Tarifs pour particuliers": ["Nos tarifs pour particuliers commencent à 50€ par heure. Voulez-vous plus de détails?", "Retour"],
    "Tarifs pour entreprises": ["Nos tarifs pour entreprises dépendent de la taille du projet. Voulez-vous être contacté par notre service commercial?", "Retour"],
    
    "Horaires en semaine": ["Nous sommes ouverts de 9h à 18h du lundi au vendredi.", "Retour"],
    "Horaires le weekend": ["Nous sommes fermés le weekend, mais vous pouvez nous envoyer un message et nous vous répondrons dès lundi.", "Retour"],
    
    "Problème de connexion": ["Veuillez essayer de vous déconnecter puis vous reconnecter. Si le problème persiste, contactez notre support.", "Retour"],
    "Bug dans l'application": ["Pourriez-vous nous décrire précisément le bug que vous rencontrez? Un technicien vous contactera.", "Retour"],
    "Question sur une fonctionnalité": ["Notre documentation en ligne peut vous aider, ou nous pouvons vous mettre en contact avec le support.", "Retour"],
    
    "Lundi": ["Votre rendez-vous a été pris en compte pour lundi. Vous recevrez une confirmation par email.", "Retour à l'accueil"],
    "Mercredi": ["Votre rendez-vous a été pris en compte pour mercredi. Vous recevrez une confirmation par email.", "Retour à l'accueil"],
    "Vendredi": ["Votre rendez-vous a été pris en compte pour vendredi. Vous recevrez une confirmation par email.", "Retour à l'accueil"],
    
    "Lundi prochain": ["Votre rendez-vous a été pris en compte pour lundi prochain. Vous recevrez une confirmation par email.", "Retour à l'accueil"],
    "Mercredi prochain": ["Votre rendez-vous a été pris en compte pour mercredi prochain. Vous recevrez une confirmation par email.", "Retour à l'accueil"],
    "Vendredi prochain": ["Votre rendez-vous a été pris en compte pour vendredi prochain. Vous recevrez une confirmation par email.", "Retour à l'accueil"],
    
    // Options pour retourner aux différents menus
    "Retour": ["Bonjour, j'aimerais des informations", "J'ai un problème technique", "Je voudrais prendre rendez-vous"],
    "Retour à l'accueil": ["Bonjour, j'aimerais des informations", "J'ai un problème technique", "Je voudrais prendre rendez-vous"]
  };
  
  // État actuel du chat
  let currentState = "initial";
  let chatHistory = [];
  
  // Fonction pour afficher les messages dans le chat
  function displayMessage(content, type) {
    const messageDiv = document.createElement('div');
    messageDiv.classList.add('message', type);
    
    const messageContent = document.createElement('div');
    messageContent.classList.add('message-content');
    messageContent.textContent = content;
    
    messageDiv.appendChild(messageContent);
    chatMessages.appendChild(messageDiv);
    
    // Scroll to bottom
    chatMessages.scrollTop = chatMessages.scrollHeight;
    
    // Pour le système de websocket, on peut ajouter l'enregistrement du message
    if (type === 'user' && socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({
        type: 'message',
        content: content,
        state: currentState
      }));
    }
    
    // On ajoute à l'historique
    chatHistory.push({
      text: content,
      isBot: type === 'assistant'
    });
  }
  
  // Fonction pour afficher les boutons de réponse prédéfinie (si utilisés)
  function displayResponseButtons(responses) {
    // Supprimer les boutons existants s'il y en a
    const oldButtonContainer = document.getElementById('response-buttons');
    if (oldButtonContainer) {
      oldButtonContainer.remove();
    }
    
    // Créer un conteneur pour les boutons
    const buttonContainer = document.createElement('div');
    buttonContainer.id = 'response-buttons';
    buttonContainer.className = 'response-buttons';
    
    // Créer un bouton pour chaque réponse
    responses.forEach(response => {
      const button = document.createElement('button');
      button.textContent = response;
      button.className = 'response-button';
      button.addEventListener('click', () => {
        // Afficher la réponse de l'utilisateur
        displayMessage(response, 'user');
        
        // Si c'est une option "Retour", revenir à l'état initial
        if (response === "Retour" || response === "Retour à l'accueil") {
          currentState = "initial";
        } else {
          // Sinon, mettre à jour l'état actuel
          currentState = response;
        }
        
        // Si une réponse bot est disponible pour cette option (c'est une option finale)
        if (predefinedResponses[response] && 
            predefinedResponses[response][0] && 
            (predefinedResponses[response][0].includes("Votre rendez-vous") || 
            predefinedResponses[response][0].includes("Merci pour") ||
            predefinedResponses[response][0].includes("Nos tarifs") ||
            predefinedResponses[response][0].includes("Nous sommes") ||
            predefinedResponses[response][0].includes("Veuillez") ||
            predefinedResponses[response][0].includes("Pourriez") ||
            predefinedResponses[response][0].includes("Notre documentation"))) {
          // Afficher la réponse du bot
          setTimeout(() => {
            displayMessage(predefinedResponses[response][0], 'assistant');
            // Afficher les options suivantes (généralement le retour dans ce cas)
            displayResponseButtons(predefinedResponses[response].slice(1));
          }, 600);
        } else {
          // Afficher les options suivantes directement
          setTimeout(() => {
            displayResponseButtons(predefinedResponses[response] || predefinedResponses["initial"]);
          }, 300);
        }
      });
      buttonContainer.appendChild(button);
    });
    
    chatMessages.appendChild(buttonContainer);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }
  
  // Gestion des événements WebSocket
  if (socket) {
    // Fonction pour gérer l'ouverture de la connexion WebSocket
    socket.addEventListener('open', (event) => {
      console.log('WebSocket ouvert', event);
    });
    
    // Fonction pour gérer la réception des messages
    socket.addEventListener('message', (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'botResponse') {
          displayMessage(data.content, 'assistant');
        }
      } catch (e) {
        console.error('Erreur lors du parsing du message:', e);
      }
    });
    
    // Fonction pour gérer les erreurs de WebSocket
    socket.addEventListener('error', (error) => {
      console.error('Erreur WebSocket:', error);
      displayMessage('Erreur de connexion au serveur WebSocket.', 'assistant');
    });
    
    // Fonction pour gérer la fermeture de la connexion WebSocket
    socket.addEventListener('close', (event) => {
      console.log('WebSocket fermé', event);
    });
  }
  
  // ----- GESTION DE LA FENÊTRE DE CHAT -----
  if (chatButton && chatContainer && closeChat) {
    // Ouvrir la fenêtre de chat lorsque le bouton "Chat" est cliqué
    chatButton.addEventListener('click', () => {
      chatContainer.style.display = 'block';
      
      // Si c'est la première ouverture et qu'on utilise les réponses prédéfinies
      if (chatHistory.length === 0 && predefinedResponses) {
        displayMessage('Bienvenue ! Comment puis-je vous aider aujourd\'hui?', 'assistant');
        displayResponseButtons(predefinedResponses.initial);
      }
    });
    
    // Fermer la fenêtre de chat lorsque le bouton "Fermer" est cliqué
    closeChat.addEventListener('click', () => {
      chatContainer.style.display = 'none';
    });
  }
  
  // ----- FONCTIONNALITÉ DE CHAT SIMPLE -----
  // Envoyer un message dans le chat (méthode simple sans websocket)
  if (chatInput && sendMessage && chatMessages) {
    sendMessage.addEventListener('click', sendUserMessage);
    chatInput.addEventListener('keypress', function(e) {
      if (e.key === 'Enter') {
        sendUserMessage();
      }
    });
    
    function sendUserMessage() {
      const message = chatInput.value.trim();
      if (message !== '') {
        // Ajouter le message de l'utilisateur
        displayMessage(message, 'user');
        chatInput.value = '';
        
        // Si on n'utilise pas le websocket ou les réponses prédéfinies, utiliser la méthode simple
        if (!predefinedResponses || !socket || socket.readyState !== WebSocket.OPEN) {
          // Simuler une réponse après un court délai
          setTimeout(() => {
            const responses = [
              "Merci pour votre message! Un conseiller vous répondra dans les plus brefs délais.",
              "Je vous remercie pour votre intérêt. Que puis-je faire d'autre pour vous?",
              "Excellente question sur nos voyages! Nous proposons des forfaits tout compris pour cette destination.",
              "Nous avons bien reçu votre demande. Un de nos conseillers spécialisés vous contactera sous 24h."
            ];
            const randomResponse = responses[Math.floor(Math.random() * responses.length)];
            displayMessage(randomResponse, 'assistant');
          }, 1000);
        }
      }
    }
  }

  // ----- ANIMATIONS AU DÉFILEMENT -----
  const animateOnScroll = () => {
    const elements = document.querySelectorAll('.service-card, .destination-card, .testimonial, .newsletter-container');
    
    elements.forEach(element => {
      const elementPosition = element.getBoundingClientRect().top;
      const screenPosition = window.innerHeight;
      
      if(elementPosition < screenPosition - 100) {
        element.classList.add('animated');
      }
    });
  };
  
  window.addEventListener('scroll', animateOnScroll);
  
  // Déclencher une fois au chargement initial
  setTimeout(animateOnScroll, 300);

  // ----- FORMULAIRE NEWSLETTER -----
  const newsletterForm = document.querySelector('.newsletter-form');
  if (newsletterForm) {
    newsletterForm.addEventListener('submit', function(e) {
      e.preventDefault();
      const emailInput = this.querySelector('input[type="email"]');
      if (emailInput.value.trim() !== '') {
        // Create confirmation message
        const confirmationMsg = document.createElement('p');
        confirmationMsg.textContent = 'Merci pour votre inscription!';
        confirmationMsg.style.color = 'var(--primary)';
        confirmationMsg.style.fontWeight = 'bold';
        confirmationMsg.style.marginTop = '15px';
        
        // Replace form with confirmation
        this.innerHTML = '';
        this.appendChild(confirmationMsg);
      }
    });
  }
});

async function updateUserButton() {
  const token = localStorage.getItem("auth_token");
  const authButtons = document.getElementById("auth-buttons");
  
  if (!token || !authButtons) {
    return;
  }

  try {
    const response = await fetch("https://localhost:3000/client/check-auth", {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      credentials: "include"
    });

    if (response.ok) {
      const data = await response.json();
      if (data.authenticated && data.user) {
        // Créer le menu utilisateur
        authButtons.innerHTML = `
          <div class="user-dropdown">
            <button class="action-button user-button">
              <i class="fas fa-user-circle"></i>
              ${data.user.prenom} ${data.user.nom}
            </button>
            <div class="dropdown-content">
              <a href="/mon-compte.html">Mon compte</a>
              <a href="/mes-reservations.html">Mes réservations</a>
              <a href="#" id="logout-button">Déconnexion</a>
            </div>
          </div>
        `;

        // Gestionnaire de déconnexion
        const logoutButton = document.getElementById("logout-button");
        if (logoutButton) {
          logoutButton.addEventListener("click", async (e) => {
            e.preventDefault();
            try {
              await fetch("https://localhost:3000/logout", {
                method: "POST",
                credentials: "include"
              });
              localStorage.removeItem("auth_token");
              window.location.reload();
            } catch (error) {
              console.error("Erreur lors de la déconnexion:", error);
            }
          });
        }
      }
    }
  } catch (error) {
    console.error("Erreur lors de la vérification de l'authentification:", error);
  }
}

async function checkClientAuthentication() {
  const token = localStorage.getItem("auth_token");

  if (!token) {
    return false;
  }

  try {
    const response = await fetch("https://localhost:3000/client/check-auth", {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      credentials: "include"
    });

    if (!response.ok) return false;

    const data = await response.json();
    if (data && data.authenticated) {
      console.log("Utilisateur client authentifié");
      // Mettre à jour le bouton utilisateur après vérification
      updateUserButton();
      return true;
    } else {
      return false;
    }
  } catch (error) {
    console.error("Erreur lors de la vérification :", error);
    return false;
  }
}

