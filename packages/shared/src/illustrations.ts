// Empty-state scenes, drawn with the same flat people as the category scenes. viewBox 0 0 240 150.

type Person = {
  x: number;
  /** Mirrored people face left. */
  flip?: boolean;
  skin: string;
  shirt: string;
  hair: "short" | "long";
  /** Path for the arm nearest the viewer, from the shoulder at (12, -70). */
  arm: string;
  hand: [number, number];
  /** Drawn last, in the person's coordinates (a phone, say). */
  holding?: string;
};

const HAIR = "#2B1A14";

function person({ x, flip, skin, shirt, hair, arm, hand, holding = "" }: Person) {
  const s = 0.82;
  return `<g transform="translate(${x} 140) scale(${flip ? -s : s} ${s})">${
    hair === "long" ? `<rect x="-12.5" y="-94" width="25" height="28" rx="11" fill="${HAIR}"/>` : ""
  }<path d="M-12 -70 L-15 -55 L-14 -41" fill="none" stroke="${shirt}" stroke-opacity="0.75" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="-14" cy="-41" r="3.6" fill="${skin}"/><path d="M-6 -40 L-7 -3" fill="none" stroke="#331A27" stroke-width="9" stroke-linecap="round"/><path d="M6 -40 L7 -3" fill="none" stroke="#2b1621" stroke-width="9" stroke-linecap="round"/><ellipse cx="-6" cy="-1" rx="6" ry="2.6" fill="${HAIR}"/><ellipse cx="9" cy="-1" rx="6" ry="2.6" fill="${HAIR}"/><rect x="-14" y="-77" width="28" height="42" rx="12" fill="${shirt}"/><rect x="-3.5" y="-82" width="7" height="7" fill="${skin}"/><circle cx="0" cy="-91" r="11" fill="${skin}"/><path d="M-11.5 -90 A11.5 11.5 0 0 1 11.5 -92 Q3 -97 -11.5 -90 Z" fill="${HAIR}"/><circle cx="4" cy="-90" r="1.4" fill="${HAIR}"/><circle cx="8.5" cy="-90" r="1.4" fill="${HAIR}"/><circle cx="8" cy="-85.5" r="2.3" fill="#E8707F" opacity=".45"/><path d="M4 -85.5 q2.5 2.2 5 0" fill="none" stroke="${HAIR}" stroke-width="1.2" stroke-linecap="round"/><path d="${arm}" fill="none" stroke="${shirt}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${hand[0]}" cy="${hand[1]}" r="3.6" fill="${skin}"/>${holding}</g>`;
}

function sparkle(x: number, y: number, r: number, fill: string) {
  const k = r * 0.2;
  return `<path transform="translate(${x} ${y})" d="M0 -${r} Q${k} -${k} ${r} 0 Q${k} ${k} 0 ${r} Q-${k} ${k} -${r} 0 Q-${k} -${k} 0 -${r}Z" fill="${fill}"/>`;
}

const svg = (body: string) => `<svg viewBox="0 0 240 150" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

/** Background the quiet scene is drawn for. */
export const QUIET_BG = "#8FA8D8";

/** Nobody around: one person checking their phone beside an empty sofa, under the moon. */
export const QUIET = svg(
  `<ellipse cx="124" cy="140" rx="100" ry="6" fill="#4A1024" opacity="0.14"/>` +
    `<circle cx="198" cy="32" r="16" fill="#F6DDE2"/><circle cx="206" cy="26" r="14" fill="${QUIET_BG}"/>` +
    sparkle(164, 20, 5, "#F6DDE2") +
    sparkle(222, 62, 3.5, "#F6DDE2") +
    sparkle(30, 26, 4, "#F6DDE2") +
    sparkle(120, 40, 3, "#F6DDE2") +
    // Sofa
    `<rect x="118" y="80" width="92" height="34" rx="14" fill="#8E2443"/>` +
    `<rect x="112" y="102" width="104" height="26" rx="10" fill="#7A1734"/>` +
    `<rect x="106" y="94" width="16" height="36" rx="8" fill="#6B1430"/><rect x="206" y="94" width="16" height="36" rx="8" fill="#6B1430"/>` +
    `<rect x="126" y="100" width="36" height="8" rx="4" fill="#A3334F"/><rect x="166" y="100" width="36" height="8" rx="4" fill="#A3334F"/>` +
    `<rect x="114" y="128" width="5" height="10" rx="2" fill="#4A1024"/><rect x="209" y="128" width="5" height="10" rx="2" fill="#4A1024"/>` +
    // A cushion left behind
    `<rect x="176" y="84" width="22" height="20" rx="7" fill="#F2C46D" transform="rotate(10 187 94)"/>` +
    person({
      x: 66,
      skin: "#C68642",
      shirt: "#F2C46D",
      hair: "short",
      arm: "M12 -70 L24 -66 L22 -84",
      hand: [22, -84],
      holding: `<rect x="17" y="-100" width="12" height="19" rx="3" fill="#4A1024"/><rect x="19" y="-98" width="8" height="13" rx="1.5" fill="#F6DDE2" opacity="0.85"/>`,
    }) +
    // Thought bubble
    `<circle cx="98" cy="48" r="2.5" fill="#F6DDE2"/><circle cx="104" cy="40" r="3.5" fill="#F6DDE2"/>` +
    `<rect x="94" y="14" width="38" height="22" rx="11" fill="#F6DDE2"/>` +
    `<circle cx="104" cy="25" r="2.2" fill="#4A1024"/><circle cx="113" cy="25" r="2.2" fill="#4A1024"/><circle cx="122" cy="25" r="2.2" fill="#4A1024"/>`,
);

/** Background the empty deck scene is drawn for. */
export const DECK_BG = "#F2C46D";

/** No games yet: two people leaning in over a fresh deck on a little table. */
export const DECK = svg(
  `<ellipse cx="120" cy="140" rx="100" ry="6" fill="#4A1024" opacity="0.14"/>` +
    sparkle(120, 22, 6, "#FBEDEC") +
    sparkle(92, 40, 3.5, "#FBEDEC") +
    sparkle(150, 36, 4, "#FBEDEC") +
    // Table
    `<rect x="115" y="104" width="10" height="34" rx="3" fill="#5E1129"/>` +
    `<ellipse cx="120" cy="138" rx="22" ry="3.5" fill="#5E1129"/>` +
    `<ellipse cx="120" cy="104" rx="46" ry="9" fill="#7A1734"/>` +
    // Fanned cards
    `<g transform="rotate(-20 120 100)"><rect x="104" y="60" width="32" height="42" rx="6" fill="#E8707F"/></g>` +
    `<g transform="rotate(18 120 100)"><rect x="104" y="60" width="32" height="42" rx="6" fill="#B7A3DD"/></g>` +
    `<rect x="104" y="58" width="32" height="42" rx="6" fill="#FBEDEC"/>` +
    `<text x="120" y="90" text-anchor="middle" font-family="Gloock_400Regular" font-size="26" fill="#4A1024">?</text>` +
    person({ x: 52, skin: "#8D5524", shirt: "#D6455F", hair: "short", arm: "M12 -70 L26 -60 L40 -58", hand: [40, -58] }) +
    person({ x: 188, flip: true, skin: "#E0AC69", shirt: "#B7A3DD", hair: "long", arm: "M12 -70 L22 -78 L28 -94", hand: [28, -94] }),
);

/** A landscape with its last piece lifted out. Safe to show before joining a room. */
export const JIGSAW = svg(`
  <ellipse cx="117" cy="139" rx="86" ry="6" fill="#4A1024" opacity=".14"/>
  ${sparkle(23, 57, 9, "#D6455F")}${sparkle(211, 101, 10, "#F2C46D")}${sparkle(198, 118, 5, "#D6455F")}
  <g transform="rotate(-6 107 82)" stroke="#4A1024" stroke-width="3" stroke-linejoin="round">
    <path fill="#8FA8D8" d="M42 80V39Q42 31 50 31H109V49C109 55 95 45 95 57S109 59 109 65V80Z"/>
    <path fill="#fff" stroke="none" d="M51 60Q51 53 58 53C60 39 78 40 80 52Q89 52 89 60Z"/>
    <path fill="#B7A3DD" d="M42 80H66C73 80 62 66 75 66S77 80 84 80H109V96C109 104 123 92 123 105S109 106 109 114V130H50Q42 130 42 122Z"/>
    <path fill="#F2C46D" d="M109 80H133C140 80 129 94 142 94S144 80 151 80H176V122Q176 130 168 130H109V114C109 106 123 118 123 105S109 104 109 96Z"/>
    <path fill="#E8707F" stroke="none" d="M44 115L70 91L108 121V128H50Q44 128 44 122Z"/>
    <path fill="#7A1734" stroke="none" d="M124 128L160 94L174 107V122Q174 128 168 128Z"/>
    <path fill="#4A1024" stroke="none" d="M45 125L62 109L86 128H50Q46 128 45 125Z"/>
  </g>
  <g transform="translate(144 14) rotate(13 33 25)">
    <path fill="#8FA8D8" stroke="#4A1024" stroke-width="3" stroke-linejoin="round"
      d="M0 0H59Q67 0 67 8V49H42C35 49 46 63 33 63S31 49 24 49H0V34C0 28 -14 38 -14 26S0 24 0 18Z"/>
    <circle cx="38" cy="24" r="13" fill="#F2C46D"/>
  </g>
`);
