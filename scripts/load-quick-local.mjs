import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import WebSocket from "ws";

const target = new URL(process.env.HC_LOAD_URL ?? "http://127.0.0.1:8790");
assert(
  ["127.0.0.1", "localhost"].includes(target.hostname),
  "Chỉ đo tải trên loopback.",
);
const origin = target.origin;
const users = 100;
const sockets = new Set();
let total = 0;
const coord = (n) => "abcdefgh"[n % 8] + (Math.floor(n / 8) + 1);
async function post(path, data, user) {
  const r = await fetch(origin + path, {
    method: "POST",
    headers: {
      origin: origin,
      "cf-connecting-ip": user.ip,
      "content-type": "application/json",
      ...(user.cookie ? { cookie: user.cookie } : {}),
    },
    body: JSON.stringify(data),
  });
  const result = await r.json().catch(() => null);
  assert(r.ok && result, `${path}: ${r.status} ${result?.error ?? ""}`);
  if (!user.cookie) user.cookie = r.headers.get("set-cookie").split(";")[0];
  return result;
}
async function guest() {
  const n = total++;
  const user = { ip: `198.18.${Math.floor(n / 254)}.${1 + (n % 254)}` };
  await post("/api/guest", {}, user);
  return user;
}
async function connect(user, minutes) {
  const start = performance.now();
  const entry = await post("/api/quick-match", { minutes }, user);
  const socket = new WebSocket(
    origin.replace("http", "ws") + "/ws/rooms/" + entry.lobby.id,
    { headers: { origin, cookie: user.cookie } },
  );
  sockets.add(socket);
  const client = { socket, id: entry.lobby.id, snap: null, error: null, start };
  socket.on("message", (raw) => {
    const data = JSON.parse(raw);
    if (data.type === "rejected") client.error = data.error;
    if (data.type === "snapshot") {
      client.snap = data;
      if (data.game) client.paired ??= performance.now();
    } else if (data.snapshot) client.snap = data.snapshot;
  });
  socket.on("error", (error) => (client.error = error));
  socket.on("close", () => (client.error ||= new Error("Socket closed")));
  return client;
}
async function until(c, condition) {
  const start = performance.now();
  while (!c.snap || !condition(c.snap)) {
    if (c.error) throw new Error(String(c.error));
    assert(
      performance.now() - start < 15000,
      "snapshot timeout " +
        JSON.stringify({
          game: c.snap?.game?.revision,
          id: c.id,
          side: c.snap?.side,
        }),
    );
    await sleep(8);
  }
  return c.snap;
}
async function move(client, revision, actor) {
  await until(client, (s) => s.game?.revision === revision && s.side === actor);
  const { game } = client.snap;
  const body = game.pendingPromotion
    ? { type: "promote", choice: "Q" }
    : (() => {
        const move =
          game.moves.find(({ from, to }) => from % 8 === 1 && to % 8 === 2) ||
          game.moves[0];
        assert(move);
        return { type: "move", from: coord(move.from), to: coord(move.to) };
      })();
  const t = performance.now();
  client.socket.send(
    JSON.stringify({
      v: 1,
      type: "game",
      gameId: game.gameId,
      id: randomUUID(),
      expectedRev: revision,
      body,
    }),
  );
  await until(client, (s) => s.game?.revision > revision);
  return performance.now() - t;
}
function percent(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  return Number(sorted[Math.ceil(p * values.length) - 1].toFixed(1));
}
function close(client) {
  client.socket.close();
  sockets.delete(client.socket);
}
try {
  const people = await Promise.all(Array.from({ length: users }, guest));
  const clients = await Promise.all(people.map((user) => connect(user, 5)));
  const paired = await Promise.all(clients.map((c) => until(c, (s) => s.game)));
  assert(paired.every((s) => !s.lobby.bot));
  assert.equal(new Set(clients.map((c) => c.id)).size, users / 2);
  const pairTimes = clients.map((c) => c.paired - c.start);
  const whites = clients.filter((c) => c.snap.side === "w");
  const moveTimes = await Promise.all(whites.map((c) => move(c, 0, "w")));
  console.log(
    JSON.stringify({
      scenario: "100 people",
      rooms: 50,
      connections: 100,
      p95PairMs: percent(pairTimes, 0.95),
      p95MoveMs: percent(moveTimes, 0.95),
      p99MoveMs: percent(moveTimes, 0.99),
    }),
  );
  for (const client of clients) close(client);
  // Start one unmatched player per duration at a time and retain every socket.
  const botPeople = await Promise.all(Array.from({ length: users }, guest));
  const bots = [];
  const firstMoves = [];
  const waitTimes = [];
  const plays = [];
  for (let i = 0; i < botPeople.length; i += 2) {
    const batch = await Promise.all(
      botPeople.slice(i, i + 2).map((user, j) => connect(user, [5, 10][j])),
    );
    await Promise.all(
      batch.map(async (c) => {
        const result = await until(c, (s) => s.game);
        assert(result.lobby.bot);
        waitTimes.push(performance.now() - c.start);
        plays.push(
          (async () => {
            if (result.side === "b")
              await until(c, (s) => s.game.revision >= 1);
            const before = c.snap.game.revision;
            firstMoves.push(await move(c, before, result.side));
            await until(
              c,
              (s) =>
                s.game.revision >= before + 2 &&
                s.game.sideToMove === result.side,
            );
            bots.push(c);
          })().catch((error) => {
            console.error(error);
            process.exitCode = 1;
          }),
        );
      }),
    );
    if ((i + 2) % 20 === 0) console.log("bot rooms started:", i + 2);
  }
  await Promise.all(plays);
  assert.equal(bots.length, users);
  assert.equal(sockets.size, users);
  // Send one move per active room together and wait for each bot's reply.
  const botTurnTimes = await Promise.all(
    bots.map(async (c) => {
      const before = c.snap.game.revision;
      const start = performance.now();
      await move(c, before, c.snap.side);
      await until(
        c,
        (s) => s.game.revision >= before + 2 && s.game.sideToMove === s.side,
      );
      return performance.now() - start;
    }),
  );
  console.log(
    JSON.stringify({
      scenario: "100 people vs bots",
      rooms: 100,
      connections: 100,
      p95FallbackMs: percent(waitTimes, 0.95),
      p95MoveAckMs: percent(firstMoves, 0.95),
      p95BotReplyBurstMs: percent(botTurnTimes, 0.95),
      p99BotReplyBurstMs: percent(botTurnTimes, 0.99),
    }),
  );
} finally {
  for (const socket of sockets) socket.terminate();
}
