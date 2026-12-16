// The document editor (openspec: add-richtext-app; add-proposals-app, design decision 1): a page to write a long text
// with its styles, pictures and mentions, mounted by a host with its profile (profile.ts) and its contract (types.ts).
// Its layout fills the host's pane: the host's banner, the tools (a vertical bar) left of the page
// — the title, optional or required, and the text, scrolling —, the footer and its main action, greyed with its reason
// (the host's own first, then the draft's and the profile's title rule). The host sends: it reads the draft by the
// handle. A host that gives a tone (`glass`: the device's, as Dessin's) has the bar on the glass, its root wearing the
// tone (`data-glass`, shared with what the bar opens: GlassToneProvider), and its theme button at the bar's end.
// Tiptap lives only here (the hosts' chunks).
import { EditorContent } from '@tiptap/react';
import { useImperativeHandle, useState } from 'react';
import { docChars, RICH_DOC_LIMITS } from '@slopesque/shared';
import { GlassToneProvider, ScrollArea, TextInput } from '../../../design';
import { SuggestionList } from '../../pickers/Suggestions';
import { blockReason, isBlank } from '../model';
import { openPreview } from '../reader/store';
import { FOLD_BELOW, useShort } from '../useShort';
import { Footer } from './Footer';
import { Insert } from './Insert';
import { PicksProvider } from './picks';
import { EditorRoomProvider } from './room';
import { LinkDialog } from './LinkDialog';
import { WritingProvider } from './parts';
import { partsOf, TITLE_LABEL } from './profile';
import { useOnline } from './room';
import { Tools } from './Tools';
import type { DocEditorProps } from './types';
import { useDocEditor } from './useDocEditor';
import { useSuggest } from './useSuggest';

export function DocEditor(props: DocEditorProps) {
  const { profile } = props;
  const [writing] = useState(() => ({ dialect: profile.dialect, parts: partsOf(profile) }));
  const body = <DocEditorBody {...props} />;
  return (
    <EditorRoomProvider value={props.room}>
      <WritingProvider value={writing}>
        <PicksProvider>
          {props.glass ? <GlassToneProvider tone={props.glass}>{body}</GlassToneProvider> : body}
        </PicksProvider>
      </WritingProvider>
    </EditorRoomProvider>
  );
}

function DocEditorBody({ profile, draft, action, banner, handle, glass, onGlassChange }: DocEditorProps) {
  const suggest = useSuggest(profile.mentions.specials);
  const [linking, setLinking] = useState(false);
  const d = useDocEditor(draft, profile, suggest.bridge, () => setLinking(true));
  const online = useOnline();
  const [short, side] = useShort(FOLD_BELOW);
  const { words } = profile;
  const reason =
    action.block ??
    blockReason(d.draft, {
      uploading: d.uploading,
      online,
      title: profile.title,
      titleMissing: words.titleMissing,
    });
  const run = () => {
    if (!reason) action.run();
  };
  useImperativeHandle(handle, () => ({
    final: d.final,
    reason: () => reason,
    clear: d.clear,
    flush: d.flush,
    isBlank: () => isBlank(d.draft),
  }));

  const preview = () =>
    openPreview(
      d.final(),
      { label: action.editing ? words.actionEditing : words.previewAction, reason, run },
      words.preview,
    );
  const label = TITLE_LABEL[profile.title];

  return (
    <div className="rt-app" data-glass={glass}>
      {banner?.({ draft: d.final(), reason })}
      <div className="rt-body" ref={side}>
        <Tools
          editor={d.editor}
          short={short}
          onLink={() => setLinking(true)}
          tone={glass ? 'glass' : 'plain'}
          theme={glass && onGlassChange ? { value: glass, onChange: onGlassChange } : undefined}
        />
        <ScrollArea className="rt-scroll" viewClassName="rt-page">
          <TextInput
            className="rt-title-input"
            value={d.title}
            maxLength={RICH_DOC_LIMITS.title}
            placeholder={label}
            aria-label={label}
            aria-required={profile.title === 'required' || undefined}
            onChange={e => d.setTitle(e.target.value)}
          />
          <EditorContent editor={d.editor} className="rt-editor-wrap" />
        </ScrollArea>
      </div>
      <Footer
        chars={docChars(d.draft.doc)}
        words={words}
        editing={action.editing}
        reason={reason}
        busy={action.busy}
        onClear={d.clear}
        onPreview={preview}
        onMain={run}
      />
      <SuggestionList shown={suggest.shown} onChoose={suggest.choose} />
      <Insert editor={d.editor} />
      {linking && <LinkDialog editor={d.editor} onClose={() => setLinking(false)} />}
    </div>
  );
}
