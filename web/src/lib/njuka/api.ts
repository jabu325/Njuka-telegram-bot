import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { freshDeal, freshDealForPlayers, isWinningHand, cardFace, chooseDiscard, type CardId } from "@/lib/njuka/rules";

export type TableStatus = "waiting" | "active" | "finished" | "ended";
export type GameMode = "private" | "group";
export type PlayerSeat = 0 | 1 | 2 | 3;

export type TableView = {
  ok: true;
  code: string;
  status: TableStatus;
  mode: GameMode;
  maxPlayers: number;
  isHost: boolean;
  canStart: boolean;
  players: Array<{ seat: PlayerSeat; name: string }>; 
  notice: string;
  yourSeat: PlayerSeat;
  yourName: string;
  yourHand: CardId[];
  opponentName: string | null;
  opponentCards: number;
  turnSeat: PlayerSeat | null;
  deckCount: number;
  activeCard: CardId | null;
  winnerSeat: PlayerSeat | null;
  winningHand: CardId[] | null;
  youCanDiscard: boolean;
  youMustAnswerDiscard: boolean;
  claimWouldWin: boolean;
  youCanDeclareWin: boolean;
};

export type ChatMessage = {
  id: number;
  seat: PlayerSeat;
  name: string;
  body: string;
  kind: "text" | "voice";
  audioData: string | null;
  durationSeconds: number | null;
  createdAt: string;
};

export type ApiResult = TableView | { ok: false; error: string };

const nameInput = z.object({
  name: z.string().trim().min(1).max(18),
});

const joinInput = z.object({
  name: z.string().trim().min(1).max(18),
  code: z.string().trim().min(4).max(8),
});

const seatInput = z.object({
  code: z.string().trim().min(4).max(8),
  secret: z.string().trim().min(16).max(80),
});

const chatFetchInput = seatInput.extend({
  after: z.number().int().nonnegative().max(2_147_483_647),
});

const chatSendInput = seatInput.extend({
  body: z.string().trim().min(1).max(1000),
});

const chatVoiceInput = seatInput.extend({
  audioData: z.string().startsWith("data:audio/").max(1_500_000),
  durationSeconds: z.number().int().min(1).max(30),
});

const discardInput = seatInput.extend({
  card: z.string().trim().min(2).max(3),
});

type GameRow = {
  id: number;
  code: string;
  status: string;
  turn_seat: number | null;
  deck: unknown;
  active_card: string | null;
  discarded_by: number | null;
  winner_seat: number | null;
  mode: string;
  max_players: number;
  notice: string;
  version: number;
  seat: number;
  display_name: string;
  hand: unknown;
};

function cleanName(raw: string): string {
  const name = raw
    .replace(/\s+/g, " ")
    .replace(/[^\p{L}\p{N} '.-]/gu, "")
    .trim()
    .slice(0, 18);
  return name || "Player";
}

function asCards(value: unknown): CardId[] {
  const source = typeof value === "string" ? safeParse(value) : value;
  if (!Array.isArray(source)) return [];
  return source.filter((card): card is string => typeof card === "string");
}

function safeParse(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function asSeat(value: number | null): PlayerSeat | null {
  return value === 0 || value === 1 || value === 2 || value === 3 ? value : null;
}

function asStatus(value: string): TableStatus {
  if (value === "waiting" || value === "active" || value === "finished" || value === "ended") return value;
  return "ended";
}

async function sqlClient() {
  const { getSql } = await import("@/lib/db");
  return getSql();
}

function makeCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => alphabet[byte % alphabet.length]).join("");
}

function makeSecret(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function loadSeat(code: string, secret: string): Promise<GameRow | null> {
  const sql = await sqlClient();
  const rows = await sql<GameRow>`
    select g.id, g.code, g.status, g.turn_seat, g.deck, g.active_card, g.discarded_by,
           g.winner_seat, g.mode, g.max_players, g.notice, g.version, s.seat, s.display_name, s.hand
    from njuka_seats s
    join njuka_games g on g.id = s.game_id
    where g.code = ${code} and s.secret = ${secret}
  `;
  return rows[0] ?? null;
}

async function toView(row: GameRow): Promise<TableView> {
  const sql = await sqlClient();
  const players = await sql<{ display_name: string; hand: unknown; seat: number }>`
    select display_name, hand, seat
    from njuka_seats
    where game_id = ${row.id}
    order by seat
  `;
  const others = players.filter((player) => player.seat !== row.seat);
  const opponent = others[0] ?? null;
  const yourHand = asCards(row.hand);
  const status = asStatus(row.status);
  const turnSeat = asSeat(row.turn_seat);
  const winnerSeat = asSeat(row.winner_seat);
  const activeCard = row.active_card;
  const yourSeat = asSeat(row.seat) ?? 0;
  const youMustAnswerDiscard = status === "active" && turnSeat === yourSeat && activeCard != null;
  const youCanDiscard = status === "active" && turnSeat === yourSeat && activeCard == null && yourHand.length === 4;
  const claimWouldWin = Boolean(youMustAnswerDiscard && activeCard && isWinningHand([...yourHand, activeCard]));
  const youCanDeclareWin = status === "active" && isWinningHand(yourHand);
  const opponentHand = opponent ? asCards(opponent.hand) : [];
  const winningHand =
    status === "finished" && winnerSeat != null
      ? winnerSeat === yourSeat
        ? yourHand
        : opponentHand
      : null;

  const mode: GameMode = row.mode === "group" ? "group" : "private";
  const maxPlayers = mode === "group" ? Math.max(2, Math.min(4, row.max_players)) : 2;
  const isHost = yourSeat === 0;
  return {
    ok: true,
    code: row.code,
    status,
    mode,
    maxPlayers,
    isHost,
    canStart: mode === "group" && isHost && status === "waiting" && players.length >= 2,
    players: players
      .filter((player) => asSeat(player.seat) !== null)
      .map((player) => ({ seat: asSeat(player.seat)!, name: player.display_name })),
    notice: row.notice,
    yourSeat,
    yourName: row.display_name,
    yourHand,
    opponentName: opponent?.display_name ?? null,
    opponentCards: opponentHand.length,
    turnSeat,
    deckCount: asCards(row.deck).length,
    activeCard,
    winnerSeat,
    winningHand,
    youCanDiscard,
    youMustAnswerDiscard,
    claimWouldWin,
    youCanDeclareWin,
  };
}

async function present(code: string, secret: string): Promise<ApiResult> {
  const row = await loadSeat(code, secret);
  if (!row) return { ok: false, error: "This seat is no longer at the table." };
  await settleBot(row.id);
  const fresh = await loadSeat(code, secret);
  if (!fresh) return { ok: false, error: "This seat is no longer at the table." };
  return toView(fresh);
}

async function loadBot(gameId: number): Promise<GameRow | null> {
  const sql = await sqlClient();
  const rows = await sql<GameRow>`
    select g.id, g.code, g.status, g.turn_seat, g.deck, g.active_card, g.discarded_by,
           g.winner_seat, g.mode, g.max_players, g.notice, g.version, s.seat, s.display_name, s.hand
    from njuka_seats s
    join njuka_games g on g.id = s.game_id
    where g.id = ${gameId} and s.is_bot = true
  `;
  return rows[0] ?? null;
}

async function settleBot(gameId: number): Promise<void> {
  let lead = "";
  for (let step = 0; step < 4; step += 1) {
    const bot = await loadBot(gameId);
    if (!bot || bot.status !== "active" || bot.turn_seat !== bot.seat) return;
    const hand = asCards(bot.hand);
    const seat = bot.seat === 1 ? 1 : 0;
    if (isWinningHand(hand)) {
      await commit(bot, {
        status: "finished",
        turnSeat: null,
        activeCard: null,
        discardedBy: null,
        winnerSeat: seat,
        notice: `${bot.display_name} declared a winning hand.`,
      });
      return;
    }
    if (bot.active_card) {
      if (isWinningHand([...hand, bot.active_card])) {
        await commit(bot, {
          status: "finished",
          turnSeat: null,
          activeCard: null,
          discardedBy: null,
          winnerSeat: seat,
          notice: `${bot.display_name} took ${cardFace(bot.active_card)} and won.`,
          hand: [...hand, bot.active_card],
          seat,
        });
        return;
      }
      const deck = asCards(bot.deck);
      const drawn = deck.length > 0 ? deck[deck.length - 1] : undefined;
      const rest = drawn ? deck.slice(0, -1) : deck;
      const dead = !drawn;
      const saved = await commit(bot, {
        status: dead ? "finished" : "active",
        turnSeat: dead ? null : seat,
        deck: rest,
        activeCard: null,
        discardedBy: null,
        winnerSeat: null,
        notice: dead ? "The deck is empty, so the deal ends with no winner." : bot.notice,
        hand: drawn ? [...hand, drawn] : hand,
        seat,
      });
      if (!saved || dead) return;
      lead = `${bot.display_name} drew ${cardFace(drawn!)}.`;
      continue;
    }
    if (hand.length !== 4) return;
    const card = chooseDiscard(hand);
    const nextHand = hand.filter((held, index) => held !== card || hand.indexOf(card) !== index);
    const nextSeat = seat === 0 ? 1 : 0;
    await commit(bot, {
      turnSeat: nextSeat,
      activeCard: card,
      discardedBy: seat,
      notice: lead
        ? `${lead} Then threw ${cardFace(card)}.`
        : `${bot.display_name} threw ${cardFace(card)}. Take it only if it wins, or draw.`,
      hand: nextHand,
      seat,
    });
    return;
  }
}

type Patch = {
  status?: TableStatus;
  turnSeat?: PlayerSeat | null;
  deck?: CardId[];
  activeCard?: string | null;
  discardedBy?: number | null;
  winnerSeat?: number | null;
  notice?: string;
  hand?: CardId[];
  seat?: number;
  hands?: Array<{ seat: number; hand: CardId[] }>;
};

async function commit(row: GameRow, patch: Patch): Promise<boolean> {
  const sql = await sqlClient();
  return sql.transaction(async (tx) => {
    const updated = await tx<{ id: number }>`
      update njuka_games
      set version = version + 1,
          status = ${patch.status ?? row.status},
          turn_seat = ${patch.turnSeat === undefined ? row.turn_seat : patch.turnSeat},
          deck = ${JSON.stringify(patch.deck ?? asCards(row.deck))}::jsonb,
          active_card = ${patch.activeCard === undefined ? row.active_card : patch.activeCard},
          discarded_by = ${patch.discardedBy === undefined ? row.discarded_by : patch.discardedBy},
          winner_seat = ${patch.winnerSeat === undefined ? row.winner_seat : patch.winnerSeat},
          notice = ${patch.notice ?? row.notice}
      where id = ${row.id} and version = ${row.version}
      returning id
    `;
    if (!updated[0]) return false;
    const hands = patch.hands ?? (patch.hand && patch.seat != null
      ? [{ seat: patch.seat, hand: patch.hand }]
      : []);
    for (const { seat, hand } of hands) {
      await tx`
        update njuka_seats
        set hand = ${JSON.stringify(hand)}::jsonb
        where game_id = ${row.id} and seat = ${seat}
      `;
    }
    return true;
  });
}

function stale(): ApiResult {
  return { ok: false, error: "The table moved. Look again." };
}

export const createRoom = createServerFn({ method: "POST" })
  .validator(nameInput)
  .handler(async ({ data }): Promise<ApiResult & { secret?: string }> => {
    const name = cleanName(data.name);
    const sql = await sqlClient();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = makeCode();
      const secret = makeSecret();
      try {
        await sql.transaction(async (tx) => {
          const created = await tx<{ id: number }>`
            insert into njuka_games (code, status, turn_seat, notice)
            values (${code}, 'waiting', null, ${`${name} is waiting for a friend to join.`})
            returning id
          `;
          const game = created[0];
          if (!game) throw new Error("Could not create the table.");
          await tx`
            insert into njuka_seats (game_id, seat, display_name, secret, hand, is_bot)
            values (${game.id}, 0, ${name}, ${secret}, '[]'::jsonb, false)
          `;
        });
        const view = await present(code, secret);
        if (!view.ok) return view;
        return { ...view, secret };
      } catch (error) {
        const code23505 = typeof error === "object" && error && "code" in error && error.code === "23505";
        if (!code23505) throw error;
      }
    }
    return { ok: false, error: "Could not open a table. Try again." };
  });

export const createGroupRoom = createServerFn({ method: "POST" })
  .validator(nameInput)
  .handler(async ({ data }): Promise<ApiResult & { secret?: string }> => {
    const name = cleanName(data.name);
    const sql = await sqlClient();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = makeCode();
      const secret = makeSecret();
      try {
        await sql.transaction(async (tx) => {
          const created = await tx<{ id: number }>`
            insert into njuka_games (code, status, turn_seat, mode, max_players, notice)
            values (${code}, 'waiting', null, 'group', 4, ${`${name} is waiting for players.`})
            returning id
          `;
          const game = created[0];
          if (!game) throw new Error("Could not create the group game.");
          await tx`
            insert into njuka_seats (game_id, seat, display_name, secret, hand, is_bot)
            values (${game.id}, 0, ${name}, ${secret}, '[]'::jsonb, false)
          `;
        });
        const view = await present(code, secret);
        return view.ok ? { ...view, secret } : view;
      } catch (error) {
        const code23505 = typeof error === "object" && error && "code" in error && error.code === "23505";
        if (!code23505) {
          console.error("createGroupRoom failed", error);
          return {
            ok: false,
            error: error instanceof Error ? error.message : "Could not create the group game.",
          };
        }
      }
    }
    return { ok: false, error: "Could not open a group game. Try again." };
  });

export const startGroupGame = createServerFn({ method: "POST" })
  .validator(seatInput)
  .handler(async ({ data }): Promise<ApiResult> => {
    const row = await loadSeat(data.code.toUpperCase(), data.secret);
    if (!row) return { ok: false, error: "This seat is no longer at the table." };
    if (row.mode !== "group") return { ok: false, error: "Only group games can use group start." };
    if (row.seat !== 0) return { ok: false, error: "Only the host can start the game." };
    if (row.status !== "waiting") return { ok: false, error: "This game has already started." };

    const sql = await sqlClient();
    const players = await sql<{ seat: number; display_name: string }>`
      select seat, display_name from njuka_seats where game_id = ${row.id} order by seat
    `;
    if (players.length < 2) return { ok: false, error: "At least two players are needed to start." };

    const deal = freshDealForPlayers(players.length);
    const saved = await commit(row, {
      status: "active",
      turnSeat: 0,
      deck: deal.deck,
      activeCard: null,
      discardedBy: null,
      winnerSeat: null,
      notice: `${players[0]?.display_name ?? "Host"} opens. Throw one card, or declare if the hand already wins.`,
      hands: players.map((player, index) => ({ seat: player.seat, hand: deal.hands[index] ?? [] })),
    });
    if (!saved) return stale();
    return present(row.code, data.secret);
  });

export const createBotTable = createServerFn({ method: "POST" })
  .validator(nameInput)
  .handler(async ({ data }): Promise<ApiResult & { secret?: string }> => {
    const name = cleanName(data.name);
    const sql = await sqlClient();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = makeCode();
      const secret = makeSecret();
      const deal = freshDeal();
      try {
        await sql.transaction(async (tx) => {
          const created = await tx<{ id: number }>`
            insert into njuka_games (code, status, turn_seat, deck, notice)
            values (
              ${code},
              'active',
              0,
              ${JSON.stringify(deal.deck)}::jsonb,
              ${`${name} opens. Throw one card, or declare if the hand already wins.`}
            )
            returning id
          `;
          const game = created[0];
          if (!game) throw new Error("Could not create the table.");
          await tx`
            insert into njuka_seats (game_id, seat, display_name, secret, hand, is_bot)
            values (${game.id}, 0, ${name}, ${secret}, ${JSON.stringify(deal.hands[0])}::jsonb, false)
          `;
          await tx`
            insert into njuka_seats (game_id, seat, display_name, secret, hand, is_bot)
            values (${game.id}, 1, 'Grok', ${makeSecret()}, ${JSON.stringify(deal.hands[1])}::jsonb, true)
          `;
        });
        const view = await present(code, secret);
        if (!view.ok) return view;
        return { ...view, secret };
      } catch (error) {
        const code23505 = typeof error === "object" && error && "code" in error && error.code === "23505";
        if (!code23505) throw error;
      }
    }
    return { ok: false, error: "Could not open a table. Try again." };
  });

export const joinTable = createServerFn({ method: "POST" })
  .validator(joinInput)
  .handler(async ({ data }): Promise<ApiResult & { secret?: string }> => {
    const name = cleanName(data.name);
    const code = data.code.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const sql = await sqlClient();
    const secret = makeSecret();
    try {
      const joined = await sql.transaction(async (tx) => {
        const games = await tx<{ id: number; status: string; mode: string; max_players: number }>`
          select id, status, mode, max_players from njuka_games where code = ${code} for update
        `;
        const game = games[0];
        if (!game) return { ok: false as const, error: "No table with that code." };
        if (game.status !== "waiting") {
          return { ok: false as const, error: "That table has already started." };
        }

        if (game.mode === "group") {
          const seats = await tx<{ seat: number }>`
            select seat from njuka_seats where game_id = ${game.id} order by seat
          `;
          if (seats.length >= Math.min(4, game.max_players)) {
            return { ok: false as const, error: "This group is already full." };
          }
          const occupied = new Set(seats.map((seat) => seat.seat));
          const nextSeat = [0, 1, 2, 3].find((seat) => !occupied.has(seat));
          if (nextSeat === undefined) return { ok: false as const, error: "This group is already full." };
          await tx`
            insert into njuka_seats (game_id, seat, display_name, secret, hand, is_bot)
            values (${game.id}, ${nextSeat}, ${name}, ${secret}, '[]'::jsonb, false)
          `;
          await tx`
            update njuka_games set notice = ${`Waiting for players. ${name} joined seat ${nextSeat + 1}.`} 
            where id = ${game.id} and status = 'waiting'
          `;
          return { ok: true as const };
        }

        const hosts = await tx<{ display_name: string }>`
          select display_name from njuka_seats where game_id = ${game.id} and seat = 0
        `;
        const hostName = hosts[0]?.display_name ?? "Player 1";
        const deal = freshDeal();
        await tx`
          insert into njuka_seats (game_id, seat, display_name, secret, hand, is_bot)
          values (${game.id}, 1, ${name}, ${secret}, ${JSON.stringify(deal.hands[1])}::jsonb, false)
        `;
        const started = await tx<{ id: number }>`
          update njuka_games
          set status = 'active',
              turn_seat = 0,
              deck = ${JSON.stringify(deal.deck)}::jsonb,
              active_card = null,
              discarded_by = null,
              winner_seat = null,
              notice = ${`${hostName} opens. Throw one card, or declare if the hand already wins.`},
              version = version + 1
          where id = ${game.id} and status = 'waiting'
          returning id
        `;
        if (!started[0]) throw new Error("That table has already started.");
        await tx`
          update njuka_seats set hand = ${JSON.stringify(deal.hands[0])}::jsonb
          where game_id = ${game.id} and seat = 0
        `;
        return { ok: true as const };
      });
      if (!joined.ok) return joined;
    } catch (error) {
      const taken = typeof error === "object" && error && "code" in error && error.code === "23505";
      if (taken) return { ok: false, error: "That seat was just taken." };
      if (error instanceof Error && error.message === "That table has already started.") {
        return { ok: false, error: error.message };
      }
      throw error;
    }
    const view = await present(code, secret);
    if (!view.ok) return view;
    return { ...view, secret };
  });

export const fetchTable = createServerFn({ method: "POST" })
  .validator(seatInput)
  .handler(async ({ data }): Promise<ApiResult> => {
    return present(data.code.toUpperCase(), data.secret);
  });

export const fetchChat = createServerFn({ method: "POST" })
  .validator(chatFetchInput)
  .handler(async ({ data }): Promise<{ ok: true; messages: ChatMessage[] } | { ok: false; error: string }> => {
    const code = data.code.toUpperCase();
    const row = await loadSeat(code, data.secret);
    if (!row) return { ok: false, error: "This seat is no longer at the table." };
    const sql = await sqlClient();
    const messages = data.after === 0
      ? await sql<{ id: number; seat: number; name: string; body: string; kind: string; audio_data: string | null; duration_seconds: number | null; created_at: string | Date }>`
          select id, seat, name, body, kind, audio_data, duration_seconds, created_at from (
            select m.id, s.seat, s.display_name as name, m.body, m.kind, m.audio_data, m.duration_seconds, m.created_at
            from njuka_messages m
            join njuka_seats s on s.id = m.seat_id
            where m.game_id = ${row.id}
            order by m.id desc
            limit 40
          ) recent order by id asc
        `
      : await sql<{ id: number; seat: number; name: string; body: string; kind: string; audio_data: string | null; duration_seconds: number | null; created_at: string | Date }>`
          select m.id, s.seat, s.display_name as name, m.body, m.kind, m.audio_data, m.duration_seconds, m.created_at
          from njuka_messages m
          join njuka_seats s on s.id = m.seat_id
          where m.game_id = ${row.id} and m.id > ${data.after}
          order by m.id asc
          limit 100
        `;
    return {
      ok: true,
      messages: messages.map((message) => ({
        id: message.id,
        seat: asSeat(message.seat) ?? 0,
        name: message.name,
        body: message.body,
        kind: message.kind === "voice" ? "voice" : "text",
        audioData: message.audio_data,
        durationSeconds: message.duration_seconds,
        createdAt: message.created_at instanceof Date
          ? message.created_at.toISOString()
          : message.created_at,
      })),
    };
  });

export const sendChatVoice = createServerFn({ method: "POST" })
  .validator(chatVoiceInput)
  .handler(async ({ data }): Promise<{ ok: true; message: ChatMessage } | { ok: false; error: string }> => {
    const code = data.code.toUpperCase();
    const row = await loadSeat(code, data.secret);
    if (!row) return { ok: false, error: "This seat is no longer at the table." };
    const sql = await sqlClient();
    const inserted = await sql<{ id: number; created_at: string | Date }>`
      insert into njuka_messages (game_id, seat_id, body, kind, audio_data, duration_seconds)
      select ${row.id}, s.id, 'Voice note', 'voice', ${data.audioData}, ${data.durationSeconds}
      from njuka_seats s
      where s.game_id = ${row.id} and s.secret = ${data.secret}
      returning id, created_at
    `;
    const message = inserted[0];
    if (!message) return { ok: false, error: "Could not send that voice note. Try again." };
    return {
      ok: true,
      message: {
        id: message.id,
        seat: asSeat(row.seat) ?? 0,
        name: row.display_name,
        body: "Voice note",
        kind: "voice",
        audioData: data.audioData,
        durationSeconds: data.durationSeconds,
        createdAt: message.created_at instanceof Date
          ? message.created_at.toISOString()
          : message.created_at,
      },
    };
  });

export const sendChatMessage = createServerFn({ method: "POST" })
  .validator(chatSendInput)
  .handler(async ({ data }): Promise<{ ok: true; message: ChatMessage } | { ok: false; error: string }> => {
    const code = data.code.toUpperCase();
    const row = await loadSeat(code, data.secret);
    if (!row) return { ok: false, error: "This seat is no longer at the table." };
    const sql = await sqlClient();
    const inserted = await sql<{ id: number; created_at: string | Date }>`
      insert into njuka_messages (game_id, seat_id, body)
      select ${row.id}, s.id, ${data.body.trim()}
      from njuka_seats s
      where s.game_id = ${row.id} and s.secret = ${data.secret}
      returning id, created_at
    `;
    const message = inserted[0];
    if (!message) return { ok: false, error: "Could not send that message. Try again." };
    return {
      ok: true,
      message: {
        id: message.id,
        seat: asSeat(row.seat) ?? 0,
        name: row.display_name,
        body: data.body.trim(),
        kind: "text",
        audioData: null,
        durationSeconds: null,
        createdAt: message.created_at instanceof Date
          ? message.created_at.toISOString()
          : message.created_at,
      },
    };
  });

export const discardCard = createServerFn({ method: "POST" })
  .validator(discardInput)
  .handler(async ({ data }): Promise<ApiResult> => {
    const row = await loadSeat(data.code.toUpperCase(), data.secret);
    if (!row) return { ok: false, error: "This seat is no longer at the table." };
    const hand = asCards(row.hand);
    const card = data.card.toUpperCase();
    if (row.status !== "active") return { ok: false, error: "This deal is already over." };
    if (row.turn_seat !== row.seat) return { ok: false, error: "Not your turn." };
    if (row.active_card) return { ok: false, error: "Answer the discard first." };
    if (hand.length !== 4) return { ok: false, error: "You can only throw when you hold four cards." };
    if (!hand.includes(card)) return { ok: false, error: "That card is not in your hand." };

    const nextHand = hand.filter((held, index) => held !== card || hand.indexOf(card) !== index);
    const sql = await sqlClient();
    const names = await sql<{ seat: number; display_name: string }>`
      select seat, display_name from njuka_seats where game_id = ${row.id} order by seat
    `;
    const occupiedSeats = names.map((player) => player.seat);
    const nextSeat = Array.from({ length: 4 }, (_, index) => (row.seat + index + 1) % 4)
      .find((seat) => occupiedSeats.includes(seat)) ?? row.seat;
    const nextName = names.find((player) => player.seat === nextSeat)?.display_name ?? "the other player";
    const saved = await commit(row, {
      turnSeat: asSeat(nextSeat),
      activeCard: card,
      discardedBy: row.seat,
      notice: `${row.display_name} threw ${cardFace(card)}. ${nextName} may take it only to win, or draw.`,
      hand: nextHand,
      seat: row.seat,
    });
    if (!saved) return stale();
    return present(row.code, data.secret);
  });

export const claimDiscard = createServerFn({ method: "POST" })
  .validator(seatInput)
  .handler(async ({ data }): Promise<ApiResult> => {
    const row = await loadSeat(data.code.toUpperCase(), data.secret);
    if (!row) return { ok: false, error: "This seat is no longer at the table." };
    const hand = asCards(row.hand);
    if (row.status !== "active" || row.turn_seat !== row.seat || !row.active_card) {
      return { ok: false, error: "There is no discard for you to take." };
    }
    const winning = [...hand, row.active_card];
    if (!isWinningHand(winning)) {
      return { ok: false, error: "You can only take that card if it completes the hand." };
    }
    const saved = await commit(row, {
      status: "finished",
      turnSeat: null,
      activeCard: null,
      discardedBy: null,
      winnerSeat: asSeat(row.seat) ?? 0,
      notice: `${row.display_name} took ${cardFace(row.active_card)} and won.`,
      hand: winning,
      seat: row.seat,
    });
    if (!saved) return stale();
    return present(row.code, data.secret);
  });

export const drawFromDeck = createServerFn({ method: "POST" })
  .validator(seatInput)
  .handler(async ({ data }): Promise<ApiResult> => {
    const row = await loadSeat(data.code.toUpperCase(), data.secret);
    if (!row) return { ok: false, error: "This seat is no longer at the table." };
    if (row.status !== "active" || row.turn_seat !== row.seat || !row.active_card) {
      return { ok: false, error: "There is no discard to pass on." };
    }
    const deck = asCards(row.deck);
    const hand = asCards(row.hand);
    const drawn = deck.length > 0 ? deck[deck.length - 1] : undefined;
    const rest = drawn ? deck.slice(0, -1) : deck;
    const nextHand = drawn ? [...hand, drawn] : hand;
    const dead = !drawn;
    const saved = await commit(row, {
      status: dead ? "finished" : "active",
      turnSeat: dead ? null : asSeat(row.turn_seat),
      deck: rest,
      activeCard: null,
      discardedBy: null,
      winnerSeat: null,
      notice: dead
        ? "The deck is empty, so the deal ends with no winner."
        : `${row.display_name} let ${cardFace(row.active_card)} die and drew ${cardFace(drawn)}. Throw one card, or declare.`,
      hand: nextHand,
      seat: row.seat,
    });
    if (!saved) return stale();
    return present(row.code, data.secret);
  });

export const declareWin = createServerFn({ method: "POST" })
  .validator(seatInput)
  .handler(async ({ data }): Promise<ApiResult> => {
    const row = await loadSeat(data.code.toUpperCase(), data.secret);
    if (!row) return { ok: false, error: "This seat is no longer at the table." };
    const hand = asCards(row.hand);
    if (row.status !== "active") return { ok: false, error: "This deal is already over." };
    if (!isWinningHand(hand)) return { ok: false, error: "That is not a winning hand." };
    const saved = await commit(row, {
      status: "finished",
      turnSeat: null,
      activeCard: null,
      discardedBy: null,
      winnerSeat: asSeat(row.seat) ?? 0,
      notice: `${row.display_name} declared a winning hand.`,
    });
    if (!saved) return stale();
    return present(row.code, data.secret);
  });

export const endTable = createServerFn({ method: "POST" })
  .validator(seatInput)
  .handler(async ({ data }): Promise<ApiResult> => {
    const row = await loadSeat(data.code.toUpperCase(), data.secret);
    if (!row) return { ok: false, error: "This seat is no longer at the table." };
    if (row.status === "ended") return present(row.code, data.secret);
    const saved = await commit(row, {
      status: "ended",
      turnSeat: null,
      activeCard: null,
      discardedBy: null,
      notice: `${row.display_name} ended the table.`,
    });
    if (!saved) return stale();
    return present(row.code, data.secret);
  });

export const redeal = createServerFn({ method: "POST" })
  .validator(seatInput)
  .handler(async ({ data }): Promise<ApiResult> => {
    const row = await loadSeat(data.code.toUpperCase(), data.secret);
    if (!row) return { ok: false, error: "This seat is no longer at the table." };
    if (row.status !== "finished") return { ok: false, error: "Finish this deal before starting another." };
    const sql = await sqlClient();
    const players = await sql<{ seat: number; display_name: string }>`
      select seat, display_name from njuka_seats where game_id = ${row.id} order by seat
    `;
    const hostName = players[0]?.display_name ?? "Player 1";
    const deal = freshDealForPlayers(players.length);
    const saved = await commit(row, {
      status: "active",
      turnSeat: 0,
      deck: deal.deck,
      activeCard: null,
      discardedBy: null,
      winnerSeat: null,
      notice: `New deal. ${hostName} opens.`,
      hands: players.map((player, index) => ({ seat: player.seat, hand: deal.hands[index] ?? [] })),
    });
    if (!saved) return stale();
    return present(row.code, data.secret);
  });
