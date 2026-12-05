const icons = {
  grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
  list: <><path d="M8 5h13M8 12h13M8 19h13"/><path d="M3 5h.01M3 12h.01M3 19h.01"/></>,
  home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM9 21v-7h6v7"/></>,
  feed: <><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/></>,
  profile: <><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2"/></>,
  heart: <><path d="M20.8 4.7a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1 7.8 7.8 7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"/></>,
  arrow: <><path d="M4 12h15m-6-6 6 6-6 6"/></>,
  back: <><path d="M20 12H5m6-6-6 6 6 6"/></>,
  down: <><path d="m6 9 6 6 6-6"/></>,
  filter: <><path d="M3 6h18M3 12h18M3 18h18"/><circle cx="8" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="18" r="2" fill="currentColor"/></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></>,
  case: <><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 13h18m-11 0v2h4v-2"/></>,
  layers: <><path d="m12 3 9 5-9 5-9-5zm-9 9 9 5 9-5M3 16l9 5 9-5"/></>,
  building: <><path d="M3 21h18M6 21V8h5V3h7v18M9 12v1m0 3v1m5-10v1m0 3v1m0 3v1"/></>,
  cap: <><path d="m2 9 10-5 10 5-10 5zm4 2v5c3 3 9 3 12 0v-5m4-2v7"/></>,
  edit: <><path d="m4 20 4-.8L20 7l-4-4L4 15zm10-15 4 4"/></>,
  money: <><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M16 10h6v5h-6a2.5 2.5 0 0 1 0-5z"/></>,
}

export function Icon({ name }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[name]}</svg>
}
