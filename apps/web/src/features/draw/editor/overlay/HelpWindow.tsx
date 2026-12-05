// The help (spec « Aide »), in the card games' rules window (RulesModal, RulesSection, as they are): the principle,
// one section per tool of the profile (from the registry: its icon, its keys, its `help.body`), the other sections
// (help/sections.tsx, filtered by the profile), the shortcuts (generated: help/shortcuts.ts). Opened from the top bar's
// « i », by ? or F1, and by the tools' « ⋯ » → « Aide et raccourcis » (`help: 'keys'`: scrolled to the shortcuts).
import { useEffect, useRef } from 'react';
import type { EditorProfile } from '@slopesque/draw';
import { Icon, RulesModal, RulesSection } from '../../../../design';
import { HELP_SECTIONS } from '../help/sections';
import { PRINCIPLE_HELP } from '../help/sections/principle';
import type { HelpSection } from '../help/types';
import { ShortcutList } from '../help/ShortcutList';
import { useEditor, useEditorStore } from '../store/context';
import { keyName, type ToolDef } from '../tools/types';

/** A tool's section: its icon, what it does, its gestures (`help.body`), its keys. */
function ToolHelp({ tool }: { tool: ToolDef }) {
  return (
    <div className="draw-help-tool">
      <span className="draw-help-icon">
        <Icon name={tool.icon} size={18} />
      </span>
      <div>
        {typeof tool.help.body === 'string' ? <p>{tool.help.body}</p> : tool.help.body}
        <p className="draw-help-more">
          {tool.keys.map((k, i) => (
            <span key={k.label}>
              {i > 0 && ' · '}
              <kbd>{keyName(k)}</kbd> {i > 0 && k.label}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}

function HelpContent({
  tools,
  profile,
  saves,
  at,
}: {
  tools: readonly ToolDef[];
  profile: EditorProfile;
  saves: boolean;
  at: 'top' | 'keys';
}) {
  const store = useEditorStore();
  const keys = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (at === 'keys') keys.current?.scrollIntoView?.({ block: 'start' });
  }, [at]);
  const section = (s: HelpSection) => (
    <RulesSection key={s.id} title={s.title}>
      {s.body(profile)}
    </RulesSection>
  );
  return (
    <RulesModal
      title="Dessin — l’aide"
      className="draw-help"
      tone="glass"
      onClose={() => store.getState().set({ help: false })}
    >
      {section(PRINCIPLE_HELP)}
      {tools.map(t => (
        <RulesSection key={t.id} title={t.label}>
          <ToolHelp tool={t} />
        </RulesSection>
      ))}
      {HELP_SECTIONS.filter(s => s.when?.(profile) ?? true).map(section)}
      <RulesSection title={<span ref={keys}>Raccourcis clavier</span>}>
        <ShortcutList profile={profile} tools={tools} saves={saves} />
      </RulesSection>
    </RulesModal>
  );
}

/** `saves`: the host saves on Ctrl+S (listed then). */
export function HelpWindow({ tools, saves }: { tools: readonly ToolDef[]; saves: boolean }) {
  const open = useEditor(s => s.help);
  const profile = useEditor(s => s.profile);
  if (!open) return null;
  return <HelpContent tools={tools} profile={profile} saves={saves} at={open === 'keys' ? 'keys' : 'top'} />;
}
