import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import WebSocket from "ws";

const origin = "http://127.0.0.1:8788";

async function guest(playwright) {
  const context = await playwright.request.newContext({
    baseURL: origin,
    extraHTTPHeaders: { origin },
  });
  const result = await context.post("/api/guest", { data: {} });
  expect(result.ok()).toBe(true);
  return context;
}

async function connect(context, roomId) {
  const state = await context.storageState();
  const cookie = state.cookies
    .map(({ name, value }) => `${name}=${value}`)
    .join("; ");
  const socket = new WebSocket(`ws://127.0.0.1:8788/ws/rooms/${roomId}`, {
    headers: { origin, cookie },
  });
  const queue = [];
  let waiter;
  socket.on("message", (frame) => {
    queue.push(JSON.parse(String(frame)));
    waiter?.();
  });
  return {
    socket,
    send: (data) => socket.send(JSON.stringify({ v: 1, ...data })),
    next: async (predicate) => {
      const end = Date.now() + 5000;
      while (Date.now() < end) {
        const index = queue.findIndex(predicate);
        if (index >= 0) return queue.splice(index, 1)[0];
        await new Promise((resolve) => {
          const timer = setTimeout(resolve, Math.max(1, end - Date.now()));
          waiter = () => {
            clearTimeout(timer);
            resolve();
          };
        });
      }
      throw new Error("Thiếu sự kiện socket trong thời gian kiểm thử.");
    },
  };
}

test("N04, N07, N09, N11 · tranh ghế, retry lệnh sau mất ack, chat độc lập revision", async ({
  playwright,
}) => {
  const [host, one, two] = await Promise.all([
    guest(playwright),
    guest(playwright),
    guest(playwright),
  ]);
  const sockets = [];
  try {
    const requestId = randomUUID();
    const create = () =>
      host.post("/api/rooms", {
        data: { requestId, minutes: 5, mode: "friendly" },
      });
    const replies = await Promise.all([create(), create()]);
    const a = await replies[0].json();
    const duplicate = await replies[1].json();
    expect(a.lobby.id).toBe(duplicate.lobby.id);
    const joins = await Promise.all(
      [one, two].map((context) =>
        context.post("/api/rooms/join", { data: { code: a.lobby.code } }),
      ),
    );
    expect(joins.map((reply) => reply.status()).sort()).toEqual([200, 409]);
    const guestContext = joins[0].ok() ? one : two;

    const hostSocket = await connect(host, a.lobby.id);
    const guestSocket = await connect(guestContext, a.lobby.id);
    sockets.push(hostSocket.socket, guestSocket.socket);
    const lobby = await hostSocket.next(
      (message) => message.type === "snapshot",
    );
    await guestSocket.next((message) => message.type === "snapshot");
    hostSocket.send({
      type: "ready",
      ready: true,
      revision: lobby.lobby.revision,
    });
    const ready = await hostSocket.next(
      (message) => message.type === "snapshot" && message.lobby.ownerReady,
    );
    guestSocket.send({
      type: "ready",
      ready: true,
      revision: ready.lobby.revision,
    });
    const hostGame = await hostSocket.next(
      (message) => message.type === "snapshot" && message.game,
    );
    const guestGame = await guestSocket.next(
      (message) => message.type === "snapshot" && message.game,
    );
    const white = hostGame.side === "w" ? hostSocket : guestSocket;
    const whiteContext = hostGame.side === "w" ? host : guestContext;
    const black = hostGame.side === "b" ? hostSocket : guestSocket;
    expect(hostGame.game).toEqual(guestGame.game);

    const move = {
      type: "move",
      gameId: hostGame.game.gameId,
      expectedRev: 0,
      id: "first",
      body: { from: "b1", to: "c3" },
    };
    black.send(move);
    expect(
      (await black.next((message) => message.type === "rejected")).error,
    ).toBe("wrong-turn");
    white.send(move);
    await black.next(
      (message) => message.type === "snapshot" && message.game?.revision === 1,
    );
    white.socket.terminate();
    const again = await connect(whiteContext, a.lobby.id);
    sockets.push(again.socket);
    await again.next(
      (message) => message.type === "snapshot" && message.game?.revision === 1,
    );
    again.send(move);
    const ack = await again.next(
      (message) => message.type === "ack" && message.id === "first",
    );
    expect(ack.snapshot.game.history).toHaveLength(1);
    expect(JSON.stringify(ack.snapshot)).not.toContain('"actual"');
    again.send({ ...move, body: { from: "g1", to: "f3" } });
    expect(
      (await again.next((message) => message.type === "rejected")).error,
    ).toBe("id-conflict");

    again.send({ type: "chat", id: "size-ok", text: "é".repeat(200) });
    const chat = await black.next(
      (message) => message.type === "snapshot" && message.chat.length === 1,
    );
    expect(chat.game.revision).toBe(1);
    again.send({ type: "chat", id: "too-large", text: "é".repeat(201) });
    expect(
      (await again.next((message) => message.type === "rejected")).error,
    ).toContain("200");
    for (let index = 0; index < 4; index++)
      again.send({ type: "chat", id: `send-${index}`, text: "🤝" });
    await black.next(
      (message) => message.type === "snapshot" && message.chat.length === 5,
    );
    again.send({ type: "chat", id: "rate-limited", text: "🤝" });
    expect(
      (await again.next((message) => message.type === "rejected")).error,
    ).toContain("quá nhanh");
  } finally {
    for (const socket of sockets) socket.terminate();
    await Promise.all([host, one, two].map((context) => context.dispose()));
  }
});

test("N04 · mã phòng chờ quá hạn trả 410", async ({ playwright }) => {
  const host = await guest(playwright);
  const other = await guest(playwright);
  try {
    const created = await host.post("/api/rooms", {
      data: { minutes: 5, mode: "friendly", requestId: randomUUID() },
    });
    const { lobby } = await created.json();
    expect(
      (await host.post(`/__fixture/rooms/${lobby.id}/expire-invite`)).status(),
    ).toBe(204);
    expect(
      (
        await other.post("/api/rooms/join", { data: { code: lobby.code } })
      ).status(),
    ).toBe(410);
  } finally {
    await Promise.all([host, other].map((context) => context.dispose()));
  }
});

test("N10 · socket nối lại ở bước phong cấp và nhận kết quả sau hạn", async ({
  playwright,
}) => {
  const host = await guest(playwright);
  const other = await guest(playwright);
  const sockets = [];
  const connectSide = async (context, roomId) => {
    const connection = await connect(context, roomId);
    sockets.push(connection.socket);
    return connection;
  };
  try {
    const response = await host.post("/api/rooms", {
      data: { minutes: 3, mode: "friendly", requestId: randomUUID() },
    });
    const { lobby } = await response.json();
    expect(
      (
        await other.post("/api/rooms/join", { data: { code: lobby.code } })
      ).ok(),
    ).toBe(true);
    const a = await connectSide(host, lobby.id);
    const b = await connectSide(other, lobby.id);
    const lobbyView = await a.next((message) => message.type === "snapshot");
    await b.next((message) => message.type === "snapshot");
    a.send({ type: "ready", ready: true, revision: lobbyView.lobby.revision });
    const ready = await a.next(
      (message) => message.type === "snapshot" && message.lobby.ownerReady,
    );
    b.send({ type: "ready", ready: true, revision: ready.lobby.revision });
    const original = await a.next(
      (message) => message.type === "snapshot" && message.game,
    );
    expect(
      (await host.post(`/__fixture/rooms/${lobby.id}/promotion`)).status(),
    ).toBe(204);
    const white = original.side === "w" ? a : b;
    const whiteContext = original.side === "w" ? host : other;
    const blackContext = original.side === "w" ? other : host;
    white.send({
      type: "move",
      gameId: original.game.gameId,
      expectedRev: 0,
      id: "promotion",
      body: { from: "a1", to: "a8" },
    });
    const pending = await white.next(
      (message) => message.type === "ack" && message.id === "promotion",
    );
    expect(pending.snapshot.game.pendingPromotion).toMatchObject({
      from: 0,
      to: 56,
      revealed: "P",
    });
    a.socket.terminate();
    b.socket.terminate();
    const returned = await connectSide(whiteContext, lobby.id);
    const view = await returned.next((message) => message.type === "snapshot");
    expect(view.game.pendingPromotion).toEqual(
      pending.snapshot.game.pendingPromotion,
    );
    returned.socket.terminate();
    expect(
      (await host.post(`/__fixture/rooms/${lobby.id}/expire-clock`)).status(),
    ).toBe(204);
    const late = await connectSide(blackContext, lobby.id);
    const final = await late.next((message) => message.type === "snapshot");
    expect(final.game.result).toEqual({ winner: "b", reason: "timeout" });
    expect(final.game.pendingPromotion).toBeNull();
  } finally {
    for (const socket of sockets) socket.terminate();
    await Promise.all([host, other].map((context) => context.dispose()));
  }
});
