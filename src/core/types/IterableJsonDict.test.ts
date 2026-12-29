import { IterableApi } from '../classes/IterableApi';
import { Iterable } from '../classes/Iterable';
import type { IterableJsonDict } from './IterableJsonDict';

describe('IterableJsonDict', () => {
  it('should accept nested objects, arrays, and null in trackEvent', () => {
    const dataFields: IterableJsonDict = {
      a: { b: [1, 2, null] },
      n: null,
      s: 'x',
    };

    IterableApi.trackEvent({ name: 'testEvent', dataFields });
    Iterable.trackEvent('testEvent', dataFields);
  });

  it('should accept the favorites example in updateUser', () => {
    const dataFields: IterableJsonDict = {
      firstName: 'Joe',
      favorites: {
        color: 'red',
        flavor: 'cinnamon',
      },
    };

    IterableApi.updateUser(dataFields, false);
    Iterable.updateUser(dataFields, false);
  });

  it('should reject bare unknown without assertion at compile time', () => {
    const value: unknown = { key: 'value' };
    // @ts-expect-error dataFields must be IterableJsonDict, not unknown
    IterableApi.trackEvent({ name: 'event', dataFields: value });
    // @ts-expect-error dataFields must be IterableJsonDict, not unknown
    Iterable.trackEvent('event', value);
  });
});