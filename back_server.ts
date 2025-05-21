// back_server.ts - Serveur API REST avec SQLite pour Mirage Voyages
import { Application, Context, Router } from "https://deno.land/x/oak/mod.ts"; // version 17
import { oakCors } from "https://deno.land/x/cors/mod.ts";
import * as bcrypt from "https://deno.land/x/bcrypt/mod.ts";
import { create, verify } from "https://deno.land/x/djwt/mod.ts";
import db from "./db.ts";

const router = new Router();
const app = new Application();

if (Deno.args.length < 1) {
  console.log(`Usage: $ deno run --allow-net --allow-read --allow-write back_server.ts PORT [CERT_PATH KEY_PATH]`);
  Deno.exit();
}

const options = { port: Deno.args[0] };

if (Deno.args.length >= 3) {
  options.secure = true;
  options.cert = await Deno.readTextFile(Deno.args[1]);
  options.key = await Deno.readTextFile(Deno.args[2]);
  console.log(`SSL conf ready (use https)`);
}

console.log(`Oak back server running on port ${options.port}`);

// Fonction pour créer le hash
async function get_hash(password: string): Promise<string> {
  const saltRounds = 10;
  const salt = await bcrypt.genSalt(saltRounds);
  return await bcrypt.hash(password, salt);
}

const secretKey = await crypto.subtle.generateKey(
  { name: "HMAC", hash: "SHA-512" },
  true,
  ["sign", "verify"]
);

// Route publique de la page d'accueil
router.get("/", (ctx) => {
  ctx.response.status = 200;
  ctx.response.body = "Mirage Voyages API";
});

// Route d'authentification
router.post("/login", async (ctx) => {
  try {
    const body = await ctx.request.body.json();
    const { email, password } = body;
    console.log(`login attempt : ${email}`);
    
    // Récupérer le client depuis la base de données
    const client = await db.queryEntry(`
      SELECT client_id, nom, prenom, email, mot_de_passe
      FROM clients
      WHERE email = ?
    `, [email]);
    
    // Vérifier si le client existe
    if (!client) {
      ctx.response.status = 401;
      ctx.response.body = { error: "Email ou mot de passe invalide" };
      return;
    }
    
    // Vérifier le mot de passe
    const passwordMatch = await bcrypt.compare(password, client.mot_de_passe);
    if (!passwordMatch) {
      ctx.response.status = 401;
      ctx.response.body = { error: "Email ou mot de passe invalide" };
      return;
    }
    
    // Vérifier si l'utilisateur est un admin
    const admin = await db.queryEntry(`
      SELECT * FROM admin WHERE email = ?
    `, [email]);
    const isAdmin = Boolean(admin);
    
    // Créer le token JWT
    const token = await create(
      { alg: "HS512", typ: "JWT" },
      { 
        clientId: client.client_id, 
        email: client.email, 
        nom: client.nom, 
        prenom: client.prenom, 
        isAdmin: isAdmin 
      },
      secretKey
    );
    
    // Définir le cookie d'authentification
    ctx.response.headers.set("Set-Cookie", `auth_token=${token}; HttpOnly; SameSite=Strict; Max-Age=3600`);
    
    // Envoyer la réponse
    ctx.response.status = 200;
    ctx.response.body = {
      message: "Connexion réussie",
      client: {
        id: client.client_id,
        nom: client.nom,
        prenom: client.prenom,
        email: client.email,
        isAdmin: isAdmin
      },
      auth_token: token
    };
  } catch (error) {
    console.error("Erreur lors de la connexion:", error);
    ctx.response.status = 500;
    ctx.response.body = { error: "Erreur lors de la connexion" };
  }
});

router.post("/register", async (ctx) => {
  try {
    const body = await ctx.request.body.json();
    const { nom, prenom, email, password, telephone, adresse, ville, code_postal, pays } = body;

    // Hasher le mot de passe
    const password_hash = await get_hash(password);
    const values=[
      nom || "",
      prenom || "",
      email || "",
      password_hash,
      telephone || "",
      adresse || "",
      ville || "",
      code_postal || "",
      pays || ""
    ]
    console.log(values)
    // Insérer avec queryEntries au lieu de execute
    db.queryEntries(`
      INSERT INTO clients (
        nom, prenom, email, mot_de_passe, telephone, adresse, ville, 
        code_postal, pays, date_inscription, newsletter
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), 1)
      RETURNING client_id
    `, values);
    
    // Récupérer l'ID du client créé
    const newClient = db.queryEntry(`SELECT last_insert_rowid() as client_id`);
    
    ctx.response.status = 201;
    ctx.response.body = { 
      message: "Compte créé avec succès",
      clientId: newClient.client_id
    };
  } catch (error) {
    console.error("Erreur complète:", error);
    ctx.response.status = 500;
    ctx.response.body = { error: "Échec de la création du compte: " + error.message };
  }
});

// Middleware pour vérifier le JWT
const authorizationMiddleware = async (ctx: Context, next: () => Promise<unknown>) => {
  const cookie = ctx.request.headers.get("cookie");
  const authHeader = ctx.request.headers.get("Authorization");
  
  // Récupérer le token soit du cookie, soit du header Authorization
  let authToken;
  if (cookie?.includes("auth_token=")) {
    authToken = cookie.split("; ").find(row => row.startsWith("auth_token="))?.split('=')[1];
  } else if (authHeader?.startsWith("Bearer ")) {
    authToken = authHeader.split(" ")[1];
  }

  if (!authToken) {
    ctx.response.status = 401;
    ctx.response.body = { error: "Non autorisé: Token manquant" };
    return;
  }

  try {
    const tokenData = await verify(authToken, secretKey);
    ctx.state.tokenData = tokenData;
    await next();
  } catch (error) {
    console.error("Erreur de vérification du token:", error);
    ctx.response.status = 401;
    ctx.response.body = { error: "Non autorisé: Token invalide" };
  }
};

// Middleware pour vérifier si l'utilisateur est admin
const adminMiddleware = async (ctx: Context, next: () => Promise<unknown>) => {
  try {
    // D'abord, vérifier que l'utilisateur est authentifié
    await authorizationMiddleware(ctx, async () => {
      // Ensuite vérifier qu'il est admin
      if (!ctx.state.tokenData.isAdmin) {
        ctx.response.status = 403;
        ctx.response.body = { error: "Accès réservé aux administrateurs" };
        return;
      }
      await next();
    });
  } catch (error) {
    console.error("Erreur dans le middleware admin:", error);
    ctx.response.status = 500;
    ctx.response.body = { error: "Erreur d'autorisation" };
  }
};

// Route pour vérifier si un token admin est valide (utilisée par le frontend)
router.get("/admin/check-auth", async (ctx) => {
  try {
    const cookie = ctx.request.headers.get("cookie");
    const authHeader = ctx.request.headers.get("Authorization");
    
    // Récupérer le token soit du cookie, soit du header Authorization
    let authToken;
    if (cookie?.includes("auth_token=")) {
      authToken = cookie.split("; ").find(row => row.startsWith("auth_token="))?.split('=')[1];
    } else if (authHeader?.startsWith("Bearer ")) {
      authToken = authHeader.split(" ")[1];
    }

    if (!authToken) {
      ctx.response.status = 401;
      ctx.response.body = { authenticated: false, error: "Token manquant" };
      return;
    }

    const tokenData = await verify(authToken, secretKey);
    
    if (!tokenData.isAdmin) {
      ctx.response.status = 403;
      ctx.response.body = { authenticated: false, error: "Accès réservé aux administrateurs" };
      return;
    }
    
    ctx.response.status = 200;
    ctx.response.body = { 
      authenticated: true, 
      user: {
        id: tokenData.clientId,
        nom: tokenData.nom,
        prenom: tokenData.prenom,
        email: tokenData.email
      }
    };
  } catch (error) {
    ctx.response.status = 401;
    ctx.response.body = { authenticated: false, error: "Token invalide" };
  }
});

// Ajouter la route de déconnexion
router.post("/logout", (ctx) => {
  // Effacer le cookie d'authentification
  ctx.response.headers.set("Set-Cookie", "auth_token=; HttpOnly; SameSite=Strict; Max-Age=0");
  ctx.response.status = 200;
  ctx.response.body = { message: "Déconnexion réussie" };
});

router.get('/admin/stats', adminMiddleware, async (ctx) => {
  try {
    const totalReservations = await db.queryValue(`SELECT COUNT(*) FROM reservations`);
    const totalClients = await db.queryValue(`SELECT COUNT(*) FROM clients`);
    const totalDestinations = await db.queryValue(`SELECT COUNT(*) FROM destinations WHERE est_actif = 1`);
    const totalRevenues = await db.queryValue(`SELECT SUM(prix_total) FROM reservations WHERE statut = 'Confirmée'`) || 0;

    // Logs pour débogage
    console.log(`Stats adminPanel: ${totalReservations} réservations, ${totalClients} clients`);

    ctx.response.status = 200;
    ctx.response.body = {
        totalReservations,
        totalClients,
        totalDestinations,
        totalRevenues
    };
  } catch (error) {
    console.error("Erreur lors de la récupération des statistiques:", error);
    ctx.response.status = 500;
    ctx.response.body = { error: "Erreur lors de la récupération des statistiques" };
  }
});

router.get('/admin/reservations/recentes', adminMiddleware, async (ctx) => {
  try {
    // Ajout du await pour s'assurer que la requête est complétée
    const reservations = await db.queryEntries(`
      SELECT 
        r.reservation_id as id, 
        c.nom || ' ' || c.prenom AS client,
        d.nom AS destination, 
        r.date_depart AS date, 
        r.statut, 
        r.prix_total AS prix
      FROM reservations r
      JOIN clients c ON r.client_id = c.client_id
      JOIN voyages v ON r.voyage_id = v.voyage_id
      JOIN destinations d ON v.destination_id = d.destination_id
      ORDER BY r.date_reservation DESC
      LIMIT 5
    `);

    // Définir les headers pour éviter les problèmes CORS si nécessaire
    ctx.response.headers.set('Content-Type', 'application/json');
    
    // Renvoyer une réponse structurée
    ctx.response.body = {
      success: true,
      data: reservations,
      count: reservations.length
    };
    
  } catch (error) {
    console.error("Erreur lors de la récupération des réservations récentes:", error);
    
    // En cas d'erreur, renvoyer un statut d'erreur et un message
    ctx.response.status = 500;
    ctx.response.body = {
      success: false,
      message: "Erreur lors de la récupération des réservations récentes",
      error: error.message
    };
  }
});

router.get('/admin/messages/recents', adminMiddleware, async (ctx) => {
  try {
    const messages = await db.queryEntries(`
      SELECT m.message_id, m.contenu, m.date_message, c.nom, c.prenom
      FROM messages_chat m
      JOIN clients c ON m.client_id = c.client_id
      ORDER BY m.date_message DESC
      LIMIT 5
    `);

    ctx.response.body = messages.map(m => ({
      id: m.message_id,
      contenu: m.contenu,
      date: m.date_message,
      nom: `${m.prenom} ${m.nom}`
    }));
  } catch (error) {
    console.error("Erreur lors de la récupération des messages récents:", error);
    ctx.response.status = 500;
    ctx.response.body = { error: "Erreur lors de la récupération des messages récents" };
  }
});

// Configuration CORS
app.use(oakCors({
  origin: ["http://localhost:8080", "http://127.0.0.1:8080"],
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true
}));

app.use(router.routes());
app.use(router.allowedMethods());

await app.listen(options);