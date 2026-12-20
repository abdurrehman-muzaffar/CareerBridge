import React, { useEffect, useRef, useState } from "react";
import { Video, VideoOff } from "lucide-react";
export function Camera({ on, toggle }: any) {
  const video = useRef<HTMLVideoElement>(null);
  const [message, set] = useState("");
  useEffect(() => {
    if (!on) return;
    let done = false,
      stream: MediaStream,
      detector,
      timer;
    const el = video.current;
    const stop = () => stream?.getTracks().forEach((t) => t.stop());
    async function open() {
      set("Allow camera access");
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 640 },
            height: { ideal: 480 },
            facingMode: "user",
            // Preserve a portrait camera's full field instead of a 4:3 center crop.
            ...{ resizeMode: { ideal: "none" } },
          },
          audio: false,
        });
        if (done) return stop();
        el.srcObject = stream;
        await el.play();
        if (done) return;
      } catch {
        stop();
        if (!done)
          set("Camera unavailable. Check permissions or continue with audio.");
        return;
      }
      set("Checking framing…");
      try {
        const { FaceDetector, FilesetResolver } =
          await import("@mediapipe/tasks-vision");
        const files = await FilesetResolver.forVisionTasks("/vision");
        if (done) return;
        detector = await FaceDetector.createFromOptions(files, {
          baseOptions: { modelAssetPath: "/face.tflite", delegate: "CPU" },
          runningMode: "VIDEO",
          minDetectionConfidence: 0.62,
        });
        if (done) return detector.close();
        let lastFrame = -1;
        timer = setInterval(() => {
          if (
            el.readyState < 2 ||
            document.hidden ||
            el.currentTime === lastFrame
          )
            return;
          lastFrame = el.currentTime;
          try {
            const faces = detector.detectForVideo(
              el,
              performance.now(),
            ).detections;
            const box = faces[0]?.boundingBox;
            set(
              !box
                ? "Move into view"
                : faces.length > 1
                  ? "Multiple faces in view"
                  : box.width / el.videoWidth < 0.16
                    ? "Move a little closer"
                    : box.width / el.videoWidth > 0.58
                      ? "Move back slightly"
                      : Math.abs(
                            (box.originX + box.width / 2) / el.videoWidth - 0.5,
                          ) > 0.18 ||
                          Math.abs(
                            (box.originY + box.height / 2) / el.videoHeight -
                              0.5,
                          ) > 0.22
                        ? "Center your face"
                        : "In frame",
            );
          } catch {
            clearInterval(timer);
            set("Preview only · framing unavailable");
          }
        }, 500);
      } catch {
        if (!done) set("Preview only · framing unavailable");
      }
    }
    open();
    return () => {
      done = true;
      clearInterval(timer);
      stop();
      detector?.close();
      if (el) el.srcObject = null;
    };
  }, [on]);
  return (
    <div className="selfView">
      {on && (
        <video
          ref={video}
          autoPlay
          playsInline
          muted
          aria-label="Your camera preview"
        />
      )}
      <div>
        <b role="status">{on ? message : "Camera off"}</b>
        <small>
          Private framing check · Video stays on your device and never affects
          scores.
        </small>
        <button type="button" className="link" onClick={() => toggle(!on)}>
          {on ? (
            <>
              <VideoOff />
              Turn camera off
            </>
          ) : (
            <>
              <Video />
              Turn camera on
            </>
          )}
        </button>
      </div>
    </div>
  );
}
