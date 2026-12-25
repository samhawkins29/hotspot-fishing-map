// The Back button or swipe on Android closes the open card, not the app (CloseWatcher: Chrome and Samsung Internet on Android).
// One watcher waits while anything is open. Nothing goes in the browser history, so shared links and the address stay as they are.
// A browser without CloseWatcher keeps its own Back. The Back arrow of a browser on a computer is not a close request, so it still leaves.
//
// const back = initBack({ close });   close() closes the top card
//   back.set(anyOpen)                 call when cards open or close
export function initBack({ close }) {
  if (!('CloseWatcher' in window)) return { set() {} };
  let w = null;
  function set(anyOpen) {
    if (anyOpen && !w) {
      w = new CloseWatcher();
      w.onclose = () => { w = null; close(); }; // used up; js/a11y.js asks for a new one if another card is still open
    } else if (!anyOpen && w) {
      const old = w;
      w = null;
      old.destroy();
    }
  }
  return { set };
}
