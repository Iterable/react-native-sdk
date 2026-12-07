import { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, StyleSheet, View } from 'react-native';

import {
  getSplashLogoLayout,
  SPLASH_BACKGROUND,
  SPLASH_FADE_IN_MS,
  SPLASH_FADE_OUT_MS,
  SPLASH_FADE_OUT_START_MS,
} from './splashTiming';

type SplashOverlayProps = {
  firstScreenReady: boolean;
  onDismiss: () => void;
};

export const SplashOverlay = ({
  firstScreenReady,
  onDismiss,
}: SplashOverlayProps) => {
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const [logoVisible, setLogoVisible] = useState(true);
  const [animationFinished, setAnimationFinished] = useState(false);
  const { width: logoWidth, height: logoHeight } = getSplashLogoLayout(
    Dimensions.get('window').width
  );

  useEffect(() => {
    const animation = Animated.sequence([
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: SPLASH_FADE_IN_MS,
        useNativeDriver: true,
      }),
      Animated.delay(SPLASH_FADE_OUT_START_MS - SPLASH_FADE_IN_MS),
      Animated.timing(logoOpacity, {
        toValue: 0,
        duration: SPLASH_FADE_OUT_MS,
        useNativeDriver: true,
      }),
    ]);

    animation.start(({ finished }) => {
      if (finished) {
        setLogoVisible(false);
        setAnimationFinished(true);
      }
    });

    return () => {
      animation.stop();
    };
  }, [logoOpacity]);

  useEffect(() => {
    if (animationFinished && firstScreenReady) {
      onDismiss();
    }
  }, [animationFinished, firstScreenReady, onDismiss]);

  return (
    <View style={styles.container} pointerEvents="auto">
      {logoVisible ? (
        <Animated.Image
          // RN bundles PNG assets via require()
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          source={require('../../assets/iterable-logo-dark.png')}
          style={{
            width: logoWidth,
            height: logoHeight,
            opacity: logoOpacity,
          }}
          resizeMode="contain"
          accessible
          accessibilityRole="image"
          accessibilityLabel="Iterable"
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    backgroundColor: SPLASH_BACKGROUND,
    justifyContent: 'center',
  },
});
