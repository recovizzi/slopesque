// A file saved by the browser: its blob behind a link clicked, the link and the address dropped soon after. The link
// is made by the window's own component (never built by hand here: `a` is the hidden anchor it holds).
export function saveAs(a: HTMLAnchorElement, blob: Blob, name: string) {
  const href = URL.createObjectURL(blob);
  a.href = href;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 30_000);
}
