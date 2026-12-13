import { useEffect, useRef, useState } from "react";
import { cameraMessage, createQrReader } from "./camera";

const SCAN_EVERY_MS = 150;

// Live camera view that reads one sticker QR code, calls onResult(text) once, then stops.
// The camera is always switched off when this closes, even if nothing was scanned.
export default function QrCamera({ onResult, onClose }) {
  const videoRef = useRef(null);
  const closeRef = useRef(null);
  const onResultRef = useRef(onResult);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    onResultRef.current = onResult;
  }, [onResult]);

  useEffect(() => {
    closeRef.current?.focus();
    let stopped = false;
    let stream = null;
    let timer = 0;

    const stopCamera = () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
      stream = null;
    };

    async function start() {
      try {
        const reader = await createQrReader();
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (stopped) {
          stopCamera();
          return;
        }
        const video = videoRef.current;
        video.srcObject = stream;
        await video.play();
        if (!stopped) setReady(true);

        const scanFrame = async () => {
          if (stopped) return;
          if (video.readyState >= 2) {
            try {
              const text = await reader.detect(video);
              if (text && !stopped) {
                stopCamera();
                onResultRef.current(text);
                return;
              }
            } catch {
              // A frame that can't be read; try the next one.
            }
          }
          timer = setTimeout(scanFrame, SCAN_EVERY_MS);
        };
        scanFrame();
      } catch (err) {
        if (!stopped) setError(cameraMessage(err));
        stopCamera();
      }
    }

    start();
    return stopCamera;
  }, []);

  return (
    <div className="qr-camera" role="group" aria-label="Camera scanner">
      <div className="qr-camera-view">
        <video ref={videoRef} muted playsInline aria-label="Camera view" />
        {!error && <span className="qr-camera-frame" aria-hidden="true" />}
      </div>
      <p className="qr-camera-hint" role={error ? "alert" : "status"}>
        {error || (ready ? "Point the camera at the sticker's QR code." : "Starting the camera…")}
      </p>
      <button type="button" ref={closeRef} className="g-btn outline" onClick={onClose}>
        Close Camera
      </button>
    </div>
  );
}
