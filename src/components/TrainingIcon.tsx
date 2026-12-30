const lines = {
  home: 'M3 10 12 3l9 7v10h-6v-7H9v7H3Z',
  learn: 'M4 17V4m0 0h9l2 3h6l-2 4 2 4h-8l-2-3H4M2 21h6',
  signals: 'M3 21V3h18L15 9l6 6H3M3 9h12',
  rules: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  progress: 'M3 3v18h18M8 16v-5m5 5V5m5 11V8',
  team: 'M15 20v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M8.5 3a3.5 3.5 0 1 1 0 7 3.5 3.5 0 1 1 0-7M16 3.4a3.5 3.5 0 0 1 0 6.2M17 13a5 5 0 0 1 5 5v2',
  review: 'M3 4v6h6M3 10a9 9 0 1 1 1.5 7M12 7v5l3 2',
  next: 'M4 12h16m-7-7 7 7-7 7',
  sail: 'M12 2v13H4Zm3 4 6 9h-6ZM2 18h20l-3 3H5Z',
  close: 'M5 5l14 14m0-14L5 19',
}

export function TrainingIcon({ name }: { name: keyof typeof lines }) {
  return <svg className="training-icon" aria-hidden="true" viewBox="0 0 24 24" width="22" height="22"
    fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={lines[name]} />
  </svg>
}
