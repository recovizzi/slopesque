// The editor's reduction window, open while an animation pasted or dropped waits for its answer (store `reduction`).
import { useEditor } from '../store/context';
import { ReduceWindow } from './ReduceWindow';

export function ReductionHost() {
  const ask = useEditor(s => s.reduction);
  return ask ? <ReduceWindow key={ask.info.delays.length} admission={ask.admission} onAnswer={ask.answer} /> : null;
}
