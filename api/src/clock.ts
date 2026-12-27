let fixedNow: Date | null = null;

export function getNow(): Date {
  return fixedNow ?? new Date();
}

// for tests only. null goes back to the real time
export function setNow(date: Date | null): void {
  fixedNow = date;
}
