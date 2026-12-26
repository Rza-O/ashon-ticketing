function isBlocked(
  seat: number,
  takenSeats: Set<number>,
  rowLength: number,
): boolean {
  const isWall = seat < 1 || seat > rowLength;
  return isWall || takenSeats.has(seat);
}

export function isLonely(
  seat: number,
  takenSeats: Set<number>,
  rowLength: number,
): boolean {
  const isFree = !takenSeats.has(seat);
  const leftBlocked = isBlocked(seat - 1, takenSeats, rowLength);
  const rightBlocked = isBlocked(seat + 1, takenSeats, rowLength);

  return isFree && leftBlocked && rightBlocked;
}

export function findNewLonelySeats(
  selectedSeats: number[],
  takenSeats: Set<number>,
  rowLength: number,
): number[] {
  const takenAfter = new Set([...takenSeats, ...selectedSeats]);
  const newLonelySeats: number[] = [];
  for (let seat = 1; seat <= rowLength; seat++) {
    const wasLonely = isLonely(seat, takenSeats, rowLength);
    const isLonelyNow = isLonely(seat, takenAfter, rowLength);

    if (isLonelyNow && !wasLonely) {
      newLonelySeats.push(seat);
    }
  }

  return newLonelySeats;
}
