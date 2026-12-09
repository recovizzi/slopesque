// How files reach the library's review: the file picker (its button), a drop, a paste on the app. Offline, none does.
import { useRef, type ClipboardEvent } from 'react';
import { pastedImages } from './model';
import type { Review } from './useReview';

export function useLibraryAdd(review: Review, online: boolean) {
  const fileRef = useRef<HTMLInputElement>(null);
  const take = (files: readonly File[]) => {
    if (online && files.length) void review.add(files);
  };
  const onPaste = (e: ClipboardEvent) => {
    const files = pastedImages(e.clipboardData);
    if (!files.length) return;
    e.preventDefault();
    take(files);
  };
  return { fileRef, take, onPaste, pick: () => fileRef.current?.click() };
}
