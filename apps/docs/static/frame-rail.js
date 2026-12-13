// The shared frame's fold / full screen state (cookie ooa_rail: open, folded or hidden; the same on every
// oneofficeautomation.com site), put on <html data-rail> before the page is drawn, so the rail does not jump.
// src/frame-docs.css holds the frame's rules for it; src/theme/Navbar changes it when the person clicks.
// The menu's width (cookie ooa_rail_w, dragged on the line between the menu and the page) is set here too, inside
// the frame's limits (RAIL_WIDTH in packages/portal-frame/frame.mjs).
(function () {
  var m = /(?:^|;\s*)ooa_rail=(open|folded|hidden)/.exec(document.cookie);
  document.documentElement.setAttribute('data-rail', m ? m[1] : 'open');
  var w = /(?:^|;\s*)ooa_rail_w=(\d{2,4})(?:;|$)/.exec(document.cookie);
  if (w) document.documentElement.style.setProperty('--of-rail-w', Math.max(180, Math.min(400, Number(w[1]))) + 'px');
}());
