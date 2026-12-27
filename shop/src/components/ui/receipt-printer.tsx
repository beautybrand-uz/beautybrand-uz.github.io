/**
 * Receipt Printer. Designed & built by Aakash Mehra (aakashmehra.com).
 *
 * A thermal printer seen from above, its paper slot facing up the screen. Press the red PRINT
 * button and the feed motor whirs while a receipt rises smoothly out of the slot, header first.
 * The paper is one continuous strip: press PRINT mid-print and it stops where it is; press it again
 * (or after it finishes) and a whole new receipt prints on, joined to what's already out. Pull the
 * strip (up or sideways) and it tears off along a zigzag edge and flies away.
 *
 * Every size is a multiple of --u, so the whole thing scales with the viewport. Sounds are
 * synthesized with WebAudio, so there are no asset files.
 *
 * Adapted for BeautyBrand Uz: order code and date from the real order, item variants, money
 * formatter, extra info rows, QR code (exchange / return link) instead of the barcode, localisable
 * labels, `autoPrint` to print as soon as it appears.
 * The machine itself is a picture (public/printer.webp): cream case, brass slot, soft shadow on the
 * table. Everything that moves or changes is live on top of it: the paper, the button, the lamp.
 */
"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import {
  MotionConfig,
  animate,
  motion,
  motionValue,
  useMotionValue,
  useTransform,
  type MotionValue,
} from "motion/react";
import { Volume2, VolumeX } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { cn } from "@/lib/utils";

export type ReceiptItem = { name: string; qty: number; price: number; variant?: string };

export type ReceiptLabels = {
  order: string;
  subtotal: string;
  tax: (pct: number) => string;
  total: string;
  thanks: string;
  scan: string;
  print: string;
  printAria: string;
  hintIdle: string;
  hintPrinting: string;
  hintDone: string;
  paperAria: string;
  soundOn: string;
  soundOff: string;
};

const EN: ReceiptLabels = {
  order: "Order",
  subtotal: "Subtotal",
  tax: (pct) => `Tax ${pct}%`,
  total: "Total",
  thanks: "THANK YOU",
  scan: "Scan to exchange or return",
  print: "PRINT",
  printAria: "Print receipt",
  hintIdle: "Press print",
  hintPrinting: "Printing… press print to stop",
  hintDone: "Pull to tear it off, or print another",
  paperAria: "Receipt. Pull it, or press Enter, to tear it off.",
  soundOn: "Turn sound on",
  soundOff: "Turn sound off",
};

export type ReceiptPrinterProps = {
  store?: string;
  address?: string;
  items?: ReceiptItem[];
  currency?: string;
  /** Format a money amount; overrides `currency`. */
  formatMoney?: (n: number) => string;
  /** 0.1 = 10%; 0 hides the tax line. */
  taxRate?: number;
  /** Order code printed on the receipt (otherwise a running number). */
  orderCode?: string;
  /** Date line (otherwise now). */
  date?: string;
  /** Extra lines under the order number: pickup point, customer… */
  info?: [string, string][];
  /** Encode this in a QR code at the bottom instead of the barcode. */
  qrValue?: string;
  /** Print once as soon as it appears. */
  autoPrint?: boolean;
  labels?: Partial<ReceiptLabels>;
  /** Height of the stage; defaults to the full viewport. */
  stageHeight?: string;
  onPrint?: (order: number) => void;
  className?: string;
};

const ITEMS: ReceiptItem[] = [
  { name: "Cola", qty: 2, price: 100 },
  { name: "Melon soda", qty: 1, price: 90 },
  { name: "Peach", qty: 1, price: 120 },
  { name: "Rice crackers", qty: 1, price: 180 },
];

/** One design unit. The stage is 480 x 912 units. */
const u = (n: number) => `calc(var(--u) * ${n})`;
const W = 480;
const H = 912;
const SLOT_Y = 690; // where the paper comes out
const PAPER_W = 300;
const PAPER_X = (W - PAPER_W) / 2;

/* Picture of the machine: 1174 x 451 px, paper there is 587 px wide and enters the slot 88 px below the top edge */
const PRINTER = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/printer.webp`;
const K = PAPER_W / 587;
const px = (n: number) => PAPER_X + (n - 216.5) * K; // picture x -> stage x
const py = (n: number) => SLOT_Y + (n - 88) * K;

type Receipt = {
  id: number;
  order: number;
  date: string;
  frac: MotionValue<number>;
};
type Phase = "idle" | "printing" | "stopped";

export function ReceiptPrinter({
  store = "Fizz & Co.",
  address = "12 Harbor Street, Lisbon",
  items = ITEMS,
  currency = "¥",
  formatMoney,
  taxRate = 0.1,
  orderCode,
  date,
  info,
  qrValue,
  autoPrint,
  labels,
  stageHeight = "100dvh",
  onPrint,
  className,
}: ReceiptPrinterProps) {
  const L: ReceiptLabels = { ...EN, ...labels };
  // The paper is one continuous strip: every print joins a new receipt onto the end of it.
  const [strip, setStrip] = useState([] as Receipt[]);
  const [flying, setFlying] = useState(
    null as null | {
      strip: Receipt[];
      x: number;
      y: number;
      vx: number;
      vy: number;
    },
  );
  const [phase, setPhase] = useState("idle" as Phase);
  const [pressed, setPressed] = useState(false);
  const [soundOff, setSoundOff] = useState(false);
  const order = useRef(426);
  const nextId = useRef(0);
  const feeding = useRef(null as null | { stop: () => void });

  const pullX = useMotionValue(0);
  const pullY = useMotionValue(0);
  const pullR = useTransform(pullX, (x) => x * 0.04);
  const drag = useRef(
    null as null | {
      x0: number;
      y0: number;
      lx: number;
      ly: number;
      lt: number;
      vx: number;
      vy: number;
    },
  );

  const lines = 22 + items.length + (info?.length ?? 0); // roughly how long one receipt takes

  useEffect(() => () => feeding.current?.stop(), []);

  /** Print a whole new receipt onto the end of the strip. */
  const printOne = () => {
    order.current += 1;
    const r: Receipt = {
      id: nextId.current++,
      order: order.current,
      date:
        date ??
        new Date().toLocaleString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
      frac: motionValue(0),
    };
    setStrip((s) => [...s, r]);
    setPhase("printing");
    onPrint?.(order.current);

    const dur = 0.9 + lines * 0.1;
    const stopSound = sfx.feed(dur);
    // a steady feed: it eases off the line for a beat, runs at an even speed, then stops
    const a = animate(r.frac, 1, { duration: dur, ease: [0.4, 0, 0.9, 1] });
    feeding.current = {
      stop: () => {
        a.stop();
        stopSound();
      },
    };
    a.then(() => {
      if (r.frac.get() < 0.999) return; // stopped early
      feeding.current = null;
      setPhase("stopped");
      sfx.done();
    });
  };

  // print once on arrival (the click that placed the order has already unlocked the audio)
  useEffect(() => {
    if (!autoPrint) return;
    const id = setTimeout(() => {
      sfx.unlock();
      printOne();
    }, 450);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPrint]);

  const stopFeed = () => {
    feeding.current?.stop();
    feeding.current = null;
    setPhase("stopped");
  };

  /** Rip the whole strip off at the slot; it flies away with the given velocity. */
  const tear = (vx: number, vy: number) => {
    if (!strip.length) return;
    feeding.current?.stop();
    feeding.current = null;
    sfx.rip();
    setFlying({ strip, x: pullX.get(), y: pullY.get(), vx, vy });
    setStrip([]);
    setPhase("idle");
    pullX.set(0);
    pullY.set(0);
  };

  // PRINT: stops the feed if it's running, otherwise prints another receipt onto the strip.
  const print = () => {
    sfx.unlock();
    sfx.button();
    setPressed(true);
    setTimeout(() => setPressed(false), 140);
    if (phase === "printing") stopFeed();
    else setTimeout(printOne, 160);
  };

  /* Pulling the strip: it gives a little (it's still attached), then rips. */
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    sfx.unlock();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      x0: e.clientX,
      y0: e.clientY,
      lx: e.clientX,
      ly: e.clientY,
      lt: e.timeStamp,
      vx: 0,
      vy: 0,
    };
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const dt = Math.max(1, e.timeStamp - d.lt);
    d.vx = ((e.clientX - d.lx) / dt) * 1000;
    d.vy = ((e.clientY - d.ly) / dt) * 1000;
    d.lx = e.clientX;
    d.ly = e.clientY;
    d.lt = e.timeStamp;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    // stretch with resistance; pushing it back into the printer does nothing
    pullX.set(dx * 0.3);
    pullY.set(Math.min(0, dy) * 0.3);
    if (Math.hypot(dx, Math.min(0, dy)) > 80) {
      drag.current = null;
      tear(d.vx || dx * 8, Math.min(d.vy, -300));
    }
  };
  const onUp = () => {
    if (!drag.current) return;
    drag.current = null;
    animate(pullX, 0, { type: "spring", stiffness: 500, damping: 22 });
    animate(pullY, 0, { type: "spring", stiffness: 500, damping: 22 });
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      tear(0, -900);
    }
  };

  const total = items.reduce((t, i) => t + i.qty * i.price, 0);
  const tax = Math.round(total * taxRate);
  const money = formatMoney ?? ((n: number) => `${currency}${n.toLocaleString("en-US")}`);
  const paper: PaperProps = { store, address, items, money, total, tax, taxRate, orderCode, info, qrValue, L };
  const hint = phase === "printing" ? L.hintPrinting : strip.length ? L.hintDone : L.hintIdle;

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={cn(
          "relative grid w-full place-items-center overflow-hidden bg-[#c5b6ad] font-sans text-[#2a1a15]",
          className,
        )}
        style={
          {
            minHeight: stageHeight,
            "--u": `min((100vw - 10px) / 480, (${stageHeight} - 16px) / 912)`,
            background:
              "radial-gradient(70% 45% at 50% 0%, rgb(178 161 152 / 0.55), transparent), linear-gradient(180deg, #c2b3aa 0%, #c6b7ae 45%, #c4b4aa 74%, #cbbcb3 100%)",
          } as CSSProperties
        }
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.16] mix-blend-multiply"
          style={{ backgroundImage: GRAIN }}
        />

        {/* sound on / off */}
        <button
          type="button"
          onClick={() => {
            const next = !soundOff;
            setSoundOff(next);
            setMuted(next);
            if (!next) {
              sfx.unlock();
              sfx.button();
            }
          }}
          aria-label={soundOff ? L.soundOn : L.soundOff}
          aria-pressed={soundOff}
          className="absolute right-4 bottom-4 z-40 grid size-10 cursor-pointer place-items-center rounded-full bg-white/70 text-[#2b2a27] shadow-[0_1px_2px_rgb(0_0_0/0.08),0_6px_16px_-8px_rgb(0_0_0/0.3)] ring-1 ring-black/5 backdrop-blur transition-[transform,background-color] duration-200 hover:bg-white active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7e2f44]"
        >
          {soundOff ? (
            <VolumeX className="size-[18px]" strokeWidth={2} />
          ) : (
            <Volume2 className="size-[18px]" strokeWidth={2} />
          )}
        </button>

        <div className="relative" style={{ width: u(W), height: u(H) }}>
          {/* the strip, rising out of the slot; clipped at the slot so it comes from inside, free to run off the top */}
          <div
            className="pointer-events-none absolute z-10 overflow-hidden"
            style={{
              left: u(PAPER_X - 40),
              width: u(PAPER_W + 80),
              top: u(-3000),
              height: u(SLOT_Y + 3000),
            }}
          >
            {strip.length > 0 && (
              <motion.div
                role="button"
                tabIndex={0}
                aria-label={L.paperAria}
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={onUp}
                onKeyDown={onKey}
                className="pointer-events-auto absolute bottom-0 cursor-grab touch-none outline-none focus-visible:ring-2 focus-visible:ring-[#7e2f44]/60 active:cursor-grabbing"
                style={{
                  left: u(40),
                  width: u(PAPER_W),
                  x: pullX,
                  y: pullY,
                  rotate: pullR,
                  transformOrigin: "50% 100%",
                }}
              >
                <Strip strip={strip} paper={paper} />
              </motion.div>
            )}
            {/* the slot's edge shades the paper right where it comes out */}
            {strip.length > 0 && (
              <div
                className="absolute bottom-0"
                style={{ left: u(40), width: u(PAPER_W), height: u(16), background: "linear-gradient(180deg, transparent, rgb(74 52 42 / 0.16) 70%, rgb(40 26 20 / 0.42))" }}
              />
            )}
          </div>

          {/* the strip that got torn off */}
          {flying && (
            <motion.div
              className="pointer-events-none absolute z-30"
              style={{
                left: u(PAPER_X),
                width: u(PAPER_W),
                bottom: u(H - SLOT_Y),
                transformOrigin: "50% 100%",
                WebkitMask: ZIGZAG_BOTTOM,
                mask: ZIGZAG_BOTTOM,
              }}
              initial={{
                x: flying.x,
                y: flying.y,
                rotate: flying.x * 0.04,
                opacity: 1,
              }}
              animate={{
                x: flying.x + flying.vx * 0.55,
                y: flying.y + flying.vy * 0.55 - 120,
                rotate:
                  flying.x * 0.04 +
                  flying.vx * 0.03 +
                  (flying.vx >= 0 ? 14 : -14),
                opacity: 0,
              }}
              transition={{
                duration: 0.85,
                ease: [0.2, 0.7, 0.3, 1],
                opacity: { duration: 0.85, ease: "easeIn" },
              }}
              onAnimationComplete={() => setFlying(null)}
            >
              <Strip strip={flying.strip} paper={paper} />
            </motion.div>
          )}

          {/* ---- the machine: a picture, lying under the paper ---- */}
          {/* eslint-disable-next-line @next/next/no-img-element -- картинка масштабируется вместе со сценой */}
          <img
            src={PRINTER}
            alt=""
            width={1174}
            height={451}
            draggable={false}
            className="pointer-events-none absolute max-w-none select-none"
            style={{ left: u(px(0)), top: u(py(0)), width: u(1174 * K), height: u(451 * K) }}
          />

          {/* lamp: glows warmer and breathes while the feed runs */}
          <motion.span
            aria-hidden
            className="pointer-events-none absolute rounded-full mix-blend-screen"
            style={{
              left: u(px(170.5) - 15),
              top: u(py(221) - 15),
              width: u(30),
              height: u(30),
              background: "radial-gradient(closest-side, #fff3d6 0 14%, rgb(255 196 110 / 0.75) 30%, transparent)",
            }}
            animate={phase === "printing" ? { opacity: [0.25, 1, 0.25] } : { opacity: 0.2 }}
            transition={phase === "printing" ? { duration: 0.9, repeat: Infinity, ease: "easeInOut" } : { duration: 0.3 }}
          />

          {/* button: the cap is in the picture, the label and the press are live */}
          <button
            type="button"
            onClick={print}
            aria-label={L.printAria}
            className="absolute z-20 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#7e2f44]"
            style={{ left: u(px(588)), top: u(py(176)), width: u(280 * K), height: u(97 * K) }}
          >
            <span
              className="absolute grid place-items-center rounded-full transition-[box-shadow,background-color] duration-100 hover:bg-white/5"
              style={{
                inset: u(3.6),
                boxShadow: pressed ? `inset 0 ${u(3)} ${u(7)} rgb(0 0 0 / 0.75), inset 0 0 ${u(12)} rgb(0 0 0 / 0.45)` : "inset 0 0 0 rgb(0 0 0 / 0)",
              }}
            >
              <span
                className="flex items-center text-[#efe3d8] transition-transform duration-100"
                style={{ gap: u(9), fontSize: u(12.5), letterSpacing: "0.09em", transform: pressed ? `translateY(${u(1)}) scale(0.97)` : "none" }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" aria-hidden style={{ width: u(21), height: u(21) }}>
                  <path d="M6.5 9V4.5A1.5 1.5 0 0 1 8 3h8a1.5 1.5 0 0 1 1.5 1.5V9M6.5 17.5H4.5A2 2 0 0 1 2.5 15.5V11A2 2 0 0 1 4.5 9h15a2 2 0 0 1 2 2v4.5a2 2 0 0 1-2 2h-2M6.5 14h11v5.5A1.5 1.5 0 0 1 16 21H8a1.5 1.5 0 0 1-1.5-1.5V14ZM10 17.5h4" />
                </svg>
                {L.print}
              </span>
            </span>
          </button>

          {/* hint */}
          <motion.p
            key={hint}
            aria-live="polite"
            initial={{ opacity: 0, y: 4, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            className="absolute inset-x-0 text-center text-[#4f3a31]"
            style={{ top: u(884), fontSize: u(13) }}
          >
            {hint}
          </motion.p>
        </div>
      </div>
    </MotionConfig>
  );
}

/* ---------------------------------------------------------------------------
 * The paper
 * ------------------------------------------------------------------------- */

const ZIGZAG_BOTTOM =
  "conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) 50% / calc(var(--u) * 12) 100%";

/* The paper's sides are never ruler-straight: a gentle wave, repeating every 420 units */
const WAVE = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 420' preserveAspectRatio='none'><path d='M.8 0C2.6 60 .2 120 1.2 190S3.4 330 .8 420H299C297 350 299.8 290 298.6 220S296.6 80 299 0Z'/></svg>",
)}") 0 100% / 100% calc(var(--u) * 420) repeat-y`;

const SERIF = 'Georgia, "PT Serif", "Times New Roman", serif';

function Row({ l, r, strong }: { l: string; r: string; strong?: boolean }) {
  return (
    <div
      className={cn("flex justify-between gap-3", strong && "font-bold")}
      style={{ fontSize: u(strong ? 14 : 11.5) }}
    >
      <span className="min-w-0 break-words">{l}</span>
      <span className="shrink-0 tabular-nums">{r}</span>
    </div>
  );
}

function Rule() {
  return (
    <div
      className="border-t border-dotted border-[#1c1613]/65"
      style={{ margin: `${u(10)} 0`, borderTopWidth: "max(1px, calc(var(--u) * 1.1))" }}
    />
  );
}

type PaperProps = {
  store: string;
  address: string;
  items: ReceiptItem[];
  money: (n: number) => string;
  total: number;
  tax: number;
  taxRate: number;
  orderCode?: string;
  info?: [string, string][];
  qrValue?: string;
  L: ReceiptLabels;
};

/** The strip: receipts joined end to end, each shown as far as it has printed. */
function Strip({ strip, paper }: { strip: Receipt[]; paper: PaperProps }) {
  return (
    <div className="relative">
      {/* soft shadow on the wall behind */}
      <div className="absolute" style={{ inset: `${u(3)} ${u(3)} 0`, boxShadow: `${u(3)} ${u(5)} ${u(22)} rgb(62 42 33 / 0.32), 0 0 ${u(5)} rgb(62 42 33 / 0.22)` }} />
      <div className="relative" style={{ WebkitMask: WAVE, mask: WAVE }}>
        {strip.map((r, i) => (
          <Segment key={r.id} receipt={r} first={i === 0} paper={paper} />
        ))}
      </div>
    </div>
  );
}

function Segment({
  receipt,
  first,
  paper,
}: {
  receipt: Receipt;
  first: boolean;
  paper: PaperProps;
}) {
  const inner = useRef(null as HTMLDivElement | null);
  const full = useMotionValue(0); // the whole receipt's height, measured
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    full.set(el.offsetHeight);
    const ro = new ResizeObserver(() => full.set(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [full]);
  // only the printed part exists yet; as it grows, everything above it rises out of the slot
  const height = useTransform(() => receipt.frac.get() * full.get());
  return (
    <motion.div className="relative overflow-hidden" style={{ height }}>
      <div ref={inner}>
        <Paper receipt={receipt} first={first} {...paper} />
      </div>
    </motion.div>
  );
}

function Paper({
  receipt,
  first,
  store,
  address,
  items,
  money,
  total,
  tax,
  taxRate,
  orderCode,
  info,
  qrValue,
  L,
}: PaperProps & { receipt: Receipt; first?: boolean }) {
  const code = orderCode ?? String(receipt.order).padStart(4, "0");
  const bars = Array.from(
    { length: 46 },
    (_, i) => ((receipt.order * (i + 7) * 31 + i * i) % 3) + 1,
  );

  return (
    <div
      className="relative font-mono text-[#1c1613]"
      style={{
        padding: `${u(22)} ${u(22)} ${u(30)}`,
        lineHeight: 1.55,
        background:
          `linear-gradient(90deg, rgb(96 74 62 / 0.09), transparent 7% 92%, rgb(96 74 62 / 0.12)), repeating-linear-gradient(174deg, rgb(255 255 255 / 0.5) 0, transparent ${u(90)}, rgb(110 88 76 / 0.07) ${u(170)}, transparent ${u(260)}, rgb(255 255 255 / 0.5) ${u(340)}), #f5f1ee`,
      }}
    >
      {/* paper grain */}
      <div className="pointer-events-none absolute inset-0 opacity-[0.14] mix-blend-multiply" style={{ backgroundImage: GRAIN }} />
      {/* thermal print is never quite black */}
      <div className="relative" style={{ opacity: 0.92 }}>
        <div className="text-center">
          <div
            className="uppercase"
            style={{ fontSize: u(18.5), fontFamily: SERIF, letterSpacing: "0.17em", marginRight: "-0.17em", lineHeight: 1.5 }}
          >
            {store}
          </div>
          <div style={{ fontSize: u(10.5) }}>{address}</div>
        </div>
        <Rule />
        <Row l={`${L.order} #${code}`} r="" />
        <Row l={receipt.date} r="" />
        {info?.map(([k, v]) => <Row key={k} l={`${k}: ${v}`} r="" />)}
        <Rule />
        {items.map((it, i) => (
          <Row
            key={`${it.name}-${it.variant ?? ""}-${i}`}
            l={`${it.qty} x ${it.name}${it.variant ? ` (${it.variant})` : ""}`}
            r={money(it.qty * it.price)}
          />
        ))}
        <Rule />
        {taxRate > 0 && (
          <>
            <Row l={L.subtotal} r={money(total)} />
            <Row l={L.tax(Math.round(taxRate * 100))} r={money(tax)} />
            <div style={{ height: u(6) }} />
          </>
        )}
        <Row l={L.total} r={money(total + tax)} strong />
        <Rule />
        {qrValue ? (
          <div className="flex flex-col items-center" style={{ marginTop: u(6), gap: u(6) }}>
            <QRCodeSVG
              value={qrValue}
              level="M"
              marginSize={0}
              bgColor="transparent"
              fgColor="#1c1613"
              style={{ width: u(116), height: u(116) }}
            />
            <div className="text-center" style={{ fontSize: u(9.5) }}>
              {L.scan}
            </div>
          </div>
        ) : (
          <div
            className="flex items-stretch justify-center"
            style={{ height: u(46), gap: u(1.5), marginTop: u(6) }}
          >
            {bars.map((w, i) => (
              <span
                key={i}
                className="bg-[#1c1613]"
                style={{ width: u(w * 1.4), opacity: i % 5 === 0 ? 0.85 : 1 }}
              />
            ))}
          </div>
        )}
        <div
          className="text-center tracking-[0.3em]"
          style={{ fontSize: u(9.5), marginTop: u(4) }}
        >
          {code}
        </div>
        <div
          className="text-center"
          style={{ fontSize: u(12.5), marginTop: u(16), fontFamily: SERIF, letterSpacing: "0.14em" }}
        >
          {L.thanks}
        </div>
      </div>
      {/* the top end of the strip curls a touch */}
      {first && (
        <div
          className="pointer-events-none absolute inset-x-0 top-0"
          style={{
            height: u(26),
            background:
              "linear-gradient(180deg, rgb(0 0 0 / 0.07), transparent)",
          }}
        />
      )}
    </div>
  );
}

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .5 0 0 0 0 .45 0 0 0 0 .4 0 0 0 .5 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

/* ---------------------------------------------------------------------------
 * Sound: tiny WebAudio synth, created on the first touch
 * ------------------------------------------------------------------------- */

let audio: AudioContext | null = null;
const ac = () => (audio ??= new AudioContext());
let master: GainNode | null = null;
let muted = false;
/** Where every sound goes: one gain node, so muting silences everything at once. */
const globalOut = () => {
  const c = ac();
  if (!master) {
    master = c.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(c.destination);
  }
  return master;
};
const setMuted = (m: boolean) => {
  muted = m;
  if (master) master.gain.value = m ? 0 : 1;
};

function tone(
  freq: number,
  dur: number,
  o: { type?: OscillatorType; gain?: number; at?: number; to?: number } = {},
) {
  const c = ac();
  const t = c.currentTime + (o.at ?? 0);
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(freq, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.gain ?? 0.15, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(globalOut());
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(
  dur: number,
  o: {
    at?: number;
    gain?: number;
    freq?: number;
    type?: BiquadFilterType;
  } = {},
) {
  const c = ac();
  const t = c.currentTime + (o.at ?? 0);
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = o.type ?? "lowpass";
  f.frequency.value = o.freq ?? 800;
  const g = c.createGain();
  g.gain.setValueAtTime(o.gain ?? 0.3, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(globalOut());
  src.start(t);
}

const sfx = {
  unlock: () => void ac().resume(),
  button: () => {
    noise(0.02, { freq: 1300, type: "bandpass", gain: 0.6 });
    tone(230, 0.05, { gain: 0.08, to: 160 });
  },
  /**
   * The feed motor: a filtered sawtooth whine, chopped fast like a stepper advancing line by line,
   * with a little paper hiss on top. Fades in and out. Returns a stop for when the feed is cut short.
   */
  feed: (dur: number) => {
    const c = ac();
    const t = c.currentTime;
    const out = c.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.06, t + 0.06);
    out.gain.setValueAtTime(0.06, t + Math.max(0.07, dur - 0.1));
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    out.connect(globalOut());

    const chop = c.createGain(); // swings 0.16..1 at the line rate
    chop.gain.value = 0.58;
    const lfo = c.createOscillator();
    lfo.type = "square";
    lfo.frequency.value = 34;
    const depth = c.createGain();
    depth.gain.value = 0.42;
    lfo.connect(depth).connect(chop.gain);
    chop.connect(out);

    const motor = c.createOscillator();
    motor.type = "sawtooth";
    motor.frequency.setValueAtTime(290, t);
    motor.frequency.linearRampToValueAtTime(320, t + dur);
    const body = c.createBiquadFilter();
    body.type = "bandpass";
    body.frequency.value = 1300;
    body.Q.value = 1.4;
    motor.connect(body).connect(chop);

    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const hiss = c.createBufferSource();
    hiss.buffer = buf;
    const air = c.createBiquadFilter();
    air.type = "bandpass";
    air.frequency.value = 5200;
    air.Q.value = 0.8;
    const hissGain = c.createGain();
    hissGain.gain.value = 0.35;
    hiss.connect(air).connect(hissGain).connect(chop);

    for (const n of [lfo, motor, hiss]) {
      n.start(t);
      n.stop(t + dur + 0.05);
    }
    return () => {
      const now = c.currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setValueAtTime(Math.max(out.gain.value, 0.0001), now);
      out.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    };
  },
  done: () => {
    tone(1568, 0.09, { gain: 0.03 });
    tone(2093, 0.14, { at: 0.08, gain: 0.025 });
  },
  /** Paper tearing across the serrated bar: a quick run of uneven crackles. */
  rip: () => {
    for (let i = 0; i < 12; i++)
      noise(0.018 + Math.random() * 0.02, {
        at: i * 0.02 + Math.random() * 0.01,
        freq: 2200 + Math.random() * 3000,
        type: "highpass",
        gain: 0.25 + Math.random() * 0.3,
      });
  },
  cut: () => {
    noise(0.04, { freq: 3000, type: "highpass", gain: 0.5 });
    tone(900, 0.04, { gain: 0.05 });
  },
};
