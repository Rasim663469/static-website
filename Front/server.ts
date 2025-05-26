import { Application, send } from "https://deno.land/x/oak@v12.6.1/mod.ts";
import { Pool } from "https://deno.land/x/postgres@v0.17.0/mod.ts";

const pool = new Pool({
  hostname: "localhost",  
  port: 5432,
  user: "mirages_voyages",
  password: "rasim",
  database: "mirage_database",
  max: 20, 
}, 3, true); 

const app = new Application();
const ROOT = `${Deno.cwd()}/`; 

app.use(async (ctx, next) => {
  const url = ctx.request.url.pathname;
  if (url.startsWith('/Images') || url.endsWith('.css') || url.endsWith('.js')) {
    await send(ctx, url, { root: ROOT });
  } else {
    await next();
  }
});

const connections: WebSocket[] = [];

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

      ws.onclose = () => {
        const index = connections.indexOf(ws);
        if (index !== -1) connections.splice(index, 1);
        console.log(`- WebSocket disconnected (${connections.length})`);
      };

      ws.onerror = (error) => {
        const index = connections.indexOf(ws);
        if (index !== -1) connections.splice(index, 1);
        console.log(`- WebSocket error`, error);
      };

     ws.onmessage = async (event) => {
      const message = event.data;
      console.log(`Message reçu : ${message}`);
        
      let parsed;
      try {
        parsed = JSON.parse(message);
      } catch (e) {
        console.error("Message JSON invalide :", message);
        return;
      }
    
      const { client_id, est_client, contenu } = parsed;
      console.log(`Message de client_id=${client_id}, est_client=${est_client}, contenu=${contenu}`);
    
      if (typeof contenu === "string" && typeof est_client === "boolean") {
        try {
          const client = await pool.connect();
          try {
            await client.queryObject`
              INSERT INTO messages_chat (client_id, est_client, contenu)
              VALUES (${client_id}, ${est_client}, ${contenu});
            `;
            console.log("Message enregistré en base");
          } finally {
            client.release();
          }
        } catch (dbErr) {
          console.error("Erreur base de données :", dbErr);
        }
      }
    
      
      cleanConnections();
      connections.forEach((client) => {
        if (client !== ws && client.readyState === WebSocket.OPEN) {
          client.send(message);
        }
      });
    };
    
    } catch (error) {
      console.error("WebSocket upgrade failed:", error);
      await next();
    }
  } else {
    await next();
  }
});


app.use(async (ctx) => {
  try {
    await ctx.send({ root: ROOT, index: "index.html" });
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
console.log(`- Chat WebSocket available at ws${options.secure ? 's' : ''}://localhost:${port}/ws`);

await app.listen(options);
