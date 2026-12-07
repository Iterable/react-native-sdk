import { act, render, waitFor } from '@testing-library/react-native';
import { Animated } from 'react-native';

import { SplashOverlay } from './SplashOverlay';
import {
  getSplashLogoLayout,
  SPLASH_FADE_IN_MS,
  SPLASH_FADE_OUT_MS,
  SPLASH_FADE_OUT_START_MS,
  SPLASH_TOTAL_MS,
} from './splashTiming';
import { __resetSplashSessionForTests } from './splashSession';
import { SplashGate } from './SplashGate';
import { Text } from 'react-native';

describe('splash timing layout', () => {
  it('should size the logo to 60% width with equal margins on a 375pt screen', () => {
    const { width, height, horizontalMargin } = getSplashLogoLayout(375);

    expect(width).toBe(225);
    expect(horizontalMargin).toBe(75);
    expect(height).toBeCloseTo(225 * (25.1852 / 170), 5);
  });

  it('should size the logo to 60% width on a 360dp screen', () => {
    const { width, horizontalMargin } = getSplashLogoLayout(360);

    expect(width).toBe(216);
    expect(horizontalMargin).toBe(72);
  });
});

describe('SplashOverlay', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('should keep the logo fully visible at 2000 ms after fade in starts', () => {
    const onDismiss = jest.fn();
    const { getByLabelText } = render(
      <SplashOverlay firstScreenReady onDismiss={onDismiss} />
    );

    act(() => {
      jest.advanceTimersByTime(2000);
    });

    expect(getByLabelText('Iterable')).toBeTruthy();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('should dismiss after 3000 ms when the first screen is already ready', async () => {
    const onDismiss = jest.fn();

    render(<SplashOverlay firstScreenReady onDismiss={onDismiss} />);

    act(() => {
      jest.advanceTimersByTime(SPLASH_TOTAL_MS);
    });

    await waitFor(() => {
      expect(onDismiss).toHaveBeenCalledTimes(1);
    });
  });

  it('should keep a white overlay until the first screen is ready after the fade out', async () => {
    const onDismiss = jest.fn();
    let ready = false;
    const { rerender, queryByLabelText } = render(
      <SplashOverlay firstScreenReady={ready} onDismiss={onDismiss} />
    );

    act(() => {
      jest.advanceTimersByTime(SPLASH_TOTAL_MS);
    });
    await waitFor(() => {
      expect(queryByLabelText('Iterable')).toBeNull();
    });
    expect(onDismiss).not.toHaveBeenCalled();

    ready = true;
    rerender(<SplashOverlay firstScreenReady={ready} onDismiss={onDismiss} />);

    await waitFor(() => {
      expect(onDismiss).toHaveBeenCalledTimes(1);
    });
  });

  it('should start fade out at 2500 ms and finish by 3000 ms', () => {
    const timingSpy = jest.spyOn(Animated, 'timing');
    const delaySpy = jest.spyOn(Animated, 'delay');
    const onDismiss = jest.fn();
    const { queryByLabelText } = render(
      <SplashOverlay firstScreenReady onDismiss={onDismiss} />
    );

    expect(delaySpy).toHaveBeenCalledWith(
      SPLASH_FADE_OUT_START_MS - SPLASH_FADE_IN_MS
    );
    const durations = timingSpy.mock.calls.map((call) => call[1]?.duration);
    expect(durations).toContain(SPLASH_FADE_IN_MS);
    expect(durations).toContain(SPLASH_FADE_OUT_MS);

    act(() => {
      jest.advanceTimersByTime(SPLASH_TOTAL_MS);
    });
    expect(queryByLabelText('Iterable')).toBeNull();

    timingSpy.mockRestore();
    delaySpy.mockRestore();
  });

  it('should expose the logo as an image named Iterable', () => {
    const { getByLabelText } = render(
      <SplashOverlay firstScreenReady={false} onDismiss={jest.fn()} />
    );

    expect(getByLabelText('Iterable')).toBeTruthy();
  });
});

describe('SplashGate', () => {
  beforeEach(() => {
    __resetSplashSessionForTests();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('should show the splash only once per process', () => {
    const { queryByLabelText, unmount } = render(
      <SplashGate firstScreenReady={false}>
        <Text>App</Text>
      </SplashGate>
    );

    expect(queryByLabelText('Iterable')).toBeTruthy();
    unmount();

    const second = render(
      <SplashGate firstScreenReady={false}>
        <Text>App</Text>
      </SplashGate>
    );

    expect(second.queryByLabelText('Iterable')).toBeNull();
    second.unmount();
  });
});
