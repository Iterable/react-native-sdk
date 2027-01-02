import { NativeEventEmitter, Platform } from 'react-native';

import { buildInfo } from '../../itblBuildInfo';

import { RNIterableAPI } from '../../api';
import { IterableEmbeddedManager } from '../../embedded/classes/IterableEmbeddedManager';
import { IterableInAppManager } from '../../inApp/classes/IterableInAppManager';
import { IterableInAppMessage } from '../../inApp/classes/IterableInAppMessage';
import { IterableInAppCloseSource } from '../../inApp/enums/IterableInAppCloseSource';
import { IterableInAppDeleteSource } from '../../inApp/enums/IterableInAppDeleteSource';
import { IterableInAppLocation } from '../../inApp/enums/IterableInAppLocation';
import { IterableAuthResponseResult } from '../enums/IterableAuthResponseResult';
import { IterableEventName } from '../enums/IterableEventName';
import type { IterableAuthFailure } from '../types/IterableAuthFailure';
import type { IterableDecryptionFailure } from '../types/IterableDecryptionFailure';
import { callUrlHandler } from '../utils/callUrlHandler';
import { IterableAction } from './IterableAction';
import { IterableActionContext } from './IterableActionContext';
import { IterableApi } from './IterableApi';
import { IterableAttributionInfo } from './IterableAttributionInfo';
import { IterableAuthManager } from './IterableAuthManager';
import { IterableAuthResponse } from './IterableAuthResponse';
import type { IterableCommerceItem } from './IterableCommerceItem';
import { IterableConfig } from './IterableConfig';
import { IterableLogger } from './IterableLogger';

const RNEventEmitter = new NativeEventEmitter(RNIterableAPI);

const defaultConfig = new IterableConfig();

let sdkInitialized = false;

/** Resets init gating for unit tests only; not part of the public package API. */
export function resetSdkInitializationStateForTests(): void {
  sdkInitialized = false;
}

/**
 * Checks if the response is an IterableAuthResponse
 */
const isIterableAuthResponse = (
  response: IterableAuthResponse | string | undefined | null
): response is IterableAuthResponse => {
  if (typeof response === 'string') return false;
  if (
    response?.authToken ||
    response?.successCallback ||
    response?.failureCallback
  ) {
    return true;
  }
  return false;
};

/* eslint-disable tsdoc/syntax */
/**
 * The main class for the Iterable React Native SDK.
 *
 * The majority of the high-level functionality can be accomplished through the
 * static methods of this class.  EG: initializing the SDK, logging in a user,
 * tracking purchases, etc.
 *
 * @example
 * // Initialize the SDK
 * Iterable.initialize(YOUR_API_KEY, new IterableConfig());
 *
 * // Log in a user
 * Iterable.setEmail('my.email@company.com');
 * // OR
 * Iterable.setUserId('myUserId');
 */
/* eslint-enable tsdoc/syntax */
export class Iterable {
  /**
   * Current configuration of the Iterable SDK
   */
  static savedConfig: IterableConfig = defaultConfig;

  /**
   * In-app message manager for the current user.
   *
   * This property provides access to in-app message functionality including
   * retrieving messages, displaying messages, removing messages, and more.
   *
   * @example
   * ```typescript
   * // Get all in-app messages
   * Iterable.inAppManager.getMessages().then(messages => {
   *   console.log('Messages:', messages);
   * });
   *
   * // Show a specific message
   * Iterable.inAppManager.showMessage(message, true);
   * ```
   */
  static inAppManager: IterableInAppManager = new IterableInAppManager();

  /**
   * Authentication manager for the current user.
   *
   * This property provides access to authentication functionality including
   * pausing the authentication retry mechanism.
   *
   * @example
   * ```typescript
   * Iterable.authManager.pauseAuthRetries(true);
   * ```
   */
  static authManager: IterableAuthManager = new IterableAuthManager();

  /**
   * Embedded message manager for the current user.
   *
   * This property provides access to embedded message functionality including
   * retrieving messages, displaying messages, removing messages, and more.
   *
   * **Documentation**
   * - [Embedded Messaging Overview](https://support.iterable.com/hc/en-us/articles/23060529977364-Embedded-Messaging-Overview)
   * - [Android Embedded Messaging](https://support.iterable.com/hc/en-us/articles/23061877893652-Embedded-Messages-with-Iterable-s-Android-SDK)
   * - [iOS Embedded Messaging](https://support.iterable.com/hc/en-us/articles/23061840746900-Embedded-Messages-with-Iterable-s-iOS-SDK)
   *
   * @example
   * ```typescript
   * Iterable.embeddedManager.getMessages().then(messages => {
   *   console.log('Messages:', messages);
   * });
   * ```
   */
  static embeddedManager: IterableEmbeddedManager = new IterableEmbeddedManager(
    defaultConfig
  );

  /**
   * Initializes the Iterable React Native SDK in your app's Javascript or Typescript code.
   *
   * Pass in a mobile API key distributed with the mobile app.
   * Warning: never user server-side API keys with the React Native SDK, mobile API keys have minimal access for security purposes.
   *
   * Pass in an `IterableConfig` object with the various customization properties setup.
   *
   * **WARNING**: Never use server-side API keys with Iterable's mobile SDKs.
   * Since API keys are, by necessity, distributed with the mobile apps that
   * contain them, bad actors can potentially access them. For this reason,
   * Iterable provides mobile API keys, which have minimal access.
   *
   * @param apiKey - The [*mobile* API
   * key](https://support.iterable.com/hc/en-us/articles/360043464871-API-Keys)
   * for your application
   * @param config - Configuration object for the SDK
   *
   * @remarks
   * Set config handlers and callbacks before this call. To change which
   * handlers are active, or to refresh closures (for example after navigation
   * changes), call `initialize` again with a new or updated `IterableConfig`.
   * See {@link IterableConfig} for init-time wiring, `*Present` flags, and
   * same-object handler mutation.
   *
   * @example
   * Initializing the app could look like this:
   * ```typescript
   * // Create a new IterableConfig object
   * const config = new IterableConfig();
   *
   * // Set various properties on the config object
   * config.logLevel = IterableLogLevel.debug;
   *
   * // Initialize the SDK with the API key and config object
   * Iterable.initialize(API_KEY, config);
   * ```
   */
  static initialize(
    apiKey: string,
    config: IterableConfig = new IterableConfig()
  ): Promise<boolean> {
    sdkInitialized = false;
    Iterable.savedConfig = config;
    this.setupIterable(config);

    const version = this.getVersionFromPackageJson();

    return IterableApi.initializeWithApiKey(apiKey, { config, version }).then(
      (initialized) => {
        sdkInitialized = true;
        return initialized;
      }
    );
  }

  /**
   * DO NOT CALL THIS METHOD.
   * This method is used internally to connect to staging environment.
   *
   * @internal
   */
  static initialize2(
    apiKey: string,
    config: IterableConfig = new IterableConfig(),
    apiEndPoint: string
  ): Promise<boolean> {
    sdkInitialized = false;
    this.setupIterable(config);

    const version = this.getVersionFromPackageJson();

    return IterableApi.initialize2WithApiKey(apiKey, {
      config,
      version,
      apiEndPoint,
    }).then((initialized) => {
      sdkInitialized = true;
      return initialized;
    });
  }

  /**
   * @internal
   * Does basic setup of the Iterable SDK.
   * @param config - The configuration object for the Iterable SDK
   */
  private static setupIterable(config: IterableConfig = new IterableConfig()) {
    if (config) {
      Iterable.savedConfig = config;

      IterableLogger.setLoggingEnabled(config.logReactNativeSdkCalls ?? true);
      IterableLogger.setLogLevel(config.logLevel);

      Iterable.embeddedManager = new IterableEmbeddedManager(config);
    }

    this.setupEventHandlers();
  }

  /**
   * Associate the current user with the passed in email parameter.
   *
   * Note: specify a user by calling `Iterable.setEmail` or
   * `Iterable.setUserId`, but **NOT** both
   *
   * @remarks
   * Iterable's React Native SDK persists the user across app sessions and
   * restarts, until you manually change the user using `Iterable.setEmail` or
   * `Iterable.setUserId`.
   *
   * ## User profile creation:
   *
   * If your Iterable project does not have a user with the passed in email,
   * `setEmail` creates one and adds the email address to the user's Iterable
   * profile.
   *
   * ## Registering device token:
   *
   * If `IterableConfig.autoPushRegistration` is set to true, calling
   * `setEmail` automatically registers the device for push notifications and
   * sends the deviceId and token to Iterable.
   *
   * ## Optional JWT token parameter:
   *
   * An optional valid, pre-fetched JWT can be passed in to avoid race
   * conditions.  The SDK uses this JWT to authenticate API requests for this
   * user.
   *
   * ## Signing out a user from the SDK:
   *
   * To tell the SDK to sign out the current user, pass null into
   * `Iterable.setEmail`.  If IterableConfig.autoPushRegistration is set to
   * true, calling `Iterable.setEmail`(null) prevents Iterable from sending
   * further push notifications to that user, for that app, on that device.  On
   * the user's Iterable profile, `endpointEnabled` is set to false for the
   * device.
   *
   * @param email - Email address to associate with
   * the current user
   * @param authToken - Valid, pre-fetched JWT the SDK
   * can use to authenticate API requests, optional - If null/undefined, no JWT
   * related action will be taken
   *
   *  @example
   * ```typescript
   * Iterable.setEmail('my.user.name@gmail.com');
   * ```
   */
  static setEmail(email: string | null, authToken?: string | null) {
    IterableApi.setEmail(email, authToken);
  }

  /**
   * Get the email associated with the current user.
   *
   * @example
   * ```typescript
   * Iterable.getEmail().then((email) => {
   *  // Do something with the email
   * });
   * ```
   */
  static getEmail(): Promise<string | null> {
    return IterableApi.getEmail();
  }

  /**
   * Associate the current user with the passed in `userId` parameter.
   *
   * Note: specify a user by calling `Iterable.setEmail` or
   * `Iterable.setUserId`, but **NOT** both.
   *
   * @remarks
   * Iterable's React Native SDK persists the user across app sessions and
   * restarts, until you manually change the user using `Iterable.setEmail` or
   * `Iterable.setUserId`.
   *
   * ## User profile creation:
   *
   * If your Iterable project does not have a user with the passed in `UserId`,
   * `setUserId` creates one and adds a placeholder email address to the user's
   * Iterable profile.
   *
   * ## Registering device token:
   *
   * If `IterableConfig.autoPushRegistration` is set to `true`, calling
   * `setUserId` automatically registers the device for push notifications and
   * sends the `deviceId` and token to Iterable.
   *
   * ## Optional JWT token parameter:
   *
   * An optional valid, pre-fetched JWT can be passed in to avoid race
   * conditions.  The SDK uses this JWT to authenticate API requests for this
   * user.
   *
   * ## Signing out a user from the SDK:
   *
   * To tell the SDK to sign out the current user, pass null into
   * `Iterable.setUserId`.  If `IterableConfig.autoPushRegistration` is set to
   * true, calling `Iterable.setUserId(null)` prevents Iterable from sending
   * further push notifications to that user, for that app, on that device.  On
   * the user's Iterable profile, endpointEnabled is set to false for the
   * device.
   *
   * @param userId - User ID to associate with the current user
   * @param authToken - Valid, pre-fetched JWT the SDK can use to authenticate
   * API requests, optional - If null/undefined, no JWT related action will be
   * taken
   */
  static setUserId(userId?: string | null, authToken?: string | null) {
    IterableApi.setUserId(userId, authToken);
  }

  /**
   * Get the `userId` associated with the current user.
   *
   * @example
   * ```typescript
   * Iterable.getUserId().then((userId) => {
   *  // Do something with the userId
   * });
   * ```
   */
  static getUserId(): Promise<string | null | undefined> {
    return IterableApi.getUserId();
  }

  /**
   * Record whether the end user has consented to visitor / unknown-user tracking.
   *
   * The value is persisted by the native SDK across app restarts. Each call
   * clears locally stored unknown-visitor events on the native side.
   *
   * This method only records consent; it does not opt the app into Unknown User
   * Activation by itself. Unknown-user flows also require
   * `IterableConfig.enableUnknownUserActivation` (defaults to `false`) at
   * `Iterable.initialize`. Use {@link Iterable.getVisitorUsageTracked} to read
   * the stored value.
   *
   * No-op before `Iterable.initialize` has resolved (does not forward to native).
   */
  static setVisitorUsageTracked(tracked: boolean): void {
    if (!sdkInitialized) {
      return;
    }
    IterableApi.setVisitorUsageTracked(tracked);
  }

  /**
   * Returns whether visitor / unknown-user tracking consent has been recorded.
   *
   * Reads the value persisted by the native SDK (including across app restarts
   * after a prior `setVisitorUsageTracked` call).
   *
   * Resolves to `false` before `Iterable.initialize` has resolved or if the
   * integrator has never called `setVisitorUsageTracked`. Visitor consent alone
   * does not enable unknown-user flows; those also require
   * `IterableConfig.enableUnknownUserActivation` (defaults to `false`) at init.
   */
  static getVisitorUsageTracked(): Promise<boolean> {
    if (!sdkInitialized) {
      return Promise.resolve(false);
    }
    return IterableApi.getVisitorUsageTracked();
  }

  /**
   * Disable the device's token for the current user.  This will disable push notifications for the current user.
   *
   * @example
   * ```typescript
   * Iterable.disableDeviceForCurrentUser();
   * ```
   */
  static disableDeviceForCurrentUser() {
    IterableApi.disableDeviceForCurrentUser();
  }

  /**
   * Disable this device's push token for every user associated with the device,
   * not only the currently signed-in user.
   *
   * On iOS this forwards to native `IterableAPI.disableDeviceForAllUsers()`.
   * On Android this is a no-op that logs a warning in Metro and logcat: the
   * native Android SDK has no public "all users" equivalent. Use
   * {@link disableDeviceForCurrentUser} to disable push for the current user
   * on both platforms. The native Android method is still invoked.
   *
   * Fire-and-forget: native success or failure is not surfaced to JS.
   *
   * @example
   * ```typescript
   * Iterable.disableDeviceForAllUsers();
   * ```
   */
  static disableDeviceForAllUsers() {
    IterableApi.disableDeviceForAllUsers();
  }

  /**
   * Register the device's token for the current user, re-enabling push notifications.
   *
   * @param token - The device token to register.
   * On Android, pass the Firebase Cloud Messaging (FCM) token string.
   * On iOS, pass the Apple Push Notification service (APNS) token as a continuous hex string.
   *
   * @example
   * ```typescript
   * // Android
   * Iterable.registerDeviceToken('fcm-token-string');
   *
   * // iOS
   * Iterable.registerDeviceToken('abcd1234abcd1234abcd1234abcd1234abcd1234abcd1234abcd1234abcd1234');
   * ```
   */
  static registerDeviceToken(token: string) {
    IterableApi.registerDeviceToken(token);
  }

  /**
   * Get the payload of the last push notification with which the user
   * opened the application (by clicking an action button, etc.).
   *
   * @example
   * ```typescript
   * Iterable.getLastPushPayload().then((payload) => {
   *  // Do something with the payload
   * });
   * ```
   */
  static getLastPushPayload(): Promise<unknown> {
    return IterableApi.getLastPushPayload();
  }

  /**
   * Get the stored attribution information -- possibly based on a recent deep link click.
   *
   * The attribution information contains the campaign ID, template ID, and message ID of the message
   * that prompted the user to recently click a link.
   *
   * @see {@link IterableAttributionInfo}
   *
   * @example
   * ```typescript
   *  Iterable.getAttributionInfo().then((attributionInfo) => {
   *    Iterable.updateSubscriptions(
   *      null,
   *      [33015, 33016, 33018],
   *      null,
   *      null,
   *      attributionInfo.campaignId,
   *      attributionInfo.templateId
   *    );
   *  });
   * ```
   */
  static getAttributionInfo(): Promise<IterableAttributionInfo | undefined> {
    return IterableApi.getAttributionInfo().then(
      (
        dict: {
          campaignId: number;
          templateId: number;
          messageId: string;
        } | null
      ) => {
        if (dict) {
          return new IterableAttributionInfo(
            dict.campaignId as number,
            dict.templateId as number,
            dict.messageId as string
          );
        } else {
          return undefined;
        }
      }
    );
  }

  /**
   * Manually set the current stored attribution information so that it can later be used when tracking events.
   *
   * The attribution information contains the campaign ID, template ID, and message ID of the message
   * that prompted the user to recently click a link.
   *
   * @see {@link IterableAttributionInfo}
   *
   * For deep link clicks, Iterable sets attribution information automatically.
   * However, use this method to set it manually if ever necessary.
   *
   * @param attributionInfo - Object storing current attribution info
   *
   * @example
   * ```typescript
   * const CAMPAIGN_ID = 1234;
   * const TEMPLATE_ID = 5678;
   * const MESSAGE_ID = 9012;
   *
   * const attributionInfo = new IterableAttributionInfo(CAMPAIGN_ID, TEMPLATE_ID, MESSAGE_ID);
   *
   * Iterable.setAttributionInfo(attributionInfo);
   * ```
   */
  static setAttributionInfo(attributionInfo?: IterableAttributionInfo) {
    IterableApi.setAttributionInfo(attributionInfo);
  }

  /**
   * Create a `pushOpen` event on the current user's Iterable profile, populating
   * it with data provided to the method call.
   *
   * **NOTE**: Iterable's SDK automatically tracks push notification opens.
   * However, it's also possible to manually track these events by calling this
   * method.
   *
   * @param campaignId - The ID of the campaign to associate with the push open
   * @param templateId - The ID of the template to associate with the push open
   * @param messageId - The ID of the message to associate with the push open
   * @param appAlreadyRunning - Whether or not the app was already running when
   * the push notification arrived
   * @param dataFields - Information to store with the push open event
   *
   * @example
   * ```typescript
   * const CAMPAIGN_ID = 12345;
   * const TEMPLATE_ID = 67890;
   * const MESSAGE_ID = '0fc6657517c64014868ea2d15f23082b';
   * const APP_ALREADY_RUNNING = false;
   * const DATA_FIELDS = {
   *    "discount": 0.99,
   *    "product": "cappuccino",
   * };
   *
   * Iterable.trackPushOpen(CAMPAIGN_ID, TEMPLATE_ID, MESSAGE_ID, APP_ALREADY_RUNNING, DATA_FIELDS);
   * ```
   */
  static trackPushOpenWithCampaignId(
    campaignId: number,
    templateId: number,
    messageId: string | undefined,
    appAlreadyRunning: boolean,
    dataFields?: unknown
  ) {
    IterableApi.trackPushOpenWithCampaignId({
      campaignId,
      templateId,
      messageId,
      appAlreadyRunning,
      dataFields,
    });
  }

  /**
   * Update the items saved in the shopping cart (or equivalent).
   *
   * Represent each item in the updateCart event with an IterableCommerceItem object.
   *
   * @see {@link IterableCommerceItem}
   *
   * @param items - The items added to the shopping cart
   *
   * @example
   * ```typescript
   * const item = new IterableCommerceItem(
   *    "TOY1",
   *    "Red Racecar",
   *    4.99,
   *    1,
   *    "RR123",
   *    "A small, red racecar.",
   *    "https://www.example.com/toys/racecar",
   *    "https://www.example.com/toys/racecar/images/car.png",
   *    ["Toy", "Inexpensive"],
   * );
   *
   * Iterable.updateCart([item]);
   * ```
   */
  static updateCart(items: IterableCommerceItem[]) {
    IterableApi.updateCart(items);
  }

  /**
   * Launch the application from the background in Android devices.
   *
   * Android only.
   *
   * @example
   * ```typescript
   * Iterable.wakeApp();
   * ```
   */
  static wakeApp() {
    if (Platform.OS === 'android') {
      IterableApi.wakeApp();
    }
  }

  /**
   * Create a purchase event on the current user's Iterable profile.
   *
   * Represent each item in the purchase event with an {@link IterableCommerceItem} object.
   *
   * @see {@link IterableCommerceItem}
   *
   * **NOTE**: `total` is a parameter that is passed in. Iterable does not sum the `price` fields of the various items in the purchase event.
   *
   * @param total - The total cost of the purchase
   * @param items - The items included in the purchase
   * @param dataFields - Descriptive data to store on the purchase event
   *
   * @example
   * ```typescript
   * const items = [
   *  new IterableCommerceItem('item1', 'Item 1', 10.0, 1),
   *  new IterableCommerceItem('item2', 'Item 2', 20.0, 2),
   * ];
   * const dataFields = { 'key1': 'value1', };
   *
   * Iterable.trackPurchase(30.0, items, dataFields);
   * ```
   */
  static trackPurchase(
    total: number,
    items: IterableCommerceItem[],
    dataFields?: unknown
  ) {
    IterableLogger?.log('trackPurchase');

    IterableApi.trackPurchase({ total, items, dataFields });
  }

  /**
   * Create an `inAppOpen` event for the specified message on the current user's profile
   * for manual tracking purposes. Iterable's SDK automatically tracks in-app message opens when you use the
   * SDK's default rendering.
   *
   * @param message - The in-app message (an {@link IterableInAppMessage} object)
   * @param location - The location of the in-app message (an IterableInAppLocation enum)
   *
   * @example
   * ```typescript
   * const message = new IterableInAppMessage(1234, 4567, IterableInAppTrigger.auto, new Date(), new Date(), false, undefined, undefined, false, 0);
   * Iterable.trackInAppOpen(message, IterableInAppLocation.inApp);
   * ```
   *
   * @remarks
   * Iterable's SDK automatically tracks in-app message opens when you use the
   * SDK's default rendering. However, it's also possible to manually track
   * these events by calling this method.
   */
  static trackInAppOpen(
    message: IterableInAppMessage,
    location: IterableInAppLocation
  ) {
    if (!message?.messageId) {
      IterableLogger?.log(
        `Skipping trackInAppOpen because message ID is required, but received ${message}.`
      );
      return;
    }
    IterableApi.trackInAppOpen({ message, location });
  }

  /**
   * Create an `inAppClick` event for the specified message on the current user's profile
   * for manual tracking purposes. Iterable's SDK automatically tracks in-app message clicks when you use the
   * SDK's default rendering. Click events refer to click events within the in-app message to distinguish
   * from `inAppOpen` events.
   *
   * @param message - The in-app message.
   * @param location - The location of the in-app message.
   * @param clickedUrl - The URL clicked by the user.
   *
   * @example
   * ```typescript
   * const message = new IterableInAppMessage(1234, 4567, IterableInAppTrigger.auto, new Date(), new Date(), false, undefined, undefined, false, 0);
   * Iterable.trackInAppClick(message, IterableInAppLocation.inApp, 'https://www.example.com');
   * ```
   *
   * @remarks
   * Iterable's SDK automatically tracks in-app message clicks when you use the
   * SDK's default rendering. However, you can also manually track these events
   * by calling this method.
   */
  static trackInAppClick(
    message: IterableInAppMessage,
    location: IterableInAppLocation,
    clickedUrl: string
  ) {
    IterableApi.trackInAppClick({ message, location, clickedUrl });
  }

  /**
   * Create an `inAppClose` event for the specified message on the current
   * user's profile for manual tracking purposes. Iterable's SDK automatically
   * tracks in-app message close events when you use the SDK's default
   * rendering.
   *
   * @param message - The in-app message.
   * @param location - The location of the in-app message.  Useful for determining if the messages is in a mobile inbox.
   * @param source - The way the in-app was closed.
   * @param clickedUrl - The URL clicked by the user.
   *
   * @example
   * ```typescript
   * const message = new IterableInAppMessage(1234, 4567, IterableInAppTrigger.auto, new Date(), new Date(), false, undefined, undefined, false, 0);
   * Iterable.trackInAppClose(message, IterableInAppLocation.inApp, IterableInAppCloseSource.back, 'https://www.example.com');
   * ```
   *
   * @remarks
   * Iterable's SDK automatically tracks in-app message close events when you
   * use the SDK's default rendering. However, it's also possible to manually
   * track these events by calling this method.
   */
  static trackInAppClose(
    message: IterableInAppMessage,
    location: IterableInAppLocation,
    source: IterableInAppCloseSource,
    clickedUrl?: string
  ) {
    IterableApi.trackInAppClose({ message, location, source, clickedUrl });
  }

  /**
   * Remove the specified message from the current user's message queue.
   *
   * This creates an in-app delete event for the specified message on the current user's profile
   * unless otherwise specified (specifying a source of {@link IterableInAppDeleteSource.unknown} prevents
   * an `inAppDelete` event from being created).
   *
   * @param message - The in-app message (an {@link IterableInAppMessage} object)
   * @param location - The location of the in-app message (an {@link IterableInAppLocation} enum)
   * @param source - How the in-app message was deleted (an {@link IterableInAppDeleteSource} enum)
   *
   * @example
   * ```typescript
   * const message = new IterableInAppMessage(
   *    1234,
   *    4567,
   *    IterableInAppTrigger.auto,
   *    new Date(),
   *    new Date(),
   *    false,
   *    undefined,
   *    undefined,
   *    false,
   *    0,
   * );
   *
   * Iterable.inAppConsume(message, IterableInAppLocation.inApp, IterableInAppDeleteSource.delete);
   * ```
   *
   * @remarks
   * After a user has read an in-app message, you can _consume_ it so that it's no
   * longer in their queue of messages. When you use the SDK's default rendering
   * for in-app messages, it handles this automatically. However, you can also
   * use this method to do it manually (for example, after rendering an in-app
   * message in a custom way).
   */
  static inAppConsume(
    message: IterableInAppMessage,
    location: IterableInAppLocation,
    source: IterableInAppDeleteSource
  ) {
    IterableApi.inAppConsume(message, location, source);
  }

  /**
   * Create a custom event to the current user's Iterable profile.
   *
   * Pass in the name of the event stored in eventName key and the data associated with the event.
   * The eventType is set to "customEvent".
   *
   * @param name - The event name of the custom event
   * @param dataFields - Descriptive data to store on the custom event
   *
   *  @example
   * ```typescript
   * Iterable.trackEvent("completedOnboarding",
   *  {
   *    "includedProfilePhoto": true,
   *    "favoriteColor": "red",
   *    "favoriteFlavor": "cinnamon",
   *  }
   * );
   * ```
   */
  static trackEvent(name: string, dataFields?: unknown) {
    IterableApi.trackEvent({ name, dataFields });
  }

  /**
   * Save data to the current user's Iterable profile.
   *
   * If `mergeNestedObjects` is set to `true`, top-level objects in the passed in dataFields parameter
   * are merged with their counterparts that already exist on the user's profile.
   * Otherwise, they are added.
   *
   * If `mergeNestedObjects` is set to `false`, the top-level objects in the passed in dataFields parameter
   * overwrite their counterparts that already exist on the user's profile.
   * Otherwise, they are added.
   *
   * @param dataFields - Data fields to store in user profile
   * @param mergeNestedObjects - Whether to merge top-level objects included in
   * dataFields with analogous, existing objects on the user profile (if `true`)
   * or overwrite them (if `false`).
   *
   * @example
   * This call adds the `firstName` field and `favorites` object to the current
   * user's Iterable profile. Since `mergeNestedObjects` is `false`, this call will
   * overwrite the existing favorites object (if there is one), replacing it
   * with the value in the call (otherwise, it would have merged the two
   * `favorites` objects).
   *
   * ```typescript
   * Iterable.updateUser(
   *   {
   *     "firstName": "Joe",
   *     "favorites": {
   *       "color": "red",
   *       "flavor": "cinnamon"
   *     }
   *   },
   *   false
   * );
   * ```
   *
   * @remarks
   * **IMPORTANT**: `mergeNestedObjects` only works for data that is stored up to one level deep within an object (for example, `{mySettings:{mobile:true}}`). Note that `mergeNestedObjects` applies to objects, not arrays.
   */
  static updateUser(
    dataFields: unknown | undefined,
    mergeNestedObjects: boolean
  ) {
    IterableApi.updateUser(dataFields, mergeNestedObjects);
  }

  /**
   * Change the value of the email field on the current user's Iterable profile.
   *
   * If `Iterable.setUserId` was used to identify the current user, `Iterable.updateEmail` can be called to
   * give the current user a real (non-placeholder) email address.
   *
   * An optional valid, pre-fetched JWT can be passed in to avoid race conditions.
   * The SDK uses this JWT to authenticate API requests for this user.
   *
   * @param email - The new email to set
   * @param authToken - The new auth token (JWT) to set with the new email, optional - If null/undefined, no JWT-related action will be taken
   *
   * @example
   * ```typescript
   * Iterable.updateEmail('my.new.email@gmail.com', 'myAuthToken');
   * ```
   */
  static updateEmail(email: string, authToken?: string) {
    IterableApi.updateEmail(email, authToken);
  }

  /**
   * tsdoc/syntax needs to be disabled as it conflicts with the mermaid syntax.
   * unfortunately, disabling it inline does not appear to work.
   */
  /* eslint-disable tsdoc/syntax */
  /**
   * Handle a universal link.
   *
   * `handleAppLink` will hand the passed in URL to `IterableConfig.urlHandler`, where it is determined whether or not
   * the app can handle the clicked URL.
   *
   * This can be used to handle deep links, universal links, and other URLs that
   * the app should handle.
   *
   * @see [Handling Deep Links in the Iterable React Native SDK](https://support.iterable.com/hc/en-us/articles/360046134911-Deep-Links-and-Custom-Actions-with-Iterable-s-React-Native-SDK#configuring-your-app-to-support-deep-links)
   *
   * @remarks
   * When you call `Iterable.handleAppLink,` you'll pass a URL—the tracking URL
   * generated by Iterable for the link you included in your message content.
   * `handleAppLink` will fetch the original URL (the one you added to your
   * message) from `Iterable` and hand it to `IterableConfig.urlHandler`, where you
   * can analyze it and decide what to do (for example, you might navigate the
   * user to a particular screen in your app that has content related to the
   * link).
   *
   * @mermaid The flow goes like this:
   * graph TD;
   *  A[Linking event listener] --> B[Iterable.handleAppLink] --> C[IterableConfig.urlHandler];
   *
   *
   * @param link - The tracking URL generated by Iterable for the link you included in your message content.
   *
   * @example
   * Basic usage is as follows:
   * ```typescript
   *  Iterable.handleAppLink('https://www.example.com').then((handled) => {
   *    console.log('Link handled: ' + handled);
   *  });
   * ```
   *
   * For deep linking, your code would look something like this:
   * ```tsx
   *  import { Linking } from 'react-native';
   *
   *  const MyApp = () => {
   *    // To handle deep links clicked when the app is not running,
   *    // implement `Linking.getInitialURL`:
   *    Linking.getInitialURL().then((url) => {
   *      if (url) {
   *        Iterable.handleAppLink(url);
   *      }
   *    });
   *
   *    // To handle deep links clicked when the app is already open
   *    // (even if  it's in the background), implement
   *    // `Linking.addEventListener('url', callback)`
   *    Linking.addEventListener('url', (event) => {
   *      if (event.url) {
   *        Iterable.handleAppLink(event.url);
   *      }
   *    });
   *
   *    // This, in turn, will call your `urlHandler` function on the
   *    // `IterableConfig` object you used to initialize the SDK.
   *    const config = new IterableConfig();
   *    config.urlHandler = (url) => {
   *      const isCoffeeUrl = url.search(/coffee/i) !== -1;
   *      if (isCoffeeUrl) {
   *        // Navigate to the coffee screen
   *      }
   *      return isCoffeeUrl;
   *    };
   *
   *    return ( /* Your app code here * / );
   *  }
   * ```
   */
  /* eslint-enable tsdoc/syntax */
  static handleAppLink(link: string): Promise<boolean> {
    return IterableApi.handleAppLink(link);
  }

  /**
   * Update the current user's subscribed email lists, unsubscribed channel IDs,
   * unsubscribed message type IDs (for opt-out message types), and subscribed message type IDs (for opt-in message types)
   * on the current user's profile.
   *
   * Pass in null for any of `emailListIds`, `unsubscribedChannelIds`, `unsubscribedMessageTypeIds`, or `subscribedMessageTypeIds`
   * to indicate that Iterable should not change the current value on the current user's profile.
   *
   * @param emailListIds - The list of email lists (by ID) to which the user should be subscribed
   * @param unsubscribedChannelIds - The list of message channels (by ID) to which the user should be unsubscribed
   * @param unsubscribedMessageTypeIds - The list of message types (by ID) to which the user should be unsubscribed (for opt-out message types)
   * @param subscribedMessageTypeIds - The list of message types (by ID) to which the user should be subscribed (for opt-in message types)
   * @param campaignId - The campaign ID to associate with events generated by this request, use `-1` if unknown or not applicable
   * @param templateId - The template ID to associate with events generated by this request, use `-1` if unknown or not applicable
   *
   * @example
   * ```typescript
   * const emailListIds = [1234, 5678];
   * const unsubscribedChannelIds = [1234, 5678];
   * const unsubscribedMessageTypeIds = [1234, 5678];
   * const subscribedMessageTypeIds = [1234, 5678];
   * const campaignId = 1234;
   * const templateId = 5678;
   *
   * Iterable.updateSubscriptions(
   *  emailListIds,
   *  unsubscribedChannelIds,
   *  unsubscribedMessageTypeIds,
   *  subscribedMessageTypeIds,
   *  campaignId,
   *  templateId,
   * );
   * ```
   */
  static updateSubscriptions(
    emailListIds: number[] | null,
    unsubscribedChannelIds: number[] | null,
    unsubscribedMessageTypeIds: number[] | null,
    subscribedMessageTypeIds: number[] | null,
    campaignId: number,
    templateId: number
  ) {
    IterableApi.updateSubscriptions({
      emailListIds,
      unsubscribedChannelIds,
      unsubscribedMessageTypeIds,
      subscribedMessageTypeIds,
      campaignId,
      templateId,
    });
  }

  /**
   * Logs out the current user from the Iterable SDK.
   *
   * This is the React Native equivalent of native `logoutUser`. There is no
   * dedicated bridged `logoutUser` method. `logout()` removes JS event
   * listeners and clears identity via `setEmail(null)` and `setUserId(null)`,
   * which triggers the native logout cleanup on both platforms.
   *
   * Native cleanup includes:
   * - resetting the auth manager
   * - resetting the in-app (and embedded) manager
   * - disabling the current push token when
   *   `IterableConfig.autoPushRegistration` is `true`
   *
   * Both identity-clears are required. On iOS, `setEmail(null)` is a no-op
   * when the user is identified only by userId, and `setUserId(null)` is a
   * no-op when the user is identified only by email.
   *
   * iOS has a public `IterableAPI.logoutUser()`; it is not wired through the
   * RN bridge. Android has no public `logoutUser` — private
   * `logoutPreviousUser()` runs as part of identity-clear. The iOS
   * `logoutUser(withOnSuccess:onFailure:)` overload is also not exposed.
   *
   * Calling `logout()` when no user is signed in is safe: listeners are
   * removed and native identity-clear is effectively a no-op.
   *
   * @example
   * ```typescript
   * Iterable.logout();
   * ```
   */
  static logout() {
    Iterable.removeAllEventListeners();
    Iterable.setEmail(null);
    Iterable.setUserId(null);
  }

  /**
   * Removes all event listeners for the Iterable SDK.
   */
  private static removeAllEventListeners() {
    RNEventEmitter.removeAllListeners(IterableEventName.handleUrlCalled);
    RNEventEmitter.removeAllListeners(IterableEventName.handleInAppCalled);
    RNEventEmitter.removeAllListeners(
      IterableEventName.handleCustomActionCalled
    );
    RNEventEmitter.removeAllListeners(IterableEventName.handleAuthCalled);
    RNEventEmitter.removeAllListeners(
      IterableEventName.handleAuthSuccessCalled
    );
    RNEventEmitter.removeAllListeners(
      IterableEventName.handleAuthFailureCalled
    );
    RNEventEmitter.removeAllListeners(
      IterableEventName.handleEmbeddedMessageUpdateCalled
    );
    RNEventEmitter.removeAllListeners(
      IterableEventName.handleEmbeddedMessagingDisabledCalled
    );
    RNEventEmitter.removeAllListeners(
      IterableEventName.handleEmbeddedMessagingSyncSucceededCalled
    );
    RNEventEmitter.removeAllListeners(
      IterableEventName.handleEmbeddedMessagingSyncFailedCalled
    );
    RNEventEmitter.removeAllListeners(
      IterableEventName.handleDecryptionFailureCalled
    );
    RNEventEmitter.removeAllListeners(
      IterableEventName.handleUnknownUserCreatedCalled
    );
  }

  /**
   * Sets up event handlers for various Iterable events.
   *
   * This method performs the following actions:
   * - Removes all existing listeners to avoid duplicate listeners.
   * - Adds listeners for URL handling, custom actions, in-app messages, and authentication.
   *
   * Event Handlers:
   * - `handleUrlCalled`: Invokes the URL handler if configured, with a delay on Android to allow the activity to wake up.
   * - `handleCustomActionCalled`: Invokes the custom action handler if configured.
   * - `handleInAppCalled`: Invokes the in-app handler if configured and sets the in-app show response.
   * - `handleAuthCalled`: Invokes the authentication handler if configured and handles the promise result.
   * - `handleAuthSuccessCalled`: Sets the authentication response callback to success.
   * - `handleAuthFailureCalled`: Sets the authentication response callback to failure.
   *
   * Helper Functions:
   * - `callUrlHandler`: Calls the URL handler and attempts to open the URL if the handler returns false.
   *
   * @internal
   */
  private static setupEventHandlers() {
    // Remove all listeners to avoid duplicate listeners
    Iterable.removeAllEventListeners();

    if (Iterable.savedConfig.urlHandler) {
      RNEventEmitter.addListener(IterableEventName.handleUrlCalled, (dict) => {
        const url = dict.url;
        const context = IterableActionContext.fromDict(dict.context);
        Iterable.wakeApp();

        if (Platform.OS === 'android') {
          // Give the host Activity time to wake from the background before
          // dispatching the URL to the handler. Without this delay the
          // handler can race the activity lifecycle and drop the link on
          // cold start. Tunable via IterableConfig.androidWakeDelayMs.
          const wakeDelayMs = Iterable.savedConfig.androidWakeDelayMs;
          if (wakeDelayMs > 0) {
            setTimeout(() => {
              callUrlHandler(Iterable.savedConfig, url, context);
            }, wakeDelayMs);
          } else {
            callUrlHandler(Iterable.savedConfig, url, context);
          }
        } else {
          callUrlHandler(Iterable.savedConfig, url, context);
        }
      });
    }

    if (Iterable.savedConfig.customActionHandler) {
      RNEventEmitter.addListener(
        IterableEventName.handleCustomActionCalled,
        (dict) => {
          const action = IterableAction.fromDict(dict.action);
          const context = IterableActionContext.fromDict(dict.context);
          Iterable.savedConfig.customActionHandler!(action, context);
        }
      );
    }

    if (Iterable.savedConfig.inAppHandler) {
      RNEventEmitter.addListener(
        IterableEventName.handleInAppCalled,
        (messageDict) => {
          const message = IterableInAppMessage.fromDict(messageDict);
          // MOB-10423: Check if we can use chain operator (?.) here instead
          const result = Iterable.savedConfig.inAppHandler!(message);
          IterableApi.setInAppShowResponse(result);
        }
      );
    }

    if (Iterable.savedConfig.authHandler) {
      // Sentinel for the safety-net timeout path, distinct from the native
      // SUCCESS / FAILURE results.
      const AUTH_RESULT_NO_CALLBACK = 'NO_CALLBACK';
      type AuthLatchResult =
        | IterableAuthResponseResult
        | typeof AUTH_RESULT_NO_CALLBACK;

      // Per-invocation auth latch state. The native success/failure events
      // resolve the latch when they arrive; the safety-net timer resolves it
      // only if no native event arrives within the configured window. The
      // timer is a fallback — the latch resolves immediately when the native
      // event fires.
      //
      // `pendingResult` buffers a native result that arrives before the
      // latch is created (e.g. the authHandler promise hasn't settled yet).
      // It is consumed when the latch is created, so out-of-order events
      // are not lost.
      //
      // State is scoped per `handleAuthCalled` invocation so overlapping
      // invocations cannot wipe each other's resolver or buffered result
      // (the bug with the original shared `authLatchResolver` /
      // `pendingAuthResult` declarations). The bridge events carry no
      // correlation id, so native success/failure events are routed to the
      // oldest still-pending invocation in FIFO order — matching the
      // original single-flight assumption that native processes auth
      // requests in the order the SDK issues them.
      type AuthInvocation = {
        resolver:
          | ((result: IterableAuthResponseResult) => void)
          | null;
        pendingResult: IterableAuthResponseResult | null;
      };
      const pendingAuthInvocations: AuthInvocation[] = [];

      RNEventEmitter.addListener(IterableEventName.handleAuthCalled, () => {
        // Start a fresh per-invocation state object so a stale buffered
        // result or resolver from a previous invocation cannot bleed into
        // this one.
        const invocation: AuthInvocation = {
          resolver: null,
          pendingResult: null,
        };
        pendingAuthInvocations.push(invocation);

        // Drop this invocation from the FIFO queue. The bridge events carry
        // no correlation id, so a late native event for this invocation may
        // route to the new queue head — a pre-existing bridge limitation that
        // is strictly better than leaving a zombie at head (which would
        // deterministically block the next real callback).
        const removeInvocation = () => {
          const index = pendingAuthInvocations.indexOf(invocation);
          if (index !== -1) {
            pendingAuthInvocations.splice(index, 1);
          }
        };

        // MOB-10423: Check if we can use chain operator (?.) here instead
        // Asks frontend of the client/app to pass authToken
        let authHandlerPromise: ReturnType<
          NonNullable<typeof Iterable.savedConfig.authHandler>
        >;
        try {
          authHandlerPromise = Iterable.savedConfig.authHandler!();
        } catch (e) {
          IterableLogger?.log(e);
          Iterable.authManager.passAlongAuthToken(null);
          removeInvocation();
          return;
        }
        authHandlerPromise
          .then((promiseResult) => {
            // Promise result can be either just String OR of type AuthResponse.
            // If type AuthResponse, authToken will be parsed looking for
            // `authToken` within promised object. A latch is created and raced
            // against a safety-net timeout: the native success/failure events
            // resolve the latch immediately, while the timer only fires if no
            // native event arrives within the configured window.
            // Else it will be looked for as a String.
            if (isIterableAuthResponse(promiseResult)) {
              Iterable.authManager.passAlongAuthToken(promiseResult.authToken);

              // If this invocation was already removed (e.g. a buffered
              // native result already resolved it via another path), do not
              // wire a latch for it.
              if (!pendingAuthInvocations.includes(invocation)) {
                return;
              }

              const nativeLatch = new Promise<IterableAuthResponseResult>(
                (resolve) => {
                  if (invocation.pendingResult !== null) {
                    // A native event arrived before the latch was created;
                    // resolve immediately with the buffered result.
                    resolve(invocation.pendingResult);
                    invocation.pendingResult = null;
                  } else {
                    invocation.resolver = resolve;
                  }
                }
              );

              const timeoutMs = Iterable.savedConfig.authCallbackTimeoutMs;
              const timeoutLatch = new Promise<AuthLatchResult>((resolve) => {
                setTimeout(
                  () => resolve(AUTH_RESULT_NO_CALLBACK),
                  timeoutMs
                );
              });

              Promise.race<AuthLatchResult>([nativeLatch, timeoutLatch]).then(
                (result) => {
                  // Clear this invocation's resolver so a late native event
                  // after the timeout is a no-op. Only touch this
                  // invocation's state — other invocations own their own.
                  invocation.resolver = null;
                  invocation.pendingResult = null;
                  // Defensive cleanup: if the native event did not remove
                  // this invocation from the queue (e.g. the safety-net
                  // timer won the race), remove it now so future native
                  // events route to the next pending invocation.
                  const index = pendingAuthInvocations.indexOf(invocation);
                  if (index !== -1) {
                    pendingAuthInvocations.splice(index, 1);
                  }
                  if (result === IterableAuthResponseResult.SUCCESS) {
                    promiseResult.successCallback?.();
                  } else if (result === IterableAuthResponseResult.FAILURE) {
                    // We are currently only reporting JWT related errors. In
                    // the future, we should handle other types of errors as
                    // well.
                    promiseResult.failureCallback?.();
                  } else {
                    IterableLogger?.log('No callback received from native layer');
                  }
                }
              );
            } else if (typeof promiseResult === 'string') {
              // If promise only returns string
              Iterable.authManager.passAlongAuthToken(promiseResult);
              removeInvocation();
            } else if (promiseResult === null || promiseResult === undefined) {
              // Even though this will cause authentication to fail, we want to
              // allow for this for JWT handling.
              Iterable.authManager.passAlongAuthToken(promiseResult);
              removeInvocation();
            } else {
              IterableLogger?.log(
                'Unexpected promise returned. Auth token expects promise of String, null, undefined, or AuthResponse type.'
              );
              Iterable.authManager.passAlongAuthToken(null);
              removeInvocation();
            }
          })
          .catch((e) => {
            IterableLogger?.log(e);
            Iterable.authManager.passAlongAuthToken(null);
            removeInvocation();
          });
      });

      RNEventEmitter.addListener(
        IterableEventName.handleAuthSuccessCalled,
        () => {
          // Route to the oldest still-pending invocation (FIFO). The bridge
          // events carry no correlation id; this matches the assumption
          // that native processes auth requests in issuance order.
          const invocation = pendingAuthInvocations[0];
          if (!invocation) {
            return;
          }
          // Resolve the pending auth latch immediately; the timer becomes a
          // no-op for this invocation.
          if (invocation.resolver) {
            const resolve = invocation.resolver;
            invocation.resolver = null;
            invocation.pendingResult = null;
            // Remove synchronously so the next native event routes to the
            // following pending invocation, not back to this one.
            pendingAuthInvocations.shift();
            resolve(IterableAuthResponseResult.SUCCESS);
          } else {
            // Latch not created yet — buffer the result for the latch.
            invocation.pendingResult = IterableAuthResponseResult.SUCCESS;
          }
        }
      );
      RNEventEmitter.addListener(
        IterableEventName.handleAuthFailureCalled,
        (authFailureResponse: IterableAuthFailure) => {
          const invocation = pendingAuthInvocations[0];
          if (invocation) {
            // Resolve the pending auth latch immediately; the timer becomes a
            // no-op for this invocation.
            if (invocation.resolver) {
              const resolve = invocation.resolver;
              invocation.resolver = null;
              invocation.pendingResult = null;
              pendingAuthInvocations.shift();
              resolve(IterableAuthResponseResult.FAILURE);
            } else {
              // Latch not created yet — buffer the result for the latch.
              invocation.pendingResult = IterableAuthResponseResult.FAILURE;
            }
          }

          // Call the actual JWT error with `authFailure` object.
          Iterable.savedConfig?.onJwtError?.(authFailureResponse);
        }
      );
    }

    if (Iterable.savedConfig.unknownUserHandler) {
      RNEventEmitter.addListener(
        IterableEventName.handleUnknownUserCreatedCalled,
        (dict: { userId?: string }) => {
          const userId = dict?.userId;
          if (userId === undefined || userId === null) {
            return;
          }
          try {
            Iterable.savedConfig.unknownUserHandler!(userId);
          } catch {
            IterableLogger?.log(
              'IterableConfig.unknownUserHandler threw an error'
            );
          }
        }
      );
    }

    if (Iterable.savedConfig.enableEmbeddedMessaging) {
      if (Iterable.savedConfig.onEmbeddedMessageUpdate) {
        RNEventEmitter.addListener(
          IterableEventName.handleEmbeddedMessageUpdateCalled,
          () => {
            Iterable.savedConfig.onEmbeddedMessageUpdate?.();
          }
        );
      }

      if (Iterable.savedConfig.onEmbeddedMessagingDisabled) {
        RNEventEmitter.addListener(
          IterableEventName.handleEmbeddedMessagingDisabledCalled,
          () => {
            Iterable.savedConfig.onEmbeddedMessagingDisabled?.();
          }
        );
      }

      if (Iterable.savedConfig.onEmbeddedMessagingSyncSucceeded) {
        RNEventEmitter.addListener(
          IterableEventName.handleEmbeddedMessagingSyncSucceededCalled,
          () => {
            Iterable.savedConfig.onEmbeddedMessagingSyncSucceeded?.();
          }
        );
      }

      if (Iterable.savedConfig.onEmbeddedMessagingSyncFailed) {
        RNEventEmitter.addListener(
          IterableEventName.handleEmbeddedMessagingSyncFailedCalled,
          (reason: string | null | undefined) => {
            Iterable.savedConfig.onEmbeddedMessagingSyncFailed?.(
              reason ?? null
            );
          }
        );
      }
    }

    if (Iterable.savedConfig.decryptionFailureHandler) {
      RNEventEmitter.addListener(
        IterableEventName.handleDecryptionFailureCalled,
        (payload: IterableDecryptionFailure) => {
          const rawMessage = payload?.message?.trim();
          const message =
            rawMessage && rawMessage.length > 0
              ? rawMessage
              : 'Decryption failed';
          Iterable.savedConfig.decryptionFailureHandler?.({ message });
        }
      );
    }
  }

  /**
   * Retrieves the version number from the package.json file.
   *
   * @returns The version number as specified in the package.json file.
   *
   * @internal
   */
  public static getVersionFromPackageJson(): string {
    return buildInfo.version as string;
  }
}
