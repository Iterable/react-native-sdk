import { IterableInAppShowResponse } from '../../inApp/enums/IterableInAppShowResponse';
import { IterableDataRegion } from '../enums/IterableDataRegion';
import { IterableLogLevel } from '../enums/IterableLogLevel';
import { IterableAction } from './IterableAction';
import type { IterableActionContext } from './IterableActionContext';
import { IterableConfig } from './IterableConfig';

describe('IterableConfig', () => {
  describe('constructor', () => {
    it('should keep current defaults when constructed with no arguments', () => {
      const config = new IterableConfig();

      expect(config.autoPushRegistration).toBe(true);
      expect(config.logLevel).toBe(IterableLogLevel.debug);
      expect(config.logReactNativeSdkCalls).toBe(true);
      expect(config.dataRegion).toBe(IterableDataRegion.US);
      expect(config.enableUnknownUserActivation).toBe(false);
      expect(config.enableEmbeddedMessaging).toBe(false);
      expect(config.urlHandler).toBeUndefined();
      expect(config.identityResolution).toEqual({
        replayOnVisitorToKnown: true,
        mergeOnUnknownToKnown: true,
      });
    });

    it('should apply options from a partial bag and leave omitted fields at defaults', () => {
      const config = new IterableConfig({
        logLevel: IterableLogLevel.error,
        autoPushRegistration: false,
        eventThresholdLimit: 42,
      });

      expect(config.logLevel).toBe(IterableLogLevel.error);
      expect(config.autoPushRegistration).toBe(false);
      expect(config.eventThresholdLimit).toBe(42);
      expect(config.logReactNativeSdkCalls).toBe(true);
      expect(config.dataRegion).toBe(IterableDataRegion.US);
    });

    it('should not replace a default when a bag key is undefined', () => {
      const config = new IterableConfig({
        logLevel: undefined,
        autoPushRegistration: undefined,
      });

      expect(config.logLevel).toBe(IterableLogLevel.debug);
      expect(config.autoPushRegistration).toBe(true);
    });

    it('should set handler Present flags in toDict() when handlers are passed in the bag', () => {
      const urlHandler = (_url: string, _context: IterableActionContext) =>
        true;
      const customActionHandler = (
        _action: IterableAction,
        _context: IterableActionContext
      ) => true;
      const inAppHandler = () => IterableInAppShowResponse.show;
      const authHandler = async () => 'token';
      const unknownUserHandler = (_userId: string) => {};

      const config = new IterableConfig({
        urlHandler,
        customActionHandler,
        inAppHandler,
        authHandler,
        unknownUserHandler,
        onEmbeddedMessageUpdate: () => {},
      });

      const dict = config.toDict();
      expect(dict.urlHandlerPresent).toBe(true);
      expect(dict.customActionHandlerPresent).toBe(true);
      expect(dict.inAppHandlerPresent).toBe(true);
      expect(dict.authHandlerPresent).toBe(true);
      expect(dict.unknownUserHandlerPresent).toBe(true);
      expect(dict.onEmbeddedMessageUpdatePresent).toBe(true);
    });

    it('should allow post-construct assignment after either constructor form', () => {
      const fromBag = new IterableConfig({ autoPushRegistration: false });
      fromBag.logLevel = IterableLogLevel.info;
      expect(fromBag.autoPushRegistration).toBe(false);
      expect(fromBag.logLevel).toBe(IterableLogLevel.info);

      const empty = new IterableConfig();
      empty.autoPushRegistration = false;
      empty.logLevel = IterableLogLevel.info;
      expect(empty.autoPushRegistration).toBe(false);
      expect(empty.logLevel).toBe(IterableLogLevel.info);
    });
  });
});