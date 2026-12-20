// Synthetic closed-ticket notes. No answers are copied from a personal workspace.
export const examples: Record<
  string,
  { query: string; first: string; assisted: string; reply: string; record: string }
> = {
  seals: {
    query: 'Carton seams split during the morning shift. We saw creases on packs from two lines.',
    first: 'Review the handoff between shifts.',
    assisted:
      'Compare the affected stock by supplier lot across both lines before attributing this to a shift.',
    reply:
      'Both lines used the same affected lot. The shift alone did not explain the failures. Compare only lines running equivalent stock.',
    record:
      'The closed report linked seam splits to one supplier lot on both lines. Unaffected lots ran on the same shift.',
  },
  labels: {
    query:
      'Labels drifted during long runs. The start of the problem seemed to coincide with roll swaps.',
    first: 'Review the alignment log for the machine.',
    assisted: 'Check whether roll substitutions introduced stock of a different size.',
    reply:
      'The roll change introduced a different stock size in this label family. Check dimensions against the previous roll.',
    record:
      'The job card recorded a change in roll dimensions. Alignment recovered with the specified stock.',
  },
  opening: {
    query:
      'Daily opening was delayed on three occasions. Approvals arrived just before the doors opened.',
    first: 'Review the team schedule for understaffing.',
    assisted: 'Check whether final signoff depended on one manager with no assigned backup.',
    reply:
      'The last signoff waited for a manager without a delegate. Check opening coverage and the backup approver for comparable shifts.',
    record:
      'Opening logs confirmed that signoff could only be completed by one absent manager. The roster had no delegate.',
  },
  inserts: {
    query:
      'Wrong inserts were found in sealed cartons. This happened during the revised print run.',
    first: 'Look for an incorrect product pick.',
    assisted: 'Trace the two leaflet revisions and compare the labels on their storage bins.',
    reply:
      'The two leaflet versions shared a bin label. The finding applies to single-kit orders. Mixed kits need a separate review.',
    record:
      'Packing slips and bin photographs showed that two insert versions shared a storage label.',
  },
}
