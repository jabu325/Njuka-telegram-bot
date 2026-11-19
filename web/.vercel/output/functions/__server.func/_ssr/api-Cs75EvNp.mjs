import { n as TSS_SERVER_FUNCTION, t as createServerFn } from "./ssr.mjs";
import { a as isWinningHand, r as freshDeal, t as cardFace } from "./rules-B2Ifqrra.mjs";
import { i as string, r as object } from "../_libs/zod.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/api-Cs75EvNp.js
var createServerRpc = (serverFnMeta, splitImportFn) => {
	const url = "/_serverFn/" + serverFnMeta.id;
	return Object.assign(splitImportFn, {
		url,
		serverFnMeta,
		[TSS_SERVER_FUNCTION]: true
	});
};
var nameInput = object({ name: string().trim().min(1).max(18) });
var joinInput = object({
	name: string().trim().min(1).max(18),
	code: string().trim().min(4).max(8)
});
var seatInput = object({
	code: string().trim().min(4).max(8),
	secret: string().trim().min(16).max(80)
});
var discardInput = seatInput.extend({ card: string().trim().min(2).max(3) });
function cleanName(raw) {
	return raw.replace(/\s+/g, " ").replace(/[^\p{L}\p{N} '.-]/gu, "").trim().slice(0, 18) || "Player";
}
function asCards(value) {
	const source = typeof value === "string" ? safeParse(value) : value;
	if (!Array.isArray(source)) return [];
	return source.filter((card) => typeof card === "string");
}
function safeParse(value) {
	try {
		return JSON.parse(value);
	} catch {
		return null;
	}
}
function asSeat(value) {
	return value === 0 || value === 1 ? value : null;
}
function asStatus(value) {
	if (value === "waiting" || value === "active" || value === "finished" || value === "ended") return value;
	return "ended";
}
async function sqlClient() {
	const { getSql } = await import("./db-Durfjago.mjs");
	return getSql();
}
function makeCode() {
	const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
	const bytes = /* @__PURE__ */ new Uint8Array(6);
	crypto.getRandomValues(bytes);
	return [...bytes].map((byte) => alphabet[byte % 32]).join("");
}
function makeSecret() {
	const bytes = /* @__PURE__ */ new Uint8Array(24);
	crypto.getRandomValues(bytes);
	return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
async function loadSeat(code, secret) {
	return (await (await sqlClient())`
    select g.id, g.code, g.status, g.turn_seat, g.deck, g.active_card, g.discarded_by,
           g.winner_seat, g.notice, g.version, s.seat, s.display_name, s.hand
    from njuka_seats s
    join njuka_games g on g.id = s.game_id
    where g.code = ${code} and s.secret = ${secret}
  `)[0] ?? null;
}
async function toView(row) {
	const opponent = (await (await sqlClient())`
    select display_name, hand, seat
    from njuka_seats
    where game_id = ${row.id} and seat <> ${row.seat}
  `)[0] ?? null;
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
	const winningHand = status === "finished" && winnerSeat != null ? winnerSeat === yourSeat ? yourHand : opponentHand : null;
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
		youCanDeclareWin
	};
}
async function present(code, secret) {
	const row = await loadSeat(code, secret);
	if (!row) return {
		ok: false,
		error: "This seat is no longer at the table."
	};
	return toView(row);
}
async function commit(row, patch) {
	const sql = await sqlClient();
	if (!(await sql`
    update njuka_games
    set version = version + 1,
        status = ${patch.status ?? row.status},
        turn_seat = ${patch.turnSeat === void 0 ? row.turn_seat : patch.turnSeat},
        deck = ${JSON.stringify(patch.deck ?? asCards(row.deck))}::jsonb,
        active_card = ${patch.activeCard === void 0 ? row.active_card : patch.activeCard},
        discarded_by = ${patch.discardedBy === void 0 ? row.discarded_by : patch.discardedBy},
        winner_seat = ${patch.winnerSeat === void 0 ? row.winner_seat : patch.winnerSeat},
        notice = ${patch.notice ?? row.notice}
    where id = ${row.id} and version = ${row.version}
    returning id
  `)[0]) return false;
	if (patch.hand && patch.seat != null) await sql`
      update njuka_seats
      set hand = ${JSON.stringify(patch.hand)}::jsonb
      where game_id = ${row.id} and seat = ${patch.seat}
    `;
	return true;
}
function stale() {
	return {
		ok: false,
		error: "The table moved. Look again."
	};
}
var createTable_createServerFn_handler = createServerRpc({
	id: "0c56ccbac085a95f6a0e0d940aaf44040b68ecb1da7abac3aee50be36c0175c5",
	name: "createTable",
	filename: "src/lib/njuka/api.ts"
}, (opts) => createTable.__executeServer(opts));
var createTable = createServerFn({ method: "POST" }).validator(nameInput).handler(createTable_createServerFn_handler, async ({ data }) => {
	const name = cleanName(data.name);
	const sql = await sqlClient();
	for (let attempt = 0; attempt < 5; attempt += 1) {
		const code = makeCode();
		const secret = makeSecret();
		try {
			const game = (await sql`
          insert into njuka_games (code, status, notice)
          values (${code}, 'waiting', 'Waiting for the second player.')
          returning id
        `)[0];
			if (!game) continue;
			await sql`
          insert into njuka_seats (game_id, seat, display_name, secret, hand)
          values (${game.id}, 0, ${name}, ${secret}, '[]'::jsonb)
        `;
			const view = await present(code, secret);
			if (!view.ok) return view;
			return {
				...view,
				secret
			};
		} catch (error) {
			if (!(typeof error === "object" && error && "code" in error && error.code === "23505")) throw error;
		}
	}
	return {
		ok: false,
		error: "Could not open a table. Try again."
	};
});
var joinTable_createServerFn_handler = createServerRpc({
	id: "729490b89a4469f5e276811402877d28daa4b53bab7882ccae691baa8bda08d0",
	name: "joinTable",
	filename: "src/lib/njuka/api.ts"
}, (opts) => joinTable.__executeServer(opts));
var joinTable = createServerFn({ method: "POST" }).validator(joinInput).handler(joinTable_createServerFn_handler, async ({ data }) => {
	const name = cleanName(data.name);
	const code = data.code.toUpperCase().replace(/[^A-Z0-9]/g, "");
	const sql = await sqlClient();
	const game = (await sql`
      select id, status from njuka_games where code = ${code}
    `)[0];
	if (!game) return {
		ok: false,
		error: "No table with that code."
	};
	if (game.status !== "waiting") return {
		ok: false,
		error: "That table has already started."
	};
	const secret = makeSecret();
	let seated = [];
	try {
		seated = await sql`
        insert into njuka_seats (game_id, seat, display_name, secret, hand)
        select g.id, 1, ${name}, ${secret}, '[]'::jsonb
        from njuka_games g
        where g.id = ${game.id}
          and g.status = 'waiting'
          and not exists (select 1 from njuka_seats s where s.game_id = g.id and s.seat = 1)
        returning game_id
      `;
	} catch (error) {
		if (typeof error === "object" && error && "code" in error && error.code === "23505") return {
			ok: false,
			error: "That seat was just taken."
		};
		throw error;
	}
	if (!seated[0]) return {
		ok: false,
		error: "That seat was just taken."
	};
	const deal = freshDeal();
	const hostName = (await sql`
      select display_name from njuka_seats where game_id = ${game.id} and seat = 0
    `)[0]?.display_name ?? "Player 1";
	if (!(await sql`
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
    `)[0]) return {
		ok: false,
		error: "That table has already started."
	};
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
	return {
		...view,
		secret
	};
});
var fetchTable_createServerFn_handler = createServerRpc({
	id: "6f867023c7f9162ae814809ab6f54a7d15a977efd1f8c5c67a521c4083472e55",
	name: "fetchTable",
	filename: "src/lib/njuka/api.ts"
}, (opts) => fetchTable.__executeServer(opts));
var fetchTable = createServerFn({ method: "POST" }).validator(seatInput).handler(fetchTable_createServerFn_handler, async ({ data }) => {
	return present(data.code.toUpperCase(), data.secret);
});
var discardCard_createServerFn_handler = createServerRpc({
	id: "d7dafe63d7e5f8bcdf12e8136698d04acc1f29d67be7fd2c8d1d1cfe14c6ef9a",
	name: "discardCard",
	filename: "src/lib/njuka/api.ts"
}, (opts) => discardCard.__executeServer(opts));
var discardCard = createServerFn({ method: "POST" }).validator(discardInput).handler(discardCard_createServerFn_handler, async ({ data }) => {
	const row = await loadSeat(data.code.toUpperCase(), data.secret);
	if (!row) return {
		ok: false,
		error: "This seat is no longer at the table."
	};
	const hand = asCards(row.hand);
	const card = data.card.toUpperCase();
	if (row.status !== "active") return {
		ok: false,
		error: "This deal is already over."
	};
	if (row.turn_seat !== row.seat) return {
		ok: false,
		error: "Not your turn."
	};
	if (row.active_card) return {
		ok: false,
		error: "Answer the discard first."
	};
	if (hand.length !== 4) return {
		ok: false,
		error: "You can only throw when you hold four cards."
	};
	if (!hand.includes(card)) return {
		ok: false,
		error: "That card is not in your hand."
	};
	const nextHand = hand.filter((held, index) => held !== card || hand.indexOf(card) !== index);
	const nextSeat = row.seat === 0 ? 1 : 0;
	const nextName = (await (await sqlClient())`
      select seat, display_name from njuka_seats where game_id = ${row.id}
    `).find((player) => player.seat === nextSeat)?.display_name ?? "the other player";
	if (!await commit(row, {
		turnSeat: nextSeat,
		activeCard: card,
		discardedBy: row.seat,
		notice: `${row.display_name} threw ${cardFace(card)}. ${nextName} may take it only to win, or draw.`,
		hand: nextHand,
		seat: row.seat
	})) return stale();
	return present(row.code, data.secret);
});
var claimDiscard_createServerFn_handler = createServerRpc({
	id: "41271a4b8d0d155612a2fc99e162da4f58ecd705c4091c019b364ba9b1b9b6bc",
	name: "claimDiscard",
	filename: "src/lib/njuka/api.ts"
}, (opts) => claimDiscard.__executeServer(opts));
var claimDiscard = createServerFn({ method: "POST" }).validator(seatInput).handler(claimDiscard_createServerFn_handler, async ({ data }) => {
	const row = await loadSeat(data.code.toUpperCase(), data.secret);
	if (!row) return {
		ok: false,
		error: "This seat is no longer at the table."
	};
	const hand = asCards(row.hand);
	if (row.status !== "active" || row.turn_seat !== row.seat || !row.active_card) return {
		ok: false,
		error: "There is no discard for you to take."
	};
	const winning = [...hand, row.active_card];
	if (!isWinningHand(winning)) return {
		ok: false,
		error: "You can only take that card if it completes the hand."
	};
	if (!await commit(row, {
		status: "finished",
		turnSeat: null,
		activeCard: null,
		discardedBy: null,
		winnerSeat: row.seat === 1 ? 1 : 0,
		notice: `${row.display_name} took ${cardFace(row.active_card)} and won.`,
		hand: winning,
		seat: row.seat
	})) return stale();
	return present(row.code, data.secret);
});
var drawFromDeck_createServerFn_handler = createServerRpc({
	id: "a144669805c1a2fa102281e73b25f3f99505c1227ccfe64ab524e365ac717f1b",
	name: "drawFromDeck",
	filename: "src/lib/njuka/api.ts"
}, (opts) => drawFromDeck.__executeServer(opts));
var drawFromDeck = createServerFn({ method: "POST" }).validator(seatInput).handler(drawFromDeck_createServerFn_handler, async ({ data }) => {
	const row = await loadSeat(data.code.toUpperCase(), data.secret);
	if (!row) return {
		ok: false,
		error: "This seat is no longer at the table."
	};
	if (row.status !== "active" || row.turn_seat !== row.seat || !row.active_card) return {
		ok: false,
		error: "There is no discard to pass on."
	};
	const deck = asCards(row.deck);
	const hand = asCards(row.hand);
	const drawn = deck.length > 0 ? deck[deck.length - 1] : void 0;
	const rest = drawn ? deck.slice(0, -1) : deck;
	const nextHand = drawn ? [...hand, drawn] : hand;
	const dead = !drawn;
	if (!await commit(row, {
		status: dead ? "finished" : "active",
		turnSeat: dead ? null : asSeat(row.turn_seat),
		deck: rest,
		activeCard: null,
		discardedBy: null,
		winnerSeat: null,
		notice: dead ? "The deck is empty, so the deal ends with no winner." : `${row.display_name} let ${cardFace(row.active_card)} die and drew ${cardFace(drawn)}. Throw one card, or declare.`,
		hand: nextHand,
		seat: row.seat
	})) return stale();
	return present(row.code, data.secret);
});
var declareWin_createServerFn_handler = createServerRpc({
	id: "4131be38f5eb691726a83c6ab8c5897b1c93c921cefa1914914378cef17fbe34",
	name: "declareWin",
	filename: "src/lib/njuka/api.ts"
}, (opts) => declareWin.__executeServer(opts));
var declareWin = createServerFn({ method: "POST" }).validator(seatInput).handler(declareWin_createServerFn_handler, async ({ data }) => {
	const row = await loadSeat(data.code.toUpperCase(), data.secret);
	if (!row) return {
		ok: false,
		error: "This seat is no longer at the table."
	};
	const hand = asCards(row.hand);
	if (row.status !== "active") return {
		ok: false,
		error: "This deal is already over."
	};
	if (!isWinningHand(hand)) return {
		ok: false,
		error: "That is not a winning hand."
	};
	if (!await commit(row, {
		status: "finished",
		turnSeat: null,
		activeCard: null,
		discardedBy: null,
		winnerSeat: row.seat === 1 ? 1 : 0,
		notice: `${row.display_name} declared a winning hand.`
	})) return stale();
	return present(row.code, data.secret);
});
var endTable_createServerFn_handler = createServerRpc({
	id: "7e8be7ce588392d47f2328fe463cb904960757d706bc56dfb5eb47f8e5f67349",
	name: "endTable",
	filename: "src/lib/njuka/api.ts"
}, (opts) => endTable.__executeServer(opts));
var endTable = createServerFn({ method: "POST" }).validator(seatInput).handler(endTable_createServerFn_handler, async ({ data }) => {
	const row = await loadSeat(data.code.toUpperCase(), data.secret);
	if (!row) return {
		ok: false,
		error: "This seat is no longer at the table."
	};
	if (row.status === "ended") return present(row.code, data.secret);
	if (!await commit(row, {
		status: "ended",
		turnSeat: null,
		activeCard: null,
		discardedBy: null,
		notice: `${row.display_name} ended the table.`
	})) return stale();
	return present(row.code, data.secret);
});
var redeal_createServerFn_handler = createServerRpc({
	id: "ccb0594ad651d50ad938122bb1c1339e6414df6545e7690117939c2eabdf0880",
	name: "redeal",
	filename: "src/lib/njuka/api.ts"
}, (opts) => redeal.__executeServer(opts));
var redeal = createServerFn({ method: "POST" }).validator(seatInput).handler(redeal_createServerFn_handler, async ({ data }) => {
	const row = await loadSeat(data.code.toUpperCase(), data.secret);
	if (!row) return {
		ok: false,
		error: "This seat is no longer at the table."
	};
	if (row.status !== "finished") return {
		ok: false,
		error: "Finish this deal before starting another."
	};
	const deal = freshDeal();
	const sql = await sqlClient();
	const hostName = (await sql`
      select display_name from njuka_seats where game_id = ${row.id} and seat = 0
    `)[0]?.display_name ?? "Player 1";
	if (!await commit(row, {
		status: "active",
		turnSeat: 0,
		deck: deal.deck,
		activeCard: null,
		discardedBy: null,
		winnerSeat: null,
		notice: `New deal. ${hostName} opens.`
	})) return stale();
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
//#endregion
export { claimDiscard_createServerFn_handler, createTable_createServerFn_handler, declareWin_createServerFn_handler, discardCard_createServerFn_handler, drawFromDeck_createServerFn_handler, endTable_createServerFn_handler, fetchTable_createServerFn_handler, joinTable_createServerFn_handler, redeal_createServerFn_handler };
