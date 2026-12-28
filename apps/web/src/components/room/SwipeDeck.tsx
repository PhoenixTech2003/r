"use client";

import type { CategoryId } from "@r/shared";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { QuestionCard } from "../category";

type Question = { _id: string; index: number; text: string; category: CategoryId };

/** A card on its way off the table, and which way it's going (-1 left, 1 right). */
type Leaving = { question: Question; dir: number };

const DEFAULT_SWIPE = 110;

function isInteractiveElement(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if ((el as HTMLElement).isContentEditable) return true;
  return false;
}

function LeavingCard({
  leaving,
  sceneHeight,
  hint,
  travelWidth,
  onDone,
}: {
  leaving: Leaving;
  sceneHeight: number;
  hint: string;
  travelWidth: number;
  onDone: () => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const el = ref.current;
    if (!el) {
      onDoneRef.current();
      return;
    }
    const targetX = leaving.dir * Math.max(travelWidth, 320) * 1.2;
    const anim = el.animate(
      [
        { transform: "translate3d(0px, 0px, 0px) rotate(0deg)", opacity: 1 },
        { transform: `translate3d(${targetX}px, 0px, 0px) rotate(${targetX / 30}deg)`, opacity: 0.7 },
      ],
      { duration: 300, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" },
    );
    const finish = () => onDoneRef.current();
    anim.addEventListener("finish", finish);
    anim.addEventListener("cancel", finish);
    return () => {
      anim.removeEventListener("finish", finish);
      anim.removeEventListener("cancel", finish);
      anim.cancel();
    };
  }, [leaving, travelWidth]);

  return (
    <div ref={ref} className="pointer-events-none absolute inset-0 z-10 flex">
      <QuestionCard
        category={leaving.question.category}
        text={leaving.question.text}
        sceneHeight={sceneHeight}
        hint={hint}
        className="h-full w-full"
      />
    </div>
  );
}

/**
 * The current question card. The host swipes left (or presses Right Arrow) for
 * the next card and swipes right (or presses Left Arrow) for the previous one.
 * When the card changes, everyone sees the old one fly off the same way and the
 * new one rise up from the deck.
 */
export function SwipeDeck({
  question,
  counter,
  isHost,
  onNext,
  onPrevious,
  canGoBack,
  sceneHeight,
  shortcutsDisabled = false,
  className = "",
}: {
  question: Question | null;
  counter: string;
  isHost: boolean;
  onNext: () => void;
  onPrevious: () => void;
  canGoBack: boolean;
  sceneHeight: number;
  shortcutsDisabled?: boolean;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    dx: number;
    locked: "horizontal" | "vertical" | null;
    captured: boolean;
  } | null>(null);

  const [shown, setShown] = useState<Question | null>(question);
  const [leaving, setLeaving] = useState<Leaving | null>(null);
  const [leaveWidth, setLeaveWidth] = useState(360);
  // The id of a card the host already threw off with a drag gesture.
  const [thrownId, setThrownId] = useState<string | null>(null);

  // When the question changes, animate the previous card off unless the host already threw it.
  if (question?._id !== shown?._id) {
    if (shown && question && shown._id !== thrownId) {
      setLeaving({ question: shown, dir: question.index > shown.index ? -1 : 1 });
    }
    setShown(question);
    setThrownId(null);
  }

  // Keep latest container width for leaving-card animation without stale module globals.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      if (el.clientWidth > 0) setLeaveWidth(el.clientWidth);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Rise-up entrance animation whenever the active card changes.
  useEffect(() => {
    const el = cardRef.current;
    if (!question?._id || !el) return;
    el.style.transition = "";
    el.style.transform = "translate3d(0px, 0px, 0px) rotate(0deg)";
    const anim = el.animate(
      [
        { opacity: 0.3, transform: "translate3d(0px, 24px, 0px) scale(0.92)" },
        { opacity: 1, transform: "translate3d(0px, 0px, 0px) scale(1)" },
      ],
      { duration: 280, easing: "cubic-bezier(0.22, 1.25, 0.36, 1)" },
    );
    return () => anim.cancel();
  }, [question?._id]);

  // If a thrown card didn't advance (e.g., server refused or network slow), spring it back.
  useEffect(() => {
    if (!thrownId) return;
    const t = window.setTimeout(() => {
      setThrownId(null);
      const el = cardRef.current;
      if (el) {
        el.style.transition = "transform 280ms cubic-bezier(0.22, 1.25, 0.36, 1)";
        el.style.transform = "translate3d(0px, 0px, 0px) rotate(0deg)";
      }
    }, 1500);
    return () => window.clearTimeout(t);
  }, [thrownId]);

  // Keyboard shortcuts for host: Right Arrow = next, Left Arrow = previous.
  useEffect(() => {
    if (!isHost || !question || shortcutsDisabled) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (isInteractiveElement(document.activeElement)) return;
      if (document.querySelector('[role="alertdialog"], [role="dialog"][aria-modal="true"]')) return;

      if (e.key === "ArrowRight") {
        e.preventDefault();
        onNext();
      } else if (e.key === "ArrowLeft" && canGoBack) {
        e.preventDefault();
        onPrevious();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isHost, question, shortcutsDisabled, canGoBack, onNext, onPrevious]);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isHost || !question) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;

    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      dx: 0,
      locked: null,
      captured: false,
    };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const rawDx = e.clientX - drag.startX;
    const rawDy = e.clientY - drag.startY;

    if (drag.locked === null) {
      if (Math.abs(rawDy) > 12 && Math.abs(rawDy) > Math.abs(rawDx)) {
        drag.locked = "vertical";
        dragRef.current = null;
        return;
      }
      if (Math.abs(rawDx) > 8) {
        drag.locked = "horizontal";
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.captured = true;
        } catch {
          // Ignore if pointer capture is not supported for this pointer.
        }
        if (cardRef.current) {
          cardRef.current.style.transition = "none";
        }
      } else {
        return;
      }
    }

    if (drag.locked === "horizontal") {
      const dx = !canGoBack && rawDx > 0 ? rawDx * 0.25 : rawDx;
      drag.dx = dx;
      if (cardRef.current) {
        cardRef.current.style.transform = `translate3d(${dx}px, 0px, 0px) rotate(${dx / 30}deg)`;
      }
    }
  };

  const finishDrag = (e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;

    if (drag.captured) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Already released.
      }
    }

    const el = cardRef.current;
    if (drag.locked !== "horizontal" || !el || !question) return;

    const width = containerRef.current?.clientWidth || leaveWidth || 360;
    const threshold = Math.min(DEFAULT_SWIPE, Math.round(width * 0.28));

    if (!cancelled && drag.dx < -threshold) {
      const targetX = -width * 1.25;
      setThrownId(question._id);
      el.style.transition = "transform 200ms ease-in";
      el.style.transform = `translate3d(${targetX}px, 0px, 0px) rotate(${targetX / 30}deg)`;
      onNext();
    } else if (!cancelled && drag.dx > threshold && canGoBack) {
      const targetX = width * 1.25;
      setThrownId(question._id);
      el.style.transition = "transform 200ms ease-in";
      el.style.transform = `translate3d(${targetX}px, 0px, 0px) rotate(${targetX / 30}deg)`;
      onPrevious();
    } else {
      el.style.transition = "transform 280ms cubic-bezier(0.22, 1.25, 0.36, 1)";
      el.style.transform = "translate3d(0px, 0px, 0px) rotate(0deg)";
    }
  };

  if (!question) {
    return (
      <div
        className={`flex flex-1 items-center justify-center rounded-[28px] bg-[#331A27] ${className}`}
      >
        <QuestionCard
          category="fun"
          text="Shuffling your questions…"
          sceneHeight={0}
          className="h-full w-full opacity-60"
        />
      </div>
    );
  }

  const hint = isHost
    ? "Swipe or use arrow keys when everyone has talked it through"
    : "Talk it through together";

  return (
    <div ref={containerRef} className={`relative flex flex-1 flex-col ${className}`}>
      <div
        ref={cardRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => finishDrag(e, false)}
        onPointerCancel={(e) => finishDrag(e, true)}
        className={`flex flex-1 select-none pwa-no-callout will-change-transform ${isHost ? "cursor-grab active:cursor-grabbing" : ""}`}
        style={{ touchAction: "pan-y" }}
      >
        <QuestionCard
          category={question.category}
          text={question.text}
          counter={counter}
          sceneHeight={sceneHeight}
          hint={hint}
          className="h-full w-full"
        />
      </div>

      {leaving ? (
        <LeavingCard
          key={leaving.question._id}
          leaving={leaving}
          sceneHeight={sceneHeight}
          hint={hint}
          travelWidth={leaveWidth}
          onDone={() => setLeaving(null)}
        />
      ) : null}
    </div>
  );
}
