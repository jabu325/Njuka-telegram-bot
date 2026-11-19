import { useEffect, useRef, useState } from "react";
import { clsx } from "clsx";
import { RotateCcw } from "lucide-react";
import {
  claimDiscard,
  createTable,
  declareWin,
  discardCard,
  drawFromDeck,
  endTable,
  fetchTable,
  joinTable,
  redeal,
  type ApiResult,
  type TableView,
} from "@/lib/njuka/api";
import { cardFace, cardLabel, isRed, sortHand, suitSymbol, rankOf, type CardId } from "@/lib/njuka/rules";

const SEAT_KEY = "njuka-seat";
const NAME_KEY = "njuka-name";

type Seat = { code: string; secret: string };

function cn(...parts: Array<string | false | null | undefined>) {
  return clsx(parts);
}

function readSeat(): Seat | null {
  try {
    const raw = localStorage.getItem(SEAT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Seat;
    if (!parsed.code || !parsed.secret) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function NjukaApp() {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [seat, setSeat] = useState<Seat | null>(null);
  const [view, setView] = useState<TableView | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const dealtPastWaiting = useRef(false);

  useEffect(() => {
    const storedName = localStorage.getItem(NAME_KEY) ?? "";
    setName(storedName);
    const stored = readSeat();
    if (!stored) {
      setReady(true);
      return;
    }
    setSeat(stored);
    void fetchTable({ data: stored }).then((result) => {
      if (result.ok) setView(result);
      else {
        localStorage.removeItem(SEAT_KEY);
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

  function rememberName(value: string) {
    setName(value);
    localStorage.setItem(NAME_KEY, value);
  }

  useEffect(() => {
    if (!ready || view?.status !== "waiting" || !seat || dealtPastWaiting.current) return;
    dealtPastWaiting.current = true;
    const label = (localStorage.getItem(NAME_KEY) || name || "You").trim() || "You";
    setBusy(true);
    setError("");
    void (async () => {
      await endTable({ data: seat });
      const result = await createTable({ data: { name: label } });
      if (!result.ok || !result.secret) {
        dealtPastWaiting.current = false;
        setError(result.ok ? "Could not deal." : result.error);
        setBusy(false);
        return;
      }
      const next = { code: result.code, secret: result.secret };
      localStorage.setItem(SEAT_KEY, JSON.stringify(next));
      setSeat(next);
      setView(result);
      setBusy(false);
    })();
  }, [ready, view?.status, seat, name]);

  if (!ready) {
    return (
      <main className="grid min-h-screen place-items-center bg-felt-deep text-cream">
        <p className="font-display text-2xl">Shuffling…</p>
      </main>
    );
  }

  if (!view || !seat) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-8 px-5 py-10">
        <header className="space-y-2">
          <p className="text-xs font-medium tracking-widest text-brass uppercase">You and me</p>
          <h1 className="text-5xl text-cream">Njuka</h1>
          <p className="text-pretty text-muted">
            Four cards. One pair, and two ranks that sit next to each other. Ace is low, beside the two. I take the other seat.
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
            void run(() => createTable({ data: { name: trimmed } }));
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
            Deal us in
          </button>
        </form>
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
            <span className="text-sm text-muted">Join with a code</span>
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
            Sit down
          </button>
        </form>
      </main>
    );
  }

  if (view.status === "waiting") {
    return (
      <main className="grid min-h-screen place-items-center bg-felt-deep px-6 text-center text-cream">
        <div className="space-y-3">
          <h1 className="text-4xl">Dealing us in</h1>
          <p className="text-muted">{error || "Taking the other seat."}</p>
        </div>
      </main>
    );
  }

  return (
    <Table
      view={view}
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
            localStorage.removeItem(SEAT_KEY);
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
    <div className={cn("relative h-16 w-11 rounded-lg border border-brass/50 bg-felt-deep shadow-sm", className)}>
      <span className="absolute inset-1 rounded-md border border-brass/40" />
    </div>
  );
}

function Pile({ label, count }: { label: string; count: number }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <p className="text-xs tracking-wider text-muted uppercase">{label}</p>
      <div className="relative h-28 w-20">
        <CardBack className="absolute top-2 left-2 h-28 w-20" />
        <CardBack className="absolute top-1 left-1 h-28 w-20" />
        <div className="absolute inset-0 grid place-items-center rounded-xl border border-brass/50 bg-felt-deep">
          <span className="font-display text-2xl text-brass tabular-nums">{count}</span>
        </div>
      </div>
    </div>
  );
}
