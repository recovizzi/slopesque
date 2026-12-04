// The active tool's options (spec « Habillage »): a glass bar at the bottom left, after the colours (above them in a
// narrow panel); its content is the tool's own `Options` (nothing to show: the bar is not there), and it rises into
// view when the tool changes.
import { Glass } from '../../../../design';
import type { ToolDef } from '../tools/types';

export function OptionsBar({ tool, compact }: { tool: ToolDef | undefined; compact: boolean }) {
  const Options = tool?.Options;
  if (!tool || !Options) return null;
  return (
    <Glass key={tool.id} className="draw-options" role="group" aria-label={`Réglages : ${tool.label}`}>
      <Options compact={compact} />
    </Glass>
  );
}
