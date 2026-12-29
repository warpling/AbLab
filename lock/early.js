// Runs before the page is drawn, so an unlocked visitor never sees the lock screen.
{
  let unlockedWith = null;
  try { unlockedWith = localStorage.getItem("unlocked"); } catch { /* Private browsing. */ }
  document.documentElement.classList.toggle("locked", unlockedWith !== window.passcode.hash || location.hash === "#new-code");
}
