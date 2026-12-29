// Runs before the page is drawn, so an unlocked visitor never sees the lock screen.
{
  let unlockedWith = null;
  try { unlockedWith = localStorage.getItem("unlocked"); } catch { /* Private browsing. */ }
  // Shown once on request. Reloading brings the site back.
  let isEncore = false;
  try { isEncore = sessionStorage.getItem("encore") === "1"; sessionStorage.removeItem("encore"); } catch { /* Private browsing. */ }
  document.documentElement.classList.toggle("locked", unlockedWith !== window.passcode.hash || isEncore || location.hash === "#new-code");
}
