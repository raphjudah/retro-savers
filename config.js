// Site settings. Edit these, nothing else needs to change.
window.RS_CONFIG = {
  // Where the release files live. With GitHub Releases this is
  // "https://github.com/<user>/<repo>/releases/latest/download/".
  // Leave empty until the first release is up: download buttons then say
  // the files are coming soon.
  downloadBase: "https://github.com/raphjudah/retro-savers/releases/latest/download/",

  // The all-in-one disk image made by `make release`.
  allInOne: "Retro-Savers.dmg",

  // true while builds are self-signed. Shows the "Open Anyway" help.
  // Set to false once the builds are signed and notarized by Apple.
  unsigned: false,

  // Donation page (Ko-fi, GitHub Sponsors, Buy Me a Coffee...). Empty shows
  // the Tip Jar with a "coming soon" note.
  donateUrl: "",

  // GoatCounter site code (the "code" in code.goatcounter.com). Empty turns
  // visit and download counting off.
  goatcounter: "",

  // Optional link to the source code, shown in About and the Read Me.
  sourceUrl: "",
};
