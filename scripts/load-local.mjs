import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import WebSocket from "ws";

const origin = new URL(process.env.HC_LOAD_URL ?? "http://127.0.0.1:8790");
assert(
  ["127.0.0.1", "localhost"].includes(origin.hostname),
  "Chỉ đo tải trên loopback.",
);
const roomCount = Number(process.env.HC_LOAD_ROOMS ?? 20);
const seconds = Number(process.env.HC_LOAD_SECONDS ?? 600);
const sample = [];
let reconnects = 0;
let duplicates = 0;
let concluded = 0;
const pending = new Set();

async function post(path, data, cookie) {
  const response = await fetch(new URL(path, origin), {
    method: "POST",
    headers: {
      origin: origin.origin,
      "content-type": "application/json",
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(data),
  });
  const result = await response.json();
  assert(response.ok, result.error);
  return { result, cookie: response.headers.get("set-cookie")?.split(";")[0] };
}

async function guest() {
  return (await post("/api/guest", {})).cookie;
}

class Client {
  constructor(roomId, cookie) {
    this.roomId = roomId;
    this.cookie = cookie;
    this.listeners = new Set();
  }

  async connect() {
    this.latest = null;
    const url = new URL(`/ws/rooms/${this.roomId}`, origin);
    url.protocol = "ws:";
    this.socket = new WebSocket(url, {
      headers: { origin: origin.origin, cookie: this.cookie },
    });
    pending.add(this.socket);
    this.socket.on("close", () => pending.delete(this.socket));
    this.socket.on("error", () => {});
    this.socket.on("message", (raw) => {
      const message = JSON.parse(String(raw));
      const snapshot = message.type === "snapshot" ? message : message.snapshot;
      if (snapshot) this.latest = snapshot;
      for (const listener of this.listeners) listener(message);
    });
    await this.until((message) => message.type === "snapshot");
  }

  until(predicate, context = "snapshot") {
    return new Promise((resolve, reject) => {
      const listener = (message) => {
        if (message.type === "rejected") {
          clearTimeout(timer);
          this.listeners.delete(listener);
          reject(
            new Error(`Từ chối lệnh local (${context}): ${message.error}`),
          );
          return;
        }
        if (!predicate(message)) return;
        clearTimeout(timer);
        this.listeners.delete(listener);
        resolve(message);
      };
      const timer = setTimeout(() => {
        this.listeners.delete(listener);
        reject(new Error(`Quá hạn phản hồi local (${context}).`));
      }, 6000);
      this.listeners.add(listener);
    });
  }

  send(message) {
    this.socket.send(JSON.stringify({ v: 1, ...message }));
  }

  command(body) {
    const game = this.latest.game;
    const command = {
      type: "game",
      id: randomUUID(),
      gameId: game.gameId,
      expectedRev: game.revision,
      body,
    };
    const reply = this.until(
      (message) => message.type === "ack" && message.id === command.id,
      body.type,
    );
    this.send(command);
    return { command, reply };
  }
}

function coordinate(square) {
  return "abcdefgh"[square % 8] + (Math.floor(square / 8) + 1);
}

async function playRoom(endAt, index) {
  const first = await guest();
  const second = await guest();
  const { result: created } = await post(
    "/api/rooms",
    { minutes: 10, mode: "friendly", requestId: randomUUID() },
    first,
  );
  await post("/api/rooms/join", { code: created.lobby.code }, second);
  const a = new Client(created.lobby.id, first);
  const b = new Client(created.lobby.id, second);
  await Promise.all([a.connect(), b.connect()]);
  const oneReady = a.until(
    (message) => message.type === "snapshot" && message.lobby.ownerReady,
  );
  a.send({ type: "ready", ready: true, revision: a.latest.lobby.revision });
  await oneReady;
  const bothReady = [a, b].map((client) =>
    client.until((message) => message.type === "snapshot" && message.game),
  );
  b.send({ type: "ready", ready: true, revision: a.latest.lobby.revision });
  await Promise.all(bothReady);
  for (let step = 0; Date.now() < endAt; step++) {
    const game = a.latest.game;
    if (game.result) {
      concluded++;
      const previous = game.gameId;
      const firstReady = b.until(
        (message) =>
          message.type === "snapshot" && message.game?.rematch.length === 1,
        "rematch consent",
      );
      await a.command({ type: "rematch" }).reply;
      await firstReady;
      const newGame = a.until(
        (message) =>
          message.type === "snapshot" && message.game?.gameId !== previous,
        "rematch new game",
      );
      await b.command({ type: "rematch" }).reply;
      await newGame;
      continue;
    }
    const actor = a.latest.side === game.sideToMove ? a : b;
    const other = actor === a ? b : a;
    const visible = other.until(
      (message) =>
        message.type === "snapshot" &&
        message.game?.revision === game.revision + 1,
      "opponent board",
    );
    const move = game.moves[(index + step) % game.moves.length];
    const body = game.pendingPromotion
      ? { type: "promote", choice: "Q" }
      : { type: "move", from: coordinate(move.from), to: coordinate(move.to) };
    const beginning = performance.now();
    const { command, reply } = actor.command(body);
    const ack = await reply;
    sample.push(performance.now() - beginning);
    const observed = await visible;
    assert.deepEqual(ack.snapshot.game, observed.game);
    assert(!JSON.stringify(observed).includes('"actual"'));
    if (step % 12 === 0) {
      const repeated = actor.until(
        (message) => message.type === "ack" && message.id === command.id,
        body.type,
      );
      actor.send(command);
      assert.equal(
        (await repeated).snapshot.game.revision,
        observed.game.revision,
      );
      duplicates++;
    }
    if (step % 30 === 15) {
      other.socket.close();
      await other.connect();
      assert.deepEqual(other.latest.game, actor.latest.game);
      reconnects++;
    }
    await wait(1800 + (index % 10) * 70);
  }
  a.socket.close();
  b.socket.close();
}

const start = Date.now();
console.log(`Bắt đầu đo ${roomCount} phòng trong ${seconds}s.`);
try {
  await Promise.all(
    Array.from({ length: roomCount }, (_, index) =>
      playRoom(start + seconds * 1000, index),
    ),
  );
  sample.sort((a, b) => a - b);
  const p = (fraction) =>
    Number(
      (sample[Math.floor((sample.length - 1) * fraction)] ?? 0).toFixed(2),
    );
  console.log(
    JSON.stringify({
      rooms: roomCount,
      seconds: Math.round((Date.now() - start) / 1000),
      commands: sample.length,
      duplicates,
      reconnects,
      concluded,
      errors: 0,
      p50Ms: p(0.5),
      p95Ms: p(0.95),
      clientRssMiB: Math.round(process.memoryUsage().rss / 2 ** 20),
    }),
  );
} finally {
  for (const socket of pending) socket.terminate();
}
