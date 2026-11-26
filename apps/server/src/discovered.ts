// The providers marked with a discoverable decorator (DiscoveryService.createDecorator), as instances of their
// contract: how the room's core lists the activities and the card table its games (design decision 12). Called from
// an onModuleInit, when every provider has been instantiated.
import type { DiscoverableDecorator, DiscoveryService } from '@nestjs/core';

export function discovered<T>(
  discovery: DiscoveryService,
  mark: DiscoverableDecorator<void>,
  is: (x: unknown) => x is T,
  what: string,
): T[] {
  return discovery.getProviders({ metadataKey: mark.KEY }).map(w => {
    const instance: unknown = w.instance;
    if (!is(instance)) throw new Error(`${w.name} is marked as ${what} but is not one (or is not instantiated).`);
    return instance;
  });
}
