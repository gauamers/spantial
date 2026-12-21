export function observeModalPageLock(root = document) {
  const body = root.body;
  const documentElement = root.documentElement;
  let snapshot = null;

  function sync() {
    const hasModal = Boolean(root.querySelector(".modal-backdrop, .sp-modal-backdrop"));

    if (hasModal && !snapshot) {
      const scrollY = root.defaultView?.scrollY || root.defaultView?.pageYOffset || 0;
      snapshot = {
        scrollY,
        body: {
          position: body.style.position,
          top: body.style.top,
          left: body.style.left,
          right: body.style.right,
          width: body.style.width,
          overflow: body.style.overflow,
          overscrollBehavior: body.style.overscrollBehavior
        },
        documentElement: {
          overflow: documentElement.style.overflow,
          overscrollBehavior: documentElement.style.overscrollBehavior
        }
      };

      documentElement.style.overflow = "hidden";
      documentElement.style.overscrollBehavior = "none";
      body.style.position = "fixed";
      body.style.top = "-" + scrollY + "px";
      body.style.left = "0";
      body.style.right = "0";
      body.style.width = "100%";
      body.style.overflow = "hidden";
      body.style.overscrollBehavior = "none";
      return;
    }

    if (!hasModal && snapshot) {
      const saved = snapshot;
      snapshot = null;
      Object.assign(body.style, saved.body);
      Object.assign(documentElement.style, saved.documentElement);
      root.defaultView?.scrollTo(0, saved.scrollY);
    }
  }

  const observer = new MutationObserver(sync);
  observer.observe(body, { childList: true, subtree: true });
  sync();
  return () => {
    observer.disconnect();
    if (snapshot) {
      const saved = snapshot;
      snapshot = null;
      Object.assign(body.style, saved.body);
      Object.assign(documentElement.style, saved.documentElement);
      root.defaultView?.scrollTo(0, saved.scrollY);
    }
  };
}
