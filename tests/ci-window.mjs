// Some hosted Macs expose 1024 px. Run the existing wide-editor tests at
// their intended viewport. Compact layouts have separate interaction tests.
import { _electron } from "playwright-core";
if (process.env.GITHUB_ACTIONS !== "true") throw Error("Nur für CI");
const launch = _electron.launch.bind(_electron);
_electron.launch = async (...args) => {
  const instance = await launch(...args);
  const win = await instance.firstWindow();
  await instance.evaluate(({ BrowserWindow }) => {
    const window = BrowserWindow.getAllWindows()[0];
    if (window.getContentSize()[0] < 1200) window.setContentSize(1320,800);
  });
  await win.waitForFunction(()=>innerWidth>=1040);
  console.log("CI-Fenster",await win.evaluate(()=>[innerWidth,innerHeight]));
  return instance;
};
