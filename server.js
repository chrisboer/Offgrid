// Local Offgridnow concept server. No production mail, no remote deploy.
import http from "node:http";
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, "public");
const DATA_DIR = path.join(__dirname, "data");
const BOOKINGS_FILE = path.join(DATA_DIR, "bookings.json");
const MAIL_LOG_FILE = path.join(DATA_DIR, "mail-log.json");
const PORT = Number(process.env.PORT || 4177);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".mp4": "video/mp4"
};

function hoursForWeekday(weekday) {
  if (weekday >= 1 && weekday <= 4) return { open: 16, close: 20 };
  if (weekday === 5 || weekday === 6) return { open: 9, close: 17 };
  return null;
}

function isValidTime(time, date) {
  if (!/^\d{2}:\d{2}$/.test(time)) return false;
  const [h, m] = time.split(":").map(Number);
  if (m !== 0 && m !== 30) return false;
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const d = new Date(date + "T00:00:00");
  if (Number.isNaN(d.getTime())) return false;
  const hours = hoursForWeekday(d.getDay());
  if (!hours) return false;
  return h >= hours.open && h < hours.close;
}

function isValidDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const d = new Date(date + "T00:00:00");
  if (Number.isNaN(d.getTime())) return false;
  const day = d.getDay();
  if (day === 0 || day < 1 || day > 6) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return d >= today;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function serverClock() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Amsterdam",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(new Date());
  const value = (type) => parts.find((part) => part.type === type)?.value || "";
  return {
    date: `${value("year")}-${value("month")}-${value("day")}`,
    time: `${value("hour")}:${value("minute")}`,
    timeZone: "Europe/Amsterdam"
  };
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store"
  });
  res.end(body);
}

function loadBookings() {
  if (!existsSync(BOOKINGS_FILE)) return [];
  try {
    return JSON.parse(readFileSync(BOOKINGS_FILE, "utf8"));
  } catch {
    return [];
  }
}

function saveBookings(bookings) {
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(BOOKINGS_FILE, JSON.stringify(bookings, null, 2), "utf8");
}

function loadMailLog() {
  if (!existsSync(MAIL_LOG_FILE)) return [];
  try {
    return JSON.parse(readFileSync(MAIL_LOG_FILE, "utf8"));
  } catch {
    return [];
  }
}

function logCustomerConfirmation(booking) {
  const to = String(booking.email || "").trim();
  if (!to) return;
  const entry = {
    loggedAt: new Date().toISOString(),
    to,
    subject: "Offgridnow - uw offerteaanvraag",
    body: [
      `Beste ${booking.name || ""},`,
      "",
      "Bedankt voor uw aanvraag. We hebben deze gegevens ontvangen:",
      "",
      `Vakgebied: ${booking.service || ""}`,
      `Boot / camper: ${[booking.boatName, booking.boatLength].filter(Boolean).join(" ") || "-"}`,
      `Motor: ${booking.engine || "-"}`,
      `Datum: ${booking.date || ""}`,
      `Tijd: ${booking.time || ""}`,
      `Notitie: ${booking.note || "-"}`,
      "",
      "We bevestigen uw aanvraag binnen één werkdag per e-mail. U kunt deze mail beantwoorden als u iets wilt wijzigen.",
      "",
      "Offgridnow",
      "https://offgridnow.nl"
    ].join("\n"),
    localOnly: true,
    sent: false
  };
  const log = loadMailLog();
  log.push(entry);
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(MAIL_LOG_FILE, JSON.stringify(log, null, 2), "utf8");
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function safePublicPath(urlPath) {
  const decoded = decodeURIComponent(urlPath.split("?")[0]);
  let relative = decoded === "/" ? "/index.html" : decoded;
  if (relative.endsWith("/")) relative += "index.html";
  const resolved = path.normalize(path.join(PUBLIC_DIR, relative));
  if (!resolved.startsWith(PUBLIC_DIR)) return null;
  return resolved;
}

function serveStatic(req, res, pathname) {
  const filePath = safePublicPath(pathname);
  if (!filePath || !existsSync(filePath) || !statSync(filePath).isFile()) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Pagina niet gevonden");
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const pathname = url.pathname;

    if ((pathname === "/api/now" || pathname === "/api/now.php") && req.method === "GET") {
      sendJson(res, 200, serverClock());
      return;
    }

    if ((pathname === "/api/availability" || pathname === "/api/availability.php") && req.method === "GET") {
      const date = url.searchParams.get("date") || "";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        sendJson(res, 400, { error: "invalid_date" });
        return;
      }
      const taken = loadBookings()
        .filter((item) => item.date === date)
        .map((item) => item.time);
      sendJson(res, 200, { date, taken });
      return;
    }

    if ((pathname === "/api/bookings" || pathname === "/api/bookings.php") && req.method === "POST") {
      let payload;
      try {
        payload = await readJsonBody(req);
      } catch {
        sendJson(res, 400, { error: "invalid_json" });
        return;
      }

      const name = (payload.name || "").toString().trim();
      const email = (payload.email || "").toString().trim();
      const date = (payload.date || "").toString();
      const time = (payload.time || "").toString();

      if (!name || !isValidEmail(email) || !isValidDate(date) || !isValidTime(time, date)) {
        sendJson(res, 400, { error: "invalid_payload" });
        return;
      }

      const bookings = loadBookings();
      if (bookings.some((item) => item.date === date && item.time === time)) {
        sendJson(res, 409, { error: "slot_taken" });
        return;
      }

      const record = {
        id: `local-${Date.now()}`,
        createdAt: new Date().toISOString(),
        lang: payload.lang || "nl",
        service: payload.service || "",
        boatName: payload.boatName || "",
        boatLength: payload.boatLength || "",
        engine: payload.engine || "",
        note: payload.note || "",
        name,
        phone: payload.phone || "",
        email,
        date,
        time,
        localOnly: true
      };
      bookings.push(record);
      saveBookings(bookings);
      logCustomerConfirmation(record);
      sendJson(res, 201, { ok: true, id: record.id, localOnly: true, mail: "logged" });
      return;
    }

    if (req.method === "GET" || req.method === "HEAD") {
      serveStatic(req, res, pathname);
      return;
    }

    res.writeHead(405).end("Method not allowed");
  } catch (err) {
    console.error(err);
    res.writeHead(500).end("Server error");
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Offgridnow lokaal concept: http://127.0.0.1:${PORT}/`);
});
