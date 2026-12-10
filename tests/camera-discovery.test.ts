import assert from "node:assert/strict";
import { test } from "node:test";
import {
  acquireVideo,
  discoverVideoInputs,
  optimizeVideo,
} from "../src/camera/capture";

test("Preferred video quality cannot prevent opening an explicitly selected camera", async (t) => {
  const calls: unknown[] = [];
  const phone = { deviceId: "phone", label: "iPhone", kind: "videoinput" };
  let granted = false;
  const track = {
    getCapabilities: () => ({ width: { max: 1920 }, height: { max: 1080 } }),
    applyConstraints: async (constraints: MediaTrackConstraints) => {
      calls.push(constraints);
      throw new DOMException("Unsupported format", "OverconstrainedError");
    },
  };
  const stream = { getVideoTracks: () => [track] };
  const restore = (key: string, value: unknown) => {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() =>
      old
        ? Object.defineProperty(globalThis, key, old)
        : Reflect.deleteProperty(globalThis, key),
    );
  };
  restore("window", {
    folioDesktop: {
      camera: {
        acquire: async () => {
          granted = true;
          return "grant";
        },
        release: async () => {
          granted = false;
          calls.push("released");
        },
      },
    },
  });
  let probeRunning = false;
  restore("navigator", {
    mediaDevices: {
      enumerateDevices: async () =>
        granted && probeRunning
          ? [phone]
          : [{ kind: "videoinput", deviceId: "", label: "" }],
      getUserMedia: async (constraints: MediaStreamConstraints) => {
        assert.ok(granted);
        calls.push(constraints);
        probeRunning = true;
        return {
          ...stream,
          getTracks: () => [
            {
              stop: () => {
                probeRunning = false;
                calls.push("stopped");
              },
            },
          ],
        };
      },
    },
  });
  assert.deepEqual(await discoverVideoInputs(), [phone]);
  assert.deepEqual(calls.splice(0), [
    { audio: false, video: true },
    "stopped",
    "released",
  ]);

  const camera = await acquireVideo("phone", (inputs) => {
    assert.ok(granted);
    assert.deepEqual(inputs, [phone]);
  });
  assert.equal(camera.getVideoTracks()[0], track);
  assert.deepEqual(calls.splice(0), [
    { audio: false, video: { deviceId: { exact: "phone" } } },
    "released",
  ]);
  await optimizeVideo(camera.getVideoTracks()[0]);
  assert.deepEqual(calls, [
    {
      width: { ideal: 1920 },
      height: { ideal: 1080 },
      frameRate: { ideal: 30 },
    },
  ]);
});
