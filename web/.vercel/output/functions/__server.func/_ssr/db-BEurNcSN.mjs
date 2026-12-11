//#region node_modules/.nitro/vite/services/ssr/assets/db-BEurNcSN.js
var _0002_njuka_default = "create table if not exists njuka_games (\n  id serial primary key,\n  code text not null unique,\n  status text not null default 'waiting',\n  turn_seat smallint,\n  deck jsonb not null default '[]'::jsonb,\n  active_card text,\n  discarded_by smallint,\n  winner_seat smallint,\n  notice text not null default '',\n  version integer not null default 1,\n  created_at timestamptz not null default now()\n);\n\ncreate table if not exists njuka_seats (\n  id serial primary key,\n  game_id integer not null references njuka_games(id) on delete cascade,\n  seat smallint not null check (seat in (0, 1)),\n  display_name text not null,\n  secret text not null unique,\n  hand jsonb not null default '[]'::jsonb,\n  unique (game_id, seat)\n);\n";
var _0003_njuka_bot_default = "alter table njuka_seats add column if not exists is_bot boolean not null default false;\n";
var _0004_njuka_chat_default = "create table if not exists njuka_messages (\n  id serial primary key,\n  game_id integer not null references njuka_games(id) on delete cascade,\n  seat_id integer not null references njuka_seats(id) on delete cascade,\n  body text not null check (char_length(body) between 1 and 1000),\n  created_at timestamptz not null default now()\n);\n\ncreate index if not exists njuka_messages_game_id_id_idx\n  on njuka_messages (game_id, id);\n";
var _0005_njuka_groups_default = "alter table njuka_games add column if not exists mode text not null default 'private';\nalter table njuka_games add column if not exists max_players smallint not null default 2;\n\nalter table njuka_seats drop constraint if exists njuka_seats_seat_check;\nalter table njuka_seats add constraint njuka_seats_seat_check check (seat in (0, 1, 2, 3));\n";
var _0006_njuka_chat_voice_default = "alter table njuka_messages\n  add column if not exists kind text not null default 'text',\n  add column if not exists audio_data text,\n  add column if not exists duration_seconds smallint;\n\nalter table njuka_messages\n  drop constraint if exists njuka_messages_kind_check;\n\nalter table njuka_messages\n  add constraint njuka_messages_kind_check check (kind in ('text', 'voice'));\n";
/**
* Migration bookkeeping shared by the two appliers — `scripts/migrate.mjs`
* (deploy, `readdir`) and `src/lib/db.ts` (PGLite preview, `import.meta.glob`).
*
* Applied files are keyed by BASENAME, so the same file applies once no matter
* which directory it is globbed from. That is what makes the auth schema safe to
* copy from `migrations/auth/` into `migrations/` when an app turns sign-in on:
* a database that already has `0001_auth.sql` will not re-run it.
*
* Neither applier descends into subdirectories, so `migrations/auth/*.sql` is
* out of scope for both until it is copied up.
*/
/**
* The `_migrations` key for a migration path (or bare filename).
* @param {string} path
* @returns {string}
*/
function migrationName(path) {
	return path.split("/").pop() ?? path;
}
/**
* @param {string} path
* @returns {boolean}
*/
function isMigrationFile(path) {
	return path.endsWith(".sql");
}
/**
* Migrations in `paths` that are not yet in `applied`, in apply order.
* Non-`.sql` entries (a `readdir` also yields `migrations/auth/`) are dropped.
* @param {Iterable<string>} paths
* @param {Iterable<string>} applied
* @returns {Array<{ name: string, path: string }>}
*/
function pendingMigrations(paths, applied) {
	const done = new Set(applied);
	return [...paths].filter(isMigrationFile).map((path) => ({
		name: migrationName(path),
		path
	})).sort((a, b) => a.name.localeCompare(b.name)).filter(({ name }) => !done.has(name));
}
var rawDatabaseUrl = typeof process !== "undefined" ? process.env.DATABASE_URL : void 0;
var databaseUrl = rawDatabaseUrl && rawDatabaseUrl.trim() ? rawDatabaseUrl : void 0;
/**
* Active backend: real **Neon** when `DATABASE_URL` is set (deployed / configured
* sandbox), otherwise a local embedded **PGLite** (Postgres compiled to WASM) so
* the app has a working database even with nothing configured — the live preview
* included. Swap in Neon later by just setting `DATABASE_URL`; no code changes.
*/
var dbSource = process.env.GROK_PREVIEW === "1" ? "pglite" : databaseUrl ? "neon" : "pglite";
/**
* Init state lives on globalThis as promises: dev HMR creates new instances of
* this module, and two instances racing module-level state would open a second
* pool or run two concurrent PGLite migration passes (whose duplicate
* `_migrations` insert rejects — and would get memoized, poisoning every later
* `getSql()`). A failed init clears its slot so the next call retries.
*/
var globalRef = globalThis;
/**
* Result-type parity: Postgres sends every value as text plus a type OID — the
* JS value is the DRIVER's parsing choice, and pg and PGLite disagree (pg:
* int8 -> string, date -> local-midnight Date; PGLite: int8 -> BigInt, which
* JSON.stringify rejects, date -> UTC Date). Normalize both so preview and
* production return identical, JSON-safe shapes:
*   int8/bigint (incl. count(*)) -> number (past 2^53 loses precision — cast
*                                   `::text` if you ever need huge integers)
*   date                         -> 'YYYY-MM-DD' string
*   interval                     -> Postgres interval text
* numeric already comes back as a string on both (arbitrary precision).
*/
var OID_INT8 = 20;
var OID_DATE = 1082;
var OID_INTERVAL = 1186;
var identity = (v) => v;
/** Wrap a query runner in the tagged-template + `.query()` `Sql` surface. */
function toSql(run, transact) {
	const sql = (async (strings, ...values) => {
		let text = strings[0];
		for (let i = 0; i < values.length; i += 1) text += `$${i + 1}${strings[i + 1]}`;
		return run(text, values);
	});
	sql.query = (text, params = []) => run(text, params);
	sql.transaction = transact;
	return sql;
}
function createNeonSql() {
	globalRef.__pgSqlPromise__ ??= (async () => {
		const { Pool, types } = await import("../_libs/pg.mjs").then((n) => n.t);
		types.setTypeParser(OID_INT8, Number);
		types.setTypeParser(OID_DATE, identity);
		types.setTypeParser(OID_INTERVAL, identity);
		const pool = new Pool({ connectionString: databaseUrl });
		const fromClient = (client) => toSql(async (text, params) => {
			return (await client.query(text, params)).rows;
		}, async (work) => work(fromClient(client)));
		return toSql(async (text, params) => {
			return (await pool.query(text, params)).rows;
		}, async (work) => {
			const client = await pool.connect();
			try {
				await client.query("BEGIN");
				const result = await work(fromClient(client));
				await client.query("COMMIT");
				return result;
			} catch (error) {
				await client.query("ROLLBACK").catch(() => void 0);
				throw error;
			} finally {
				client.release();
			}
		});
	})().catch((err) => {
		globalRef.__pgSqlPromise__ = void 0;
		throw err;
	});
	return globalRef.__pgSqlPromise__;
}
async function createPgliteSql() {
	globalRef.__pgliteInstance__ ??= (async () => {
		const { PGlite } = await import("../_libs/electric-sql__pglite.mjs").then((n) => n.t);
		const pg = new PGlite({ parsers: {
			[OID_INT8]: Number,
			[OID_DATE]: identity,
			[OID_INTERVAL]: identity
		} });
		await pg.waitReady;
		await pg.exec("create table if not exists _migrations (name text primary key, applied_at timestamptz not null default now())");
		return pg;
	})().catch((err) => {
		globalRef.__pgliteInstance__ = void 0;
		throw err;
	});
	const pg = await globalRef.__pgliteInstance__;
	const migrate = async () => {
		const migrations = /* #__PURE__ */ Object.assign({
			"/migrations/0002_njuka.sql": _0002_njuka_default,
			"/migrations/0003_njuka_bot.sql": _0003_njuka_bot_default,
			"/migrations/0004_njuka_chat.sql": _0004_njuka_chat_default,
			"/migrations/0005_njuka_groups.sql": _0005_njuka_groups_default,
			"/migrations/0006_njuka_chat_voice.sql": _0006_njuka_chat_voice_default
		});
		const done = (await pg.query("select name from _migrations")).rows.map((r) => r.name);
		for (const { name, path } of pendingMigrations(Object.keys(migrations), done)) await pg.transaction(async (tx) => {
			await tx.exec(migrations[path]);
			await tx.query("insert into _migrations (name) values ($1)", [name]);
		});
	};
	const pass = (globalRef.__pgliteMigrateChain__ ?? Promise.resolve()).catch(() => void 0).then(migrate);
	globalRef.__pgliteMigrateChain__ = pass;
	await pass;
	const fromTransaction = (tx) => toSql(async (text, params) => {
		return (await tx.query(text, params)).rows;
	}, async (work) => work(fromTransaction(tx)));
	return toSql(async (text, params) => {
		return (await pg.query(text, params)).rows;
	}, async (work) => pg.transaction((tx) => work(fromTransaction(tx))));
}
var sqlPromise = null;
async function createSql() {
	if (typeof window !== "undefined") throw new Error("@/lib/db is server-only — call getSql() from a createServerFn handler or a server route loader, never from client code.");
	return dbSource === "neon" ? createNeonSql() : createPgliteSql();
}
/**
* Get the shared, **server-only** SQL client. Neon when `DATABASE_URL` is set,
* otherwise the local PGLite fallback. Memoized — safe to call per request.
*
* Schema comes from `migrations/*.sql`, auto-applied before the first query on
* both backends — define tables there, never inline in server functions.
*/
function getSql() {
	sqlPromise ??= createSql().catch((err) => {
		sqlPromise = null;
		throw err;
	});
	return sqlPromise;
}
/**
* Finish DB bootstrap before the server handles traffic.
*
* - **PGLite** (preview / no `DATABASE_URL`): open the in-memory DB and apply
*   `migrations/*.sql`. Idempotent — concurrent callers share one promise.
* - **Neon**: no-op (pool is created lazily on first query).
*
* Vite `configureServer` awaits this at dev startup; production imports of this
* module kick it off immediately (see bottom of file).
*/
function ensureDbReady() {
	if (dbSource !== "pglite") return Promise.resolve();
	return getSql().then(() => void 0);
}
var globalBoot = globalThis;
if (typeof window === "undefined" && dbSource === "pglite") globalBoot.__pgBootstrapPromise__ ??= ensureDbReady().catch((err) => {
	globalBoot.__pgBootstrapPromise__ = void 0;
	console.error("[db] PGLite bootstrap failed:", err);
	throw err;
});
//#endregion
export { getSql };
