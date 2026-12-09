import { Logger } from '@nestjs/common';

/** A service's listeners: what other services want to run when something happens to it (the event `name`), called one
 *  after the other in the order they were added. A listener that throws is logged (the event, its place) and the
 *  following ones still get the event: the caller never sees a listener's failure. */
export class Listeners<A extends unknown[]> {
  private readonly list: ((...args: A) => Promise<void>)[] = [];
  private readonly log: Logger;

  constructor(private readonly name: string) {
    this.log = new Logger('Listeners');
  }

  add(listener: (...args: A) => Promise<void>) {
    this.list.push(listener);
  }

  async call(...args: A) {
    for (const [i, f] of this.list.entries()) {
      try {
        await f(...args);
      } catch (e) {
        this.log.error(
          `Listener ${i + 1}/${this.list.length} of "${this.name}" failed: ${e instanceof Error ? (e.stack ?? e.message) : String(e)}`,
        );
      }
    }
  }
}
