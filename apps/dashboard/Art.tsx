const sprites = {
  house: [
    "            k   ",
    "       r   wkw  ",
    "      rro  kkk  ",
    "     rorrr wwk  ",
    "    rryyrrrokk  ",
    "   rryyyyrroo   ",
    "  rrywbbwyrrro  ",
    " rryywbbyyyrrro ",
    "rrrwwwwwwwwwrrro",
    "  wywyyyywywwk  ",
    "  wgbwkkwbgwwk  ",
    "  wbawkkwbbwwk  ",
    "  wyywkkwyywwk  ",
    " gwwwkwwkwwwggg ",
    "gggggssssgggggd ",
    " ddddddddddddd  ",
  ],
  tower: [
    "     fff        ",
    "     forrrr     ",
    "     f          ",
    "  s sss sss s   ",
    "  swsswsswsss   ",
    "  wsswwsswsww   ",
    "   wwwswswww    ",
    "    wssksww     ",
    "    swsksww     ",
    "    ssswwsw     ",
    "   wwswsswww    ",
    "   sswwkksww    ",
    "   wssskksww    ",
    "  gswsskkswwg   ",
    " ggsswwwwwwsgg  ",
    "  ddddddddddd   ",
  ],
  bridge: [
    "                ",
    "                ",
    "   o        o   ",
    "   y        y   ",
    "   wssssswsww   ",
    "  swwwwswwswss  ",
    " swssswwwsswsws ",
    "swwsww   wwswwss",
    "wwsww     wwswww",
    "gwsw       wswgg",
    "ggsw       wswgg",
    "ggggbbbbbbbbgggg",
    "ddgbbaabbbaabgdd",
    "  bbbbbbbaabbb  ",
    "    aaaabbbb    ",
    "                ",
  ],
  sword: [
    "             ttt",
    "            tcat",
    "           tcatt",
    "          tcatt ",
    "         tcatt  ",
    "        tcatt   ",
    "   ww  tcatt    ",
    "   ywwtcatt     ",
    "    ywwatt      ",
    "     ywwt       ",
    "    wryww       ",
    "   wrw yw       ",
    "  wrw           ",
    " wrw            ",
    "ryy             ",
    "rr              ",
  ],
  chest: [
    "                ",
    "  kkkkkkkkkkkk  ",
    " kyyyyyyyyyyywk ",
    "krrrrrrrrrrrrrwk",
    "kyyyyyyyyyyyyrwk",
    "kyooooowwoooorwk",
    "krrrrrsasrrrrkwk",
    "kkkkkksawkkkkkwk",
    "kyrrrrswwrrrrrwk",
    "kyoooorrrrooorwk",
    "kyooooooooooorwk",
    "kyooooooooooorwk",
    "kyrrrrrrrrrrrrwk",
    " kkkkkkkkkkkkkk ",
    "                ",
    "                ",
  ],
  pick: [
    "        aa      ",
    "       asss     ",
    "      sawsaa    ",
    "         wasay  ",
    "          sawr  ",
    "         rrsaw  ",
    "        yr  saw ",
    "       yr   saw ",
    "      yr     sw ",
    "     yr      aw ",
    "    yr        w ",
    "   yr           ",
    "  yr            ",
    " yr             ",
    "rr              ",
    "                ",
  ],
};
const colors: Record<string, string> = {
  k: "#241d17",
  o: "#d68730",
  y: "#ffca68",
  r: "#915126",
  w: "#55545a",
  s: "#acadb2",
  a: "#e2f5f4",
  b: "#589ab7",
  g: "#84ba4e",
  d: "#654229",
  c: "#7df2ea",
  t: "#248e87",
  f: "#df6343",
};
export function Pixel({
  kind,
  size = 44,
}: {
  kind: keyof typeof sprites | "grass";
  size?: number;
}) {
  if (kind === "grass")
    return (
      <svg width={size} height={size} viewBox="0 0 32 34" aria-hidden>
        <path fill="#89d66b" d="M16 0 32 8 16 16 0 8Z" />
        <path fill="#ac7547" d="M0 8 16 16V34L0 26Z" />
        <path fill="#74452f" d="M16 16 32 8V26L16 34Z" />
        <path fill="#5eae43" d="M0 8 16 16V22L12 20V23L8 21V16L4 14V17L0 15Z" />
        <path
          fill="#347c3e"
          d="M16 16 32 8V16L28 18V15L24 17V21L20 23V20L16 22Z"
        />
        <path fill="#814831" d="M4 18l4 2v4l-4-2zm8 7 4 2v4l-4-2z" />
        <path fill="#9b633d" d="M22 24l4-2v4l-4 2z" />
        <path fill="#aff384" d="m8 8 4-2 4 2-4 2zm10-3 4-2 4 2-4 2z" />
        <path fill="#67be49" d="m17 11 4-2 4 2-4 2z" />
      </svg>
    );
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden
    >
      {sprites[kind].map((row, y) =>
        row
          .split("")
          .map((c, x) =>
            c === " " ? null : (
              <rect key={x} x={x} y={y} width={1} height={1} fill={colors[c]} />
            ),
          ),
      )}
    </svg>
  );
}
export const art = (name: string) =>
  /torre/i.test(name) ? "tower" : /ponte/i.test(name) ? "bridge" : "house";
