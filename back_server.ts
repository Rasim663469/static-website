// back_server.ts - Serveur API REST avec PostgreSQL pour Mirage Voyages
import { Application, Context, Router } from "https://deno.land/x/oak@v12.6.1/mod.ts";
import { oakCors } from "https://deno.land/x/cors@v1.2.2/mod.ts";
import * as bcrypt from "https://deno.land/x/bcrypt@v0.4.1/mod.ts";
// Modification de la version de djwt pour résoudre le problème de TLS
import { create, verify } from "https://deno.land/x/djwt@v2.9/mod.ts";
import { Client } from "https://deno.land/x/postgres@v0.17.0/mod.ts";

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

// Route d'authentification modifiée pour Oak v12.6.1+
router.post("/login", async (ctx) => {
  try {
    const body = await ctx.request.body().value;
    const { email, password } = body;
    console.log(`login attempt : ${email}`);
    
    // Récupérer le client depuis la base de données
    const client = await db.queryEntry(`
      SELECT client_id, nom, prenom, email, mot_de_passe
      FROM clients
      WHERE email = $1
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
      SELECT * FROM admin WHERE email = $1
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

    // Vérifier que ce n'est pas un admin uniquement (facultatif selon logique métier)
    if (tokenData.isAdmin) {
      ctx.response.status = 403;
      ctx.response.body = { authenticated: false, error: "Accès réservé aux clients" };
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
    // Récupération des statistiques depuis la base de données
    const totalReservations = await db.queryValue(`SELECT COUNT(*) FROM reservations`);
    const totalClients = await db.queryValue(`SELECT COUNT(*) FROM clients`);
    const totalDestinations = await db.queryValue(`SELECT COUNT(*) FROM destinations WHERE est_actif = TRUE`);
    const totalRevenues = await db.queryValue(`SELECT COALESCE(SUM(prix_total), 0) FROM reservations WHERE statut = 'Confirmée'`);

    // Conversion des valeurs BigInt en Number pour sérialisation JSON
    const formattedStats = {
      totalReservations: Number(totalReservations),
      totalClients: Number(totalClients),
      totalDestinations: Number(totalDestinations),
      totalRevenues: Number(totalRevenues)
    };

    // Logs pour débogage
    console.log(`Stats adminPanel: ${formattedStats.totalReservations} réservations, ${formattedStats.totalClients} clients`);

    ctx.response.status = 200;
    ctx.response.body = formattedStats;
  } catch (error) {
    console.error("Erreur lors de la récupération des statistiques:", error);
    ctx.response.status = 500;
    ctx.response.body = { error: "Erreur lors de la récupération des statistiques" };
  }
});

router.get('/admin/reservations/recentes', adminMiddleware, async (ctx) => {
  try {
    // Adaptation pour PostgreSQL: concaténation de chaînes avec ||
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