import { n as TSS_SERVER_FUNCTION, t as createServerFn } from "./ssr.mjs";
import { a as freshDealForPlayers, i as freshDeal, r as chooseDiscard, s as isWinningHand, t as cardFace } from "./rules-CPfAbJgS.mjs";
import { i as string, n as number, r as object } from "../_libs/zod.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/api-BbPf90BZ.js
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
var chatFetchInput = seatInput.extend({ after: number().int().nonnegative().max(2147483647) });
var chatSendInput = seatInput.extend({ body: string().trim().min(1).max(1e3) });
var chatVoiceInput = seatInput.extend({
	audioData: string().startsWith("data:audio/").max(15e5),
	durationSeconds: number().int().min(1).max(30)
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
	return value === 0 || value === 1 || value === 2 || value === 3 ? value : null;
}
function asStatus(value) {
	if (value === "waiting" || value === "active" || value === "finished" || value === "ended") return value;
	return "ended";
}
async function sqlClient() {
	const { getSql } = await import("./db-BEurNcSN.mjs");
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
           g.winner_seat, g.mode, g.max_players, g.notice, g.version, s.seat, s.display_name, s.hand
    from njuka_seats s
    join njuka_games g on g.id = s.game_id
    where g.code = ${code} and s.secret = ${secret}
  `)[0] ?? null;
}
async function toView(row) {
	const players = await (await sqlClient())`
    select display_name, hand, seat
    from njuka_seats
    where game_id = ${row.id}
    order by seat
  `;
	const opponent = players.filter((player) => player.seat !== row.seat)[0] ?? null;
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
	const winningHand = status === "finished" && winnerSeat != null ? winnerSeat === yourSeat ? yourHand : opponentHand : null;
	const mode = row.mode === "group" ? "group" : "private";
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
		players: players.filter((player) => asSeat(player.seat) !== null).map((player) => ({
			seat: asSeat(player.seat),
			name: player.display_name
		})),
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
	await settleBot(row.id);
	const fresh = await loadSeat(code, secret);
	if (!fresh) return {
		ok: false,
		error: "This seat is no longer at the table."
	};
	return toView(fresh);
}
async function loadBot(gameId) {
	return (await (await sqlClient())`
    select g.id, g.code, g.status, g.turn_seat, g.deck, g.active_card, g.discarded_by,
           g.winner_seat, g.mode, g.max_players, g.notice, g.version, s.seat, s.display_name, s.hand
    from njuka_seats s
    join njuka_games g on g.id = s.game_id
    where g.id = ${gameId} and s.is_bot = true
  `)[0] ?? null;
}
async function settleBot(gameId) {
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
				notice: `${bot.display_name} declared a winning hand.`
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
					seat
				});
				return;
			}
			const deck = asCards(bot.deck);
			const drawn = deck.length > 0 ? deck[deck.length - 1] : void 0;
			const rest = drawn ? deck.slice(0, -1) : deck;
			const dead = !drawn;
			if (!await commit(bot, {
				status: dead ? "finished" : "active",
				turnSeat: dead ? null : seat,
				deck: rest,
				activeCard: null,
				discardedBy: null,
				winnerSeat: null,
				notice: dead ? "The deck is empty, so the deal ends with no winner." : bot.notice,
				hand: drawn ? [...hand, drawn] : hand,
				seat
			}) || dead) return;
			lead = `${bot.display_name} drew ${cardFace(drawn)}.`;
			continue;
		}
		if (hand.length !== 4) return;
		const card = chooseDiscard(hand);
		const nextHand = hand.filter((held, index) => held !== card || hand.indexOf(card) !== index);
		await commit(bot, {
			turnSeat: seat === 0 ? 1 : 0,
			activeCard: card,
			discardedBy: seat,
			notice: lead ? `${lead} Then threw ${cardFace(card)}.` : `${bot.display_name} threw ${cardFace(card)}. Take it only if it wins, or draw.`,
			hand: nextHand,
			seat
		});
		return;
	}
}
async function commit(row, patch) {
	return (await sqlClient()).transaction(async (tx) => {
		if (!(await tx`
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
		const hands = patch.hands ?? (patch.hand && patch.seat != null ? [{
			seat: patch.seat,
			hand: patch.hand
		}] : []);
		for (const { seat, hand } of hands) await tx`
        update njuka_seats
        set hand = ${JSON.stringify(hand)}::jsonb
        where game_id = ${row.id} and seat = ${seat}
      `;
		return true;
	});
}
function stale() {
	return {
		ok: false,
		error: "The table moved. Look again."
	};
}
var createRoom_createServerFn_handler = createServerRpc({
	id: "b1be771152c03d20591086348ac5a7a0bc6cc4f89d0c27ab8443675bebbd5886",
	name: "createRoom",
	filename: "src/lib/njuka/api.ts"
}, (opts) => createRoom.__executeServer(opts));
var createRoom = createServerFn({ method: "POST" }).validator(nameInput).handler(createRoom_createServerFn_handler, async ({ data }) => {
	const name = cleanName(data.name);
	const sql = await sqlClient();
	for (let attempt = 0; attempt < 5; attempt += 1) {
		const code = makeCode();
		const secret = makeSecret();
		try {
			await sql.transaction(async (tx) => {
				const game = (await tx`
            insert into njuka_games (code, status, turn_seat, notice)
            values (${code}, 'waiting', null, ${`${name} is waiting for a friend to join.`})
            returning id
          `)[0];
				if (!game) throw new Error("Could not create the table.");
				await tx`
            insert into njuka_seats (game_id, seat, display_name, secret, hand, is_bot)
            values (${game.id}, 0, ${name}, ${secret}, '[]'::jsonb, false)
          `;
			});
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
var createGroupRoom_createServerFn_handler = createServerRpc({
	id: "9dffef5491ff7df73eabf5845e9db82eabf418f97b5b540e13d216112b5fc057",
	name: "createGroupRoom",
	filename: "src/lib/njuka/api.ts"
}, (opts) => createGroupRoom.__executeServer(opts));
var createGroupRoom = createServerFn({ method: "POST" }).validator(nameInput).handler(createGroupRoom_createServerFn_handler, async ({ data }) => {
	const name = cleanName(data.name);
	const sql = await sqlClient();
	for (let attempt = 0; attempt < 5; attempt += 1) {
		const code = makeCode();
		const secret = makeSecret();
		try {
			await sql.transaction(async (tx) => {
				const game = (await tx`
            insert into njuka_games (code, status, turn_seat, mode, max_players, notice)
            values (${code}, 'waiting', null, 'group', 4, ${`${name} is waiting for players.`})
            returning id
          `)[0];
				if (!game) throw new Error("Could not create the group game.");
				await tx`
            insert into njuka_seats (game_id, seat, display_name, secret, hand, is_bot)
            values (${game.id}, 0, ${name}, ${secret}, '[]'::jsonb, false)
          `;
			});
			const view = await present(code, secret);
			return view.ok ? {
				...view,
				secret
			} : view;
		} catch (error) {
			if (!(typeof error === "object" && error && "code" in error && error.code === "23505")) {
				console.error("createGroupRoom failed", error);
				return {
					ok: false,
					error: error instanceof Error ? error.message : "Could not create the group game."
				};
			}
		}
	}
	return {
		ok: false,
		error: "Could not open a group game. Try again."
	};
});
var startGroupGame_createServerFn_handler = createServerRpc({
	id: "a52abddf1a954b5d254313feba994afd6d2137098297ae90a2b55ce36dabd930",
	name: "startGroupGame",
	filename: "src/lib/njuka/api.ts"
}, (opts) => startGroupGame.__executeServer(opts));
var startGroupGame = createServerFn({ method: "POST" }).validator(seatInput).handler(startGroupGame_createServerFn_handler, async ({ data }) => {
	const row = await loadSeat(data.code.toUpperCase(), data.secret);
	if (!row) return {
		ok: false,
		error: "This seat is no longer at the table."
	};
	if (row.mode !== "group") return {
		ok: false,
		error: "Only group games can use group start."
	};
	if (row.seat !== 0) return {
		ok: false,
		error: "Only the host can start the game."
	};
	if (row.status !== "waiting") return {
		ok: false,
		error: "This game has already started."
	};
	const players = await (await sqlClient())`
      select seat, display_name from njuka_seats where game_id = ${row.id} order by seat
    `;
	if (players.length < 2) return {
		ok: false,
		error: "At least two players are needed to start."
	};
	const deal = freshDealForPlayers(players.length);
	if (!await commit(row, {
		status: "active",
		turnSeat: 0,
		deck: deal.deck,
		activeCard: null,
		discardedBy: null,
		winnerSeat: null,
		notice: `${players[0]?.display_name ?? "Host"} opens. Throw one card, or declare if the hand already wins.`,
		hands: players.map((player, index) => ({
			seat: player.seat,
			hand: deal.hands[index] ?? []
		}))
	})) return stale();
	return present(row.code, data.secret);
});
var createBotTable_createServerFn_handler = createServerRpc({
	id: "691d7dab10930edaae79140515bab13b871aad90b83bba3f1f5d6493c4f11f69",
	name: "createBotTable",
	filename: "src/lib/njuka/api.ts"
}, (opts) => createBotTable.__executeServer(opts));
var createBotTable = createServerFn({ method: "POST" }).validator(nameInput).handler(createBotTable_createServerFn_handler, async ({ data }) => {
	const name = cleanName(data.name);
	const sql = await sqlClient();
	for (let attempt = 0; attempt < 5; attempt += 1) {
		const code = makeCode();
		const secret = makeSecret();
		const deal = freshDeal();
		try {
			await sql.transaction(async (tx) => {
				const game = (await tx`
            insert into njuka_games (code, status, turn_seat, deck, notice)
            values (
              ${code},
              'active',
              0,
              ${JSON.stringify(deal.deck)}::jsonb,
              ${`${name} opens. Throw one card, or declare if the hand already wins.`}
            )
            returning id
          `)[0];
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
	const secret = makeSecret();
	try {
		const joined = await sql.transaction(async (tx) => {
			const game = (await tx`
          select id, status, mode, max_players from njuka_games where code = ${code} for update
        `)[0];
			if (!game) return {
				ok: false,
				error: "No table with that code."
			};
			if (game.status !== "waiting") return {
				ok: false,
				error: "That table has already started."
			};
			if (game.mode === "group") {
				const seats = await tx`
            select seat from njuka_seats where game_id = ${game.id} order by seat
          `;
				if (seats.length >= Math.min(4, game.max_players)) return {
					ok: false,
					error: "This group is already full."
				};
				const occupied = new Set(seats.map((seat) => seat.seat));
				const nextSeat = [
					0,
					1,
					2,
					3
				].find((seat) => !occupied.has(seat));
				if (nextSeat === void 0) return {
					ok: false,
					error: "This group is already full."
				};
				await tx`
            insert into njuka_seats (game_id, seat, display_name, secret, hand, is_bot)
            values (${game.id}, ${nextSeat}, ${name}, ${secret}, '[]'::jsonb, false)
          `;
				await tx`
            update njuka_games set notice = ${`Waiting for players. ${name} joined seat ${nextSeat + 1}.`} 
            where id = ${game.id} and status = 'waiting'
          `;
				return { ok: true };
			}
			const hostName = (await tx`
          select display_name from njuka_seats where game_id = ${game.id} and seat = 0
        `)[0]?.display_name ?? "Player 1";
			const deal = freshDeal();
			await tx`
          insert into njuka_seats (game_id, seat, display_name, secret, hand, is_bot)
          values (${game.id}, 1, ${name}, ${secret}, ${JSON.stringify(deal.hands[1])}::jsonb, false)
        `;
			if (!(await tx`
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
        `)[0]) throw new Error("That table has already started.");
			await tx`
          update njuka_seats set hand = ${JSON.stringify(deal.hands[0])}::jsonb
          where game_id = ${game.id} and seat = 0
        `;
			return { ok: true };
		});
		if (!joined.ok) return joined;
	} catch (error) {
		if (typeof error === "object" && error && "code" in error && error.code === "23505") return {
			ok: false,
			error: "That seat was just taken."
		};
		if (error instanceof Error && error.message === "That table has already started.") return {
			ok: false,
			error: error.message
		};
		throw error;
	}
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
var fetchChat_createServerFn_handler = createServerRpc({
	id: "3fc98aead501b10340a9df2e19f34189fd3dd683548f575c7f0ad95f7d610692",
	name: "fetchChat",
	filename: "src/lib/njuka/api.ts"
}, (opts) => fetchChat.__executeServer(opts));
var fetchChat = createServerFn({ method: "POST" }).validator(chatFetchInput).handler(fetchChat_createServerFn_handler, async ({ data }) => {
	const row = await loadSeat(data.code.toUpperCase(), data.secret);
	if (!row) return {
		ok: false,
		error: "This seat is no longer at the table."
	};
	const sql = await sqlClient();
	return {
		ok: true,
		messages: (data.after === 0 ? await sql`
          select id, seat, name, body, kind, audio_data, duration_seconds, created_at from (
            select m.id, s.seat, s.display_name as name, m.body, m.kind, m.audio_data, m.duration_seconds, m.created_at
            from njuka_messages m
            join njuka_seats s on s.id = m.seat_id
            where m.game_id = ${row.id}
            order by m.id desc
            limit 40
          ) recent order by id asc
        ` : await sql`
          select m.id, s.seat, s.display_name as name, m.body, m.kind, m.audio_data, m.duration_seconds, m.created_at
          from njuka_messages m
          join njuka_seats s on s.id = m.seat_id
          where m.game_id = ${row.id} and m.id > ${data.after}
          order by m.id asc
          limit 100
        `).map((message) => ({
			id: message.id,
			seat: asSeat(message.seat) ?? 0,
			name: message.name,
			body: message.body,
			kind: message.kind === "voice" ? "voice" : "text",
			audioData: message.audio_data,
			durationSeconds: message.duration_seconds,
			createdAt: message.created_at instanceof Date ? message.created_at.toISOString() : message.created_at
		}))
	};
});
var sendChatVoice_createServerFn_handler = createServerRpc({
	id: "c53ed9c17c508be8f886b921e2d10b7286676bef03d265c6640f00cca14a1e2b",
	name: "sendChatVoice",
	filename: "src/lib/njuka/api.ts"
}, (opts) => sendChatVoice.__executeServer(opts));
var sendChatVoice = createServerFn({ method: "POST" }).validator(chatVoiceInput).handler(sendChatVoice_createServerFn_handler, async ({ data }) => {
	const row = await loadSeat(data.code.toUpperCase(), data.secret);
	if (!row) return {
		ok: false,
		error: "This seat is no longer at the table."
	};
	const message = (await (await sqlClient())`
      insert into njuka_messages (game_id, seat_id, body, kind, audio_data, duration_seconds)
      select ${row.id}, s.id, 'Voice note', 'voice', ${data.audioData}, ${data.durationSeconds}
      from njuka_seats s
      where s.game_id = ${row.id} and s.secret = ${data.secret}
      returning id, created_at
    `)[0];
	if (!message) return {
		ok: false,
		error: "Could not send that voice note. Try again."
	};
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
			createdAt: message.created_at instanceof Date ? message.created_at.toISOString() : message.created_at
		}
	};
});
var sendChatMessage_createServerFn_handler = createServerRpc({
	id: "e1891e2a74a1ddd50b3442b71131d3fe59cc4e2a71f7ad10e2d9df3d0044551f",
	name: "sendChatMessage",
	filename: "src/lib/njuka/api.ts"
}, (opts) => sendChatMessage.__executeServer(opts));
var sendChatMessage = createServerFn({ method: "POST" }).validator(chatSendInput).handler(sendChatMessage_createServerFn_handler, async ({ data }) => {
	const row = await loadSeat(data.code.toUpperCase(), data.secret);
	if (!row) return {
		ok: false,
		error: "This seat is no longer at the table."
	};
	const message = (await (await sqlClient())`
      insert into njuka_messages (game_id, seat_id, body)
      select ${row.id}, s.id, ${data.body.trim()}
      from njuka_seats s
      where s.game_id = ${row.id} and s.secret = ${data.secret}
      returning id, created_at
    `)[0];
	if (!message) return {
		ok: false,
		error: "Could not send that message. Try again."
	};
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
			createdAt: message.created_at instanceof Date ? message.created_at.toISOString() : message.created_at
		}
	};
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
	const names = await (await sqlClient())`
      select seat, display_name from njuka_seats where game_id = ${row.id} order by seat
    `;
	const occupiedSeats = names.map((player) => player.seat);
	const nextSeat = Array.from({ length: 4 }, (_, index) => (row.seat + index + 1) % 4).find((seat) => occupiedSeats.includes(seat)) ?? row.seat;
	const nextName = names.find((player) => player.seat === nextSeat)?.display_name ?? "the other player";
	if (!await commit(row, {
		turnSeat: asSeat(nextSeat),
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
		winnerSeat: asSeat(row.seat) ?? 0,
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
		winnerSeat: asSeat(row.seat) ?? 0,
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
	const players = await (await sqlClient())`
      select seat, display_name from njuka_seats where game_id = ${row.id} order by seat
    `;
	const hostName = players[0]?.display_name ?? "Player 1";
	const deal = freshDealForPlayers(players.length);
	if (!await commit(row, {
		status: "active",
		turnSeat: 0,
		deck: deal.deck,
		activeCard: null,
		discardedBy: null,
		winnerSeat: null,
		notice: `New deal. ${hostName} opens.`,
		hands: players.map((player, index) => ({
			seat: player.seat,
			hand: deal.hands[index] ?? []
		}))
	})) return stale();
	return present(row.code, data.secret);
});
//#endregion
export { claimDiscard_createServerFn_handler, createBotTable_createServerFn_handler, createGroupRoom_createServerFn_handler, createRoom_createServerFn_handler, declareWin_createServerFn_handler, discardCard_createServerFn_handler, drawFromDeck_createServerFn_handler, endTable_createServerFn_handler, fetchChat_createServerFn_handler, fetchTable_createServerFn_handler, joinTable_createServerFn_handler, redeal_createServerFn_handler, sendChatMessage_createServerFn_handler, sendChatVoice_createServerFn_handler, startGroupGame_createServerFn_handler };
