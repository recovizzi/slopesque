// A hidden file field, opened by a button of its own (`ref.current.click()`): `onFiles` gets the files chosen (never
// none), then the field is emptied, so the same file can be chosen again.
import type { ComponentProps } from 'react';

export type FileInputProps = Omit<ComponentProps<'input'>, 'type' | 'hidden' | 'onChange'> & {
  onFiles: (files: File[]) => void;
};

export function FileInput({ onFiles, ...rest }: FileInputProps) {
  return (
    <input
      type="file"
      hidden
      {...rest}
      onChange={e => {
        const files = [...(e.target.files ?? [])];
        e.target.value = '';
        if (files.length) onFiles(files);
      }}
    />
  );
}
