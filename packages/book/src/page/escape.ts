// What makes a player's text safe in the page of a book (T-193): escaped in the HTML, and JSON that never closes the
// `<script>` holding it. The reader and its style sheet are ours, kept from closing their element all the same.

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** A text as HTML text or as an attribute's value (always written between double quotes). */
export const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, c => ENTITIES[c]!);

const IN_SCRIPT: Record<string, string> = {
  '<': '\\u003c',
  '>': '\\u003e',
  '&': '\\u0026',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
};
/** JSON text that a `<script type="application/json">` holds as it is: no `</script>` nor `<!--` can appear. */
const scriptSafe = (json: string) => json.replace(/[<>&\u2028\u2029]/g, c => IN_SCRIPT[c]!);

/** A string longer than this is a part of its own (a texture or a sound in a `data:` address). */
const BIG = 64 * 1024;

/** `value` as JSON for a `<script type="application/json">`, in parts: each long string apart, so that a book of 30 MB
 *  is never one string (T-176). Joined, the parts are `JSON.stringify(value)` made safe for the script. */
export function scriptJsonParts(value: unknown): string[] {
  const parts: string[] = [];
  let run = '';
  const write = (v: unknown): void => {
    if (typeof v === 'string' && v.length > BIG) {
      parts.push(run);
      parts.push(scriptSafe(JSON.stringify(v)));
      run = '';
    } else if (Array.isArray(v)) {
      run += '[';
      v.forEach((x, i) => {
        if (i) run += ',';
        write(x === undefined || typeof x === 'function' ? null : x);
      });
      run += ']';
    } else if (v !== null && typeof v === 'object') {
      run += '{';
      let first = true;
      for (const [k, x] of Object.entries(v)) {
        if (x === undefined || typeof x === 'function') continue;
        run += `${first ? '' : ','}${scriptSafe(JSON.stringify(k))}:`;
        first = false;
        write(x);
      }
      run += '}';
    } else run += scriptSafe(JSON.stringify(v) ?? 'null');
  };
  write(value);
  parts.push(run);
  return parts.filter(p => p !== '');
}

/** Our reader's code inside a `<script>`: a `</script` (in a string, a comment) cannot end it, nor a `<!--` hide its
 *  real end (`\/` and `\x21` mean the same in a string, a template or a regular expression). */
export const scriptCode = (code: string): string =>
  code.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\x21--');

/** Our reader's style sheet inside a `<style>`. */
export const styleCode = (css: string): string => css.replace(/<\/(style)/gi, '<\\/$1');
