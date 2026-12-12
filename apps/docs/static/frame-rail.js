// The shared frame's fold / full screen state (cookie ooa_rail: open, folded or hidden; the same on every
// oneofficeautomation.com site), put on <html data-rail> before the page is drawn, so the rail does not jump.
// src/frame-docs.css holds the frame's rules for it; src/theme/Navbar changes it when the person clicks.
(function () {
  var m = /(?:^|;\s*)ooa_rail=(open|folded|hidden)/.exec(document.cookie);
  document.documentElement.setAttribute('data-rail', m ? m[1] : 'open');
}());
