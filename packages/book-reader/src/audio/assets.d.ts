// The reader's own sounds, inlined by Vite as `data:` URIs (`?inline`).
declare module '*.mp3?inline' {
  const uri: string;
  export default uri;
}
