"use client";

import { useState } from "react";
import { formatUtcDate } from "@/lib/dates";
import { useColors } from "@/theme/ThemeProvider";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";
import { Button, Text } from "./ui";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const daysIn = (year: number, month: number) => new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

/**
 * Web-friendly day / month / year date picker storing midnight UTC in ms,
 * matching the mobile wheel picker's exact storage format.
 */
export function DateField({
  label,
  value,
  onChange,
  helper,
  placeholder = "Choose a date",
  defaultYear = 2000,
}: {
  label: string;
  value: number | null;
  onChange: (ms: number) => void;
  helper?: string;
  placeholder?: string;
  defaultYear?: number;
}) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const thisYear = new Date(nowMs).getUTCFullYear();
  const years = Array.from({ length: thisYear - 1900 + 1 }, (_, i) => thisYear - i);

  const initial = value === null ? new Date(Date.UTC(defaultYear, 0, 1)) : new Date(value);
  const [year, setYear] = useState(initial.getUTCFullYear());
  const [month, setMonth] = useState(initial.getUTCMonth());
  const [day, setDay] = useState(initial.getUTCDate());

  const maxDays = daysIn(year, month);
  const clampedDay = Math.min(day, maxDays);
  const picked = Date.UTC(year, month, clampedDay);
  const future = picked > nowMs;

  const openPicker = () => {
    const d = value === null ? new Date(Date.UTC(defaultYear, 0, 1)) : new Date(value);
    setYear(d.getUTCFullYear());
    setMonth(d.getUTCMonth());
    setDay(d.getUTCDate());
    setNowMs(Date.now());
    setOpen(true);
  };

  const selectStyle = {
    border: `1.5px solid ${c.rule}`,
    backgroundColor: c.card,
    color: c.text,
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[14px] leading-[20px] font-semibold" style={{ color: c.text }}>
        {label}
      </span>
      <button
        type="button"
        aria-label={`${label}, ${value === null ? "not set" : formatUtcDate(value)}`}
        onClick={openPicker}
        className="flex h-[52px] w-full cursor-pointer items-center justify-between rounded-2xl px-4 text-left text-[16px]"
        style={{
          border: `1.5px solid ${c.rule}`,
          backgroundColor: c.card,
          color: value === null ? c.textSoft : c.text,
        }}
      >
        <span>{value === null ? placeholder : formatUtcDate(value)}</span>
        <Icon name="calendar" size={20} color={c.textSoft} />
      </button>
      {helper ? (
        <Text variant="small" soft>
          {helper}
        </Text>
      ) : null}

      <Sheet open={open} onClose={() => setOpen(false)}>
        <Text variant="heading">{label}</Text>
        <div className="grid grid-cols-3 gap-2.5">
          <label className="flex flex-col gap-1">
            <Text variant="label" soft>
              Day
            </Text>
            <select
              aria-label="Day"
              value={clampedDay}
              onChange={(e) => setDay(Number(e.target.value))}
              className="h-12 rounded-2xl px-3 text-[16px] outline-none"
              style={selectStyle}
            >
              {Array.from({ length: maxDays }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <Text variant="label" soft>
              Month
            </Text>
            <select
              aria-label="Month"
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="h-12 rounded-2xl px-3 text-[16px] outline-none"
              style={selectStyle}
            >
              {MONTHS.map((m, i) => (
                <option key={m} value={i}>
                  {m}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <Text variant="label" soft>
              Year
            </Text>
            <select
              aria-label="Year"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="h-12 rounded-2xl px-3 text-[16px] outline-none"
              style={selectStyle}
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
        </div>
        {future ? (
          <Text variant="small" color={c.accent} className="text-center">
            That date hasn’t happened yet.
          </Text>
        ) : null}
        <Button
          title="Done"
          disabled={future}
          onPress={() => {
            onChange(picked);
            setOpen(false);
          }}
        />
      </Sheet>
    </div>
  );
}
