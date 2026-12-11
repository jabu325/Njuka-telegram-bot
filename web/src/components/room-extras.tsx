import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, Copy, MessageCircle, Mic, Send, Square, Share2, X } from "lucide-react";
import { fetchChat, sendChatMessage, sendChatVoice, type ChatMessage, type TableView } from "@/lib/njuka/api";

export type RoomSeat = { code: string; secret: string };

export function WaitingRoom({
  view,
  seat,
  busy,
  error,
  onStart,
  onEnd,
}: {
  view: TableView;
  seat: RoomSeat;
  busy: boolean;
  error: string;
  onStart: () => void;
  onEnd: () => void;
}) {
  const [inviteUrl, setInviteUrl] = useState("");
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    setInviteUrl(`${window.location.origin}/?join=${encodeURIComponent(view.code)}`);
  }, [view.code]);

  async function shareInvite() {
    try {
      if (navigator.share) {
        await navigator.share({ title: "Join my Njuka table", text: `Play Njuka with ${view.yourName}.`, url: inviteUrl });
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

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col justify-center gap-5 px-4 py-8 text-cream sm:px-6">
      <header className="flex items-center justify-between">
        <p className="text-xs tracking-widest text-brass uppercase">Njuka · {view.mode === "group" ? "Group game" : "Private arcade"}</p>
        <button type="button" onClick={onEnd} disabled={busy} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-brass/40 px-3 text-sm text-muted disabled:opacity-60">
          <X className="size-4" aria-hidden /> Leave table
        </button>
      </header>
      <section className="felt overflow-hidden rounded-4xl border border-brass/35 p-5 shadow-2xl sm:p-9">
        <div className="mx-auto max-w-lg text-center">
          <p className="text-xs tracking-widest text-brass uppercase">Room {view.code}</p>
          <h1 className="mt-2 text-4xl sm:text-5xl">Your table is ready</h1>
          <p className="mx-auto mt-3 max-w-md text-sm text-muted sm:text-base">
            {view.mode === "group"
              ? "Share the invite. The host can start with two players or wait for the room to fill."
              : "Send your friend an invite. The cards are dealt as soon as they take the second seat."}
          </p>
        </div>
        {view.mode === "group" ? (
          <div className="mx-auto my-8 grid max-w-lg grid-cols-2 gap-3 sm:grid-cols-4">
            {Array.from({ length: view.maxPlayers }, (_, seat) => {
              const player = view.players.find((entry) => entry.seat === seat);
              return (
                <div key={seat} className={`rounded-2xl border p-3 text-center ${player ? "border-brass/50 bg-felt-deep/70" : "border-dashed border-brass/45 bg-felt-deep/40"}`}>
                  <div className={`mx-auto grid size-11 place-items-center rounded-full text-lg font-semibold ${player ? "bg-brass text-ink" : "border border-dashed border-brass/50 text-brass"}`}>
                    {player ? player.name.slice(0, 1).toUpperCase() : "?"}
                  </div>
                  <p className="mt-2 truncate text-sm font-medium">{player?.name ?? "Open seat"}</p>
                  <p className="mt-1 text-[11px] tracking-wider text-muted uppercase">{player ? (player.seat === view.yourSeat ? "You" : "Joined") : "Waiting"}</p>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mx-auto my-8 grid max-w-lg grid-cols-[1fr_auto_1fr] items-center gap-3">
            <div className="rounded-2xl border border-brass/50 bg-felt-deep/70 p-4 text-center">
              <div className="mx-auto grid size-11 place-items-center rounded-full bg-brass text-lg font-semibold text-ink">{view.yourName.slice(0, 1).toUpperCase()}</div>
              <p className="mt-2 truncate font-medium">{view.yourName}</p>
              <p className="text-xs text-brass">YOU · SEAT 1</p>
            </div>
            <span className="font-display text-2xl text-brass" aria-hidden>×</span>
            <div className="rounded-2xl border border-dashed border-brass/45 bg-felt-deep/40 p-4 text-center">
              <div className="mx-auto grid size-11 place-items-center rounded-full border border-dashed border-brass/50 text-xl text-brass">?</div>
              <p className="mt-2 font-medium">Friend</p>
              <p className="text-xs text-muted">WAITING · SEAT 2</p>
            </div>
          </div>
        )}
        <div className="mx-auto flex max-w-lg flex-col gap-3">
          {view.mode === "group" && view.isHost ? (
            <button type="button" onClick={onStart} disabled={busy || !view.canStart} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brass px-4 py-3 font-semibold text-ink disabled:opacity-50">
              Start game · {view.players.length} {view.players.length === 1 ? "player" : "players"}
            </button>
          ) : null}
          <button type="button" onClick={() => void shareInvite()} disabled={!inviteUrl} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brass px-4 py-3 font-semibold text-ink disabled:opacity-50">
            <Share2 className="size-4" aria-hidden /> Share invite link
          </button>
          <div className="flex gap-2">
            <input readOnly value={inviteUrl} aria-label="Room invite link" className="min-w-0 flex-1 rounded-xl border border-brass/40 bg-felt-deep/80 px-3 py-3 text-sm text-cream outline-none" />
            <button type="button" onClick={() => void copyInvite()} disabled={!inviteUrl} aria-label="Copy invite link" className="grid min-h-12 min-w-12 place-items-center rounded-xl border border-brass/50 text-brass disabled:opacity-50">
              {feedback === "Invite link copied." ? <Check className="size-5" aria-hidden /> : <Copy className="size-5" aria-hidden />}
            </button>
          </div>
          <p className="min-h-5 text-center text-sm text-muted" role="status" aria-live="polite">{error || feedback || view.notice}</p>
        </div>
      </section>
      <RoomChat seat={seat} yourSeat={view.yourSeat} />
    </main>
  );
}

export function RoomChat({ seat, yourSeat }: { seat: RoomSeat; yourSeat: 0 | 1 | 2 | 3 }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [error, setError] = useState("");
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<number | null>(null);
  const recordingStartedRef = useRef(0);
  const cursor = useRef(0);
  const readCursor = useRef(0);
  const openRef = useRef(false);
  const bottomRef = useRef<HTMLLIElement>(null);
  const readKey = `njuka-read-${seat.code}`;

  useEffect(() => {
    openRef.current = open;
    if (open) {
      const lastMessage = messages.at(-1)?.id ?? readCursor.current;
      readCursor.current = Math.max(readCursor.current, lastMessage);
      localStorage.setItem(readKey, String(readCursor.current));
      setUnread(0);
    }
  }, [open, messages, readKey]);

  useEffect(() => {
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
        const result = await fetchChat({ data: { ...seat, after: cursor.current } });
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
          } else if (incoming.length) {
            setUnread((count) => count + incoming.length);
          }
        }
      } catch {
        // Polling resumes on the next tick if the connection drops.
      } finally {
        inFlight = false;
      }
    };

    void poll();
    const timer = window.setInterval(() => void poll(), 2500);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [seat, yourSeat, readKey]);

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, open]);

  useEffect(() => {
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
      const preferred = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"]
        .find((type) => MediaRecorder.isTypeSupported(type));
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
        const elapsed = Math.floor((Date.now() - recordingStartedRef.current) / 1000);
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
    const elapsed = Math.max(1, Math.floor((Date.now() - recordingStartedRef.current) / 1000));
    setRecording(false);
    stopRecorderTracks();
    recorder.onstop = async () => {
      try {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (!blob.size) throw new Error("No audio captured.");
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(blob);
        });
        if (dataUrl.length > 1_500_000) {
          setError("That voice note is too large. Record a shorter note.");
          return;
        }
        setSending(true);
        const result = await sendChatVoice({ data: { ...seat, audioData: dataUrl, durationSeconds: Math.min(elapsed, 30) } });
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

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setError("");
    try {
      const result = await sendChatMessage({ data: { ...seat, body } });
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

  return (
    <div className="fixed right-4 bottom-4 z-40 flex flex-col items-end gap-3 sm:right-6 sm:bottom-6">
      {open ? (
        <section className="room-chat-panel flex flex-col overflow-hidden rounded-3xl border border-brass/45 bg-felt-deep shadow-2xl" aria-label="Table chat">
          <header className="flex items-center justify-between border-b border-brass/25 bg-felt px-4 py-3">
            <div>
              <p className="text-xs tracking-widest text-brass uppercase">Room {seat.code}</p>
              <h2 className="text-xl">Table chat</h2>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close chat" className="grid size-10 place-items-center rounded-full text-muted hover:bg-felt-deep hover:text-cream"><X className="size-5" aria-hidden /></button>
          </header>
          <ol className="flex-1 space-y-3 overflow-y-auto px-3 py-4" aria-live="polite" aria-relevant="additions">
            {messages.length ? messages.map((message) => {
              const mine = message.seat === yourSeat;
              return (
                <li key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <article className={`chat-message-bubble rounded-2xl px-3 py-2 ${mine ? "rounded-br-sm bg-brass text-ink" : "rounded-bl-sm border border-brass/25 bg-felt text-cream"}`}>
                    <p className={`mb-1 text-xs font-semibold ${mine ? "text-ink/70" : "text-brass"}`}>{mine ? "You" : message.name}</p>
                    {message.kind === "voice" && message.audioData ? (
                      <div className="mt-1 space-y-1">
                        <audio controls preload="metadata" src={message.audioData} className="max-w-52" />
                        <p className="text-xs opacity-70">{message.durationSeconds ?? 0}s voice note</p>
                      </div>
                    ) : (
                      <p className="break-words text-sm">{message.body}</p>
                    )}
                    <time className={`mt-1 block text-right text-xs ${mine ? "text-ink/60" : "text-muted"}`} dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time>
                  </article>
                </li>
              );
            }) : <li className="grid h-full place-items-center px-5 text-center text-sm text-muted">Send a message while your friend takes their seat.</li>}
            <li ref={bottomRef} aria-hidden="true" />
          </ol>
          <form onSubmit={(event) => void send(event)} className="border-t border-brass/25 p-3">
            {error ? <p className="mb-2 text-xs text-suit" role="status">{error}</p> : null}
            {recording ? (
              <div className="flex items-center gap-2 rounded-xl border border-suit/40 bg-felt px-3 py-2">
                <span className="size-2 rounded-full bg-suit motion-safe:animate-pulse" aria-hidden />
                <span className="flex-1 text-sm tabular-nums">Recording · 0:{String(recordingSeconds).padStart(2, "0")}</span>
                <button type="button" onClick={cancelRecording} aria-label="Cancel voice note" className="grid size-11 place-items-center rounded-xl border border-brass/30 text-muted"><X className="size-4" aria-hidden /></button>
                <button type="button" onClick={() => void stopRecording()} disabled={sending} aria-label="Send voice note" className="grid size-11 place-items-center rounded-xl bg-suit text-white"><Square className="size-4 fill-current" aria-hidden /></button>
              </div>
            ) : (
              <div className="flex items-end gap-2">
                <label className="sr-only" htmlFor="njuka-chat-draft">Message your friend</label>
                <textarea id="njuka-chat-draft" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={1000} rows={2} placeholder="Say something…" className="min-h-11 flex-1 resize-none rounded-xl border border-brass/30 bg-felt px-3 py-2 text-sm text-cream outline-none focus:border-brass" />
                <button type="button" onClick={() => void startRecording()} disabled={sending} aria-label="Record voice note" className="grid size-11 shrink-0 place-items-center rounded-xl border border-brass/40 text-brass disabled:opacity-50"><Mic className="size-4" aria-hidden /></button>
                <button type="submit" disabled={sending || !draft.trim()} aria-label="Send message" className="grid size-11 shrink-0 place-items-center rounded-xl bg-brass text-ink disabled:opacity-50"><Send className="size-4" aria-hidden /></button>
              </div>
            )}
          </form>
        </section>
      ) : null}
      <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-label={unread ? `Open chat, ${unread} unread messages` : "Open table chat"} className="relative inline-flex min-h-12 items-center gap-2 rounded-full border border-brass/60 bg-felt px-5 py-3 font-semibold text-cream shadow-xl hover:bg-felt-deep">
        <MessageCircle className="size-5 text-brass" aria-hidden /> Chat
        {unread ? <span className="grid min-w-5 place-items-center rounded-full bg-suit px-1.5 py-0.5 text-xs text-white">{unread > 99 ? "99+" : unread}</span> : null}
      </button>
    </div>
  );
}
