import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { freshDeal, isWinningHand, cardFace, chooseDiscard, type CardId } from "@/lib/njuka/rules";

export type TableStatus = "waiting" | "active" | "finished" | "ended";

export type TableView = {
  ok: true;
  code: string;
  status: TableStatus;
  notice: string;
  yourSeat: 0 | 1;
  yourName: string;
  yourHand: CardId[];
  opponentName: string | null;
  opponentCards: number;
  turnSeat: 0 | 1 | null;
  deckCount: number;
  activeCard: CardId | null;
  winnerSeat: 0 | 1 | null;
  winningHand: CardId[] | null;
  youCanDiscard: boolean;
  youMustAnswerDiscard: boolean;
  claimWouldWin: boolean;
  youCanDeclareWin: boolean;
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

function asSeat(value: number | null): 0 | 1 | null {
  return value === 0 || value === 1 ? value : null;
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
           g.winner_seat, g.notice, g.version, s.seat, s.display_name, s.hand
    from njuka_seats s
    join njuka_games g on g.id = s.game_id
    where g.code = ${code} and s.secret = ${secret}
  `;
  return rows[0] ?? null;
}

async function toView(row: GameRow): Promise<TableView> {
  const sql = await sqlClient();
  const others = await sql<{ display_name: string; hand: unknown; seat: number }>`
    select display_name, hand, seat
    from njuka_seats
    where game_id = ${row.id} and seat <> ${row.seat}
  `;
  const opponent = others[0] ?? null;
  const yourHand = asCards(row.hand);
  const status = asStatus(row.status);
  const turnSeat = asSeat(row.turn_seat);
  const winnerSeat = asSeat(row.winner_seat);
  const activeCard = row.active_card;
  const yourSeat = row.seat === 1 ? 1 : 0;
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

  return {
    ok: true,
    code: row.code,
    status,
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
           g.winner_seat, g.notice, g.version, s.seat, s.display_name, s.hand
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
  turnSeat?: 0 | 1 | null;
  deck?: CardId[];
  activeCard?: string | null;
  discardedBy?: number | null;
  winnerSeat?: number | null;
  notice?: string;
  hand?: CardId[];
  seat?: number;
};

async function commit(row: GameRow, patch: Patch): Promise<boolean> {
  const sql = await sqlClient();
  const updated = await sql<{ id: number }>`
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
  if (patch.hand && patch.seat != null) {
    await sql`
      update njuka_seats
      set hand = ${JSON.stringify(patch.hand)}::jsonb
      where game_id = ${row.id} and seat = ${patch.seat}
    `;
  }
  return true;
}

function stale(): ApiResult {
  return { ok: false, error: "The table moved. Look again." };
}

export const createTable = createServerFn({ method: "POST" })
  .validator(nameInput)
  .handler(async ({ data }): Promise<ApiResult & { secret?: string }> => {
    const name = cleanName(data.name);
    const sql = await sqlClient();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = makeCode();
      const secret = makeSecret();
      const deal = freshDeal();
      try {
        const created = await sql<{ id: number }>`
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
        if (!game) continue;
        await sql`
          insert into njuka_seats (game_id, seat, display_name, secret, hand, is_bot)
          values (${game.id}, 0, ${name}, ${secret}, ${JSON.stringify(deal.hands[0])}::jsonb, false)
        `;
        await sql`
          insert into njuka_seats (game_id, seat, display_name, secret, hand, is_bot)
          values (${game.id}, 1, 'Grok', ${makeSecret()}, ${JSON.stringify(deal.hands[1])}::jsonb, true)
        `;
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
    const games = await sql<{ id: number; status: string }>`
      select id, status from njuka_games where code = ${code}
    `;
    const game = games[0];
    if (!game) return { ok: false, error: "No table with that code." };
    if (game.status !== "waiting") return { ok: false, error: "That table has already started." };

    const secret = makeSecret();
    let seated: { game_id: number }[] = [];
    try {
      seated = await sql<{ game_id: number }>`
        insert into njuka_seats (game_id, seat, display_name, secret, hand)
        select g.id, 1, ${name}, ${secret}, '[]'::jsonb
        from njuka_games g
        where g.id = ${game.id}
          and g.status = 'waiting'
          and not exists (select 1 from njuka_seats s where s.game_id = g.id and s.seat = 1)
        returning game_id
      `;
    } catch (error) {
      const taken = typeof error === "object" && error && "code" in error && error.code === "23505";
      if (taken) return { ok: false, error: "That seat was just taken." };
      throw error;
    }
    if (!seated[0]) return { ok: false, error: "That seat was just taken." };

    const deal = freshDeal();
    const hosts = await sql<{ display_name: string }>`
      select display_name from njuka_seats where game_id = ${game.id} and seat = 0
    `;
    const hostName = hosts[0]?.display_name ?? "Player 1";
    const started = await sql<{ id: number }>`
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
    if (!started[0]) return { ok: false, error: "That table has already started." };

    await sql`
      update njuka_seats set hand = ${JSON.stringify(deal.hands[0])}::jsonb
      where game_id = ${game.id} and seat = 0
    `;
    await sql`
      update njuka_seats set hand = ${JSON.stringify(deal.hands[1])}::jsonb
      where game_id = ${game.id} and seat = 1
    `;
    const view = await present(code, secret);
    if (!view.ok) return view;
    return { ...view, secret };
  });

export const fetchTable = createServerFn({ method: "POST" })
  .validator(seatInput)
  .handler(async ({ data }): Promise<ApiResult> => {
    return present(data.code.toUpperCase(), data.secret);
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
    const nextSeat = row.seat === 0 ? 1 : 0;
    const sql = await sqlClient();
    const names = await sql<{ seat: number; display_name: string }>`
      select seat, display_name from njuka_seats where game_id = ${row.id}
    `;
    const nextName = names.find((player) => player.seat === nextSeat)?.display_name ?? "the other player";
    const saved = await commit(row, {
      turnSeat: nextSeat,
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
      winnerSeat: row.seat === 1 ? 1 : 0,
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
      winnerSeat: row.seat === 1 ? 1 : 0,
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
    const deal = freshDeal();
    const sql = await sqlClient();
    const hosts = await sql<{ display_name: string }>`
      select display_name from njuka_seats where game_id = ${row.id} and seat = 0
    `;
    const hostName = hosts[0]?.display_name ?? "Player 1";
    const saved = await commit(row, {
      status: "active",
      turnSeat: 0,
      deck: deal.deck,
      activeCard: null,
      discardedBy: null,
      winnerSeat: null,
      notice: `New deal. ${hostName} opens.`,
    });
    if (!saved) return stale();
    await sql`
      update njuka_seats set hand = ${JSON.stringify(deal.hands[0])}::jsonb
      where game_id = ${row.id} and seat = 0
    `;
    await sql`
      update njuka_seats set hand = ${JSON.stringify(deal.hands[1])}::jsonb
      where game_id = ${row.id} and seat = 1
    `;
    return present(row.code, data.secret);
  });
