import { randomInt } from 'crypto';

export function randomDerangement(
  ids: string[]
): Record<string, string> {

  const n = ids.length;

  if (n < 3)
    throw new Error('At least three participants are required.');

  if (new Set(ids).size !== n)
    throw new Error('Participant ids must be unique.');

  const shuffled = [...ids];

  // Sattolo's Algorithm
  for (let i = n - 1; i > 0; i--) {
    const j = randomInt(0, i);

    [shuffled[i], shuffled[j]] =
      [shuffled[j], shuffled[i]];
  }

  const map: Record<string, string> = {};

  ids.forEach((giver, i) => {
    map[giver] = shuffled[i];
  });

  return map;
}