import { getStore } from "@netlify/blobs";

const DEFAULT_GAME = "circumference";
const MAX_RECORDS = 50;
const TEACHER_PIN = "6666";

const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store, no-cache, must-revalidate"
};

function sanitizeGameId(raw) {
  const cleaned = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 40);
  return cleaned || DEFAULT_GAME;
}

function getStoreNameForGame(gameId) {
  // Keep original store name for Circumference Quest so existing student records stay intact
  if (gameId === "circumference" || gameId === "6b_ch13") {
    return "circumference-quest-records";
  }
  return `game-records-${gameId}`;
}

function makeSafeKey(rawId) {
  const cleaned = String(rawId || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
  const encoded = Buffer.from(cleaned, "utf8").toString("base64url");
  return `player:${encoded}`;
}

function sortRecords(list) {
  return list.sort((a, b) => {
    if ((b.bestPoints || 0) !== (a.bestPoints || 0)) {
      return (b.bestPoints || 0) - (a.bestPoints || 0);
    }
    if ((b.bestLevelIdx || 0) !== (a.bestLevelIdx || 0)) {
      return (b.bestLevelIdx || 0) - (a.bestLevelIdx || 0);
    }
    return (b.updatedAt || 0) - (a.updatedAt || 0);
  });
}

export default async (req, context) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: JSON_HEADERS });
  }

  const url = new URL(req.url);
  let parsedBody = null;

  if (req.method === "POST") {
    const rawBodyText = await req.text();
    if (!rawBodyText) {
      return new Response(
        JSON.stringify({ ok: false, error: "Empty request body." }),
        { status: 400, headers: JSON_HEADERS }
      );
    }
    try {
      parsedBody = JSON.parse(rawBodyText);
    } catch {
      return new Response(
        JSON.stringify({ ok: false, error: "Invalid JSON payload." }),
        { status: 400, headers: JSON_HEADERS }
      );
    }
  }

  const gameId = sanitizeGameId(
    url.searchParams.get("game") || (parsedBody && parsedBody.game) || DEFAULT_GAME
  );
  const storeName = getStoreNameForGame(gameId);

  let store;
  try {
    // Always instantiate getStore inside the handler with strong consistency
    store = getStore({ name: storeName, consistency: "strong" });
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        game: gameId,
        error: "Netlify Blobs store unavailable in this environment.",
        details: err?.message || String(err)
      }),
      { status: 500, headers: JSON_HEADERS }
    );
  }

  try {
    // ================= GET: Read all student records for this game =================
    if (req.method === "GET") {
      const { blobs } = await store.list({ prefix: "player:" });
      const fetched = await Promise.all(
        blobs.map(async (b) => {
          try {
            return await store.get(b.key, { type: "json" });
          } catch {
            return null;
          }
        })
      );
      const records = sortRecords(fetched.filter((r) => r && r.id));
      return new Response(
        JSON.stringify({
          ok: true,
          game: gameId,
          store: storeName,
          storage: "netlify-blobs",
          count: records.length,
          max: MAX_RECORDS,
          records
        }),
        { status: 200, headers: JSON_HEADERS }
      );
    }

    // ================= POST: Save / update a student record for this game =================
    if (req.method === "POST") {
      const data = parsedBody;
      const className = String(data.className || "").trim();
      const classNo = String(data.classNo || "").trim();
      const name = String(data.name || "").trim();

      if (!className || !classNo || !name) {
        return new Response(
          JSON.stringify({ ok: false, error: "Class, class number, and name are required." }),
          { status: 400, headers: JSON_HEADERS }
        );
      }

      const normalizedId = `${className.toUpperCase()}_${classNo}_${name.toLowerCase()}`;
      const blobKey = makeSafeKey(normalizedId);

      const existing = await store.get(blobKey, { type: "json" });

      if (!existing) {
        const { blobs } = await store.list({ prefix: "player:" });
        if (blobs.length >= MAX_RECORDS) {
          return new Response(
            JSON.stringify({
              ok: false,
              game: gameId,
              error: `Classroom storage limit reached (${MAX_RECORDS} students max for this game). Ask your teacher to clear old records in Teacher Admin.`
            }),
            { status: 403, headers: JSON_HEADERS }
          );
        }
      }

      const incomingPoints = Number(data.points) || 0;
      const incomingBest = Number(data.bestPoints) || 0;
      const existingBest = Number(existing?.bestPoints) || 0;

      const incomingLevel = Number(data.levelIdx) || 0;
      const incomingBestLevel = Number(data.bestLevelIdx) || 0;
      const existingBestLevel = Number(existing?.bestLevelIdx) || 0;

      const usedSet = new Set([
        ...(Array.isArray(existing?.usedIds) ? existing.usedIds : []),
        ...(Array.isArray(data.usedIds) ? data.usedIds : [])
      ]);

      const merged = {
        id: normalizedId,
        game: gameId,
        className: className.toUpperCase(),
        classNo,
        name,
        avatar: data.avatar || existing?.avatar || "knight",
        points: incomingPoints,
        bestPoints: Math.max(existingBest, incomingBest, incomingPoints),
        levelIdx: incomingLevel,
        bestLevelIdx: Math.max(existingBestLevel, incomingBestLevel, incomingLevel),
        levelLabel: data.levelLabel || existing?.levelLabel || "",
        correctInLevel: Number(data.correctInLevel) || 0,
        lives: typeof data.lives === "number" ? data.lives : (existing?.lives ?? 3),
        solvedCount: Math.max(Number(existing?.solvedCount) || 0, Number(data.solvedCount) || 0),
        completed: Boolean(existing?.completed || data.completed),
        remediationFamily: data.remediationFamily || null,
        usedIds: Array.from(usedSet).slice(0, 300),
        extra: data.extra !== undefined ? data.extra : (existing?.extra ?? null),
        updatedAt: Date.now()
      };

      await store.setJSON(blobKey, merged);

      return new Response(
        JSON.stringify({
          ok: true,
          game: gameId,
          store: storeName,
          storage: "netlify-blobs",
          record: merged
        }),
        { status: 200, headers: JSON_HEADERS }
      );
    }

    // ================= DELETE: Clear records for this game (Teacher PIN required) =================
    if (req.method === "DELETE") {
      const pin = req.headers.get("x-teacher-pin") || url.searchParams.get("pin") || "";
      if (pin !== TEACHER_PIN) {
        return new Response(
          JSON.stringify({ ok: false, error: "Invalid Teacher PIN." }),
          { status: 401, headers: JSON_HEADERS }
        );
      }

      const targetId = url.searchParams.get("id");
      if (targetId) {
        const blobKey = makeSafeKey(targetId);
        await store.delete(blobKey);
        return new Response(
          JSON.stringify({ ok: true, game: gameId, deletedId: targetId }),
          { status: 200, headers: JSON_HEADERS }
        );
      }

      const { blobs } = await store.list({ prefix: "player:" });
      await Promise.all(blobs.map((b) => store.delete(b.key)));

      return new Response(
        JSON.stringify({ ok: true, game: gameId, cleared: true, deletedCount: blobs.length }),
        { status: 200, headers: JSON_HEADERS }
      );
    }

    return new Response(
      JSON.stringify({ ok: false, error: "Method not allowed." }),
      { status: 405, headers: JSON_HEADERS }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        game: gameId,
        error: "Server error while accessing Netlify Blobs.",
        details: err?.message || String(err)
      }),
      { status: 500, headers: JSON_HEADERS }
    );
  }
};
