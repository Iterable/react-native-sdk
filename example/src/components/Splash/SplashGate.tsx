import {
  useCallback,
  useEffect,
  useState,
  type PropsWithChildren,
} from 'react';
import { StyleSheet, View } from 'react-native';

import { SplashOverlay } from './SplashOverlay';
import {
  markSplashShownThisProcess,
  shouldShowSplashOnColdStart,
} from './splashSession';
import { SPLASH_BACKGROUND } from './splashTiming';

type SplashGateProps = PropsWithChildren<{
  firstScreenReady: boolean;
}>;

export const SplashGate = ({ children, firstScreenReady }: SplashGateProps) => {
  const [showSplash, setShowSplash] = useState(shouldShowSplashOnColdStart);

  useEffect(() => {
    if (showSplash) {
      markSplashShownThisProcess();
    }
  }, [showSplash]);

  const handleDismiss = useCallback(() => {
    setShowSplash(false);
  }, []);

  return (
    <View style={styles.root}>
      {children}
      {showSplash ? (
        <SplashOverlay
          firstScreenReady={firstScreenReady}
          onDismiss={handleDismiss}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    backgroundColor: SPLASH_BACKGROUND,
    flex: 1,
  },
});
