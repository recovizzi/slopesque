// The Chat's entry in the activities' registry (app/activity.ts, app/activities.ts): the room's default activity, no
// game — the shell shows the chat itself as the page (no stage of its own) —, its picture and words in the /activity
// window and command, Partie.
import type { ActivityDef } from '../../app/activity';
import { Note } from '../../design';

function ChatSettings() {
  return (
    <Note>
      Rien à régler : le chat prend toute la place, la liste des joueurs est à gauche. Les scores ne bougent pas.
    </Note>
  );
}

export const CHAT_ACTIVITY: ActivityDef<'chat'> = {
  key: 'chat',
  icon: 'chat',
  window: {
    art: (
      <>
        <rect x="8" y="8" width="40" height="22" rx="8" fill="var(--act-accent)" />
        <path d="M16 30l-4 7 11-7z" fill="var(--act-accent)" />
        <rect
          x="32"
          y="22"
          width="40"
          height="20"
          rx="8"
          fill="var(--act-pale)"
          stroke="var(--act-accent)"
          strokeWidth="2"
        />
        <path
          d="M62 42l5 6-11-6z"
          fill="var(--act-pale)"
          stroke="var(--act-accent)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </>
    ),
    help: 'Discuter, sans jeu',
  },
  command: { code: 'chat', names: ['chat'] },
  alone: () => ({ activity: 'chat' }),
  Stage: null,
  partie: {
    help: 'Pas de jeu : le chat en plein écran, la liste des joueurs à gauche. Les scores sont gardés.',
    title: 'Paramètres du chat',
    Settings: ChatSettings,
    rows: () => [],
  },
};
