// Who a sound source belongs to, as the player shows it (openspec add-sound-player, « Ce qui joue »): an app's name, icon
// and colour from the apps' catalogue; an activity's from the protocol's names and the activities' icons. Pure.
import { ACTIVITY_NAMES } from '@slopesque/shared';
import type { IconName } from '../../design';
import { activityIconOf } from '../activity-picker/icons';
import { appColor, findApp } from '../apps/catalog';
import type { SourceOwner } from './store';

export interface OwnerLook {
  name: string;
  icon: IconName;
  /** Its disc's colour (null: the accent's tint). */
  color: string | null;
}

export function ownerLook(o: SourceOwner): OwnerLook {
  if (o.kind === 'app') {
    const a = findApp(o.id);
    return a ? { name: a.name, icon: a.icon, color: appColor(a) } : { name: o.id, icon: 'play', color: null };
  }
  const names: Record<string, string> = ACTIVITY_NAMES;
  return { name: names[o.id] ?? o.id, icon: activityIconOf(o.id), color: null };
}

/** The owner a frame's name gives (`slp:web` → the Navigateur), null for none or an unknown app. */
export function ownerOfName(name: string | null, prefix: string): SourceOwner | null {
  if (!name?.startsWith(prefix)) return null;
  const id = name.slice(prefix.length).split(':')[0] ?? '';
  return findApp(id) ? { kind: 'app', id } : null;
}
