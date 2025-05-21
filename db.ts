// Version alternative de db.ts pour une meilleure gestion des erreurs
import { DB } from "https://deno.land/x/sqlite/mod.ts";

// Chemin de la base de données
const DB_PATH = "./database/mirage_voyages.db";

// Création ou ouverture de la base de données
const db = new DB(DB_PATH);

// Export des fonctions essentielles avec gestion d'erreurs améliorée
export default {
  queryEntries: (sql: string, params: any[] = []) => {
    try {
      console.log(`Exécution de la requête: ${sql}`);
      console.log(`Avec les paramètres:`, params);
      return db.queryEntries(sql, params);
    } catch (error) {
      console.error(`Erreur dans queryEntries: ${error.message}`);
      console.error(`SQL: ${sql}`);
      console.error(`Paramètres:`, params);
      throw error;
    }
  },
  
  queryEntry: (sql: string, params: any[] = []) => {
    try {
      console.log(`Exécution de la requête: ${sql}`);
      console.log(`Avec les paramètres:`, params);
      const result = db.queryEntries(sql, params);
      console.log(`Résultats obtenus: ${result.length}`);
      return result.length > 0 ? result[0] : null;
    } catch (error) {
      console.error(`Erreur dans queryEntry: ${error.message}`);
      console.error(`SQL: ${sql}`);
      console.error(`Paramètres:`, params);
      throw error;
    }
  },
  
  // Ajout de la fonction queryValue pour récupérer une valeur unique
  queryValue: async (sql: string, params: any[] = []) => {
    try {
      console.log(`Exécution de la requête pour une valeur unique: ${sql}`);
      console.log(`Avec les paramètres:`, params);
      const result = db.queryEntries(sql, params);
      console.log(`Résultats obtenus: ${result.length}`);
      
      if (result.length === 0) {
        return null;
      }
      
      // Récupérer la première entrée
      const firstEntry = result[0];
      
      // Récupérer la première valeur de la première entrée
      if (firstEntry) {
        const firstKey = Object.keys(firstEntry)[0];
        return firstEntry[firstKey];
      }
      
      return null;
    } catch (error) {
      console.error(`Erreur dans queryValue: ${error.message}`);
      console.error(`SQL: ${sql}`);
      console.error(`Paramètres:`, params);
      throw error;
    }
  },
  
  execute: (sql: string, params: any[] = []) => {
    try {
      console.log(`Exécution de la commande: ${sql}`);
      console.log(`Avec les paramètres:`, params);
      return db.execute(sql, params);
    } catch (error) {
      console.error(`Erreur spécifique lors de l'exécution: ${error.message}`);
      console.error(`SQL: ${sql}`);
      console.error(`Paramètres:`, params);
      throw error;
    }
  },
  
  insertAndGetId: (sql: string, params: any[] = []) => {
    try {
      console.log(`Insertion avec: ${sql}`);
      console.log(`Paramètres:`, params);
      db.execute(sql, params);
      const result = db.queryEntries("SELECT last_insert_rowid() as id");
      console.log(`ID généré: ${result[0]?.id}`);
      return result[0]?.id;
    } catch (error) {
      console.error(`Erreur lors de l'insertion: ${error.message}`);
      console.error(`SQL: ${sql}`);
      console.error(`Paramètres:`, params);
      throw error;
    }
  },
  
  close: () => {
    db.close();
    console.log("Connexion à la base de données fermée");
  }
};