import { o as __toESM } from "../_runtime.mjs";
import { b as require_jsx_runtime, q as require_react } from "../_libs/@tanstack/react-router+[...].mjs";
import { n as TSS_SERVER_FUNCTION, r as getServerFnById, t as createServerFn } from "./ssr.mjs";
import { c as suitSymbol, i as isRed, n as cardLabel, o as rankOf, s as sortHand, t as cardFace } from "./rules-B2Ifqrra.mjs";
import { i as string, r as object } from "../_libs/zod.mjs";
import { n as RotateCcw, r as Copy } from "../_libs/lucide-react.mjs";
import { t as clsx } from "../_libs/clsx.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/routes-OXduFqXI.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var createSsrRpc = (functionId) => {
	const url = "/_serverFn/" + functionId;
	const serverFnMeta = { id: functionId };
	const fn = async (...args) => {
		return (await getServerFnById(functionId, { origin: "server" }))(...args);
	};
	return Object.assign(fn, {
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
var createTable = createServerFn({ method: "POST" }).validator(nameInput).handler(createSsrRpc("0c56ccbac085a95f6a0e0d940aaf44040b68ecb1da7abac3aee50be36c0175c5"));
var joinTable = createServerFn({ method: "POST" }).validator(joinInput).handler(createSsrRpc("729490b89a4469f5e276811402877d28daa4b53bab7882ccae691baa8bda08d0"));
var fetchTable = createServerFn({ method: "POST" }).validator(seatInput).handler(createSsrRpc("6f867023c7f9162ae814809ab6f54a7d15a977efd1f8c5c67a521c4083472e55"));
var discardCard = createServerFn({ method: "POST" }).validator(discardInput).handler(createSsrRpc("d7dafe63d7e5f8bcdf12e8136698d04acc1f29d67be7fd2c8d1d1cfe14c6ef9a"));
var claimDiscard = createServerFn({ method: "POST" }).validator(seatInput).handler(createSsrRpc("41271a4b8d0d155612a2fc99e162da4f58ecd705c4091c019b364ba9b1b9b6bc"));
var drawFromDeck = createServerFn({ method: "POST" }).validator(seatInput).handler(createSsrRpc("a144669805c1a2fa102281e73b25f3f99505c1227ccfe64ab524e365ac717f1b"));
var declareWin = createServerFn({ method: "POST" }).validator(seatInput).handler(createSsrRpc("4131be38f5eb691726a83c6ab8c5897b1c93c921cefa1914914378cef17fbe34"));
var endTable = createServerFn({ method: "POST" }).validator(seatInput).handler(createSsrRpc("7e8be7ce588392d47f2328fe463cb904960757d706bc56dfb5eb47f8e5f67349"));
var redeal = createServerFn({ method: "POST" }).validator(seatInput).handler(createSsrRpc("ccb0594ad651d50ad938122bb1c1339e6414df6545e7690117939c2eabdf0880"));
var SEAT_KEY = "njuka-seat";
var NAME_KEY = "njuka-name";
function cn(...parts) {
	return clsx(parts);
}
function readSeat() {
	try {
		const raw = localStorage.getItem(SEAT_KEY);
		if (!raw) return null;
		const parsed = JSON.parse(raw);
		if (!parsed.code || !parsed.secret) return null;
		return parsed;
	} catch {
		return null;
	}
}
function NjukaApp() {
	const [name, setName] = (0, import_react.useState)("");
	const [code, setCode] = (0, import_react.useState)("");
	const [seat, setSeat] = (0, import_react.useState)(null);
	const [view, setView] = (0, import_react.useState)(null);
	const [error, setError] = (0, import_react.useState)("");
	const [busy, setBusy] = (0, import_react.useState)(false);
	const [copied, setCopied] = (0, import_react.useState)(false);
	const [ready, setReady] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => {
		const storedName = localStorage.getItem(NAME_KEY) ?? "";
		setName(storedName);
		const stored = readSeat();
		if (!stored) {
			setReady(true);
			return;
		}
		setSeat(stored);
		fetchTable({ data: stored }).then((result) => {
			if (result.ok) setView(result);
			else {
				localStorage.removeItem(SEAT_KEY);
				setSeat(null);
			}
			setReady(true);
		});
	}, []);
	(0, import_react.useEffect)(() => {
		if (!seat) return;
		let stop = false;
		const tick = async () => {
			if (stop || busy) return;
			const result = await fetchTable({ data: seat });
			if (stop || !result.ok) return;
			setView(result);
		};
		const id = window.setInterval(() => void tick(), 1500);
		return () => {
			stop = true;
			window.clearInterval(id);
		};
	}, [seat, busy]);
	async function run(action, keepSeat = true) {
		setBusy(true);
		setError("");
		try {
			const result = await action();
			if (!result.ok) {
				setError(result.error);
				return;
			}
			if (result.secret) {
				const next = {
					code: result.code,
					secret: result.secret
				};
				localStorage.setItem(SEAT_KEY, JSON.stringify(next));
				setSeat(next);
			} else if (!keepSeat) {
				localStorage.removeItem(SEAT_KEY);
				setSeat(null);
			}
			setView(result);
		} catch {
			setError("The table did not answer. Try again.");
		} finally {
			setBusy(false);
		}
	}
	function rememberName(value) {
		setName(value);
		localStorage.setItem(NAME_KEY, value);
	}
	async function copyCode(value) {
		try {
			await navigator.clipboard.writeText(value);
			setCopied(true);
			window.setTimeout(() => setCopied(false), 1600);
		} catch {
			setCopied(false);
		}
	}
	if (!ready) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("main", {
		className: "grid min-h-screen place-items-center bg-felt-deep text-cream",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "font-display text-2xl",
			children: "Shuffling…"
		})
	});
	if (!view || !seat) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
		className: "mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-8 px-5 py-10",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
				className: "space-y-2",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs font-medium tracking-widest text-brass uppercase",
						children: "Two players"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
						className: "text-5xl text-cream",
						children: "Njuka"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-pretty text-muted",
						children: "Four cards. One pair, and two ranks that sit next to each other. Ace is low, beside the two."
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
				className: "space-y-4 rounded-3xl bg-felt px-5 py-6 shadow-lg",
				onSubmit: (event) => {
					event.preventDefault();
					const trimmed = name.trim();
					if (!trimmed) {
						setError("Type a name so the other player knows who sat down.");
						return;
					}
					run(() => createTable({ data: { name: trimmed } }));
				},
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "block space-y-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-sm text-muted",
							children: "Your name"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							value: name,
							maxLength: 18,
							autoComplete: "nickname",
							onChange: (event) => rememberName(event.target.value),
							className: "w-full rounded-xl border border-brass/40 bg-felt-deep px-4 py-3 text-cream outline-none focus:border-brass",
							placeholder: "What should we call you?"
						})]
					}),
					error ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm text-suit",
						children: error
					}) : null,
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "submit",
						disabled: busy,
						className: "w-full rounded-xl bg-brass px-4 py-3 font-medium text-ink disabled:opacity-60",
						children: "Open a table"
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
				className: "space-y-4",
				onSubmit: (event) => {
					event.preventDefault();
					const trimmed = name.trim();
					if (!trimmed || code.trim().length < 4) {
						setError("Need your name and the table code.");
						return;
					}
					run(() => joinTable({ data: {
						name: trimmed,
						code
					} }));
				},
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
					className: "block space-y-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-sm text-muted",
						children: "Join with a code"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						value: code,
						maxLength: 8,
						onChange: (event) => setCode(event.target.value.toUpperCase()),
						className: "w-full rounded-xl border border-brass/40 bg-felt-deep px-4 py-3 tracking-widest text-cream uppercase outline-none focus:border-brass",
						placeholder: "ABC234"
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "submit",
					disabled: busy,
					className: "w-full rounded-xl border border-brass/50 px-4 py-3 font-medium text-cream disabled:opacity-60",
					children: "Sit down"
				})]
			})
		]
	});
	if (view.status === "waiting") return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
		className: "mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-8 px-5 py-10",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
				className: "space-y-2",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs font-medium tracking-widest text-brass uppercase",
						children: "Waiting"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
						className: "text-4xl",
						children: "Share this code"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-pretty text-muted",
						children: "The other player opens Njuka and sits down with it. You deal once they arrive."
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "font-display text-5xl tracking-widest text-brass tabular-nums",
				children: view.code
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => void copyCode(view.code),
					className: "inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-brass px-4 py-3 font-medium text-ink",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, {
						className: "size-4",
						"aria-hidden": true
					}), copied ? "Copied" : "Copy code"]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					disabled: busy,
					onClick: () => void run(async () => {
						const result = await endTable({ data: seat });
						if (result.ok) {
							localStorage.removeItem(SEAT_KEY);
							setSeat(null);
							setView(null);
						}
						return result;
					}),
					className: "rounded-xl border border-brass/40 px-4 py-3 text-cream",
					children: "Cancel"
				})]
			}),
			error ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-sm text-suit",
				children: error
			}) : null
		]
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Table, {
		view,
		busy,
		error,
		onDiscard: (card) => void run(() => discardCard({ data: {
			...seat,
			card
		} })),
		onDraw: () => void run(() => drawFromDeck({ data: seat })),
		onClaim: () => void run(() => claimDiscard({ data: seat })),
		onWin: () => void run(() => declareWin({ data: seat })),
		onRedeal: () => void run(() => redeal({ data: seat })),
		onEnd: () => void run(async () => {
			const result = await endTable({ data: seat });
			if (result.ok) {
				localStorage.removeItem(SEAT_KEY);
				setSeat(null);
				setView(null);
			}
			return result;
		})
	});
}
function Table({ view, busy, error, onDiscard, onDraw, onClaim, onWin, onRedeal, onEnd }) {
	const yourTurn = view.turnSeat === view.yourSeat && view.status === "active";
	const opponentLabel = view.opponentName ?? "Opponent";
	const headline = view.status === "ended" ? "Table closed" : view.status === "finished" ? view.winnerSeat == null ? "No winner" : view.winnerSeat === view.yourSeat ? "You won" : `${opponentLabel} won` : yourTurn ? "Your turn" : `${opponentLabel}'s turn`;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
		className: "mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-4 px-4 py-4 sm:px-6 sm:py-6",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
				className: "flex items-center justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "text-xs tracking-widest text-brass uppercase",
					children: ["Njuka · ", view.code]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					className: "text-3xl",
					children: headline
				})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: onEnd,
					className: "rounded-xl border border-brass/40 px-3 py-2 text-sm text-muted",
					children: "Leave"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "felt rounded-4xl border border-brass/30 px-4 py-5 shadow-inner sm:px-8",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mb-5 flex items-center justify-between gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm text-muted",
							children: opponentLabel
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-xs text-brass",
							children: [view.opponentCards, " cards"]
						})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex justify-end",
							"aria-hidden": true,
							children: Array.from({ length: Math.max(view.opponentCards, 0) }).map((_, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CardBack, { className: index === 0 ? "" : "-ml-5" }, index))
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 items-center justify-items-center gap-4 py-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pile, {
							label: "Deck",
							count: view.deckCount
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-col items-center gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs tracking-wider text-muted uppercase",
								children: "Discard"
							}), view.activeCard ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PlayingCard, { card: view.activeCard }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "grid h-28 w-20 place-items-center rounded-xl border border-dashed border-brass/40 text-xs text-muted",
								children: "Empty"
							})]
						})]
					}),
					view.status === "finished" && view.winningHand ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-2 space-y-3 text-center",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm text-brass",
							children: "Winning hand"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex flex-wrap justify-center gap-2",
							children: sortHand(view.winningHand).map((card) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PlayingCard, { card }, card))
						})]
					}) : null
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "space-y-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-baseline justify-between",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "text-xl",
							children: view.yourName
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm text-muted",
							children: view.status === "finished" ? view.winnerSeat === view.yourSeat ? "That was your hand" : "Your cards" : view.youMustAnswerDiscard ? "Answer the discard" : yourTurn ? "Choose a card" : "Hold"
						})]
					}),
					view.status === "finished" && view.winnerSeat === view.yourSeat ? null : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex flex-wrap gap-2",
						children: sortHand(view.yourHand).map((card) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PlayingCard, {
							card,
							playable: view.youCanDiscard && !busy,
							onPlay: () => onDiscard(card)
						}, card))
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "min-h-6 text-sm text-pretty text-cream-deep",
						children: error || view.notice
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap gap-2",
						children: [
							view.youMustAnswerDiscard ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								disabled: busy,
								onClick: onDraw,
								className: "rounded-xl bg-brass px-4 py-3 font-medium text-ink disabled:opacity-60",
								children: "Draw from deck"
							}) : null,
							view.claimWouldWin && view.activeCard ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: busy,
								onClick: onClaim,
								className: "rounded-xl bg-cream px-4 py-3 font-medium text-ink disabled:opacity-60",
								children: [
									"Take ",
									cardFace(view.activeCard),
									" and win"
								]
							}) : null,
							view.youCanDeclareWin ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								disabled: busy,
								onClick: onWin,
								className: "rounded-xl bg-cream px-4 py-3 font-medium text-ink disabled:opacity-60",
								children: "Declare win"
							}) : null,
							view.status === "finished" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: busy,
								onClick: onRedeal,
								className: "inline-flex items-center gap-2 rounded-xl bg-brass px-4 py-3 font-medium text-ink disabled:opacity-60",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, {
									className: "size-4",
									"aria-hidden": true
								}), "New deal"]
							}) : null
						]
					})
				]
			})
		]
	});
}
function PlayingCard({ card, playable = false, onPlay }) {
	const red = isRed(card);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
		type: "button",
		disabled: !playable,
		onClick: onPlay,
		"aria-label": cardLabel(card),
		className: cn("lift relative flex h-28 w-20 flex-col justify-between rounded-xl border border-cream-deep bg-cream px-2 py-2 text-left shadow-md", red ? "text-suit" : "text-ink", playable && "ring-2 ring-brass motion-safe:hover:-translate-y-1", !playable && "cursor-default"),
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "font-display text-lg leading-none",
				children: rankOf(card)
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "text-center text-3xl leading-none",
				children: suitSymbol(card)
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "rotate-180 self-end font-display text-lg leading-none",
				children: rankOf(card)
			})
		]
	});
}
function CardBack({ className }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: cn("relative h-16 w-11 rounded-lg border border-brass/50 bg-felt-deep shadow-sm", className),
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "absolute inset-1 rounded-md border border-brass/40" })
	});
}
function Pile({ label, count }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col items-center gap-2",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-xs tracking-wider text-muted uppercase",
			children: label
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "relative h-28 w-20",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CardBack, { className: "absolute top-2 left-2 h-28 w-20" }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CardBack, { className: "absolute top-1 left-1 h-28 w-20" }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "absolute inset-0 grid place-items-center rounded-xl border border-brass/50 bg-felt-deep",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "font-display text-2xl text-brass tabular-nums",
						children: count
					})
				})
			]
		})]
	});
}
var SplitComponent = NjukaApp;
//#endregion
export { SplitComponent as component };
