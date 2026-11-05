import { fonts } from "@r/shared";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from "react-native";
import { useColors } from "@/theme/ThemeProvider";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";
import { Button, Text } from "./ui";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const ROW = 44;
const VISIBLE = 5;

const daysIn = (year: number, month: number) => new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

export function formatDate(ms: number) {
  const d = new Date(ms);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** One spinning column. Snaps to a row; the middle row is the pick. */
function Wheel({ items, index, onChange, label, flex }: { items: string[]; index: number; onChange: (i: number) => void; label: string; flex: number }) {
  const c = useColors();
  const ref = useRef<ScrollViewInstance>(null);
  const [live, setLive] = useState(index);
  const reported = useRef(index);

  // Follow changes made from outside, like the day clamping when the month gets shorter.
  useEffect(() => {
    if (index === reported.current) return;
    reported.current = index;
    setLive(index);
    ref.current?.scrollTo({ y: index * ROW, animated: true });
  }, [index]);

  const at = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    Math.min(items.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.y / ROW)));
  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = at(e);
    setLive(i);
    if (i !== reported.current) {
      reported.current = i;
      onChange(i);
    }
  };
  const step = (by: number) => {
    const i = Math.min(items.length - 1, Math.max(0, reported.current + by));
    reported.current = i;
    setLive(i);
    onChange(i);
    ref.current?.scrollTo({ y: i * ROW, animated: true });
  };

  return (
    <View
      style={{ flex, height: ROW * VISIBLE }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: items[index] }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === "increment" ? 1 : -1)}
    >
      <ScrollView
        ref={ref}
        showsVerticalScrollIndicator={false}
        snapToInterval={ROW}
        decelerationRate="fast"
        nestedScrollEnabled
        contentOffset={{ x: 0, y: index * ROW }}
        onLayout={() => ref.current?.scrollTo({ y: reported.current * ROW, animated: false })}
        contentContainerStyle={{ paddingVertical: ROW * Math.floor(VISIBLE / 2) }}
        scrollEventThrottle={32}
        onScroll={(e) => {
          const i = at(e);
          if (i !== live) setLive(i);
        }}
        onMomentumScrollEnd={settle}
        onScrollEndDrag={(e) => {
          if (e.nativeEvent.velocity?.y === 0) settle(e);
        }}
      >
        {items.map((item, i) => {
          const distance = Math.abs(i - live);
          return (
            <Pressable key={item} onPress={() => step(i - reported.current)} style={{ height: ROW, alignItems: "center", justifyContent: "center" }}>
              <Text
                style={{ fontFamily: distance === 0 ? fonts.display : fonts.body, fontSize: distance === 0 ? 22 : 17, opacity: distance === 0 ? 1 : distance === 1 ? 0.55 : 0.25 }}
                color={c.text}
              >
                {item}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

/**
 * A field that opens a day / month / year wheel. `value` is midnight UTC in ms,
 * matching how birth dates are stored.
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
  const [today, setToday] = useState(() => Date.now());
  const thisYear = new Date(today).getUTCFullYear();
  const years = Array.from({ length: thisYear - 1900 + 1 }, (_, i) => String(1900 + i));
  const start = value === null ? new Date(Date.UTC(defaultYear, 0, 1)) : new Date(value);
  const [year, setYear] = useState(start.getUTCFullYear());
  const [month, setMonth] = useState(start.getUTCMonth());
  const [day, setDay] = useState(start.getUTCDate());
  const days = daysIn(year, month);
  const picked = Date.UTC(year, month, Math.min(day, days));
  const future = picked > today;

  // Re-open on whatever is currently saved.
  const show = () => {
    const d = value === null ? new Date(Date.UTC(defaultYear, 0, 1)) : new Date(value);
    setYear(d.getUTCFullYear());
    setMonth(d.getUTCMonth());
    setDay(d.getUTCDate());
    setToday(Date.now());
    setOpen(true);
  };

  return (
    <View style={{ gap: 6 }}>
      <Text variant="smallStrong">{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value === null ? "not set" : formatDate(value)}`}
        onPress={show}
        style={{
          height: 52,
          borderRadius: 16,
          borderWidth: 1.5,
          borderColor: c.rule,
          backgroundColor: c.card,
          paddingHorizontal: 16,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Text color={value === null ? c.textSoft : c.text}>{value === null ? placeholder : formatDate(value)}</Text>
        <Icon name="calendar" size={20} color={c.textSoft} />
      </Pressable>
      {helper ? (
        <Text variant="small" soft>
          {helper}
        </Text>
      ) : null}

      <Sheet open={open} onClose={() => setOpen(false)}>
        <Text variant="heading">{label}</Text>
        <View style={{ flexDirection: "row", gap: 4 }}>
          <View
            pointerEvents="none"
            style={{ position: "absolute", left: 0, right: 0, top: ROW * Math.floor(VISIBLE / 2), height: ROW, borderRadius: 14, backgroundColor: c.surface }}
          />
          <Wheel label="Day" flex={1} items={Array.from({ length: days }, (_, i) => String(i + 1))} index={Math.min(day, days) - 1} onChange={(i) => setDay(i + 1)} />
          <Wheel label="Month" flex={2} items={MONTHS} index={month} onChange={setMonth} />
          <Wheel label="Year" flex={1.3} items={years} index={year - 1900} onChange={(i) => setYear(1900 + i)} />
        </View>
        {future ? (
          <Text variant="small" color={c.accent} style={{ textAlign: "center" }}>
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
    </View>
  );
}
