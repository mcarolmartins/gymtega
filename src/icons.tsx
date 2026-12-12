const shapes = {
  table: 'M10 6h10M10 12h10M10 18h10M4 5l1.5-1v5M3.5 15.5c1-1.5 3-1 2.5.5L3.5 20H6.5',
  feed: 'M5.5 5h3v14h-3zM15.5 5h3v14h-3zM8.5 12h7M2.5 8h3v8h-3zM18.5 8h3v8h-3zM1 12h1.5M21.5 12H23',
  checkin: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  calendar: 'M4 6h16v14H4zM4 10.5h16M8.5 3.5V7M15.5 3.5V7M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01',
  comment: 'M20 11.5a8 8 0 0 1-11.6 7.1L4 20l1.4-4.2A8 8 0 1 1 20 11.5z',
  image: 'M4 5h16v14H4zM4 16l4.5-4.5 4 4 3-3L20 17M15.5 9h.01',
  close: 'M6 6l12 12M18 6L6 18',
  send: 'M4 12l16-8-6 16-2.5-6.5zM11.5 13.5 20 4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
  profile: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 21v-1.5a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5V21',
};

export function Icon({ name }: { name: keyof typeof shapes }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={shapes[name]} />
    </svg>
  );
}
