let splashShownThisProcess = false;

export const shouldShowSplashOnColdStart = (): boolean =>
  !splashShownThisProcess;

export const markSplashShownThisProcess = (): void => {
  splashShownThisProcess = true;
};

/** @internal Test-only reset */
export const __resetSplashSessionForTests = (): void => {
  splashShownThisProcess = false;
};
