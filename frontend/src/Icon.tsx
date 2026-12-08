const shapes = {
  pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  home: 'm3 11 9-8 9 8 M5 10v11h5v-7h4v7h5V10',
  posts: 'M3 4h7v7H3z M14 4h7v7h-7z M3 15h7v6H3z M14 15h7v6h-7z',
  chat: 'M21 11a8 8 0 0 1-8 8H8l-5 3 1-6a8 8 0 0 1-1-5 9 9 0 0 1 18 0Z',
  bell: 'M4 17h16l-2-3v-4a6 6 0 1 0-12 0v4z M10 20a2 2 0 0 0 4 0',
  search: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Z m-1 5 6 6',
  plus: 'M12 4v16 M4 12h16',
  key: 'M15 3a6 6 0 1 1-4 10L4 20H2v-4l7-7a6 6 0 0 1 6-6Z M16 7h1',
  tag: 'M3 4h9l9 9-8 8-10-10z M7 8h1',
  archive: 'M3 4h18v5H3z M5 9v12h14V9 M10 13h4',
  folder: 'M3 19V5h7l2 3h9v11Z',
  eye: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Zm13 0a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z',
  edit: 'm14 5 5 5M4 20l5-1L21 7l-4-4L5 15Z',
  calendar: 'M4 6h16v15H4z M4 10h16 M8 3v6m8-6v6',
  check: 'm4 12 5 5L20 6',
  flag: 'M4 21V4m0 1c6-5 10 5 16 0v11c-6 5-10-5-16 0',
  arrowLeft: 'M20 12H4m7-7-7 7 7 7',
  send: 'M22 2 7 13m15-11-7 20-4-9-9-4 20-7Z',
  userCode: 'M4 5h16v14H4zM8 9h1m-1 4h3m3-4h3m-3 4h3',
  handover: 'M4 7h15m-4-4 4 4-4 4m5 6H5m4-4-4 4 4 4',
  link: 'M10 13a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-2 2m3 5a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l2-2',
  close: 'm6 6 12 12m0-12L6 18',
} as const;
export function Icon({ name }: { name: keyof typeof shapes }) {
  return (
    <svg
      className="ui-icon"
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={shapes[name]} />
    </svg>
  );
}
