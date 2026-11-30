// SDK Integration for Cyber Drive 2099 (Yandex Games / Web Rewarded Ad SDK)

declare global {
  interface Window {
    YaGames?: {
      init: () => Promise<{
        adv: {
          showFullscreenAdv: ( opts: {
            callbacks?: {
              onOpen?: () => void;
              onClose?: (wasShown: boolean) => void;
              onError?: (err: unknown) => void;
            };
          }) => void;
          showRewardedVideo: (opts: {
            callbacks?: {
              onOpen?: () => void;
              onRewarded?: () => void;
              onClose?: () => void;
              onError?: (err: unknown) => void;
            };
          }) => void;
        };
        features?: {
          LoadingAPI?: {
            ready: () => void;
          };
        };
      }>;
    };
  }
}

class GameSDK {
  private ysdk: Awaited<ReturnType<NonNullable<Window['YaGames']>['init']>> | null = null;
  private initialized = false;
  private fallbackAdHandler: ((onRewarded: () => void, onClose: () => void) => void) | null = null;

  async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    if (typeof window !== 'undefined' && window.YaGames) {
      try {
        this.ysdk = await window.YaGames.init();
        this.ysdk.features?.LoadingAPI?.ready();
      } catch {
        this.ysdk = null;
      }
    }
  }

  setFallbackAdModalHandler(handler: (onRewarded: () => void, onClose: () => void) => void) {
    this.fallbackAdHandler = handler;
  }

  showRewardedAd(callbacks: {
    onOpen?: () => void;
    onRewarded: () => void;
    onClose?: () => void;
  }) {
    if (this.ysdk && this.ysdk.adv) {
      let rewarded = false;
      this.ysdk.adv.showRewardedVideo({
        callbacks: {
          onOpen: () => callbacks.onOpen?.(),
          onRewarded: () => {
            rewarded = true;
            callbacks.onRewarded();
          },
          onClose: () => {
            callbacks.onClose?.();
          },
          onError: () => {
            if (!rewarded && this.fallbackAdHandler) {
              callbacks.onOpen?.();
              this.fallbackAdHandler(callbacks.onRewarded, () => callbacks.onClose?.());
            } else {
              callbacks.onClose?.();
            }
          },
        },
      });
      return;
    }

    if (this.fallbackAdHandler) {
      callbacks.onOpen?.();
      this.fallbackAdHandler(callbacks.onRewarded, () => callbacks.onClose?.());
    } else {
      callbacks.onOpen?.();
      callbacks.onRewarded();
      callbacks.onClose?.();
    }
  }
}

export const sdk = new GameSDK();
