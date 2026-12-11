import { o as __toESM } from "../_runtime.mjs";
import { b as require_jsx_runtime, q as require_react } from "../_libs/@tanstack/react-router+[...].mjs";
import { n as TSS_SERVER_FUNCTION, r as getServerFnById, t as createServerFn } from "./ssr.mjs";
import { c as rankOf, l as sortHand, n as cardLabel, o as isRed, t as cardFace, u as suitSymbol } from "./rules-CPfAbJgS.mjs";
import { i as string, n as number, r as object } from "../_libs/zod.mjs";
import { a as Send, c as MessageCircle, i as Share2, l as Copy, o as RotateCcw, r as Square, s as Mic, t as X, u as Check } from "../_libs/lucide-react.mjs";
import { t as clsx } from "../_libs/clsx.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/routes-hJ2fzsB4.js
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
var chatFetchInput = seatInput.extend({ after: number().int().nonnegative().max(2147483647) });
var chatSendInput = seatInput.extend({ body: string().trim().min(1).max(1e3) });
var chatVoiceInput = seatInput.extend({
	audioData: string().startsWith("data:audio/").max(15e5),
	durationSeconds: number().int().min(1).max(30)
});
var discardInput = seatInput.extend({ card: string().trim().min(2).max(3) });
var createRoom = createServerFn({ method: "POST" }).validator(nameInput).handler(createSsrRpc("b1be771152c03d20591086348ac5a7a0bc6cc4f89d0c27ab8443675bebbd5886"));
var createGroupRoom = createServerFn({ method: "POST" }).validator(nameInput).handler(createSsrRpc("9dffef5491ff7df73eabf5845e9db82eabf418f97b5b540e13d216112b5fc057"));
var startGroupGame = createServerFn({ method: "POST" }).validator(seatInput).handler(createSsrRpc("a52abddf1a954b5d254313feba994afd6d2137098297ae90a2b55ce36dabd930"));
var createBotTable = createServerFn({ method: "POST" }).validator(nameInput).handler(createSsrRpc("691d7dab10930edaae79140515bab13b871aad90b83bba3f1f5d6493c4f11f69"));
var joinTable = createServerFn({ method: "POST" }).validator(joinInput).handler(createSsrRpc("729490b89a4469f5e276811402877d28daa4b53bab7882ccae691baa8bda08d0"));
var fetchTable = createServerFn({ method: "POST" }).validator(seatInput).handler(createSsrRpc("6f867023c7f9162ae814809ab6f54a7d15a977efd1f8c5c67a521c4083472e55"));
var fetchChat = createServerFn({ method: "POST" }).validator(chatFetchInput).handler(createSsrRpc("3fc98aead501b10340a9df2e19f34189fd3dd683548f575c7f0ad95f7d610692"));
var sendChatVoice = createServerFn({ method: "POST" }).validator(chatVoiceInput).handler(createSsrRpc("c53ed9c17c508be8f886b921e2d10b7286676bef03d265c6640f00cca14a1e2b"));
var sendChatMessage = createServerFn({ method: "POST" }).validator(chatSendInput).handler(createSsrRpc("e1891e2a74a1ddd50b3442b71131d3fe59cc4e2a71f7ad10e2d9df3d0044551f"));
var discardCard = createServerFn({ method: "POST" }).validator(discardInput).handler(createSsrRpc("d7dafe63d7e5f8bcdf12e8136698d04acc1f29d67be7fd2c8d1d1cfe14c6ef9a"));
var claimDiscard = createServerFn({ method: "POST" }).validator(seatInput).handler(createSsrRpc("41271a4b8d0d155612a2fc99e162da4f58ecd705c4091c019b364ba9b1b9b6bc"));
var drawFromDeck = createServerFn({ method: "POST" }).validator(seatInput).handler(createSsrRpc("a144669805c1a2fa102281e73b25f3f99505c1227ccfe64ab524e365ac717f1b"));
var declareWin = createServerFn({ method: "POST" }).validator(seatInput).handler(createSsrRpc("4131be38f5eb691726a83c6ab8c5897b1c93c921cefa1914914378cef17fbe34"));
var endTable = createServerFn({ method: "POST" }).validator(seatInput).handler(createSsrRpc("7e8be7ce588392d47f2328fe463cb904960757d706bc56dfb5eb47f8e5f67349"));
var redeal = createServerFn({ method: "POST" }).validator(seatInput).handler(createSsrRpc("ccb0594ad651d50ad938122bb1c1339e6414df6545e7690117939c2eabdf0880"));
function WaitingRoom({ view, seat, busy, error, onStart, onEnd }) {
	const [inviteUrl, setInviteUrl] = (0, import_react.useState)("");
	const [feedback, setFeedback] = (0, import_react.useState)("");
	(0, import_react.useEffect)(() => {
		setInviteUrl(`${window.location.origin}/?join=${encodeURIComponent(view.code)}`);
	}, [view.code]);
	async function shareInvite() {
		try {
			if (navigator.share) {
				await navigator.share({
					title: "Join my Njuka table",
					text: `Play Njuka with ${view.yourName}.`,
					url: inviteUrl
				});
				setFeedback("Invite shared.");
			} else {
				await navigator.clipboard.writeText(inviteUrl);
				setFeedback("Invite link copied.");
			}
		} catch (shareError) {
			if (shareError instanceof Error && shareError.name === "AbortError") return;
			setFeedback("Could not share the invite. Copy the link below.");
		}
	}
	async function copyInvite() {
		try {
			await navigator.clipboard.writeText(inviteUrl);
			setFeedback("Invite link copied.");
		} catch {
			setFeedback("Copy is unavailable in this browser. You can select the link below.");
		}
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
		className: "mx-auto flex min-h-screen w-full max-w-3xl flex-col justify-center gap-5 px-4 py-8 text-cream sm:px-6",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
				className: "flex items-center justify-between",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "text-xs tracking-widest text-brass uppercase",
					children: ["Njuka · ", view.mode === "group" ? "Group game" : "Private arcade"]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: onEnd,
					disabled: busy,
					className: "inline-flex min-h-11 items-center gap-2 rounded-xl border border-brass/40 px-3 text-sm text-muted disabled:opacity-60",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, {
						className: "size-4",
						"aria-hidden": true
					}), " Leave table"]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "felt overflow-hidden rounded-4xl border border-brass/35 p-5 shadow-2xl sm:p-9",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mx-auto max-w-lg text-center",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "text-xs tracking-widest text-brass uppercase",
								children: ["Room ", view.code]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
								className: "mt-2 text-4xl sm:text-5xl",
								children: "Your table is ready"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "mx-auto mt-3 max-w-md text-sm text-muted sm:text-base",
								children: view.mode === "group" ? "Share the invite. The host can start with two players or wait for the room to fill." : "Send your friend an invite. The cards are dealt as soon as they take the second seat."
							})
						]
					}),
					view.mode === "group" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "mx-auto my-8 grid max-w-lg grid-cols-2 gap-3 sm:grid-cols-4",
						children: Array.from({ length: view.maxPlayers }, (_, seat) => {
							const player = view.players.find((entry) => entry.seat === seat);
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: `rounded-2xl border p-3 text-center ${player ? "border-brass/50 bg-felt-deep/70" : "border-dashed border-brass/45 bg-felt-deep/40"}`,
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: `mx-auto grid size-11 place-items-center rounded-full text-lg font-semibold ${player ? "bg-brass text-ink" : "border border-dashed border-brass/50 text-brass"}`,
										children: player ? player.name.slice(0, 1).toUpperCase() : "?"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "mt-2 truncate text-sm font-medium",
										children: player?.name ?? "Open seat"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "mt-1 text-[11px] tracking-wider text-muted uppercase",
										children: player ? player.seat === view.yourSeat ? "You" : "Joined" : "Waiting"
									})
								]
							}, seat);
						})
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mx-auto my-8 grid max-w-lg grid-cols-[1fr_auto_1fr] items-center gap-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-2xl border border-brass/50 bg-felt-deep/70 p-4 text-center",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "mx-auto grid size-11 place-items-center rounded-full bg-brass text-lg font-semibold text-ink",
										children: view.yourName.slice(0, 1).toUpperCase()
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "mt-2 truncate font-medium",
										children: view.yourName
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-brass",
										children: "YOU · SEAT 1"
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-display text-2xl text-brass",
								"aria-hidden": true,
								children: "×"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-2xl border border-dashed border-brass/45 bg-felt-deep/40 p-4 text-center",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "mx-auto grid size-11 place-items-center rounded-full border border-dashed border-brass/50 text-xl text-brass",
										children: "?"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "mt-2 font-medium",
										children: "Friend"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-muted",
										children: "WAITING · SEAT 2"
									})
								]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mx-auto flex max-w-lg flex-col gap-3",
						children: [
							view.mode === "group" && view.isHost ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: onStart,
								disabled: busy || !view.canStart,
								className: "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brass px-4 py-3 font-semibold text-ink disabled:opacity-50",
								children: [
									"Start game · ",
									view.players.length,
									" ",
									view.players.length === 1 ? "player" : "players"
								]
							}) : null,
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => void shareInvite(),
								disabled: !inviteUrl,
								className: "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brass px-4 py-3 font-semibold text-ink disabled:opacity-50",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Share2, {
									className: "size-4",
									"aria-hidden": true
								}), " Share invite link"]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									readOnly: true,
									value: inviteUrl,
									"aria-label": "Room invite link",
									className: "min-w-0 flex-1 rounded-xl border border-brass/40 bg-felt-deep/80 px-3 py-3 text-sm text-cream outline-none"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => void copyInvite(),
									disabled: !inviteUrl,
									"aria-label": "Copy invite link",
									className: "grid min-h-12 min-w-12 place-items-center rounded-xl border border-brass/50 text-brass disabled:opacity-50",
									children: feedback === "Invite link copied." ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, {
										className: "size-5",
										"aria-hidden": true
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, {
										className: "size-5",
										"aria-hidden": true
									})
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "min-h-5 text-center text-sm text-muted",
								role: "status",
								"aria-live": "polite",
								children: error || feedback || view.notice
							})
						]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RoomChat, {
				seat,
				yourSeat: view.yourSeat
			})
		]
	});
}
function RoomChat({ seat, yourSeat }) {
	const [messages, setMessages] = (0, import_react.useState)([]);
	const [open, setOpen] = (0, import_react.useState)(false);
	const [unread, setUnread] = (0, import_react.useState)(0);
	const [draft, setDraft] = (0, import_react.useState)("");
	const [sending, setSending] = (0, import_react.useState)(false);
	const [recording, setRecording] = (0, import_react.useState)(false);
	const [recordingSeconds, setRecordingSeconds] = (0, import_react.useState)(0);
	const [error, setError] = (0, import_react.useState)("");
	const recorderRef = (0, import_react.useRef)(null);
	const streamRef = (0, import_react.useRef)(null);
	const chunksRef = (0, import_react.useRef)([]);
	const recordingTimerRef = (0, import_react.useRef)(null);
	const recordingStartedRef = (0, import_react.useRef)(0);
	const cursor = (0, import_react.useRef)(0);
	const readCursor = (0, import_react.useRef)(0);
	const openRef = (0, import_react.useRef)(false);
	const bottomRef = (0, import_react.useRef)(null);
	const readKey = `njuka-read-${seat.code}`;
	(0, import_react.useEffect)(() => {
		openRef.current = open;
		if (open) {
			const lastMessage = messages.at(-1)?.id ?? readCursor.current;
			readCursor.current = Math.max(readCursor.current, lastMessage);
			localStorage.setItem(readKey, String(readCursor.current));
			setUnread(0);
		}
	}, [
		open,
		messages,
		readKey
	]);
	(0, import_react.useEffect)(() => {
		let stopped = false;
		let inFlight = false;
		cursor.current = 0;
		readCursor.current = Number(localStorage.getItem(readKey) ?? 0) || 0;
		setMessages([]);
		setUnread(0);
		const poll = async () => {
			if (stopped || inFlight) return;
			inFlight = true;
			try {
				const result = await fetchChat({ data: {
					...seat,
					after: cursor.current
				} });
				if (!result.ok || stopped) return;
				const arriving = result.messages.filter((message) => message.id > cursor.current);
				if (result.messages.length) {
					cursor.current = Math.max(cursor.current, ...result.messages.map((message) => message.id));
					setMessages((current) => {
						const byId = new Map(current.map((message) => [message.id, message]));
						result.messages.forEach((message) => byId.set(message.id, message));
						return [...byId.values()].sort((a, b) => a.id - b.id).slice(-100);
					});
					const incoming = arriving.filter((message) => message.seat !== yourSeat && message.id > readCursor.current);
					if (openRef.current) {
						readCursor.current = cursor.current;
						localStorage.setItem(readKey, String(readCursor.current));
						setUnread(0);
					} else if (incoming.length) setUnread((count) => count + incoming.length);
				}
			} catch {} finally {
				inFlight = false;
			}
		};
		poll();
		const timer = window.setInterval(() => void poll(), 2500);
		return () => {
			stopped = true;
			window.clearInterval(timer);
		};
	}, [
		seat,
		yourSeat,
		readKey
	]);
	(0, import_react.useEffect)(() => {
		if (open) bottomRef.current?.scrollIntoView({
			behavior: "smooth",
			block: "end"
		});
	}, [messages, open]);
	(0, import_react.useEffect)(() => {
		return () => {
			if (recordingTimerRef.current !== null) window.clearInterval(recordingTimerRef.current);
			recorderRef.current?.stop();
			streamRef.current?.getTracks().forEach((track) => track.stop());
		};
	}, []);
	async function startRecording() {
		if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
			setError("Voice notes are not supported in this browser.");
			return;
		}
		setError("");
		try {
			const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
			const preferred = [
				"audio/webm;codecs=opus",
				"audio/webm",
				"audio/mp4"
			].find((type) => MediaRecorder.isTypeSupported(type));
			const recorder = preferred ? new MediaRecorder(stream, { mimeType: preferred }) : new MediaRecorder(stream);
			chunksRef.current = [];
			streamRef.current = stream;
			recorderRef.current = recorder;
			recorder.ondataavailable = (event) => {
				if (event.data.size) chunksRef.current.push(event.data);
			};
			recorder.start(250);
			recordingStartedRef.current = Date.now();
			setRecordingSeconds(0);
			setRecording(true);
			recordingTimerRef.current = window.setInterval(() => {
				const elapsed = Math.floor((Date.now() - recordingStartedRef.current) / 1e3);
				setRecordingSeconds(elapsed);
				if (elapsed >= 30) stopRecording();
			}, 250);
		} catch {
			setError("Microphone access is needed to record a voice note.");
		}
	}
	function stopRecorderTracks() {
		if (recordingTimerRef.current !== null) window.clearInterval(recordingTimerRef.current);
		recordingTimerRef.current = null;
		streamRef.current?.getTracks().forEach((track) => track.stop());
		streamRef.current = null;
	}
	async function stopRecording() {
		const recorder = recorderRef.current;
		if (!recorder || recorder.state === "inactive") return;
		const elapsed = Math.max(1, Math.floor((Date.now() - recordingStartedRef.current) / 1e3));
		setRecording(false);
		stopRecorderTracks();
		recorder.onstop = async () => {
			try {
				const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
				if (!blob.size) throw new Error("No audio captured.");
				const dataUrl = await new Promise((resolve, reject) => {
					const reader = new FileReader();
					reader.onload = () => resolve(String(reader.result));
					reader.onerror = () => reject(reader.error);
					reader.readAsDataURL(blob);
				});
				if (dataUrl.length > 15e5) {
					setError("That voice note is too large. Record a shorter note.");
					return;
				}
				setSending(true);
				const result = await sendChatVoice({ data: {
					...seat,
					audioData: dataUrl,
					durationSeconds: Math.min(elapsed, 30)
				} });
				if (!result.ok) {
					setError(result.error);
					return;
				}
				setMessages((current) => [...current.filter((message) => message.id !== result.message.id), result.message].sort((a, b) => a.id - b.id).slice(-100));
				readCursor.current = Math.max(readCursor.current, result.message.id);
				localStorage.setItem(readKey, String(readCursor.current));
			} catch {
				setError("Could not send the voice note. Try again.");
			} finally {
				setSending(false);
				chunksRef.current = [];
				recorderRef.current = null;
			}
		};
		recorder.stop();
	}
	function cancelRecording() {
		const recorder = recorderRef.current;
		setRecording(false);
		stopRecorderTracks();
		if (recorder && recorder.state !== "inactive") {
			recorder.onstop = null;
			recorder.stop();
		}
		chunksRef.current = [];
		recorderRef.current = null;
	}
	async function send(event) {
		event.preventDefault();
		const body = draft.trim();
		if (!body || sending) return;
		setSending(true);
		setError("");
		try {
			const result = await sendChatMessage({ data: {
				...seat,
				body
			} });
			if (!result.ok) {
				setError(result.error);
				return;
			}
			setMessages((current) => [...current.filter((message) => message.id !== result.message.id), result.message].sort((a, b) => a.id - b.id).slice(-100));
			readCursor.current = Math.max(readCursor.current, result.message.id);
			localStorage.setItem(readKey, String(readCursor.current));
			setDraft("");
		} catch {
			setError("Could not send your message. Try again.");
		} finally {
			setSending(false);
		}
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "fixed right-4 bottom-4 z-40 flex flex-col items-end gap-3 sm:right-6 sm:bottom-6",
		children: [open ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
			className: "room-chat-panel flex flex-col overflow-hidden rounded-3xl border border-brass/45 bg-felt-deep shadow-2xl",
			"aria-label": "Table chat",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
					className: "flex items-center justify-between border-b border-brass/25 bg-felt px-4 py-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "text-xs tracking-widest text-brass uppercase",
						children: ["Room ", seat.code]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						className: "text-xl",
						children: "Table chat"
					})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setOpen(false),
						"aria-label": "Close chat",
						className: "grid size-10 place-items-center rounded-full text-muted hover:bg-felt-deep hover:text-cream",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, {
							className: "size-5",
							"aria-hidden": true
						})
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("ol", {
					className: "flex-1 space-y-3 overflow-y-auto px-3 py-4",
					"aria-live": "polite",
					"aria-relevant": "additions",
					children: [messages.length ? messages.map((message) => {
						const mine = message.seat === yourSeat;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
							className: `flex ${mine ? "justify-end" : "justify-start"}`,
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
								className: `chat-message-bubble rounded-2xl px-3 py-2 ${mine ? "rounded-br-sm bg-brass text-ink" : "rounded-bl-sm border border-brass/25 bg-felt text-cream"}`,
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: `mb-1 text-xs font-semibold ${mine ? "text-ink/70" : "text-brass"}`,
										children: mine ? "You" : message.name
									}),
									message.kind === "voice" && message.audioData ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "mt-1 space-y-1",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("audio", {
											controls: true,
											preload: "metadata",
											src: message.audioData,
											className: "max-w-52"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "text-xs opacity-70",
											children: [message.durationSeconds ?? 0, "s voice note"]
										})]
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "break-words text-sm",
										children: message.body
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("time", {
										className: `mt-1 block text-right text-xs ${mine ? "text-ink/60" : "text-muted"}`,
										dateTime: message.createdAt,
										children: new Date(message.createdAt).toLocaleTimeString([], {
											hour: "2-digit",
											minute: "2-digit"
										})
									})
								]
							})
						}, message.id);
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
						className: "grid h-full place-items-center px-5 text-center text-sm text-muted",
						children: "Send a message while your friend takes their seat."
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
						ref: bottomRef,
						"aria-hidden": "true"
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: (event) => void send(event),
					className: "border-t border-brass/25 p-3",
					children: [error ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mb-2 text-xs text-suit",
						role: "status",
						children: error
					}) : null, recording ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 rounded-xl border border-suit/40 bg-felt px-3 py-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "size-2 rounded-full bg-suit motion-safe:animate-pulse",
								"aria-hidden": true
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "flex-1 text-sm tabular-nums",
								children: ["Recording · 0:", String(recordingSeconds).padStart(2, "0")]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: cancelRecording,
								"aria-label": "Cancel voice note",
								className: "grid size-11 place-items-center rounded-xl border border-brass/30 text-muted",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, {
									className: "size-4",
									"aria-hidden": true
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => void stopRecording(),
								disabled: sending,
								"aria-label": "Send voice note",
								className: "grid size-11 place-items-center rounded-xl bg-suit text-white",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Square, {
									className: "size-4 fill-current",
									"aria-hidden": true
								})
							})
						]
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-end gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "sr-only",
								htmlFor: "njuka-chat-draft",
								children: "Message your friend"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
								id: "njuka-chat-draft",
								value: draft,
								onChange: (event) => setDraft(event.target.value),
								maxLength: 1e3,
								rows: 2,
								placeholder: "Say something…",
								className: "min-h-11 flex-1 resize-none rounded-xl border border-brass/30 bg-felt px-3 py-2 text-sm text-cream outline-none focus:border-brass"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => void startRecording(),
								disabled: sending,
								"aria-label": "Record voice note",
								className: "grid size-11 shrink-0 place-items-center rounded-xl border border-brass/40 text-brass disabled:opacity-50",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, {
									className: "size-4",
									"aria-hidden": true
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "submit",
								disabled: sending || !draft.trim(),
								"aria-label": "Send message",
								className: "grid size-11 shrink-0 place-items-center rounded-xl bg-brass text-ink disabled:opacity-50",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, {
									className: "size-4",
									"aria-hidden": true
								})
							})
						]
					})]
				})
			]
		}) : null, /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
			type: "button",
			onClick: () => setOpen((value) => !value),
			"aria-expanded": open,
			"aria-label": unread ? `Open chat, ${unread} unread messages` : "Open table chat",
			className: "relative inline-flex min-h-12 items-center gap-2 rounded-full border border-brass/60 bg-felt px-5 py-3 font-semibold text-cream shadow-xl hover:bg-felt-deep",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageCircle, {
					className: "size-5 text-brass",
					"aria-hidden": true
				}),
				" Chat",
				unread ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "grid min-w-5 place-items-center rounded-full bg-suit px-1.5 py-0.5 text-xs text-white",
					children: unread > 99 ? "99+" : unread
				}) : null
			]
		})]
	});
}
var SEATS_KEY = "njuka-seats-v1";
var LEGACY_SEAT_KEY = "njuka-seat";
var CURRENT_SEAT_KEY = "njuka-current-seat";
var NAME_KEY = "njuka-name";
function cn(...parts) {
	return clsx(parts);
}
function readSeats() {
	try {
		const raw = localStorage.getItem(SEATS_KEY);
		if (raw) {
			const parsed = JSON.parse(raw);
			return Object.fromEntries(Object.entries(parsed).filter(([key, value]) => key === value.code && Boolean(value.secret)));
		}
		const legacy = localStorage.getItem(LEGACY_SEAT_KEY);
		if (!legacy) return {};
		const seat = JSON.parse(legacy);
		return seat.code && seat.secret ? { [seat.code]: seat } : {};
	} catch {
		return {};
	}
}
function readSeat(code) {
	return readSeats()[code ?? localStorage.getItem(CURRENT_SEAT_KEY) ?? ""] ?? null;
}
function storeSeat(seat) {
	const seats = readSeats();
	seats[seat.code] = seat;
	localStorage.setItem(SEATS_KEY, JSON.stringify(seats));
	localStorage.setItem(CURRENT_SEAT_KEY, seat.code);
	localStorage.removeItem(LEGACY_SEAT_KEY);
}
function forgetSeat(seat) {
	const seats = readSeats();
	delete seats[seat.code];
	const remaining = Object.keys(seats);
	if (remaining.length) {
		localStorage.setItem(SEATS_KEY, JSON.stringify(seats));
		if (localStorage.getItem(CURRENT_SEAT_KEY) === seat.code) localStorage.setItem(CURRENT_SEAT_KEY, remaining.at(-1) ?? "");
	} else {
		localStorage.removeItem(SEATS_KEY);
		localStorage.removeItem(CURRENT_SEAT_KEY);
	}
	localStorage.removeItem(LEGACY_SEAT_KEY);
}
function NjukaApp() {
	const [name, setName] = (0, import_react.useState)("");
	const [code, setCode] = (0, import_react.useState)("");
	const [inviteCode, setInviteCode] = (0, import_react.useState)("");
	const [seat, setSeat] = (0, import_react.useState)(null);
	const [view, setView] = (0, import_react.useState)(null);
	const [error, setError] = (0, import_react.useState)("");
	const [busy, setBusy] = (0, import_react.useState)(false);
	const [ready, setReady] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => {
		const storedName = localStorage.getItem(NAME_KEY) ?? "";
		setName(storedName);
		const cleanedInviteCode = new URLSearchParams(window.location.search).get("join")?.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) ?? "";
		if (cleanedInviteCode) {
			setInviteCode(cleanedInviteCode);
			setCode(cleanedInviteCode);
		}
		const stored = readSeat(cleanedInviteCode || void 0);
		if (!stored) {
			setReady(true);
			return;
		}
		setSeat(stored);
		fetchTable({ data: stored }).then((result) => {
			if (result.ok) setView(result);
			else {
				forgetSeat(stored);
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
				storeSeat(next);
				setSeat(next);
			} else if (!keepSeat) {
				if (seat) forgetSeat(seat);
				setSeat(null);
			}
			setView(result);
		} catch (caught) {
			setError(caught instanceof Error && caught.message ? caught.message : "The table did not answer. Try again.");
		} finally {
			setBusy(false);
		}
	}
	function rememberName(value) {
		setName(value);
		localStorage.setItem(NAME_KEY, value);
	}
	function clearInvite() {
		setInviteCode("");
		setCode("");
		const url = new URL(window.location.href);
		url.searchParams.delete("join");
		window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
	}
	if (!ready) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("main", {
		className: "grid min-h-screen place-items-center bg-felt-deep text-cream",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "font-display text-2xl",
			children: "Shuffling…"
		})
	});
	if (!view || !seat) {
		if (inviteCode) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("main", {
			className: "mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-5 py-10",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
				className: "space-y-5 rounded-3xl bg-felt px-5 py-6 shadow-lg",
				onSubmit: (event) => {
					event.preventDefault();
					const trimmed = name.trim();
					if (!trimmed) {
						setError("Type a name so the other players know who joined.");
						return;
					}
					run(() => joinTable({ data: {
						name: trimmed,
						code: inviteCode
					} }));
				},
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-xs font-medium tracking-widest text-brass uppercase",
							children: ["Join room ", inviteCode]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
							className: "text-3xl text-cream",
							children: "What should we call you?"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "block space-y-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "sr-only",
							children: "Your name"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							value: name,
							maxLength: 18,
							autoComplete: "nickname",
							autoFocus: true,
							onChange: (event) => rememberName(event.target.value),
							className: "w-full rounded-xl border border-brass/40 bg-felt-deep px-4 py-3 text-cream outline-none focus:border-brass",
							placeholder: "Enter your name"
						})]
					}),
					error ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm text-suit",
						children: error
					}) : null,
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "submit",
						disabled: busy || !name.trim(),
						className: "w-full rounded-xl bg-brass px-4 py-3 font-medium text-ink disabled:opacity-60",
						children: "Join table"
					})
				]
			})
		});
		return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
			className: "mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-8 px-5 py-10",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
					className: "space-y-2",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs font-medium tracking-widest text-brass uppercase",
							children: "You and me"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
							className: "text-5xl text-cream",
							children: "Njuka"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-pretty text-muted",
							children: "Four cards. Build a pair, then find two neighboring ranks. Ace is low, beside the two. Invite a friend or play a solo deal."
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
						run(() => createRoom({ data: { name: trimmed } }));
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
							children: "Create private table"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							disabled: busy || !name.trim(),
							onClick: () => void run(() => createGroupRoom({ data: { name: name.trim() } })),
							className: "w-full rounded-xl border border-brass/50 px-4 py-3 font-medium text-cream disabled:opacity-60",
							children: "Create group game"
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					disabled: busy || !name.trim(),
					onClick: () => void run(() => createBotTable({ data: { name: name.trim() } })),
					className: "w-full rounded-xl border border-brass/50 px-4 py-3 font-medium text-cream disabled:opacity-50",
					children: "Play solo against Grok"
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
							children: "Join a friend’s table"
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
						children: "Join table"
					})]
				})
			]
		});
	}
	if (view.status === "waiting") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(WaitingRoom, {
		view,
		seat,
		busy,
		error,
		onStart: () => void run(() => startGroupGame({ data: seat })),
		onEnd: () => void run(async () => {
			const result = await endTable({ data: seat });
			if (result.ok) {
				forgetSeat(seat);
				clearInvite();
				setSeat(null);
				setView(null);
			}
			return result;
		})
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Table, {
		view,
		seat,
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
				forgetSeat(seat);
				clearInvite();
				setSeat(null);
				setView(null);
			}
			return result;
		})
	});
}
function Table({ view, seat, busy, error, onDiscard, onDraw, onClaim, onWin, onRedeal, onEnd }) {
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
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RoomChat, {
				seat,
				yourSeat: view.yourSeat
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
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: cn("relative h-16 w-11 rounded-lg border border-brass/50 bg-felt-deep shadow-sm", className) });
}
function Pile({ label, count }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col items-center gap-2",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-xs tracking-wider text-muted uppercase",
			children: label
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "relative h-28 w-20",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CardBack, { className: "absolute top-2 left-2 h-28 w-20" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "absolute inset-0 grid place-items-center rounded-xl border border-brass/50 bg-felt-deep",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "font-display text-2xl text-brass tabular-nums",
					children: count
				})
			})]
		})]
	});
}
var SplitComponent = NjukaApp;
//#endregion
export { SplitComponent as component };
