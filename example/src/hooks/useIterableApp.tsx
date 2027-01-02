import type { StackNavigationProp } from '@react-navigation/stack';
import {
  createContext,
  useCallback,
  useContext,
  useState,
  type FunctionComponent,
} from 'react';
import { Alert, Platform } from 'react-native';

import {
  Iterable,
  IterableAction,
  IterableConfig,
  IterableInAppShowResponse,
  IterableLogLevel,
  IterableRetryBackoff,
  IterableAuthFailureReason,
} from '@iterable/react-native-sdk';

import { Route } from '../constants/routes';
import type { RootStackParamList } from '../types/navigation';
import NativeJwtTokenModule from '../NativeJwtTokenModule';

type Navigation = StackNavigationProp<RootStackParamList>;

interface IterableAppProps {
  /** The API key for your Iterable instance */
  apiKey?: string;
  /** The configuration of the RN SDK */
  config: IterableConfig | null;
  /**
   * Call to initialize the Iterable SDK
   * @param navigation - The navigation prop from the screen
   * @returns Promise<boolean> Whether the initialization was successful
   */
  initialize: (navigation: Navigation) => void;
  /** Whether the SDK has been initialized */
  isInitialized?: boolean;
  /** Is the tab in focus the `Inbox` tab? */
  isInboxTab: boolean;
  /** Whether the user is logged in */
  isLoggedIn?: boolean;
  /**
   * Call to log in the user
   * @returns Promise<boolean> Whether the login was successful
   */
  login: () => void;
  /** Whether the login is in progress */
  loginInProgress?: boolean;
  /** Logs the user out */
  logout: () => void;
  /** Should the iterable inbox return to the list of messages? */
  returnToInboxTrigger: boolean;
  /** Sets the API key for the user */
  setApiKey: (value: string) => void;
  /** Sets whether the tab in focus is the `Inbox` tab */
  setIsInboxTab: (value: boolean) => void;
  /** Sets whether the login is in progress */
  setLoginInProgress: (value: boolean) => void;
  /** Sets whether the iterable inbox should return to the list of messages */
  setReturnToInboxTrigger: (value: boolean) => void;
  /** Sets the user ID for the user */
  setUserId: (value: string) => void;
  /** The user ID for the user */
  userId?: string | null;
}

const IterableAppContext = createContext<IterableAppProps>({
  apiKey: undefined,
  config: null,
  initialize: () => undefined,
  isInboxTab: false,
  isInitialized: false,
  isLoggedIn: false,
  login: () => undefined,
  loginInProgress: false,
  logout: () => undefined,
  returnToInboxTrigger: false,
  setApiKey: () => undefined,
  setIsInboxTab: () => undefined,
  setLoginInProgress: () => undefined,
  setReturnToInboxTrigger: () => undefined,
  setUserId: () => undefined,
  userId: null,
});

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getIsEmail = (id: string) => EMAIL_REGEX.test(id);

let lastTimeStamp = 0;

export const IterableAppProvider: FunctionComponent<
  React.PropsWithChildren<unknown>
> = ({ children }) => {
  const [returnToInboxTrigger, setReturnToInboxTrigger] =
    useState<boolean>(false);
  const [isInboxTab, setIsInboxTab] = useState<boolean>(false);
  const [itblConfig, setItblConfig] = useState<IterableConfig | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [isInitialized, setIsInitialized] = useState<boolean>(false);
  const [apiKey, setApiKey] = useState<string | undefined>(
    process.env.ITBL_API_KEY
  );
  const [userId, setUserId] = useState<string | null>(
    process.env.ITBL_ID ?? null
  );
  const [loginInProgress, setLoginInProgress] = useState<boolean>(false);

  const getUserId = useCallback(() => userId ?? process.env.ITBL_ID, [userId]);

  const getJwtToken = useCallback(async () => {
    const id = userId ?? process.env.ITBL_ID;
    const idType = getIsEmail(id as string) ? 'email' : 'userId';
    const secret = process.env.ITBL_JWT_SECRET ?? '';
    const duration = 1000 * 60 * 60 * 24; // 1 day in milliseconds
    const jwtToken = await NativeJwtTokenModule.generateJwtToken(
      secret,
      duration,
      idType === 'email' ? (id as string) : null, // Email (can be null if userId is provided)
      idType === 'userId' ? (id as string) : null // UserId (can be null if email is provided)
    );

    return jwtToken;
  }, [userId]);

  const login = useCallback(async () => {
    const id = userId ?? process.env.ITBL_ID;

    if (!id) return Promise.reject('No User ID or Email set');

    setLoginInProgress(true);

    const fn = getIsEmail(id) ? Iterable.setEmail : Iterable.setUserId;

    let token;

    if (process.env.ITBL_IS_JWT_ENABLED === 'true' && process.env.ITBL_JWT_SECRET) {
      token = await getJwtToken();
    }

    fn(id, token);
    setIsLoggedIn(true);
    setLoginInProgress(false);

    return Promise.resolve(true);
  }, [getJwtToken, userId]);

  const initialize = useCallback(
    (navigation: Navigation) => {
      // Iterable wires handlers at Iterable.initialize — set them on this config
      // before that call. urlHandler closes over `navigation` here; to change
      // handlers or refresh closures, call this initialize() again (do not
      // assign handlers on the config after init and expect native to pick them up).
      logout();

      const config = new IterableConfig();

      config.inAppDisplayInterval = 1.0; // Min gap between in-apps. No need to set this in production.

      config.retryPolicy = {
        maxRetry: 5,
        retryInterval: 5,
        retryBackoff: IterableRetryBackoff.linear,
      };

      config.onJwtError = (authFailure) => {
        console.log('onJwtError', authFailure);

        const failureReason =
          typeof authFailure.failureReason === 'string'
            ? authFailure.failureReason
            : IterableAuthFailureReason[authFailure.failureReason];

        Alert.alert(
          `Error fetching JWT: ${failureReason}`,
          `Token: ${authFailure.failedAuthToken}`
        );
      };

      config.urlHandler = (url: string) => {
        const routeNames = [Route.Commerce, Route.Inbox, Route.User];
        for (const route of routeNames) {
          if (url.includes(route.toLowerCase())) {
            // [MOB-10418](https://iterable.atlassian.net/browse/MOB-10418): Figure out typing for this
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore
            navigation.navigate(route);
            return true;
          }
        }
        return false;
      };

      config.customActionHandler = (action: IterableAction) => {
        Alert.alert('Custom Action Handler', 'actionType: ' + action.type);
        return true;
      };

      config.allowedProtocols = ['app', 'iterable'];

      config.logLevel = IterableLogLevel.debug;

      config.enableEmbeddedMessaging = true;

      config.onEmbeddedMessageUpdate = () => {
        console.log('onEmbeddedMessageUpdate');
      };

      config.onEmbeddedMessagingDisabled = () => {
        console.log('onEmbeddedMessagingDisabled');
      };

      config.inAppHandler = () => IterableInAppShowResponse.show;

      if (
        process.env.ITBL_IS_JWT_ENABLED === 'true' &&
        process.env.ITBL_JWT_SECRET
      ) {
        config.authHandler = async () => {
          console.group('authHandler');
          const now = Date.now();
          if (lastTimeStamp !== 0) {
            console.log('Time since last call:', now - lastTimeStamp);
          }
          lastTimeStamp = now;
          console.groupEnd();

          // return 'InvalidToken'; // Uncomment this to test the failure callback
          const token = await getJwtToken();
          return token;
        };
      }

      setItblConfig(config);

      const key = apiKey ?? process.env.ITBL_API_KEY;

      if (!key) {
        console.error('No API key found.');
        return Promise.resolve(false);
      }

      // Initialize app
      return Iterable.initialize(key, config)
        .then((isSuccessful) => {
          setIsInitialized(isSuccessful);

          if (isSuccessful && getUserId()) {
            return login();
          }

          if (!isSuccessful) {
            return Promise.reject('`Iterable.initialize` failed');
          }

          return isSuccessful;
        })
        .catch((err) => {
          console.error(
            '`Iterable.initialize` failed with the following error',
            err
          );

          if (Platform.OS === 'ios' && getUserId()) {
            setIsInitialized(true);
            return login();
          }

          setIsInitialized(false);
          setLoginInProgress(false);
          return Promise.reject(err);
        });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [getUserId, apiKey, login, getJwtToken, userId]
  );

  const logout = useCallback(() => {
    Iterable.setEmail(null);
    Iterable.setUserId(null);
    Iterable.logout();
    lastTimeStamp = 0;
    setIsLoggedIn(false);
  }, []);

  return (
    <IterableAppContext.Provider
      value={{
        apiKey,
        config: itblConfig,
        initialize,
        isInboxTab,
        isInitialized,
        isLoggedIn,
        login,
        loginInProgress,
        logout,
        returnToInboxTrigger,
        setApiKey,
        setIsInboxTab,
        setLoginInProgress,
        setReturnToInboxTrigger,
        setUserId,
        userId,
      }}
    >
      {children}
    </IterableAppContext.Provider>
  );
};

export const useIterableApp = () => useContext(IterableAppContext);

export default useIterableApp;
