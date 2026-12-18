// Invariant 8 — the sound plan: at most one cue per page, on a page of the book; never « Silence » with an ambience;
// every sound a cue names exists and is of the right kind; the page turn's sound, when it is the book's, is one of its
// sounds. Deleting a page deletes its cue, deleting a sound takes it off its cues and off the page turn (`dropSound`,
// `dropPageCue`); a stored plan with a hole in its cues is repaired on load, one whose page turn names no sound is
// refused.
import type { PageSoundCue, SoundPlan } from '../schema/sound.js';

const isEmpty = (cue: PageSoundCue): boolean =>
  !cue.silence && cue.ambianceSoundId === null && cue.effectSoundId === null;

/** What is wrong with the plan, one sentence each. `pageIds`: the pages of the book. */
export function soundIssues(plan: SoundPlan, pageIds: ReadonlySet<string>): string[] {
  const issues: string[] = [];
  const kinds = new Map<string, string>();
  for (const s of plan.sounds) {
    if (kinds.has(s.id)) issues.push(`sound.sounds: duplicate id ${s.id}`);
    kinds.set(s.id, s.kind);
  }
  const seen = new Set<string>();
  for (const cue of plan.cues) {
    const at = `sound.cues[${cue.pageId}]`;
    if (seen.has(cue.pageId)) issues.push(`${at}: a second cue on the page`);
    seen.add(cue.pageId);
    if (!pageIds.has(cue.pageId)) issues.push(`${at}: no such page`);
    if (cue.silence && cue.ambianceSoundId !== null) issues.push(`${at}: silence with an ambience`);
    if (cue.ambianceSoundId !== null && kinds.get(cue.ambianceSoundId) !== 'ambiance')
      issues.push(`${at}: ${cue.ambianceSoundId} is not an ambience`);
    if (cue.effectSoundId !== null && kinds.get(cue.effectSoundId) !== 'effect')
      issues.push(`${at}: ${cue.effectSoundId} is not an effect`);
  }
  const turn = plan.pageTurnSoundId;
  if (turn !== null && !kinds.has(turn)) issues.push(`sound.pageTurnSoundId: no sound ${turn}`);
  return issues;
}

/** The plan with every hole of its cues closed: a cue of a missing page, a second cue on a page, a sound of the wrong
 *  kind or missing, and « Silence » with an ambience (the ambience stays) are taken out; a cue left with nothing goes. */
export function repairSound(plan: SoundPlan, pageIds: ReadonlySet<string>): SoundPlan {
  const kinds = new Map(plan.sounds.map(s => [s.id, s.kind]));
  const seen = new Set<string>();
  const cues: PageSoundCue[] = [];
  for (const cue of plan.cues) {
    if (!pageIds.has(cue.pageId) || seen.has(cue.pageId)) continue;
    seen.add(cue.pageId);
    const ambianceSoundId =
      cue.ambianceSoundId !== null && kinds.get(cue.ambianceSoundId) === 'ambiance' ? cue.ambianceSoundId : null;
    const effectSoundId =
      cue.effectSoundId !== null && kinds.get(cue.effectSoundId) === 'effect' ? cue.effectSoundId : null;
    const fixed = {
      pageId: cue.pageId,
      ambianceSoundId,
      silence: cue.silence && ambianceSoundId === null,
      effectSoundId,
    };
    if (!isEmpty(fixed)) cues.push(fixed);
  }
  return { ...plan, cues };
}

/** The cue a page has. */
export const cueOf = (plan: SoundPlan, pageId: string): PageSoundCue | null =>
  plan.cues.find(c => c.pageId === pageId) ?? null;

/** The plan after a page is deleted: its cue goes. */
export const dropPageCue = (plan: SoundPlan, pageId: string): SoundPlan => ({
  ...plan,
  cues: plan.cues.filter(c => c.pageId !== pageId),
});

/** The cues that use a sound (the confirmation lists them before it is deleted). */
export const cuesUsing = (plan: SoundPlan, soundId: string): PageSoundCue[] =>
  plan.cues.filter(c => c.ambianceSoundId === soundId || c.effectSoundId === soundId);

/** The plan after a sound is deleted: it is off its cues (a cue left with nothing goes) and off the page turn (the
 *  reader's own rustle again). */
export function dropSound(plan: SoundPlan, soundId: string): SoundPlan {
  const cues = plan.cues
    .map(c => ({
      ...c,
      ambianceSoundId: c.ambianceSoundId === soundId ? null : c.ambianceSoundId,
      effectSoundId: c.effectSoundId === soundId ? null : c.effectSoundId,
    }))
    .filter(c => !isEmpty(c));
  const pageTurnSoundId = plan.pageTurnSoundId === soundId ? null : plan.pageTurnSoundId;
  return { ...plan, sounds: plan.sounds.filter(s => s.id !== soundId), cues, pageTurnSoundId };
}
