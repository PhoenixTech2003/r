import { applyDrop, puzzleGrid, scatterPieces, seededRandom, type PuzzleGroup, type PuzzleSpec } from "@r/shared/src/puzzle";
import type { Page, WebSocketRoute } from "@playwright/test";

/** Encodes a small nonnegative integer as Convex's little-endian 8-byte base64 timestamp. */
function encodeTs(n: number): string {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64LE(BigInt(n), 0);
  return buf.toString("base64");
}

function makeMockJwt(sessionId = "sess_1"): string {
  const b64u = (obj: object) =>
    Buffer.from(JSON.stringify(obj)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const header = b64u({ alg: "HS256", typ: "JWT" });
  const payload = b64u({
    sub: "auth_1",
    sessionId,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600,
  });
  return `${header}.${payload}.mocksignature`;
}

export type MockUserProfile = {
  _id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  birthDate: number;
  isAdult: boolean;
  adultModeOptIn: boolean;
  notifyFriendOnline: boolean;
};

export type MockState = {
  testPushEndpoint?: string;
  puzzle?: PuzzleSpec & { groups: PuzzleGroup[]; imageUrl: string | null };
  authenticated: boolean;
  profile: MockUserProfile | null;
  friends: Array<{
    _id: string;
    name: string;
    username: string;
    avatarUrl: string | null;
    online: boolean;
    inGame: boolean;
  }>;
  incomingRequests: Array<{
    friendshipId: string;
    _id: string;
    name: string;
    username: string;
    avatarUrl: string | null;
  }>;
  outgoingIds: string[];
  blocked: Array<{ _id: string; name: string; username: string; avatarUrl: string | null }>;
  customGames: Array<{ _id: string; name: string; categories: string[]; createdAt: number }>;
  invites: Array<{
    inviteId: string;
    roomId: string;
    fromName: string;
    title: string;
    status: "lobby" | "live";
    memberCount: number;
  }>;
  room: {
    _id: string;
    title: string;
    game?: "puzzle" | "deck";
    solo?: boolean;
    puzzle?: { pieceCount: number; groupsLeft: number };
    mode: "standard" | "custom";
    categories: string[];
    questionLimit: number;
    adultMode: boolean;
    status: "lobby" | "live" | "ended";
    generation: "ready";
    currentIndex: number;
    revealedCount: number;
    startedAt: number | null;
    endedAt: number | null;
    host: { _id: string; name: string; avatarUrl: string | null } | null;
    me: { _id: string; isHost: boolean; isMember: boolean; adultModeOptIn: boolean; inviteId: string | null };
    members: Array<{
      _id: string;
      name: string;
      agoraUid: number;
      isHost: boolean;
      avatarUrl: string | null;
      leftAt: number | null;
    }>;
    pendingInvites: Array<{ _id: string; name: string; avatarUrl: string | null }>;
    questions: Array<{ _id: string; index: number; text: string; category: string; answered: boolean }>;
    upcoming: { _id: string; index: number; text: string; category: string; answered: boolean } | null;
  } | null;
  messages: Array<{
    _id: string;
    body: string;
    mine: boolean;
    createdAt: number;
    author: { _id: string; name: string; avatarUrl: string | null } | null;
  }>;
  history: Array<{
    roomId: string;
    title: string;
    categories: string[];
    people: Array<{ _id: string; name: string; avatarUrl: string | null }>;
    questionsPlayed: number;
    questionLimit: number;
    startedAt: number;
    endedAt: number;
  }>;
};

export function createDefaultMockState(overrides: Partial<MockState> = {}): MockState {
  const me: MockUserProfile = {
    _id: "profile_me",
    name: "Alex",
    username: "alex",
    avatarUrl: null,
    birthDate: Date.UTC(1996, 4, 15),
    isAdult: true,
    adultModeOptIn: false,
    notifyFriendOnline: true,
  };
  return {
    authenticated: true,
    profile: me,
    friends: [
      { _id: "profile_sam", name: "Sam", username: "sam", avatarUrl: null, online: true, inGame: false },
      { _id: "profile_maya", name: "Maya", username: "maya", avatarUrl: null, online: false, inGame: false },
    ],
    incomingRequests: [
      { friendshipId: "fr_1", _id: "profile_jordan", name: "Jordan", username: "jordan", avatarUrl: null },
    ],
    outgoingIds: [],
    blocked: [],
    customGames: [{ _id: "cg_1", name: "Date night", categories: ["love", "dreams"], createdAt: Date.now() - 86_400_000 }],
    invites: [],
    room: null,
    messages: [],
    history: [
      {
        roomId: "room_past_1",
        title: "Fun & Random",
        categories: ["fun"],
        people: [{ _id: "profile_sam", name: "Sam", avatarUrl: null }],
        questionsPlayed: 10,
        questionLimit: 10,
        startedAt: Date.now() - 3_600_000,
        endedAt: Date.now() - 2_400_000,
      },
    ],
    ...overrides,
  };
}

export function createMockRoom(status: "lobby" | "live" | "ended" = "lobby"): NonNullable<MockState["room"]> {
  const allQuestions = [
    { _id: "q_0", index: 0, text: "What small ritual makes your week feel brighter?", category: "fun", answered: status === "ended" },
    { _id: "q_1", index: 1, text: "Which shared memory still makes you laugh out loud?", category: "memories", answered: status === "ended" },
    { _id: "q_2", index: 2, text: "What is one adventure you want us to plan next year?", category: "dreams", answered: false },
  ];
  return {
    _id: "room_live_1",
    title: "Date night",
    mode: "custom",
    categories: ["fun", "memories", "dreams"],
    questionLimit: 3,
    adultMode: false,
    status,
    generation: "ready",
    currentIndex: 0,
    revealedCount: status === "ended" ? 2 : 1,
    startedAt: status === "lobby" ? null : Date.now() - 600_000,
    endedAt: status === "ended" ? Date.now() - 60_000 : null,
    host: { _id: "profile_me", name: "Alex", avatarUrl: null },
    me: { _id: "profile_me", isHost: true, isMember: true, adultModeOptIn: false, inviteId: null },
    members: [
      { _id: "profile_me", name: "Alex", agoraUid: 1001, isHost: true, avatarUrl: null, leftAt: null },
      { _id: "profile_sam", name: "Sam", agoraUid: 1002, isHost: false, avatarUrl: null, leftAt: null },
    ],
    pendingInvites: [{ _id: "profile_maya", name: "Maya", avatarUrl: null }],
    questions: status === "ended" ? allQuestions.slice(0, 2) : [allQuestions[0]!],
    upcoming: status === "live" ? allQuestions[1]! : null,
  };
}

/**
 * Installs stateful Better Auth HTTP + Convex WebSocket mocks on a Playwright Page,
 * enabling full end-to-end verification of the unmodified production Next.js PWA.
 */
export async function attachMockBackend(page: Page, state: MockState) {
  const fullDeck = [
    { _id: "q_0", index: 0, text: "What small ritual makes your week feel brighter?", category: "fun", answered: false },
    { _id: "q_1", index: 1, text: "Which shared memory still makes you laugh out loud?", category: "memories", answered: false },
    { _id: "q_2", index: 2, text: "What is one adventure you want us to plan next year?", category: "dreams", answered: false },
  ];

  // Better Auth HTTP routes on same-origin `/api/auth/*`
  await page.route("**/api/auth/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;

    if (path.endsWith("/get-session")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(
          state.authenticated
            ? {
                session: { id: "sess_1", userId: "auth_1", expiresAt: new Date(Date.now() + 3600_000).toISOString() },
                user: { id: "auth_1", email: "alex@example.com", name: state.profile?.name ?? "Alex" },
              }
            : null,
        ),
      });
    }

    if (path.endsWith("/convex/token")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(state.authenticated ? { token: makeMockJwt() } : { token: null }),
      });
    }

    if (path.endsWith("/sign-in/email")) {
      const body = (req.postDataJSON() ?? {}) as { email?: string; password?: string };
      if (body.password === "wrongpass") {
        return route.fulfill({
          status: 401,
          contentType: "application/json",
          body: JSON.stringify({ code: "INVALID_CREDENTIALS", message: "Invalid email or password." }),
        });
      }
      state.authenticated = true;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          token: "mock-session-token",
          user: { id: "auth_1", email: body.email ?? "alex@example.com", name: "Alex" },
        }),
      });
    }

    if (path.endsWith("/sign-up/email")) {
      const body = (req.postDataJSON() ?? {}) as { email?: string; name?: string };
      state.authenticated = true;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          token: "mock-session-token",
          user: { id: "auth_1", email: body.email ?? "new@example.com", name: body.name ?? "New" },
        }),
      });
    }

    if (path.endsWith("/sign-out")) {
      state.authenticated = false;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true }),
      });
    }

    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({}) });
  });

  let imageUrl: string | null = null;
  await page.route("**/puzzle-upload", async (route) => {
    if (route.request().headers()["content-type"] !== "image/jpeg") return route.fulfill({ status: 400 });
    // WebKit doesn't expose Blob request bodies to Playwright. Serve the input fixture from storage.
    imageUrl = "/icons/icon-512.png";
    return route.fulfill({ json: { storageId: "photo_1" } });
  });

  // Convex WebSocket wire protocol mock
  const activeSockets: Array<{
    ws: WebSocketRoute;
    queries: Map<number, { udfPath: string; args: Record<string, unknown> }>;
    querySetVersion: number;
    identityVersion: number;
    ts: number;
  }> = [];

  function resolveQuery(rawUdfPath: string, args: Record<string, unknown>): unknown {
    const udfPath = rawUdfPath.replace(/\.js:/, ":");
    switch (udfPath) {
      case "profiles:me":
        return state.authenticated ? state.profile : null;
      case "profiles:search": {
        const q = String(args.q ?? "").trim().toLowerCase();
        if (q.length < 2) return [];
        const catalog = [
          { _id: "profile_riley", name: "Riley", username: "riley", avatarUrl: null },
          ...state.friends.map((f) => ({ _id: f._id, name: f.name, username: f.username, avatarUrl: f.avatarUrl })),
        ];
        return catalog.filter((p) => p.username.includes(q) || p.name.toLowerCase().includes(q));
      }
      case "friends:list":
        return state.friends;
      case "friends:incoming":
        return state.incomingRequests;
      case "friends:outgoingIds":
        return state.outgoingIds;
      case "friends:blocked":
        return state.blocked;
      case "friends:profile": {
        const userId = String(args.userId ?? "");
        const f = state.friends.find((x) => x._id === userId);
        if (!f) return null;
        return {
          _id: f._id,
          name: f.name,
          username: f.username,
          avatarUrl: f.avatarUrl,
          status: "accepted",
          requestedByMe: false,
          since: Date.UTC(2025, 2, 1),
          gamesTogether: 4,
        };
      }
      case "customGames:list":
        return state.customGames;
      case "rooms:myInvites":
        return state.invites;
      case "puzzles:unfinished":
        return state.room?.puzzle && state.room.status !== "ended"
          ? [{ roomId: state.room._id, solo: state.room.solo, ...state.room.puzzle, imageUrl: state.puzzle?.imageUrl }]
          : [];
      case "puzzles:get": {
        if (!state.puzzle || !state.room?.puzzle) return null;
        const { width, height, rows, cols, seed, imageUrl } = state.puzzle;
        return { _id: "puzzle_1", width, height, rows, cols, seed, imageUrl, isOwner: true, ...state.room.puzzle };
      }
      case "puzzles:groups":
        return state.puzzle?.groups ?? [];
      case "puzzles:drags":
        return [];
      case "rooms:current":
        return state.room && !state.room.solo && state.room.status !== "ended"
          ? { roomId: state.room._id, title: state.room.title }
          : null;
      case "rooms:get":
        return state.room;
      case "rooms:historyStats":
        return {
          games: state.history.length,
          questions: state.history.reduce((s, g) => s + g.questionsPlayed, 0),
          people: 1,
        };
      case "rooms:historyPage":
        return { page: state.history, isDone: true, continueCursor: "" };
      case "messages:list":
        return state.messages;
      case "presence:list":
        return [
          { userId: "profile_me", online: true, lastDisconnected: 0 },
          { userId: "profile_sam", online: true, lastDisconnected: 0 },
        ];
      default:
        return null;
    }
  }

  function pushAllQueries() {
    for (const sock of activeSockets) {
      const startTs = sock.ts;
      sock.ts += 1;
      const modifications = [...sock.queries.entries()].map(([queryId, q]) => ({
        type: "QueryUpdated",
        queryId,
        value: resolveQuery(q.udfPath, q.args),
        logLines: [],
        journal: null,
      }));
      sock.ws.send(
        JSON.stringify({
          type: "Transition",
          startVersion: { querySet: sock.querySetVersion, ts: encodeTs(startTs), identity: sock.identityVersion },
          endVersion: { querySet: sock.querySetVersion, ts: encodeTs(sock.ts), identity: sock.identityVersion },
          modifications,
        }),
      );
    }
  }

  function runMutation(rawUdfPath: string, args: Record<string, unknown>): unknown {
    const udfPath = rawUdfPath.replace(/\.js:/, ":");
    switch (udfPath) {
      case "profiles:create":
        state.profile = {
          _id: "profile_me",
          name: String(args.name ?? "Alex"),
          username: String(args.username ?? "alex").toLowerCase(),
          avatarUrl: null,
          birthDate: Number(args.birthDate ?? Date.UTC(1996, 4, 15)),
          isAdult: true,
          adultModeOptIn: false,
          notifyFriendOnline: true,
        };
        return state.profile._id;
      case "profiles:setAdultMode":
        if (state.profile) state.profile = { ...state.profile, adultModeOptIn: Boolean(args.on) };
        return null;
      case "profiles:setNotifyFriendOnline":
        if (state.profile) state.profile = { ...state.profile, notifyFriendOnline: Boolean(args.on) };
        return null;
      case "friends:send": {
        const uid = String(args.userId ?? "");
        if (uid && !state.outgoingIds.includes(uid)) state.outgoingIds = [...state.outgoingIds, uid];
        return null;
      }
      case "friends:respond": {
        const fid = String(args.friendshipId ?? "");
        const req = state.incomingRequests.find((r) => r.friendshipId === fid);
        state.incomingRequests = state.incomingRequests.filter((r) => r.friendshipId !== fid);
        if (args.accept && req) {
          state.friends = [
            ...state.friends,
            { _id: req._id, name: req.name, username: req.username, avatarUrl: req.avatarUrl, online: true, inGame: false },
          ];
        }
        return null;
      }
      case "customGames:create": {
        const id = `cg_${Date.now()}`;
        state.customGames = [
          ...state.customGames,
          { _id: id, name: String(args.name ?? "My mix"), categories: (args.categories as string[]) ?? [], createdAt: Date.now() },
        ];
        return id;
      }
      case "customGames:remove":
        state.customGames = state.customGames.filter((g) => g._id !== args.id);
        return null;
      case "puzzles:generateUploadUrl":
        return "/puzzle-upload";
      case "puzzles:create": {
        if (!imageUrl || args.imageId !== "photo_1") throw new Error("Missing puzzle upload");
        const width = Number(args.width);
        const height = Number(args.height);
        const spec = { width, height, seed: 7, ...puzzleGrid(Number(args.pieces), width, height) };
        const groups = scatterPieces(spec, seededRandom(spec.seed)).map((offset, i) => ({
          _id: `group_${i}`, pieces: [i], ...offset, z: i, heldBy: null,
        }));
        state.puzzle = { ...spec, groups, imageUrl };
        const solo = Boolean(args.solo);
        const room = createMockRoom(solo ? "live" : "lobby");
        state.room = {
          ...room, game: "puzzle", title: "Jigsaw puzzle", solo, questions: [], upcoming: null,
          members: solo ? room.members.slice(0, 1) : room.members, pendingInvites: [],
          puzzle: { pieceCount: groups.length, groupsLeft: groups.length },
        };
        return room._id;
      }
      case "puzzles:drop": {
        const puzzle = state.puzzle;
        if (!puzzle || !state.room?.puzzle) throw new Error("No puzzle in progress");
        puzzle.groups = applyDrop(puzzle, puzzle.groups, String(args.groupId), Number(args.dx), Number(args.dy));
        state.room.puzzle.groupsLeft = puzzle.groups.length;
        if (puzzle.groups.length === 1) {
          state.room.status = "ended";
          state.room.endedAt = Date.now();
        }
        return null;
      }
      case "puzzles:deletePhoto":
        if (state.puzzle) state.puzzle.imageUrl = null;
        return null;
      case "rooms:create": {
        state.room = createMockRoom("lobby");
        return state.room._id;
      }
      case "rooms:start":
        if (state.room) {
          state.room = {
            ...state.room,
            status: "live",
            startedAt: Date.now(),
            upcoming: state.room.puzzle ? null : fullDeck[1] ?? null,
          };
        }
        return null;
      case "rooms:next":
        if (state.room) {
          const nextIndex = state.room.currentIndex + 1;
          if (nextIndex >= state.room.questionLimit) {
            state.room = { ...state.room, status: "ended", endedAt: Date.now() };
          } else {
            const revealed = Math.max(state.room.revealedCount, nextIndex + 1);
            state.room = {
              ...state.room,
              currentIndex: nextIndex,
              revealedCount: revealed,
              questions: fullDeck.slice(0, revealed),
              upcoming: fullDeck[revealed] ?? null,
            };
          }
        }
        return null;
      case "rooms:goTo":
        if (state.room) {
          const idx = Number(args.index ?? 0);
          state.room = { ...state.room, currentIndex: idx };
        }
        return null;
      case "rooms:end":
      case "rooms:leave":
        if (state.room) {
          state.room = { ...state.room, status: "ended", endedAt: Date.now() };
        }
        return null;
      case "messages:send": {
        const id = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        state.messages = [
          ...state.messages,
          {
            _id: id,
            body: String(args.body ?? ""),
            mine: true,
            createdAt: Date.now(),
            author: { _id: "profile_me", name: "Alex", avatarUrl: null },
          },
        ];
        return id;
      }
      case "messages:remove":
        state.messages = state.messages.filter((m) => m._id !== args.messageId);
        return null;
      case "presence:heartbeat":
        return { roomToken: "rt_1", sessionToken: "st_1" };
      case "presence:disconnect":
      case "notify:registerWebPushSubscription":
      case "notify:unregisterWebPushSubscription":
        return null;
      default:
        return null;
    }
  }

  await page.routeWebSocket(/e2e-mock\.convex\.cloud\/api\/.*\/sync/, (ws) => {
    const sock = {
      ws,
      queries: new Map<number, { udfPath: string; args: Record<string, unknown> }>(),
      querySetVersion: 0,
      identityVersion: 0,
      ts: 0,
    };
    activeSockets.push(sock);

    ws.onClose(() => {
      const i = activeSockets.indexOf(sock);
      if (i >= 0) activeSockets.splice(i, 1);
    });

    ws.onMessage((raw) => {
      if (typeof raw !== "string") return;
      const msg = JSON.parse(raw) as Record<string, unknown>;

      if (msg.type === "Authenticate") {
        const startId = sock.identityVersion;
        sock.identityVersion = Number(msg.baseVersion ?? 0) + 1;
        const startTs = sock.ts;
        sock.ts += 1;
        const modifications = [...sock.queries.entries()].map(([queryId, q]) => ({
          type: "QueryUpdated",
          queryId,
          value: resolveQuery(q.udfPath, q.args),
          logLines: [],
          journal: null,
        }));
        ws.send(
          JSON.stringify({
            type: "Transition",
            startVersion: { querySet: sock.querySetVersion, ts: encodeTs(startTs), identity: startId },
            endVersion: { querySet: sock.querySetVersion, ts: encodeTs(sock.ts), identity: sock.identityVersion },
            modifications,
          }),
        );
        return;
      }

      if (msg.type === "ModifyQuerySet") {
        const startQs = sock.querySetVersion;
        const nextQs = Number(msg.newVersion ?? startQs + 1);
        const startTs = sock.ts;
        sock.ts += 1;
        const mods = (msg.modifications as Array<Record<string, unknown>>) ?? [];
        const outMods: Array<Record<string, unknown>> = [];

        for (const m of mods) {
          const queryId = Number(m.queryId);
          if (m.type === "Add") {
            const udfPath = String(m.udfPath);
            const argsArr = (m.args as Array<Record<string, unknown>>) ?? [];
            const args = argsArr[0] ?? {};
            sock.queries.set(queryId, { udfPath, args });
            outMods.push({
              type: "QueryUpdated",
              queryId,
              value: resolveQuery(udfPath, args),
              logLines: [],
              journal: null,
            });
          } else if (m.type === "Remove") {
            sock.queries.delete(queryId);
            outMods.push({ type: "QueryRemoved", queryId });
          }
        }

        sock.querySetVersion = nextQs;
        ws.send(
          JSON.stringify({
            type: "Transition",
            startVersion: { querySet: startQs, ts: encodeTs(startTs), identity: sock.identityVersion },
            endVersion: { querySet: nextQs, ts: encodeTs(sock.ts), identity: sock.identityVersion },
            modifications: outMods,
          }),
        );
        return;
      }

      if (msg.type === "Mutation") {
        const requestId = Number(msg.requestId);
        const udfPath = String(msg.udfPath);
        const argsArr = (msg.args as Array<Record<string, unknown>>) ?? [];
        const result = runMutation(udfPath, argsArr[0] ?? {});
        const nextTs = sock.ts + 1;
        ws.send(
          JSON.stringify({
            type: "MutationResponse",
            requestId,
            success: true,
            result,
            ts: encodeTs(nextTs),
            logLines: [],
          }),
        );
        pushAllQueries();
        return;
      }

      if (msg.type === "Action") {
        const requestId = Number(msg.requestId);
        const udfPath = String(msg.udfPath);
        if (udfPath === "webPush:sendTestNotification") {
          const [args] = msg.args as Array<{ endpoint: string }>;
          state.testPushEndpoint = args?.endpoint;
          ws.send(JSON.stringify({ type: "ActionResponse", requestId, success: true, result: "sent", logLines: [] }));
          return;
        }
        if (udfPath === "agora:token") {
          // Return a graceful failure in E2E so we verify the call recovery UI without hitting real Agora servers
          ws.send(
            JSON.stringify({
              type: "ActionResponse",
              requestId,
              success: false,
              result: "Camera and microphone are unavailable in headless test mode.",
              logLines: [],
            }),
          );
          return;
        }
        ws.send(
          JSON.stringify({
            type: "ActionResponse",
            requestId,
            success: true,
            result: null,
            logLines: [],
          }),
        );
      }
    });
  });
}
