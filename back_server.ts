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
    ctx.response.headers.set("Set-Cookie", `auth_token=${token}; HttpOnly; SameSite=Strict; Max-Age=3600`);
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
    // Nouvelle requête unifiée optimisée pour PostgreSQL
    const stats = await db.queryEntry(`
      SELECT 
        (SELECT COUNT(*) FROM reservations) AS total_reservations,
        (SELECT COUNT(*) FROM clients) AS total_clients,
        (SELECT COUNT(*) FROM pays) AS total_voyages,
        (SELECT COALESCE(SUM(prix_total), 0) FROM reservation_prix_total) AS total_revenues
    `);

    // Formatage des résultats
    const formattedStats = {
      totalReservations: Number(stats.total_reservations),
      totalClients: Number(stats.total_clients),
      totalDestinations: Number(stats.total_voyages), // On utilise maintenant 'voyages' au lieu de 'destinations'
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

router.get("/client/reservations", async (ctx) => {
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
      rp.prix_total,
      v.titre AS hotel,
      p.nom AS destination,
      v.image_url AS image_url
    FROM reservations r
    JOIN voyages v ON r.voyage_id = v.voyage_id
    JOIN pays p ON v.pays_id = p.pays_id
    JOIN reservation_prix_total rp ON r.reservation_id = rp.reservation_id
    WHERE r.client_id = $1 
    `, [clientId]); 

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
        rp.prix_total AS prix
      FROM reservations r
      JOIN clients c ON r.client_id = c.client_id
      JOIN voyages v ON r.voyage_id = v.voyage_id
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

router.get('/admin/destinations', adminMiddleware, async (ctx) => {
  try {
    const pays = await db.queryEntries(`
      SELECT 
        pays_id AS id,
        nom
      FROM pays
      ORDER BY nom ASC
    `);

    const formattedPays=pays.map(p =>({
      id: p.id,
      nom: p.nom
    }));


    ctx.response.status = 200;
    ctx.response.body = formattedPays;
  } catch (error) {
    console.error("Erreur lors de la récupération des pays :", error);
    ctx.response.status = 500;
    ctx.response.body = { error: "Erreur lors de la récupération des destinations" };
  }
});

router.get('/admin/reservations', adminMiddleware, async (ctx) => {
  try {
    const reservations = await db.queryEntries(`
      SELECT 
        reservation_id AS id,
        client_id,
        voyage_id,
        date_depart,
        date_retour,
        nb_adultes,
        nb_enfants
      FROM reservations
      ORDER BY date_depart DESC
    `);

    const formattedReservations = reservations.map(r => ({
      id: r.id,
      client_id: r.client_id,
      voyage_id: r.voyage_id,
      date_depart: r.date_depart,
      date_retour: r.date_retour,
      nb_adultes: r.nb_adultes,
      nb_enfants: r.nb_enfants
    }));

    ctx.response.status = 200;
    ctx.response.body = formattedReservations;
  } catch (error) {
    console.error("Erreur lors de la récupération des réservations :", error);
    ctx.response.status = 500;
    ctx.response.body = { error: "Erreur lors de la récupération des réservations" };
  }
});

router.get('/admin/voyages', adminMiddleware, async (ctx) => {
  try {
    const voyages = await db.queryEntries(`
      SELECT 
        voyage_id AS id,
        titre,
        description,
        image_url,
        pays_id,
        statut
      FROM voyages
      ORDER BY titre ASC
    `);

    const formattedVoyages = voyages.map(v => ({
      id: v.id,
      titre: v.titre,
      description: v.description,
      image_url: v.image_url,
      pays_id: v.pays_id,
      statut: v.statut
    }));

    ctx.response.status = 200;
    ctx.response.body = formattedVoyages;
  } catch (error) {
    console.error("Erreur lors de la récupération des voyages :", error);
    ctx.response.status = 500;
    ctx.response.body = { error: "Erreur lors de la récupération des voyages" };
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