// Any browser with a camera API can scan: Chrome, Edge and Android use their built-in QR reader
// (BarcodeDetector); Safari (iPhone/iPad) and Firefox use the free jsQR library instead.
export function cameraSupported() {
  return typeof window !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);
}

// A QR reader with one method, detect(video) -> text or null.
// Built-in when the browser has one, otherwise jsQR (loaded only when the camera opens).
export async function createQrReader() {
  if ("BarcodeDetector" in window) {
    try {
      const formats = await window.BarcodeDetector.getSupportedFormats?.();
      if (!formats || formats.includes("qr_code")) {
        const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
        return {
          async detect(video) {
            const codes = await detector.detect(video);
            return codes.find((c) => c.rawValue)?.rawValue ?? null;
          },
        };
      }
    } catch {
      // Fall through to jsQR.
    }
  }
  const { default: jsQR } = await import("jsqr");
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const MAX_SIDE = 640; // smaller frames read faster on phones and are still sharp enough
  return {
    async detect(video) {
      const scale = Math.min(1, MAX_SIDE / Math.max(video.videoWidth, video.videoHeight));
      const w = Math.round(video.videoWidth * scale);
      const h = Math.round(video.videoHeight * scale);
      if (!w || !h) return null;
      canvas.width = w;
      canvas.height = h;
      ctx.drawImage(video, 0, 0, w, h);
      const { data } = ctx.getImageData(0, 0, w, h);
      return jsQR(data, w, h, { inversionAttempts: "dontInvert" })?.data || null;
    },
  };
}

// Camera errors in plain words for the guard.
export function cameraMessage(err) {
  if (!window.isSecureContext) return "The camera only works on a secure (https) page.";
  switch (err?.name) {
    case "NotAllowedError":
    case "SecurityError":
      return "Camera access was blocked. Allow the camera for this site in the browser settings, or type the plate instead.";
    case "NotFoundError":
    case "OverconstrainedError":
      return "No camera was found on this device. Use the scanner or type the plate.";
    case "NotReadableError":
    case "AbortError":
      return "The camera is busy in another app. Close that app and try again.";
    default:
      return "The camera could not start. Use the scanner or type the plate.";
  }
}
