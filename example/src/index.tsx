import { NavigationContainer } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import App from './components/App';
import { SplashGate } from './components/Splash';
import { IterableAppProvider } from './hooks';

export default function Main() {
  const [firstScreenReady, setFirstScreenReady] = useState(false);
  const handleFirstScreenReady = useCallback(() => {
    setFirstScreenReady(true);
  }, []);

  return (
    <SafeAreaProvider>
      <SplashGate firstScreenReady={firstScreenReady}>
        <NavigationContainer>
          <IterableAppProvider>
            <App onFirstScreenReady={handleFirstScreenReady} />
          </IterableAppProvider>
        </NavigationContainer>
      </SplashGate>
    </SafeAreaProvider>
  );
}
