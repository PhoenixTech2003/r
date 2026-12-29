"use client";

import { DECK_BG, QUIET_BG, SCENES, type ThemeColors } from "@r/shared";
import { useId, useState, type CSSProperties, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { useColors } from "@/theme/ThemeProvider";
import { Icon, type IconName } from "./Icon";

type Variant = "display" | "title" | "heading" | "body" | "bodyStrong" | "small" | "smallStrong" | "label";

const VARIANT_CLASSES: Record<Variant, string> = {
  display: "font-display text-[34px] leading-[38px]",
  title: "font-display text-[28px] leading-[32px] lg:text-4xl",
  heading: "font-display text-[22px] leading-[27px]",
  body: "font-body text-[16px] leading-[23px] font-normal",
  bodyStrong: "font-body text-[16px] leading-[23px] font-semibold",
  small: "font-body text-[14px] leading-[20px] font-normal",
  smallStrong: "font-body text-[14px] leading-[20px] font-semibold",
  label: "font-body text-[13px] leading-[18px] font-semibold",
};

export function Text({
  variant = "body",
  soft,
  color,
  className = "",
  style,
  as: Tag = "span",
  children,
}: {
  variant?: Variant;
  soft?: boolean;
  color?: string;
  className?: string;
  style?: CSSProperties;
  as?: "span" | "p" | "h1" | "h2" | "h3" | "div" | "label";
  children?: ReactNode;
}) {
  const c = useColors();
  return (
    <Tag
      className={`${VARIANT_CLASSES[variant]} ${className}`}
      style={{ color: color ?? (soft ? c.textSoft : c.text), ...style }}
    >
      {children}
    </Tag>
  );
}

export function Screen({
  children,
  className = "",
  wide = false,
  withTabBar = false,
}: {
  children: ReactNode;
  className?: string;
  wide?: boolean;
  withTabBar?: boolean;
}) {
  const c = useColors();
  return (
    <main
      className="w-full safe-top"
      style={{ backgroundColor: c.bg, color: c.text }}
    >
      <div
        className={`mx-auto flex min-h-dvh w-full max-w-lg flex-col gap-5 px-5 pt-3 lg:min-h-0 lg:px-6 lg:py-10 xl:px-10 ${wide ? "lg:max-w-7xl" : "lg:max-w-2xl"} ${
          withTabBar ? "pb-28" : "pb-[max(1.5rem,env(safe-area-inset-bottom,0px))]"
        } ${className}`}
      >
        {children}
      </div>
    </main>
  );
}

type ButtonKind = "primary" | "secondary" | "outline" | "danger" | "ghost";

function buttonColors(kind: ButtonKind, c: ThemeColors) {
  switch (kind) {
    case "primary":
      return { bg: c.primary, fg: c.onPrimary, border: "transparent" };
    case "secondary":
      return { bg: c.surface, fg: c.text, border: "transparent" };
    case "outline":
      return { bg: "transparent", fg: c.text, border: c.text };
    case "danger":
      return { bg: c.accent, fg: "#FFFFFF", border: "transparent" };
    case "ghost":
      return { bg: "transparent", fg: c.textSoft, border: "transparent" };
  }
}

export function Spinner({ color = "currentColor", size = 18 }: { color?: string; size?: number }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className="inline-block animate-spin rounded-full border-2 border-current border-t-transparent"
      style={{ width: size, height: size, color }}
    />
  );
}

export function Button({
  title,
  onPress,
  kind = "primary",
  icon,
  leading,
  loading,
  disabled,
  small,
  type = "button",
  className = "",
  style,
}: {
  title: string;
  onPress?: () => void;
  kind?: ButtonKind;
  icon?: IconName;
  leading?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  small?: boolean;
  type?: "button" | "submit";
  className?: string;
  style?: CSSProperties;
}) {
  const c = useColors();
  const { bg, fg, border } = buttonColors(kind, c);
  const off = Boolean(disabled || loading);
  return (
    <button
      type={type}
      disabled={off}
      aria-busy={loading || undefined}
      onClick={off ? undefined : onPress}
      className={`inline-flex cursor-pointer items-center justify-center gap-2.5 rounded-full font-semibold transition-transform active:scale-[0.98] disabled:cursor-not-allowed ${
        small ? "h-11 px-[18px] text-[14px]" : "h-[54px] px-[22px] text-[16px]"
      } ${className}`}
      style={{
        backgroundColor: bg,
        color: fg,
        borderWidth: kind === "outline" ? 1.5 : 0,
        borderStyle: "solid",
        borderColor: border,
        opacity: off ? 0.55 : 1,
        ...style,
      }}
    >
      {loading ? <Spinner color={fg} /> : icon ? <Icon name={icon} size={20} color={fg} /> : leading}
      <span>{title}</span>
    </button>
  );
}

export function IconButton({
  name,
  label,
  onPress,
  size = 44,
  bg,
  color,
  badge,
  disabled,
  className = "",
}: {
  name: IconName;
  label: string;
  onPress?: () => void;
  size?: number;
  bg?: string;
  color?: string;
  badge?: number;
  disabled?: boolean;
  className?: string;
}) {
  const c = useColors();
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onPress}
      className={`relative inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      style={{
        width: size,
        height: size,
        backgroundColor: bg ?? c.surface,
      }}
    >
      <Icon name={name} color={color ?? c.text} />
      {badge && badge > 0 ? (
        <span
          className="absolute -top-0.5 -right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[11px] font-semibold"
          style={{ backgroundColor: c.highlight, color: "#4A1024" }}
        >
          {badge}
        </span>
      ) : null}
    </button>
  );
}

const AVATAR_COLORS = ["#B7A3DD", "#A9C7A4", "#F2C46D", "#8FA8D8", "#8CC5C0", "#D9B99B", "#E8707F", "#F4D3D6"];

export function avatarColor(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length]!;
}

export function Avatar({
  id,
  name,
  url,
  size = 44,
  dot,
}: {
  id: string;
  name: string;
  url?: string | null;
  size?: number;
  dot?: string | null;
}) {
  const c = useColors();
  const dotSize = Math.max(12, Math.round(size / 4));
  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      aria-label={name}
    >
      {url ? (
        <img
          src={url}
          alt={name}
          width={size}
          height={size}
          className="rounded-full object-cover"
          style={{ width: size, height: size }}
        />
      ) : (
        <div
          className="font-display flex items-center justify-center rounded-full select-none"
          style={{
            width: size,
            height: size,
            backgroundColor: avatarColor(id),
            color: "#4A1024",
            fontSize: Math.round(size * 0.45),
          }}
        >
          {name.slice(0, 1).toUpperCase()}
        </div>
      )}
      {dot ? (
        <span
          className="absolute right-0 bottom-0 rounded-full"
          style={{
            width: dotSize,
            height: dotSize,
            backgroundColor: dot,
            border: `2.5px solid ${c.bg}`,
          }}
        />
      ) : null}
    </div>
  );
}

export function Field({
  label,
  helper,
  error,
  secureTextEntry,
  multiline,
  value,
  onChangeText,
  placeholder,
  autoComplete,
  type = "text",
  onBlur,
  autoFocus,
  inputProps,
  textareaProps,
}: {
  label: string;
  helper?: string;
  error?: string | null;
  secureTextEntry?: boolean;
  multiline?: boolean;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  autoComplete?: string;
  type?: string;
  onBlur?: () => void;
  autoFocus?: boolean;
  inputProps?: InputHTMLAttributes<HTMLInputElement>;
  textareaProps?: TextareaHTMLAttributes<HTMLTextAreaElement>;
}) {
  const c = useColors();
  const id = useId();
  const [revealed, setRevealed] = useState(false);

  const borderColor = error ? c.accent : c.rule;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[14px] leading-[20px] font-semibold" style={{ color: c.text }}>
        {label}
      </label>
      <div className="relative">
        {multiline ? (
          <textarea
            id={id}
            value={value}
            onChange={(e) => onChangeText(e.target.value)}
            onBlur={onBlur}
            placeholder={placeholder}
            autoFocus={autoFocus}
            rows={4}
            className="w-full resize-none rounded-2xl px-4 py-3 text-[16px] outline-none"
            style={{
              border: `1.5px solid ${borderColor}`,
              backgroundColor: c.card,
              color: c.text,
            }}
            {...textareaProps}
          />
        ) : (
          <input
            id={id}
            type={secureTextEntry ? (revealed ? "text" : "password") : type}
            value={value}
            onChange={(e) => onChangeText(e.target.value)}
            onBlur={onBlur}
            placeholder={placeholder}
            autoComplete={autoComplete}
            autoFocus={autoFocus}
            className="h-[52px] w-full rounded-2xl px-4 text-[16px] outline-none"
            style={{
              paddingRight: secureTextEntry ? 52 : 16,
              border: `1.5px solid ${borderColor}`,
              backgroundColor: c.card,
              color: c.text,
            }}
            {...inputProps}
          />
        )}
        {secureTextEntry ? (
          <button
            type="button"
            aria-label={revealed ? "Hide password" : "Show password"}
            onClick={() => setRevealed((r) => !r)}
            className="absolute top-1 right-1 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full"
          >
            <Icon name={revealed ? "eyeOff" : "eye"} size={20} color={c.textSoft} />
          </button>
        ) : null}
      </div>
      {error ? (
        <span className="text-[14px] leading-[20px]" style={{ color: c.accent }}>
          {error}
        </span>
      ) : helper ? (
        <span className="text-[14px] leading-[20px]" style={{ color: c.textSoft }}>
          {helper}
        </span>
      ) : null}
    </div>
  );
}

export function Toggle({
  label,
  description,
  value,
  onChange,
  disabled,
}: {
  label: string;
  description?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  const c = useColors();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      disabled={disabled}
      onClick={disabled ? undefined : () => onChange(!value)}
      className="flex min-h-11 w-full cursor-pointer items-center gap-4 text-left disabled:cursor-not-allowed"
      style={{ opacity: disabled ? 0.55 : 1 }}
    >
      <div className="flex flex-1 flex-col gap-0.5">
        <span className="text-[16px] leading-[23px] font-medium" style={{ color: c.text }}>
          {label}
        </span>
        {description ? (
          <span className="text-[14px] leading-[20px]" style={{ color: c.textSoft }}>
            {description}
          </span>
        ) : null}
      </div>
      <span
        className="flex h-[30px] w-[50px] shrink-0 items-center rounded-full px-0.5 transition-colors"
        style={{ backgroundColor: value ? c.accent : c.trackOff, justifyContent: value ? "flex-end" : "flex-start" }}
      >
        <span className="h-[26px] w-[26px] rounded-full bg-white shadow-sm" />
      </span>
    </button>
  );
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const c = useColors();
  return (
    <div className="flex gap-1 rounded-[26px] p-1" style={{ backgroundColor: c.surface }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className="h-11 flex-1 cursor-pointer rounded-[22px] text-[14px] font-semibold transition-colors"
            style={{
              backgroundColor: on ? c.primary : "transparent",
              color: on ? c.onPrimary : c.text,
            }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Section({ title, children }: { title?: string; children: ReactNode }) {
  const c = useColors();
  return (
    <section className="flex flex-col gap-3.5 rounded-[22px] p-[18px]" style={{ backgroundColor: c.card }}>
      {title ? <Text variant="bodyStrong">{title}</Text> : null}
      {children}
    </section>
  );
}

export function TopBar({ title, onBack, right }: { title?: string; onBack: () => void; right?: ReactNode }) {
  return (
    <header className="flex items-center justify-between gap-3 lg:justify-start lg:gap-5">
      <IconButton name="back" label="Back" onPress={onBack} />
      {title ? (
        <Text variant="bodyStrong" as="h1" className="lg:font-display lg:text-3xl lg:font-normal">
          {title}
        </Text>
      ) : <div />}
      {right ?? <div className="w-11 lg:hidden" />}
    </header>
  );
}

export function Loading() {
  const c = useColors();
  return (
    <div className="flex min-h-dvh w-full items-center justify-center" style={{ backgroundColor: c.bg }}>
      <Spinner color={c.text} size={26} />
    </div>
  );
}

export function OrDivider({ label = "or" }: { label?: string }) {
  const c = useColors();
  return (
    <div className="flex items-center gap-3">
      <div className="h-px flex-1" style={{ backgroundColor: c.rule }} />
      <Text variant="small" soft>
        {label}
      </Text>
      <div className="h-px flex-1" style={{ backgroundColor: c.rule }} />
    </div>
  );
}

export function FriendRow({
  id,
  name,
  subtitle,
  avatarUrl,
  dot,
  onPress,
  right,
}: {
  id: string;
  name: string;
  subtitle?: string;
  avatarUrl?: string | null;
  dot?: string | null;
  onPress?: () => void;
  right?: ReactNode;
}) {
  const c = useColors();
  const content = (
    <>
      <Avatar id={id} name={name} url={avatarUrl} size={46} dot={dot} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[16px] leading-[23px] font-semibold" style={{ color: c.text }}>
          {name}
        </div>
        {subtitle ? (
          <div className="truncate text-[14px] leading-[20px]" style={{ color: c.textSoft }}>
            {subtitle}
          </div>
        ) : null}
      </div>
      {right}
    </>
  );

  if (onPress) {
    return (
      <div
        className="flex min-h-[66px] items-center gap-3 py-2.5"
        style={{ borderBottom: `1px solid ${c.rule}` }}
      >
        <button
          type="button"
          onClick={onPress}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
        >
          <Avatar id={id} name={name} url={avatarUrl} size={46} dot={dot} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[16px] leading-[23px] font-semibold" style={{ color: c.text }}>
              {name}
            </div>
            {subtitle ? (
              <div className="truncate text-[14px] leading-[20px]" style={{ color: c.textSoft }}>
                {subtitle}
              </div>
            ) : null}
          </div>
        </button>
        {right}
      </div>
    );
  }

  return (
    <div
      className="flex min-h-[66px] items-center gap-3 py-2.5"
      style={{ borderBottom: `1px solid ${c.rule}` }}
    >
      {content}
    </div>
  );
}

const SCENE_BG = { quiet: QUIET_BG, deck: DECK_BG } as const;
const INK = "#4A1024";

function prepareSvg(xml: string): string {
  return xml.replaceAll("Gloock_400Regular", "var(--font-gloock), Georgia, serif");
}

export function EmptyState({
  title,
  body,
  action,
  scene,
  cta,
}: {
  title: string;
  body: string;
  action?: ReactNode;
  scene?: keyof typeof SCENE_BG;
  cta?: { label: string; onPress: () => void };
}) {
  if (scene) {
    return (
      <div
        className="flex flex-col gap-1.5 overflow-hidden rounded-3xl p-[18px] pt-3"
        style={{ backgroundColor: SCENE_BG[scene] }}
      >
        <div
          aria-hidden="true"
          className="mb-1 flex h-32 w-full items-end justify-center [&>svg]:h-full [&>svg]:w-auto [&>svg]:max-w-full"
          dangerouslySetInnerHTML={{ __html: prepareSvg(SCENES[scene]) }}
        />
        <Text variant="heading" color={INK}>
          {title}
        </Text>
        <Text color={INK} style={{ opacity: 0.85 }}>
          {body}
        </Text>
        {cta ? (
          <button
            type="button"
            onClick={cta.onPress}
            className="mt-2 inline-flex h-11 cursor-pointer items-center self-start rounded-[22px] px-[18px] text-[14px] font-semibold transition-opacity active:opacity-85"
            style={{ backgroundColor: INK, color: "#FBEDEC" }}
          >
            {cta.label}
          </button>
        ) : null}
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-2 py-6 text-center">
      <Text variant="heading">{title}</Text>
      <Text soft>{body}</Text>
      {action}
    </div>
  );
}
