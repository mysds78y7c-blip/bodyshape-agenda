const http = require("http");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const dataDir = path.join(root, "data");
const dbPath = path.join(dataDir, "db.json");
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || "127.0.0.1";

const initialData = {
  clients: [
    {
      id: "client-ana",
      name: "Ana Beatriz",
      phone: "(85) 99999-1111",
      service: "BodyShape + Infraspa",
      sessions: 5,
      notes: "Cliente do pacote inicial",
      createdAt: new Date().toISOString(),
    },
    {
      id: "client-marina",
      name: "Marina Costa",
      phone: "(85) 99999-2222",
      service: "BodyShape",
      sessions: 2,
      notes: "",
      createdAt: new Date().toISOString(),
    },
    {
      id: "client-camila",
      name: "Camila Rocha",
      phone: "(85) 99999-3333",
      service: "Infraspa",
      sessions: 8,
      notes: "",
      createdAt: new Date().toISOString(),
    },
  ],
  appointments: [
    {
      id: "appt-1",
      clientId: "client-marina",
      clientName: "Marina Costa",
      service: "Sessao BodyShape",
      date: "Qua, 29 abr",
      time: "00:00",
      status: "confirmed",
      createdAt: new Date().toISOString(),
    },
    {
      id: "appt-2",
      clientId: "client-ana",
      clientName: "Ana Beatriz",
      service: "Sessao Infraspa",
      date: "Qua, 29 abr",
      time: "08:40",
      status: "confirmed",
      createdAt: new Date().toISOString(),
    },
  ],
};

function ensureDatabase() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir);
  }

  if (!fs.existsSync(dbPath)) {
    fs.writeFileSync(dbPath, JSON.stringify(initialData, null, 2));
  }
}

function readDatabase() {
  ensureDatabase();
  return JSON.parse(fs.readFileSync(dbPath, "utf8"));
}

function writeDatabase(data) {
  fs.writeFileSync(dbPath, JSON.stringify(data, null, 2));
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";

    request.on("data", (chunk) => {
      body += chunk;
    });

    request.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (error) {
        reject(error);
      }
    });
  });
}

function sendJson(response, status, payload) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(payload));
}

function serveFile(response, pathname) {
  const safePath = pathname === "/" ? "/index.html" : pathname;
  const filePath = path.normalize(path.join(root, safePath));

  if (!filePath.startsWith(root)) {
    response.writeHead(403);
    response.end("Acesso negado");
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      response.writeHead(404);
      response.end("Arquivo nao encontrado");
      return;
    }

    const extension = path.extname(filePath);
    const types = {
      ".html": "text/html; charset=utf-8",
      ".css": "text/css; charset=utf-8",
      ".js": "text/javascript; charset=utf-8",
      ".json": "application/json; charset=utf-8",
    };

    response.writeHead(200, { "Content-Type": types[extension] || "application/octet-stream" });
    response.end(content);
  });
}

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

async function handleApi(request, response, url) {
  const data = readDatabase();

  if (request.method === "GET" && url.pathname === "/api/state") {
    sendJson(response, 200, data);
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/clients") {
    const body = await readBody(request);
    const name = String(body.name || "").trim();
    const phone = String(body.phone || "").trim();

    if (!name || !phone) {
      sendJson(response, 400, { error: "Nome e WhatsApp sao obrigatorios." });
      return;
    }

    const client = {
      id: createId("client"),
      name,
      phone,
      service: String(body.service || "BodyShape"),
      sessions: Number(body.sessions || 0),
      notes: String(body.notes || ""),
      createdAt: new Date().toISOString(),
    };

    data.clients.unshift(client);
    writeDatabase(data);
    sendJson(response, 201, client);
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/appointments") {
    const body = await readBody(request);
    const client = data.clients.find((item) => item.id === body.clientId);

    if (!client) {
      sendJson(response, 400, { error: "Cliente nao encontrado." });
      return;
    }

    const appointment = {
      id: createId("appt"),
      clientId: client.id,
      clientName: client.name,
      service: String(body.service || "Sessao BodyShape"),
      date: String(body.date || ""),
      time: String(body.time || ""),
      status: "confirmed",
      createdAt: new Date().toISOString(),
    };

    const conflict = data.appointments.some((item) => {
      return item.status !== "cancelled" && item.date === appointment.date && item.time === appointment.time;
    });

    if (conflict) {
      sendJson(response, 409, { error: "Esse horario ja esta ocupado." });
      return;
    }

    data.appointments.unshift(appointment);
    writeDatabase(data);
    sendJson(response, 201, appointment);
    return;
  }

  const cancelMatch = url.pathname.match(/^\/api\/appointments\/([^/]+)\/cancel$/);
  if (request.method === "PATCH" && cancelMatch) {
    const appointment = data.appointments.find((item) => item.id === cancelMatch[1]);

    if (!appointment) {
      sendJson(response, 404, { error: "Agendamento nao encontrado." });
      return;
    }

    appointment.status = "cancelled";
    appointment.cancelledAt = new Date().toISOString();
    writeDatabase(data);
    sendJson(response, 200, appointment);
    return;
  }

  sendJson(response, 404, { error: "Rota nao encontrada." });
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);

  try {
    if (url.pathname.startsWith("/api/")) {
      await handleApi(request, response, url);
      return;
    }

    serveFile(response, url.pathname);
  } catch (error) {
    sendJson(response, 500, { error: "Erro interno do sistema." });
  }
});

ensureDatabase();
server.listen(port, host, () => {
  console.log(`BodyShape Agenda rodando em http://${host}:${port}`);
});
