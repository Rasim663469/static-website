// back_server.ts - Serveur API REST avec PostgreSQL pour Mirage Voyages
import { Application, Context, Router } from "https://deno.land/x/oak@v12.6.1/mod.ts";
import { oakCors } from "https://deno.land/x/cors@v1.2.2/mod.ts";
import * as bcrypt from "https://deno.land/x/bcrypt@v0.4.1/mod.ts";
// Modification de la version de djwt pour résoudre le problème de TLS
import { create, verify } from "https://deno.land/x/djwt@v2.9/mod.ts";
import { Client } from "https://deno.land/x/postgres@v0.17.0/mod.ts";

import { serveTls } from "https://deno.land/std/http/server.ts";





// Configuration PostgreSQL
const POSTGRES_URL = Deno.env.get("POSTGRES_URL") || "postgres://mirages_voyages:rasim@localhost:5432/mirage_database";

// Classe Database corrigée avec méthodes robustes
class Database {
  client: Client;
  private connected: boolean = false;

  constructor(connectionString: string) {
    this.client = new Client(connectionString);
  }

  async connect() {
    if (!this.connected) {
      await this.client.connect();
      this.connected = true;
      console.log("Connected to PostgreSQL database");
    }
  }

  async disconnect() {
    if (this.connected) {
      await this.client.end();
      this.connected = false;
      console.log("Disconnected from PostgreSQL database");
    }
  }

  async queryEntries(query: string, params: any[] = []): Promise<any[]> {
    await this.connect();
    console.log(`Executing query: ${query}`);
    console.log(`With params: ${JSON.stringify(params)}`);
    
    try {
      // Utiliser queryObject au lieu de queryArray pour obtenir directement les résultats nommés
      const result = await this.client.queryObject({ text: query, args: params });
      console.log(`Query returned ${result.rows.length} rows`);
      
      // result.rows est déjà un tableau d'objets avec les noms de colonnes
      return result.rows || [];
    } catch (error) {
      console.error("Error executing query:", error);
      return [];
    }
  }

  async queryEntry(query: string, params: any[] = []): Promise<any | null> {
    const rows = await this.queryEntries(query, params);
    console.log("Résultat de queryEntry:", rows);

    return rows.length > 0 ? rows[0] : null;
  }

  async queryValue(query: string, params: any[] = []): Promise<any | null> {
    await this.connect();
    try {
      const result = await this.client.queryArray({ text: query, args: params });
      return result.rows.length > 0 && result.rows[0].length > 0 ? result.rows[0][0] : null;
    } catch (error) {
      console.error("Error executing queryValue:", error);
      return null;
    }
  }

  async execute(query: string, params: any[] = []): Promise<void> {
    await this.connect();
    try {
      await this.client.queryArray("BEGIN");
      console.log("Transaction started");
      
      await this.client.queryArray({ text: query, args: params });
      console.log("Query executed within transaction");
      
      await this.client.queryArray("COMMIT");
      console.log("Transaction committed successfully");
    } catch (error) {
      console.error("Error in transaction, rolling back:", error);
      await this.client.queryArray("ROLLBACK");
      throw error;
    }
  }
  
  async insertWithReturn(query: string, params: any[] = []): Promise<any> {
    await this.connect();
    try {
      await this.client.queryArray("BEGIN");
      console.log("Insert transaction started");
      
      const result = await this.client.queryObject({ text: query, args: params });
      console.log("Insert executed:", result);
      
      await this.client.queryArray("COMMIT");
      console.log("Insert transaction committed successfully");
      
      return result.rows.length > 0 ? result.rows[0] : null;
    } catch (error) {
      console.error("Error in insert transaction, rolling back:", error);
      await this.client.queryArray("ROLLBACK");
      throw error;
    }
  }
}
// Initialiser la base de données
const db = new Database(POSTGRES_URL);
console.log(POSTGRES_URL);

// Vérification de la connexion à la base de données
db.connect().then(() => {
  console.log("✅ Connexion à la base de données réussie");
  return db.queryValue("SELECT current_database(), current_user");
}).then((result) => {
  console.log(`Base de données: ${result[0]}, Utilisateur: ${result[1]}`);
}).catch(error => {
  console.error("❌ Erreur de connexion à la base de données:", error);
});

const router = new Router();
const app = new Application();




if (Deno.args.length < 1) {
  console.log(`Usage: $ deno run --allow-net --allow-read --allow-write --allow-env back_server.ts PORT [CERT_PATH KEY_PATH]`);
  Deno.exit();
}


const options = { port: parseInt(Deno.args[0]) };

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

router.post("/login", async (ctx) => {
  try {
    const body = await ctx.request.body().value;
    const { email, password } = body;
    console.log(`login attempt : ${email}`);

    // Chercher l'utilisateur dans la table clients, incluant isAdmin
    const user = await db.queryEntry(`
      SELECT client_id AS id, nom, prenom, email, mot_de_passe, isAdmin
      FROM clients
      WHERE email = $1
    `, [email]);

    // Si aucun utilisateur trouvé
    if (!user) {
      ctx.response.status = 401;
      ctx.response.body = { error: "Email ou mot de passe invalide" };
      return;
    }

    // Vérifier le mot de passe
    const passwordMatch = await bcrypt.compare(password, user.mot_de_passe);
    if (!passwordMatch) {
      ctx.response.status = 401;
      ctx.response.body = { error: "Email ou mot de passe invalide" };
      return;
    }

    // Créer le token JWT
    const token = await create(
      { alg: "HS512", typ: "JWT" },
      {
        userId: user.id,
        email: user.email,
        nom: user.nom,
        prenom: user.prenom,
        isAdmin: user.isadmin 
      },
      secretKey
    );

    // Définir le cookie
    ctx.response.headers.set("Set-Cookie", `auth_token=${token}; HttpOnly; SameSite=Strict;Path=/; Max-Age=3600`);
    console.log(user.isAdmin)

    // Réponse
    ctx.response.status = 200;
    ctx.response.body = {
      message: "Connexion réussie",
      client: {
        id: user.id,
        nom: user.nom,
        prenom: user.prenom,
        email: user.email,
        isAdmin: user.isadmin
      },
      auth_token: token
    };

  } catch (error) {
    console.error("Erreur lors de la connexion:", error);
    ctx.response.status = 500;
    ctx.response.body = { error: "Erreur lors de la connexion" };
  }
});



// Route d'inscription modifiée pour Oak v12.6.1
router.post("/register", async (ctx) => {
  try {
    // Nouvelle façon d'accéder au corps de la requête dans Oak v12.6.1+
    const body = await ctx.request.body().value;
    const { nom, prenom, email, password, telephone, adresse, ville, code_postal, pays } = body;

    console.log(`Tentative d'inscription pour: ${email}`);
    
    // Vérifier si l'email existe déjà
    const existingClient = await db.queryEntry(`
      SELECT client_id FROM clients WHERE email = $1
    `, [email]);
    
    if (existingClient) {
      console.log(`Email ${email} déjà utilisé`);
      ctx.response.status = 409; // Conflict
      ctx.response.body = { error: "Cet email est déjà utilisé" };
      return;
    }

    // Hasher le mot de passe
    const password_hash = await get_hash(password);
    
    // Préparer les valeurs pour l'insertion
    const values = [
      nom || "",
      prenom || "",
      email || "",
      password_hash,
      telephone || "",
      adresse || "",
      ville || "",
      code_postal || "",
      pays || ""
    ];
    
    console.log("Valeurs d'inscription:", values);
    
    // Utiliser la nouvelle méthode avec transaction explicite
    const result = await db.insertWithReturn(`
      INSERT INTO clients (
        nom, prenom, email, mot_de_passe, telephone, adresse, ville, 
        code_postal, pays, date_inscription, newsletter
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP, TRUE)
      RETURNING client_id
    `, values);
    
    console.log(`Client inséré avec ID: ${result.client_id}`);
    
    // Vérifier immédiatement que le client a bien été inséré
    const verificationClient = await db.queryEntry(`
    SELECT client_id, nom, prenom, email 
    FROM clients 
    WHERE client_id = $1
   `, [result.client_id]);
  
    // Vérification plus sûre
    if (verificationClient) {
      console.log("Vérification après insertion:", verificationClient);
    } else {
      console.log("Avertissement: Client inséré mais non retrouvé lors de la vérification");
    }

    ctx.response.status = 201;
    ctx.response.body = { 
      message: "Compte créé avec succès",
      clientId: result.client_id
    };
  } catch (error) {
    console.error("Erreur complète lors de l'inscription:", error);
    ctx.response.status = 500;
    ctx.response.body = { 
      error: "Échec de la création du compte", 
      details: error.message
    };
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
        id: tokenData.userId,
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

// Route pour vérifier si un token client est valide (utilisée par le frontend)
router.get("/client/check-auth", async (ctx) => {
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


    ctx.response.status = 200;
    ctx.response.body = { 
      authenticated: true, 
      user: {
        id: tokenData.userId,
        nom: tokenData.nom,
        prenom: tokenData.prenom,
        email: tokenData.email
      }
    };
    console.log("Token validé pour le client:", ctx.response.body.user);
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
    // Nouvelle requête unifiée optimisée pour PostgreSQL
    const stats = await db.queryEntry(`
      SELECT 
        (SELECT COUNT(*) FROM reservations) AS total_reservations,
        (SELECT COUNT(*) FROM clients) AS total_clients,
        (SELECT COUNT(*) FROM pays) AS total_pays, 
        (SELECT COALESCE(SUM(prix_total), 0) FROM reservation_prix_total) AS total_revenues
    `);

    // Formatage des résultats
    const formattedStats = {
      totalReservations: Number(stats.total_reservations),
      totalClients: Number(stats.total_clients),
      totalDestinations: Number(stats.total_pays), // On utilise maintenant 'voyages' au lieu de 'destinations'
      totalRevenues: Number(stats.total_revenues)     // Prix calculé via la vue reservation_prix_total
    };

    console.log(`Stats adminPanel:`, formattedStats);
    ctx.response.status = 200;
    ctx.response.body = formattedStats;
  } catch (error) {
    console.error("Erreur stats:", error);
    ctx.response.status = 500;
    ctx.response.body = { error: "Erreur lors de la récupération des statistiques" };
  }
});

router.get("/client/reservationsAttente", async (ctx) => {
  try {
    const authHeader = ctx.request.headers.get("Authorization");
    const token = authHeader?.split(" ")[1];
    if (!token) {
      ctx.response.status = 401;
      ctx.response.body = { error: "Token manquant" };
      return;
    }

    const tokenData = await verify(token, secretKey);
    console.log("Token data:", tokenData); 
    const clientId = tokenData.userId;

    const reservations = await db.queryEntries(`
     SELECT 
      r.reservation_id,
      r.date_depart,
      r.date_retour,
      r.nb_adultes,
      r.nb_enfants,
      r.prix_total,
      r.statut,
      p.nom AS destination,
      p.images_url AS image
    FROM reservations r
    JOIN pays p ON r.pays_id = p.pays_id
    WHERE r.client_id = $1
    AND r.statut = 'En attente'
    `, [clientId]); 
    console.log("Réservations récupérées pour le client:", clientId, reservations);

    ctx.response.status = 200;
    ctx.response.body = { reservations };
  } catch (error) {
    console.error("Erreur dans /client/reservations :", error);
    ctx.response.status = 500;
    ctx.response.body = { error: "Erreur serveur" };
  }
});

router.get("/client/reservationsConfirmées", async (ctx) => {
  try {
    const authHeader = ctx.request.headers.get("Authorization");
    const token = authHeader?.split(" ")[1];
    if (!token) {
      ctx.response.status = 401;
      ctx.response.body = { error: "Token manquant" };
      return;
    }

    const tokenData = await verify(token, secretKey);
    console.log("Token data:", tokenData); 
    const clientId = tokenData.userId;

    const reservations = await db.queryEntries(`
     SELECT 
      r.reservation_id,
      r.date_depart,
      r.date_retour,
      r.nb_adultes,
      r.nb_enfants,
      r.prix_total,
      r.statut,
      p.nom AS destination,
      p.images_url AS image
    FROM reservations r
    JOIN pays p ON r.pays_id = p.pays_id
    WHERE r.client_id = $1
    AND r.statut = 'Confirmée'
    `, [clientId]); 
    console.log("Réservations récupérées pour le client:", clientId, reservations);

    ctx.response.status = 200;
    ctx.response.body = { reservations };
  } catch (error) {
    console.error("Erreur dans /client/reservations :", error);
    ctx.response.status = 500;
    ctx.response.body = { error: "Erreur serveur" };
  }
});




router.get('/admin/reservations/recentes', adminMiddleware, async (ctx) => {
  try {
    // Adaptation pour PostgreSQL: concaténation de chaînes avec ||
    const reservations = await db.queryEntries(`
      SELECT 
        r.reservation_id AS id, 
        c.nom || ' ' || c.prenom AS client,
        p.nom AS destination, 
        r.date_depart AS date,
        r.prix_total AS prix_total,
        r.statut AS statut
        
      FROM reservations r
      JOIN clients c ON r.client_id = c.client_id
      JOIN pays p ON v.pays_id = p.pays_id
      JOIN reservation_prix_total rp ON r.reservation_id = rp.reservation_id
      ORDER BY r.date_depart DESC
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

router.get('/admin/destinations', async (ctx) => {
  try {
    const pays = await db.queryEntries(`
      SELECT 
        pays_id AS id,
        nom,
        prix_sejour,
        images_url,
        description,
        estpopulaire
      FROM pays
      ORDER BY nom ASC
    `);

    const formattedPays=pays.map(p =>({
      id: p.id,
      nom: p.nom,
      prix_sejour: p.prix_sejour,
      images_url: p.images_url,
      description: p.description,
      estpopulaire: p.estpopulaire
    }));

    console.log("Destinations récupérées:", formattedPays);

    ctx.response.status = 200;
    ctx.response.body = formattedPays;
  } catch (error) {
    console.error("Erreur lors de la récupération des pays :", error);
    ctx.response.status = 500;
    ctx.response.body = { error: "Erreur lors de la récupération des destinations" };
  }
});



router.get('/api/reservations', adminMiddleware, async (ctx) => {
  try {
    const reservations = await db.queryEntries(`
      SELECT 
        reservation_id AS id,
        client_id,
        pays_id,
        date_depart,
        date_retour,
        nb_adultes,
        nb_enfants,
        prix_total,
        statut
      FROM reservations
      ORDER BY date_depart DESC
    `);

    const formattedReservations = reservations.map(r => ({
      id: r.id,
      client_id: r.client_id,
      pays_id: r.pays_id,
      date_depart: r.date_depart,
      date_retour: r.date_retour,
      nb_adultes: r.nb_adultes,
      nb_enfants: r.nb_enfants,
      prix_total: r.prix_total,
      statut: r.statut
    }));

    ctx.response.status = 200;
    ctx.response.body = formattedReservations;
  } catch (error) {
    console.error("Erreur lors de la récupération des réservations :", error);
    ctx.response.status = 500;
    ctx.response.body = { error: "Erreur lors de la récupération des réservations" };
  }
});




router.get('/admin/clients', adminMiddleware, async (ctx) => {
  try {
    const clients = await db.queryEntries(`
      SELECT 
        client_id AS id,
        nom,
        prenom,
        email,
        telephone,
        adresse,
        ville,
        code_postal,
        pays,
        date_inscription,
        newsletter,
        isAdmin 
      FROM clients
      ORDER BY date_inscription DESC
    `);


    console.log(clients);
    const formattedClients = clients.map(c => ({
      id: c.id,
      nom: c.nom,
      prenom: c.prenom,
      email: c.email,
      telephone: c.telephone,
      adresse: c.adresse,
      ville: c.ville,
      code_postal: c.code_postal,
      pays: c.pays,
      date_inscription: c.date_inscription,
      newsletter: c.newsletter,
      isAdmin: c.isadmin
    }));
    console.log(formattedClients);
    ctx.response.status = 200;
    ctx.response.body = formattedClients;
  } catch (error) {
    console.error("Erreur lors de la récupération des clients :", error);
    ctx.response.status = 500;
    ctx.response.body = { error: "Erreur lors de la récupération des clients" };
  }
});





router.delete("/admin/clients/:id", async (ctx) => {
  const id = ctx.params.id;

  if (!id || isNaN(Number(id))) {
    ctx.response.status = 400;
    ctx.response.body = { message: "ID invalide" };
    return;
  }

  try {
    await db.execute("DELETE FROM clients WHERE client_id = $1", [Number(id)]);
    ctx.response.status = 200;
    ctx.response.body = { message: "Client supprimé avec succès" };
  } catch (error) {
    console.error("Erreur lors de la suppression :", error);
    ctx.response.status = 500;
    ctx.response.body = { message: "Erreur serveur lors de la suppression" };
  }
});

router.post("/admin/clients", async (ctx) => {
  try {
    const body = await ctx.request.body({ type: "json" }).value;
    const {
      nom, prenom, email, mot_de_passe,
      telephone, adresse, ville, code_postal, pays,
      newsletter, isAdmin
    } = body;

    console.log(`Ajout d'un client par l'admin : ${email}`);

    // Vérifier si l'email existe déjà
    const existingClient = await db.queryEntry(
      "SELECT client_id FROM clients WHERE email = $1",
      [email]
    );

    if (existingClient) {
      ctx.response.status = 409;
      ctx.response.body = { error: "Cet email est déjà utilisé" };
      return;
    }

    // Hasher le mot de passe
    const password_hash = await get_hash(mot_de_passe);

    const values = [
      nom || "",
      prenom || "",
      email || "",
      password_hash,
      telephone || "",
      adresse || "",
      ville || "",
      code_postal || "",
      pays || "",
      newsletter === true, // force à booléen
      isAdmin === true     // force à booléen
    ];

    const result = await db.insertWithReturn(`
      INSERT INTO clients (
        nom, prenom, email, mot_de_passe, telephone, adresse, ville,
        code_postal, pays, date_inscription, newsletter, isAdmin
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP, $10, $11)
      RETURNING client_id
    `, values);

    ctx.response.status = 201;
    ctx.response.body = {
      message: "Client ajouté avec succès",
      clientId: result.client_id
    };
  } catch (error) {
    console.error("Erreur lors de l'ajout du client :", error);
    ctx.response.status = 500;
    ctx.response.body = {
      error: "Erreur serveur lors de l'ajout du client",
      details: error.message
    };
  }
});

router.get('/client/infos', authorizationMiddleware, async (ctx) => {
  try {
    const { client_id } = ctx.state.user;

    const result = await db.queryObject(`
      SELECT 
        client_id AS id,
        nom,
        prenom,
        email,
        telephone,
        adresse,
        ville,
        code_postal,
        pays,
        newsletter,
        isAdmin
      FROM clients
      WHERE client_id = $1
    `, [client_id]);

    if (result.rows.length === 0) {
      ctx.response.status = 404;
      ctx.response.body = { error: "Client introuvable" };
      return;
    }

    const client = result.rows[0];

    const formattedClient = {
      id: client.id,
      nom: client.nom,
      prenom: client.prenom,
      email: client.email,
      telephone: client.telephone,
      adresse: client.adresse,
      ville: client.ville,
      code_postal: client.code_postal,
      pays: client.pays,
      newsletter: client.newsletter,
      isAdmin: client.isadmin
    };

    ctx.response.status = 200;
    ctx.response.body = formattedClient;

  } catch (error) {
    console.error("Erreur lors de la récupération du client :", error);
    ctx.response.status = 500;
    ctx.response.body = { error: "Erreur serveur" };
  }
});


router.post("/api/reservations", async (ctx) => {
  try {
    const body = await ctx.request.body({ type: "json" }).value;
    const {
      client_id,
      pays_id,
      date_depart,
      date_retour,
      nb_adultes,
      nb_enfants,
      prix_total,
      statut
    } = body;

    console.log(`Ajout d'une réservation : client ${client_id} -> pays ${pays_id}`);

    // Vérification simple des champs requis
    if (!client_id || !pays_id || !date_depart || !statut) {
      ctx.response.status = 400;
      ctx.response.body = { error: "Champs requis manquants." };
      return;
    }

    const values = [
      client_id,
      pays_id,
      date_depart,
      date_retour || null,
      nb_adultes ?? 0,
      nb_enfants ?? 0,
      prix_total,
      statut
    ];
     // Vérification de l'existence du client
    const client = await db.queryEntries("SELECT * FROM clients WHERE client_id = $1", [client_id]);
    if (client.rowCount === 0) {
      ctx.status = 400;
      ctx.body = { message: "Client inexistant" };
      return;

    }
  
    // Vérification de l'existence du voyage
    const voyage = await db.queryEntries("SELECT * FROM pays WHERE pays_id = $1", [pays_id]);
    if (voyage.rowCount === 0) {
      ctx.status = 400;
      ctx.body = { message: "Pays inexistant" };
      return;
    }


    console.log("Valeurs de la réservation :", values);
    const result = await db.insertWithReturn(`
      INSERT INTO reservations (
        client_id, pays_id, date_depart, date_retour,
        nb_adultes, nb_enfants,prix_total, statut
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7,$8)
      RETURNING reservation_id
    `, values);

    console.log(`Réservation ajoutée avec ID: ${result.reservation_id}`);

    ctx.response.status = 201;
    ctx.response.body = {
      message: "Réservation ajoutée avec succès",
      reservationId: result.reservation_id
    };

  } catch (error) {
    console.error("Erreur lors de l'ajout de la réservation :", error);
    ctx.response.status = 500;
    ctx.response.body = {
      error: "Erreur serveur lors de l'ajout de la réservation",
      details: error.message
    };
  }
});

router.delete("/api/reservations/:id", async (ctx) => {
    const id = ctx.params.id;


    if (!id || isNaN(Number(id))) {
      ctx.response.status = 400;
      ctx.response.body = { message: "ID invalide" };
      return;
    }
    console.log(`Suppression de la réservation : ${id}`);

    try {
      await db.execute("DELETE FROM reservations WHERE reservation_id = $1", [Number(id)]);
      ctx.response.status = 200;
      ctx.response.body = { message: "Résérvation supprimée avec succès" };
    } catch (error) {
      console.error("Erreur lors de la suppression :", error);
      ctx.response.status = 500;
      ctx.response.body = { message: "Erreur serveur lors de la suppression" };
    }
});

router.get("/destination/:id", async (ctx) => {
  try {
    const id = ctx.params.id;
    console.log("Tentative de récupération du pays avec id:", id);
    // Récupérer les infos du pays
    const pays = await db.queryEntry(`
      SELECT 
        pays_id AS id,
        nom,
        prix_sejour,
        images_url,
        description,
        estpopulaire
      FROM pays
      WHERE pays_id = $1
    `, [id]);
    console.log("Destination récupérée:", pays);

    if (!pays) {
      ctx.response.status = 404;
      ctx.response.body = { error: "Destination non trouvée" };
      return;
    }

    // Récupérer les services disponibles pour ce pays
    const services = await db.queryEntries(`
      SELECT 
        s.service_id AS id,
        s.nom,
        ts.prix_adulte,
        ts.prix_enfant
      FROM services s
      JOIN tarifs_services ts ON s.service_id = ts.service_id
      WHERE ts.pays_id = $1
    `, [id]);

    ctx.response.body = {
      destination: {
        id: pays.id,
        nom: pays.nom,
        prix_sejour: pays.prix_sejour,
        image: pays.images_url,
        description: pays.description
      },
      services
    };
    console.log("Services récupérés:", services);
  } catch (error) {
    console.error("Erreur dans la route /destination/:id :", error);
    ctx.response.status = 500;
    ctx.response.body = { error: "Erreur serveur" };
  }
});




router.get("/destinations/populaires", async (ctx) => {
  try {
    const result = await db.queryEntries(`
    
      SELECT 
        pays_id AS id,
        nom,
        images_url AS images_url,
        description
      FROM pays
      WHERE estpopulaire = true
      ORDER BY nom ASC
    `);

    

    console.log("Destinations populaires récupérées:", result);

    ctx.response.status = 200;
    ctx.response.body = result;
  } catch (error) {
    console.error("Erreur récupération destinations populaires :", error);
    ctx.response.status = 500;
    ctx.response.body = { message: "Erreur serveur." };
  }
});

router.post("/confirm-reservations", async (ctx) => {
  try {
    const { client_id } = await ctx.request.body().value;

    if (!client_id) {
      ctx.response.status = 400;
      ctx.response.body = { error: "client_id est requis" };
      return;
    }

    const result = await db.queryEntries(`
      UPDATE reservations
      SET statut = 'Confirmée'
      WHERE client_id = $1
    `, [client_id]);

    ctx.response.status = 200;
    ctx.response.body = { message: "Réservations confirmées" };
  } catch (error) {
    console.error("Erreur lors de la confirmation:", error);
    ctx.response.status = 500;
    ctx.response.body = { error: "Erreur lors de la confirmation" };
  }
});















// Configuration CORS
app.use(oakCors({
  origin: ["https://localhost:8080", "https://127.0.0.1:8080"],
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true
}));



app.use(router.routes());
app.use(router.allowedMethods());

// Gérer la déconnexion propre de la base de données lors de l'arrêt de l'application
Deno.addSignalListener("SIGINT", async () => {
  console.log("Arrêt du serveur...");
  await db.disconnect();
  Deno.exit(0);
});

Deno.addSignalListener("SIGTERM", async () => {
  console.log("Arrêt du serveur...");
  await db.disconnect();
  Deno.exit(0);
});

await app.listen(options);