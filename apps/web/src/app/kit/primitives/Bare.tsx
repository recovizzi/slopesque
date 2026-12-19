// ?kit: the controls without a look of their own — a slider, a bare clickable area, a hidden file field.
import { useRef, useState } from 'react';
import { Avatar, Button, Field, FileInput, Note, Pressable, Range } from '../../../design';

export const title = 'Range, Pressable, FileInput';
export const order = 40;

export default function Bare() {
  const [hue, setHue] = useState(222),
    [clicks, setClicks] = useState(0),
    [files, setFiles] = useState('aucune');
  const file = useRef<HTMLInputElement>(null);
  return (
    <div className="kit-col">
      <Field as="div" label={`Teinte : ${hue}`}>
        <Range min={0} max={359} value={hue} aria-label="Teinte" onChange={setHue} />
      </Field>
      <div className="kit-row">
        <Pressable
          title="Une zone cliquable nue : son style vient de la fonctionnalité"
          onClick={() => setClicks(clicks + 1)}
        >
          <Avatar name="Léa" hue={hue} />
        </Pressable>
        <Note as="span">{`Cliquée ${clicks} fois`}</Note>
        <Pressable bare title="Nue : sans marge, bord ni fond" onClick={() => setClicks(clicks + 1)}>
          Un titre cliquable
        </Pressable>
      </div>
      <div className="kit-row">
        <Button variant="ghost" size="sm" icon="file" onClick={() => file.current?.click()}>
          Choisir des images…
        </Button>
        <Note as="span">{files}</Note>
        <FileInput ref={file} accept="image/*" multiple onFiles={fs => setFiles(fs.map(f => f.name).join(', '))} />
      </div>
    </div>
  );
}
