import type { SVGProps } from "react";

export type IconName =
  | "home"
  | "atom"
  | "molecule"
  | "flask"
  | "cube"
  | "dna"
  | "book"
  | "bot"
  | "settings"
  | "more"
  | "chevron-left"
  | "chevron-right"
  | "search"
  | "x"
  | "plus"
  | "trash"
  | "copy"
  | "download"
  | "upload"
  | "external"
  | "check"
  | "warning"
  | "info"
  | "wifi"
  | "wifi-off"
  | "grid"
  | "list"
  | "compare"
  | "folder"
  | "refresh"
  | "menu"
  | "expand"
  | "compress"
  | "ruler"
  | "camera"
  | "play"
  | "pause"
  | "target"
  | "tag"
  | "help"
  | "drop"
  | "beaker"
  | "gauge"
  | "wave"
  | "flame"
  | "thermometer"
  | "link"
  | "cell";

const paths: Record<IconName, string> = {
  home: "M3 11.5 12 4l9 7.5M5 10v10h5v-6h4v6h5V10",
  atom: "M12 12m-1.5 0a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M12 3c-2.5 0-4 4-4 9s1.5 9 4 9 4-4 4-9-1.5-9-4-9M4.2 7.5c-1.2 2.2 1.7 5.4 6 7.9s8.6 3.1 9.8.9-1.7-5.4-6-7.9-8.6-3.1-9.8-.9M4.2 16.5c1.2 2.2 5.5 1.6 9.8-.9s7.2-5.7 6-7.9-5.5-1.6-9.8.9-7.2 5.7-6 7.9",
  molecule: "M6 17m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M18 17m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M12 6m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M10.8 8.2 7.3 14.8M13.2 8.2l3.5 6.6M8.5 17h7",
  flask: "M9 3h6M10 3v6l-5.5 9.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3M7 15h10",
  cube: "M12 3 3 7.5v9L12 21l9-4.5v-9L12 3M3 7.5l9 4.5 9-4.5M12 12v9",
  dna: "M7 3c0 6 10 6 10 12M17 3c0 6-10 6-10 12M7 21c0-3 2.5-4.5 5-6M17 21c0-3-2.5-4.5-5-6M8.5 7h7M8.5 17h7",
  book: "M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5zM4 19a2 2 0 0 0 2 2h13M8 7h7",
  bot: "M12 3v3M8 6h8a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3M9 12h.01M15 12h.01M9 15.5h6M3 11v3M21 11v3",
  settings: "M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  "chevron-left": "m15 6-6 6 6 6",
  "chevron-right": "m9 6 6 6-6 6",
  search: "M11 11m-7 0a7 7 0 1 0 14 0a7 7 0 1 0-14 0M20 20l-3.5-3.5",
  x: "M6 6l12 12M18 6 6 18",
  plus: "M12 5v14M5 12h14",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  copy: "M9 9h10v12H9zM5 15V3h10",
  download: "M12 4v12M7 11l5 5 5-5M5 20h14",
  upload: "M12 20V8M7 13l5-5 5 5M5 4h14",
  external: "M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5",
  check: "m5 12 5 5L20 7",
  warning: "M12 3 2 20h20L12 3zM12 10v4M12 17h.01",
  info: "M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 11v5M12 8h.01",
  wifi: "M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0M12 19.5h.01",
  "wifi-off": "M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0M12 19.5h.01M3 3l18 18",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  list: "M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01",
  compare: "M9 3H4v18h5M15 3h5v18h-5M12 2v20",
  folder: "M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  refresh: "M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4",
  menu: "M4 6h16M4 12h16M4 18h16",
  expand: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  compress: "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5",
  ruler: "M3 17 17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2",
  camera: "M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7",
  play: "M7 5v14l11-7z",
  pause: "M8 5v14M16 5v14",
  target: "M12 12m-3.5 0a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M12 3v3M12 18v3M3 12h3M18 12h3",
  tag: "M3 12V4h8l9 9-8 8-9-9M7 8h.01",
  help: "M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5V14M12 17h.01",
  drop: "M12 3c3.5 4.2 6 7.3 6 10.2A6 6 0 0 1 6 13.2C6 10.3 8.5 7.2 12 3z",
  beaker: "M8 3h8M9 3v6.5L4.8 17A2.4 2.4 0 0 0 7 20.5h10a2.4 2.4 0 0 0 2.2-3.5L15 9.5V3M6.5 14h11",
  gauge: "M12 20a8 8 0 1 1 8-8M12 12l4.5-3.2M12 12m-1.2 0a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0-2.4 0",
  wave: "M2 12c2.2 0 2.2-6 4.4-6s2.2 12 4.4 12 2.2-12 4.4-12 2.2 6 4.4 6H22",
  flame: "M12 3c3 4 5 6 5 9a5 5 0 0 1-10 0c0-1.6.8-3 2-4.4.6 1 1.4 1.6 2.2 1.8C11 7.4 11.4 5.2 12 3z",
  thermometer: "M14 14.8V5a2 2 0 1 0-4 0v9.8a4 4 0 1 0 4 0zM12 8v8",
  link: "M9.5 14.5 14.5 9.5M8 12 5.5 14.5a3.5 3.5 0 0 0 5 5L13 17M16 12l2.5-2.5a3.5 3.5 0 0 0-5-5L11 7",
  cell: "M12 12m-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0M12 8.5m-1.5 0a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M7.5 9.5c1.5 1 1.5 4 3 4.5M16.5 14c-1.5-.5-2-3.5-3.5-4",
};

export function Icon({ name, size = 20, ...rest }: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      <path d={paths[name]} />
    </svg>
  );
}
