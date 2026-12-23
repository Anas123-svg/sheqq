"use client";

import { useRef, useState, type PointerEvent } from "react";
import { Eraser, PenLine, Undo2 } from "lucide-react";
import { padHeight, padPoint, padWidth, type Point, type Signature } from "@/lib/signatures";

const viewBox = "0 0 " + padWidth + " " + padHeight;

function Ink({ strokes }: { strokes: Signature }) {
  return (
    <g fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
      {strokes.map((line, i) =>
        line.length === 1 ? (
          <circle key={i} cx={line[0][0]} cy={line[0][1]} r="2" stroke="none" fill="currentColor" />
        ) : (
          <polyline key={i} points={line.join(" ")} />
        ),
      )}
    </g>
  );
}

export function SignaturePreview({ role, strokes }: { role: string; strokes: Signature }) {
  return (
    <svg className="signature-preview" role="img" aria-label={role + " signature"} viewBox={viewBox}>
      <Ink strokes={strokes} />
    </svg>
  );
}

type PenEvent = PointerEvent<SVGSVGElement>;

export function SignaturePad({
  role,
  value,
  onChange,
}: {
  role: string;
  value: Signature;
  onChange: (value: Signature) => void;
}) {
  const pen = useRef<{ pointer: number; points: Point[] } | null>(null);
  const [active, draw] = useState<Point[]>([]);
  function append(e: PenEvent) {
    if (!pen.current || pen.current.pointer !== e.pointerId) return;
    const point = padPoint(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
    const points = pen.current.points;
    const last = points.at(-1);
    if (last && last[0] === point[0] && last[1] === point[1]) return;
    points.push(point);
    draw([...points]);
  }
  function finish(e: PenEvent) {
    if (pen.current?.pointer !== e.pointerId) return;
    if (e.type === "pointerup") {
      append(e);
      onChange([...value, pen.current.points]);
    }
    pen.current = null;
    draw([]);
  }
  return (
    <div className="signature-pad">
      <div className="signature-sheet">
        {!active.length && !value.length && (
          <span>
            <PenLine /> Sign here
          </span>
        )}
        <svg
          role="img"
          aria-label={role + " signature box"}
          viewBox={viewBox}
          preserveAspectRatio="none"
          onPointerDown={(e) => {
            if (pen.current || e.button !== 0 || !e.isPrimary) return;
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            pen.current = { pointer: e.pointerId, points: [] };
            append(e);
          }}
          onPointerMove={append}
          onPointerUp={finish}
          onPointerCancel={finish}
          onLostPointerCapture={finish}
        >
          <Ink strokes={value} />
          {!!active.length && <Ink strokes={[active]} />}
        </svg>
      </div>
      <div className="between">
        <span aria-live="polite">{value.length ? "Signature added" : "Draw signature"}</span>
        <div className="actions">
          <button
            type="button"
            aria-label={"Undo last stroke for " + role}
            disabled={!value.length}
            onClick={() => onChange(value.slice(0, -1))}
          >
            <Undo2 />
            Undo
          </button>
          <button
            type="button"
            aria-label={"Clear signature for " + role}
            disabled={!value.length}
            onClick={() => onChange([])}
          >
            <Eraser />
            Clear
          </button>
        </div>
      </div>
    </div>
  );
}
