// Change only Folio's own simple fullscreen. Keep a macOS Space the user opened.
exports.change = (win, mode) => {
  if (!["enter", "leave", "toggle"].includes(mode))
    throw Error("Unbekannter Vollbildbefehl.");
  if (win.isFullScreen() && !win.isSimpleFullScreen()) return false;
  const active =
    mode === "toggle" ? !win.isSimpleFullScreen() : mode === "enter";
  if (active !== win.isSimpleFullScreen()) win.setSimpleFullScreen(active);
  return win.isSimpleFullScreen();
};
