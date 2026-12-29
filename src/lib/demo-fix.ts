/** Two limits in the sample policy, in its own words, and the score with none, one or both removed. */
export const DEMO_FIXES = [
  { id: 'room_rent', says: 'Up to Rs 8,000 per day', fix: 'Remove the room rent limit' },
  { id: 'disease_sublimits', says: 'Cataract: Rs 40,000 per eye', fix: 'Remove the illness limits' },
] as const;
/** A test checks these against the real rules, so the home page doesn't have to load them. */
export const DEMO_SCORES = [55, 59, 78] as const;
