// « Publier en ligne » (openspec add-book-app, book-publish): the output of « Terminer » that puts the book online on
// the server's books' domain, shares its link, and lists « Mes livres en ligne »; what the home reads of it (the books'
// domain, a copy withdrawn before its project is deleted, what its confirmation says). This entry is the folder's only way in
// (scripts/book-boundaries.mjs).
//   hosting.ts        `hello.books`, why the output is greyed, its line of help, the books' domain
//   flow.ts           the upload: weight, ticket, manifest, the missing files only, commit (upload.ts: its HTTP routes)
//   usePublishing.ts  a publication in the open book: its files made, its progress, « Annuler », « Réessayer »
//   useNameCheck.ts   the name of the address checked as it is typed (NameField.tsx shows it)
//   useMyBooks.ts     « Mes livres en ligne », « Prolonger », « Retirer… », the books' records kept in step (MyBooks.tsx)
//   OnlineCopy.tsx    the open book online; Share.tsx: its link, copied, opened, as a QR code, sent to the chat
export { PublishOutput } from './PublishOutput';
export { booksDomain, useBookHosting, usePublishHelp, usePublishReason } from './hosting';
export { withdrawBook } from './withdraw';
export { PREVIEWS_ELSEWHERE } from './words';
