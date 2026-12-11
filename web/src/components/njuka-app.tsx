import { useEffect, useState } from "react";
import { clsx } from "clsx";
import { RotateCcw } from "lucide-react";
import {
  claimDiscard,
  createBotTable,
  createGroupRoom,
  createRoom,
  declareWin,
  discardCard,
  drawFromDeck,
  endTable,
  fetchTable,
  joinTable,
  redeal,
  startGroupGame,
  type ApiResult,
  type TableView,
} from "@/lib/njuka/api";
import { cardFace, cardLabel, isRed, sortHand, suitSymbol, rankOf, type CardId } from "@/lib/njuka/rules";
import { RoomChat, WaitingRoom, type RoomSeat } from "./room-extras";

const SEATS_KEY = "njuka-seats-v1";
const LEGACY_SEAT_KEY = "njuka-seat";
const CURRENT_SEAT_KEY = "njuka-current-seat";
const NAME_KEY = "njuka-name";

type Seat = RoomSeat;

function cn(...parts: Array<string | false | null | undefined>) {
  return clsx(parts);
}

function readSeats(): Record<string, Seat> {
  try {
    const raw = localStorage.getItem(SEATS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, Seat>;
      return Object.fromEntries(Object.entries(parsed).filter(([key, value]) => key === value.code && Boolean(value.secret)));
    }
    const legacy = localStorage.getItem(LEGACY_SEAT_KEY);
    if (!legacy) return {};
    const seat = JSON.parse(legacy) as Seat;
    return seat.code && seat.secret ? { [seat.code]: seat } : {};
  } catch {
    return {};
  }
}

function readSeat(code?: string): Seat | null {
  const seats = readSeats();
  return seats[code ?? localStorage.getItem(CURRENT_SEAT_KEY) ?? ""] ?? null;
}

function storeSeat(seat: Seat) {
  const seats = readSeats();
  seats[seat.code] = seat;
  localStorage.setItem(SEATS_KEY, JSON.stringify(seats));
  localStorage.setItem(CURRENT_SEAT_KEY, seat.code);
  localStorage.removeItem(LEGACY_SEAT_KEY);
}

function forgetSeat(seat: Seat) {
  const seats = readSeats();
  delete seats[seat.code];
  const remaining = Object.keys(seats);
  if (remaining.length) {
    localStorage.setItem(SEATS_KEY, JSON.stringify(seats));
    if (localStorage.getItem(CURRENT_SEAT_KEY) === seat.code) {
      localStorage.setItem(CURRENT_SEAT_KEY, remaining.at(-1) ?? "");
    }
  } else {
    localStorage.removeItem(SEATS_KEY);
    localStorage.removeItem(CURRENT_SEAT_KEY);
  }
  localStorage.removeItem(LEGACY_SEAT_KEY);
}

export function NjukaApp() {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [seat, setSeat] = useState<Seat | null>(null);
  const [view, setView] = useState<TableView | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const storedName = localStorage.getItem(NAME_KEY) ?? "";
    setName(storedName);
    const inviteCode = new URLSearchParams(window.location.search).get("join");
    const cleanedInviteCode = inviteCode?.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) ?? "";
    if (cleanedInviteCode) {
      setInviteCode(cleanedInviteCode);
      setCode(cleanedInviteCode);
    }
    const stored = readSeat(cleanedInviteCode || undefined);
    if (!stored) {
      setReady(true);
      return;
    }
    setSeat(stored);
    void fetchTable({ data: stored }).then((result) => {
      if (result.ok) setView(result);
      else {
        forgetSeat(stored);
        setSeat(null);
      }
      setReady(true);
    });
  }, []);

  useEffect(() => {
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

  async function run(action: () => Promise<ApiResult & { secret?: string }>, keepSeat = true) {
    setBusy(true);
    setError("");
    try {
      const result = await action();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (result.secret) {
        const next = { code: result.code, secret: result.secret };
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

  function rememberName(value: string) {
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

  if (!ready) {
    return (
      <main className="grid min-h-screen place-items-center bg-felt-deep text-cream">
        <p className="font-display text-2xl">Shuffling…</p>
      </main>
    );
  }

  if (!view || !seat) {
    if (inviteCode) {
      return (
        <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-5 py-10">
          <form
            className="space-y-5 rounded-3xl bg-felt px-5 py-6 shadow-lg"
            onSubmit={(event) => {
              event.preventDefault();
              const trimmed = name.trim();
              if (!trimmed) {
                setError("Type a name so the other players know who joined.");
                return;
              }
              void run(() => joinTable({ data: { name: trimmed, code: inviteCode } }));
            }}
          >
            <div className="space-y-2">
              <p className="text-xs font-medium tracking-widest text-brass uppercase">Join room {inviteCode}</p>
              <h1 className="text-3xl text-cream">What should we call you?</h1>
            </div>
            <label className="block space-y-2">
              <span className="sr-only">Your name</span>
              <input
                value={name}
                maxLength={18}
                autoComplete="nickname"
                autoFocus
                onChange={(event) => rememberName(event.target.value)}
                className="w-full rounded-xl border border-brass/40 bg-felt-deep px-4 py-3 text-cream outline-none focus:border-brass"
                placeholder="Enter your name"
              />
            </label>
            {error ? <p className="text-sm text-suit">{error}</p> : null}
            <button
              type="submit"
              disabled={busy || !name.trim()}
              className="w-full rounded-xl bg-brass px-4 py-3 font-medium text-ink disabled:opacity-60"
            >
              Join table
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={clearInvite}
              className="w-full rounded-xl border border-brass/50 px-4 py-3 font-medium text-cream disabled:opacity-60"
            >
              Exit table
            </button>
          </form>
        </main>
      );
    }

    return (
      <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-8 px-5 py-10">
        <header className="space-y-2">
          <p className="text-xs font-medium tracking-widest text-brass uppercase">You and me</p>
          <h1 className="text-5xl text-cream">Njuka</h1>
          <p className="text-pretty text-muted">
            Four cards. Build a pair, then find two neighboring ranks. Ace is low, beside the two. Invite a friend or play a solo deal.
          </p>
        </header>
        <form
          className="space-y-4 rounded-3xl bg-felt px-5 py-6 shadow-lg"
          onSubmit={(event) => {
            event.preventDefault();
            const trimmed = name.trim();
            if (!trimmed) {
              setError("Type a name so the other player knows who sat down.");
              return;
            }
            void run(() => createRoom({ data: { name: trimmed } }));
          }}
        >
          <label className="block space-y-2">
            <span className="text-sm text-muted">Your name</span>
            <input
              value={name}
              maxLength={18}
              autoComplete="nickname"
              onChange={(event) => rememberName(event.target.value)}
              className="w-full rounded-xl border border-brass/40 bg-felt-deep px-4 py-3 text-cream outline-none focus:border-brass"
              placeholder="What should we call you?"
            />
          </label>
          {error ? <p className="text-sm text-suit">{error}</p> : null}
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-brass px-4 py-3 font-medium text-ink disabled:opacity-60"
          >
            Create private table
          </button>
          <button
            type="button"
            disabled={busy || !name.trim()}
            onClick={() => void run(() => createGroupRoom({ data: { name: name.trim() } }))}
            className="w-full rounded-xl border border-brass/50 px-4 py-3 font-medium text-cream disabled:opacity-60"
          >
            Create group game
          </button>
        </form>
        <button
          type="button"
          disabled={busy || !name.trim()}
          onClick={() => void run(() => createBotTable({ data: { name: name.trim() } }))}
          className="w-full rounded-xl border border-brass/50 px-4 py-3 font-medium text-cream disabled:opacity-50"
        >
          Play solo against Grok
        </button>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            const trimmed = name.trim();
            if (!trimmed || code.trim().length < 4) {
              setError("Need your name and the table code.");
              return;
            }
            void run(() => joinTable({ data: { name: trimmed, code } }));
          }}
        >
          <label className="block space-y-2">
            <span className="text-sm text-muted">Join a friend’s table</span>
            <input
              value={code}
              maxLength={8}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              className="w-full rounded-xl border border-brass/40 bg-felt-deep px-4 py-3 tracking-widest text-cream uppercase outline-none focus:border-brass"
              placeholder="ABC234"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl border border-brass/50 px-4 py-3 font-medium text-cream disabled:opacity-60"
          >
            Join table
          </button>
        </form>
      </main>
    );
  }

  if (view.status === "waiting") {
    return <WaitingRoom view={view} seat={seat} busy={busy} error={error} onStart={() => void run(() => startGroupGame({ data: seat }))} onEnd={() => void run(async () => {
      const result = await endTable({ data: seat });
      if (result.ok) {
        forgetSeat(seat);
        clearInvite();
        setSeat(null);
        setView(null);
      }
      return result;
    })} />;
  }

  return (
    <Table
      view={view}
      seat={seat}
      busy={busy}
      error={error}
      onDiscard={(card) => void run(() => discardCard({ data: { ...seat, card } }))}
      onDraw={() => void run(() => drawFromDeck({ data: seat }))}
      onClaim={() => void run(() => claimDiscard({ data: seat }))}
      onWin={() => void run(() => declareWin({ data: seat }))}
      onRedeal={() => void run(() => redeal({ data: seat }))}
      onEnd={() =>
        void run(async () => {
          const result = await endTable({ data: seat });
          if (result.ok) {
            forgetSeat(seat);
            clearInvite();
            setSeat(null);
            setView(null);
          }
          return result;
        })
      }
    />
  );
}

function Table({
  view,
  seat,
  busy,
  error,
  onDiscard,
  onDraw,
  onClaim,
  onWin,
  onRedeal,
  onEnd,
}: {
  view: TableView;
  seat: Seat;
  busy: boolean;
  error: string;
  onDiscard: (card: CardId) => void;
  onDraw: () => void;
  onClaim: () => void;
  onWin: () => void;
  onRedeal: () => void;
  onEnd: () => void;
}) {
  const yourTurn = view.turnSeat === view.yourSeat && view.status === "active";
  const opponentLabel = view.opponentName ?? "Opponent";
  const headline =
    view.status === "ended"
      ? "Table closed"
      : view.status === "finished"
        ? view.winnerSeat == null
          ? "No winner"
          : view.winnerSeat === view.yourSeat
            ? "You won"
            : `${opponentLabel} won`
        : yourTurn
          ? "Your turn"
          : `${opponentLabel}'s turn`;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-4 px-4 py-4 sm:px-6 sm:py-6">
      <header className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs tracking-widest text-brass uppercase">Njuka · {view.code}</p>
          <h1 className="text-3xl">{headline}</h1>
        </div>
        <button type="button" onClick={onEnd} className="rounded-xl border border-brass/40 px-3 py-2 text-sm text-muted">
          Leave
        </button>
      </header>

      <section className="felt rounded-4xl border border-brass/30 px-4 py-5 shadow-inner sm:px-8">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm text-muted">{opponentLabel}</p>
            <p className="text-xs text-brass">{view.opponentCards} cards</p>
          </div>
          <div className="flex justify-end" aria-hidden>
            {Array.from({ length: Math.max(view.opponentCards, 0) }).map((_, index) => (
              <CardBack key={index} className={index === 0 ? "" : "-ml-5"} />
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 items-center justify-items-center gap-4 py-4">
          <Pile label="Deck" count={view.deckCount} />
          <div className="flex flex-col items-center gap-2">
            <p className="text-xs tracking-wider text-muted uppercase">Discard</p>
            {view.activeCard ? (
              <PlayingCard card={view.activeCard} />
            ) : (
              <div className="grid h-28 w-20 place-items-center rounded-xl border border-dashed border-brass/40 text-xs text-muted">
                Empty
              </div>
            )}
          </div>
        </div>

        {view.status === "finished" && view.winningHand ? (
          <div className="mt-2 space-y-3 text-center">
            <p className="text-sm text-brass">Winning hand</p>
            <div className="flex flex-wrap justify-center gap-2">
              {sortHand(view.winningHand).map((card) => (
                <PlayingCard key={card} card={card} />
              ))}
            </div>
          </div>
        ) : null}
      </section>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl">{view.yourName}</h2>
          <p className="text-sm text-muted">
            {view.status === "finished"
              ? view.winnerSeat === view.yourSeat
                ? "That was your hand"
                : "Your cards"
              : view.youMustAnswerDiscard
                ? "Answer the discard"
                : yourTurn
                  ? "Choose a card"
                  : "Hold"}
          </p>
        </div>
        {view.status === "finished" && view.winnerSeat === view.yourSeat ? null : (
          <div className="flex flex-wrap gap-2">
            {sortHand(view.yourHand).map((card) => (
              <PlayingCard
                key={card}
                card={card}
                playable={view.youCanDiscard && !busy}
                onPlay={() => onDiscard(card)}
              />
            ))}
          </div>
        )}
        <p className="min-h-6 text-sm text-pretty text-cream-deep">{error || view.notice}</p>
        <div className="flex flex-wrap gap-2">
          {view.youMustAnswerDiscard ? (
            <button
              type="button"
              disabled={busy}
              onClick={onDraw}
              className="rounded-xl bg-brass px-4 py-3 font-medium text-ink disabled:opacity-60"
            >
              Draw from deck
            </button>
          ) : null}
          {view.claimWouldWin && view.activeCard ? (
            <button
              type="button"
              disabled={busy}
              onClick={onClaim}
              className="rounded-xl bg-cream px-4 py-3 font-medium text-ink disabled:opacity-60"
            >
              Take {cardFace(view.activeCard)} and win
            </button>
          ) : null}
          {view.youCanDeclareWin ? (
            <button
              type="button"
              disabled={busy}
              onClick={onWin}
              className="rounded-xl bg-cream px-4 py-3 font-medium text-ink disabled:opacity-60"
            >
              Declare win
            </button>
          ) : null}
          {view.status === "finished" ? (
            <button
              type="button"
              disabled={busy}
              onClick={onRedeal}
              className="inline-flex items-center gap-2 rounded-xl bg-brass px-4 py-3 font-medium text-ink disabled:opacity-60"
            >
              <RotateCcw className="size-4" aria-hidden />
              New deal
            </button>
          ) : null}
        </div>
      </section>
      <RoomChat seat={seat} yourSeat={view.yourSeat} />
    </main>
  );
}

function PlayingCard({ card, playable = false, onPlay }: { card: CardId; playable?: boolean; onPlay?: () => void }) {
  const red = isRed(card);
  return (
    <button
      type="button"
      disabled={!playable}
      onClick={onPlay}
      aria-label={cardLabel(card)}
      className={cn(
        "lift relative flex h-28 w-20 flex-col justify-between rounded-xl border border-cream-deep bg-cream px-2 py-2 text-left shadow-md",
        red ? "text-suit" : "text-ink",
        playable && "ring-2 ring-brass motion-safe:hover:-translate-y-1",
        !playable && "cursor-default",
      )}
    >
      <span className="font-display text-lg leading-none">{rankOf(card)}</span>
      <span className="text-center text-3xl leading-none">{suitSymbol(card)}</span>
      <span className="rotate-180 self-end font-display text-lg leading-none">{rankOf(card)}</span>
    </button>
  );
}

function CardBack({ className }: { className?: string }) {
  return (
    <div className={cn("relative h-16 w-11 rounded-lg border border-brass/50 bg-felt-deep shadow-sm", className)} />
  );
}

function Pile({ label, count }: { label: string; count: number }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <p className="text-xs tracking-wider text-muted uppercase">{label}</p>
      <div className="relative h-28 w-20">
        <CardBack className="absolute top-2 left-2 h-28 w-20" />
        <div className="absolute inset-0 grid place-items-center rounded-xl border border-brass/50 bg-felt-deep">
          <span className="font-display text-2xl text-brass tabular-nums">{count}</span>
        </div>
      </div>
    </div>
  );
}
