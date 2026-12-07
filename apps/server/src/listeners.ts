/** A service's listeners: what other services want to run when something happens to it, called one after the other in
 *  the order they were added; a listener's failure goes up to whoever made the thing happen. */
export class Listeners<A extends unknown[]> {
  private readonly list: ((...args: A) => Promise<void>)[] = [];

  add(listener: (...args: A) => Promise<void>) {
    this.list.push(listener);
  }

  async call(...args: A) {
    for (const f of this.list) await f(...args);
  }
}
