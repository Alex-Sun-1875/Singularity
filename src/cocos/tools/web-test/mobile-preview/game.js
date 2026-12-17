(() => {
  const frame = window.frameElement;
  const active = frame?.id === 'sf-web-phone-frame';
  if (active && !/mobile|android|iphone|ipad/i.test(navigator.userAgent)) {
    // Cocos 3.8 reads this at module load. Its Web input adapter already maps mouse input to touch.
    Object.defineProperty(navigator, 'userAgent', { configurable: true, value: `${navigator.userAgent} Mobile` });
  }

  window.__SINGULARITY_WEB_PHONE_PREVIEW__ = Object.freeze({
    active,
    toggle() {
      const game = new URL(location.href);
      if (active) {
        frame.ownerDocument.defaultView.location.assign(game.href);
      } else {
        const mobile = new URL('./mobile-preview/', game);
        mobile.search = game.search;
        mobile.hash = game.hash;
        location.assign(mobile.href);
      }
    },
  });
})();
