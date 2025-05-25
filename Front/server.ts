import { Application, send } from "https://deno.land/x/oak@v12.6.1/mod.ts";

const app = new Application();
const ROOT = `${Deno.cwd()}/`; // Définir le répertoire de travail


// Gérer les fichiers statiques (images, CSS, JS)
app.use(async (ctx, next) => {
  const url = ctx.request.url.pathname;
  
  if (url.startsWith('/Images') || url.endsWith('.css') || url.endsWith('.js')) {
    await send(ctx, url, {
      root: ROOT,
    });
  } else {
    await next();
  }
});

// WebSocket serveur pour le chatbot à réponses prédéfinies
const connections: WebSocket[] = [];

// Définir les réponses automatiques du bot (versions serveur, si besoin de logique spécifique)
const botResponses: Record<string, string> = {
  "default": "Je ne comprends pas votre demande. Veuillez choisir une option proposée."
};

function cleanConnections() {
  for (let i = connections.length - 1; i >= 0; i--) {
    if (connections[i].readyState !== WebSocket.OPEN) {
      connections.splice(i, 1);
    }
  }
}


app.use(async (ctx, next) => {
  if (ctx.request.url.pathname === "/ws") {
    try {
      const ws = await ctx.upgrade();
      connections.push(ws);
      console.log(`+ WebSocket connected (${connections.length})`);
      
      // Attendre que la connexion soit ouverte avant d'envoyer le message
      ws.onopen = () => {
        ws.send(JSON.stringify({
          type: 'botResponse',
          content: 'Connexion établie avec le serveur de chat'
        }));
      };

      ws.onclose = () => {
        const index = connections.indexOf(ws);
        if (index !== -1) {
          connections.splice(index, 1);
        }
        console.log(`- WebSocket disconnected (${connections.length})`);
      };

      ws.onerror = (error) => {
        const index = connections.indexOf(ws);
        if (index !== -1) {
          connections.splice(index, 1);
        }
        console.log(`- WebSocket error`, error);
      };

   

      ws.onmessage = (event) => {
        try {
          // Traiter le message JSON reçu
          const message = JSON.parse(event.data);
          console.log(`Message reçu:`, message);
          
          // Enregistrer l'interaction dans les logs du serveur
          if (message.type === 'message') {
            console.log(`Client a choisi: ${message.content} (état: ${message.state})`);
            cleanConnections();
            
            // Si nous voulons que le serveur puisse envoyer une réponse personnalisée
            // On peut ajouter une logique ici pour des réponses dynamiques
            
            // On pourrait aussi envoyer ce message aux autres clients connectés
            // (si on voulait que les agents du support voient les conversations)
            connections.forEach((client) => {
              if (client !== ws && client.readyState === WebSocket.OPEN) {
                client.send(JSON.stringify({
                  type: 'clientMessage',
                  content: message.content,
                  state: message.state
                }));
              }
            });
          }
        } catch (error) {
          console.error('Erreur dans le traitement du message:', error);
          
          // Envoyer une réponse d'erreur
          ws.send(JSON.stringify({
            type: 'botResponse',
            content: 'Erreur de traitement du message'
          }));
        }
      };
    } catch (error) {
      console.error("WebSocket upgrade failed:", error);
      await next();
    }
  } else {
    await next();
  }
});



// Serveur principal pour les pages HTML
app.use(async (ctx) => {
  try {
    await ctx.send({
      root: ROOT,
      index: "index.html",
    });
  } catch {
    ctx.response.status = 404;
    ctx.response.body = "404 File not found";
  }
});

if (Deno.args.length < 1) {
  console.log(`Usage: $ deno run --allow-net --allow-read=./ server.ts PORT [CERT_PATH KEY_PATH]`);
  Deno.exit();
}

const port = parseInt(Deno.args[0]);
const options: any = { port };

if (Deno.args.length >= 3) {
  options.secure = true;
  options.cert = await Deno.readTextFile(Deno.args[1]);
  options.key = await Deno.readTextFile(Deno.args[2]);
  console.log(`SSL conf ready (use https)`);
}

console.log(`Oak server running on port ${options.port}`);
console.log(`- Static files served from ${ROOT}`);
console.log(`- Chatbot WebSocket available at ws${options.secure ? 's' : ''}://localhost:${port}/ws`);

await app.listen(options);
