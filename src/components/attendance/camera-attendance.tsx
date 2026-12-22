"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  FaCamera,
  FaCircleCheck,
  FaIdCard,
  FaRightFromBracket,
  FaVideoSlash,
} from "react-icons/fa6";
import { Button } from "@/components/ui/button";

const ENROLL_ANGLES = [
  { key: "front", label: "Step 1 of 3: Look straight at the camera" },
  { key: "left", label: "Step 2 of 3: Turn your face slightly left" },
  { key: "right", label: "Step 3 of 3: Turn your face slightly right" },
] as const;

type FaceApiModule = typeof import("@vladmandic/face-api");

export function CameraAttendance({
  enrolled,
  checkedIn,
  checkedOut,
  onEnroll,
  onCheckIn,
  onCheckOut,
}: {
  enrolled: boolean;
  checkedIn: boolean;
  checkedOut: boolean;
  onEnroll: (formData: FormData) => Promise<void>;
  onCheckIn: (formData: FormData) => Promise<void>;
  onCheckOut: () => Promise<void>;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const faceApiRef = useRef<FaceApiModule | null>(null);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [modelsReady, setModelsReady] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);
  const [enrollStep, setEnrollStep] = useState(0);
  const [enrollCaptures, setEnrollCaptures] = useState<
    { photoDataUrl: string; descriptor: number[] }[]
  >([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setCameraOpen(false);
    setFaceDetected(false);
  }, []);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          track.stop();
        }
      }
    };
  }, []);

  const ensureModels = useCallback(async () => {
    if (faceApiRef.current && modelsReady) return faceApiRef.current;
    const faceapi = await import("@vladmandic/face-api");
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri("/models"),
      faceapi.nets.faceLandmark68TinyNet.loadFromUri("/models"),
      faceapi.nets.faceRecognitionNet.loadFromUri("/models"),
    ]);
    faceApiRef.current = faceapi;
    setModelsReady(true);
    return faceapi;
  }, [modelsReady]);

  useEffect(() => {
    if (!cameraOpen || !modelsReady) return;
    let cancelled = false;
    const interval = setInterval(async () => {
      if (
        cancelled ||
        !faceApiRef.current ||
        !videoRef.current ||
        videoRef.current.readyState < 2
      ) {
        return;
      }
      try {
        const detection = await faceApiRef.current.detectSingleFace(
          videoRef.current,
          new faceApiRef.current.TinyFaceDetectorOptions({
            inputSize: 224,
            scoreThreshold: 0.5,
          }),
        );
        if (!cancelled) {
          setFaceDetected(Boolean(detection));
        }
      } catch {
        if (!cancelled) setFaceDetected(false);
      }
    }, 500);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [cameraOpen, modelsReady]);

  async function extractAiDescriptor(): Promise<{
    photoDataUrl: string;
    descriptor: number[];
  } | null> {
    if (!videoRef.current || !canvasRef.current || !faceApiRef.current) {
      return null;
    }
    const faceapi = faceApiRef.current;
    const video = videoRef.current;
    const canvas = canvasRef.current;

    const result = await faceapi
      .detectSingleFace(
        video,
        new faceapi.TinyFaceDetectorOptions({
          inputSize: 320,
          scoreThreshold: 0.5,
        }),
      )
      .withFaceLandmarks(true)
      .withFaceDescriptor();

    if (!result) {
      throw new Error("No clear face detected. Please look at the camera.");
    }

    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    return {
      photoDataUrl: canvas.toDataURL("image/jpeg", 0.85),
      descriptor: Array.from(result.descriptor),
    };
  }

  async function startCamera() {
    setError(null);
    setEnrollStep(0);
    setEnrollCaptures([]);
    try {
      await ensureModels();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch {
      setError("Could not load AI face models or access camera.");
    }
  }

  async function handleEnrollCapture() {
    setSubmitting(true);
    setError(null);
    try {
      const frame = await extractAiDescriptor();
      if (!frame) return;
      const next = [...enrollCaptures, frame];

      if (next.length < ENROLL_ANGLES.length) {
        setEnrollCaptures(next);
        setEnrollStep(next.length);
        return;
      }

      const fd = new FormData();
      fd.set("frontPhotoDataUrl", next[0].photoDataUrl);
      fd.set(
        "signaturesJson",
        JSON.stringify(next.map((c) => c.descriptor)),
      );
      await onEnroll(fd);
      stopCamera();
      setEnrollCaptures([]);
      setEnrollStep(0);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Face enrollment failed. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSingleScanCheckIn() {
    setSubmitting(true);
    setError(null);
    try {
      const frame = await extractAiDescriptor();
      if (!frame) return;
      const fd = new FormData();
      fd.set("photoDataUrl", frame.photoDataUrl);
      fd.set("signatureJson", JSON.stringify(frame.descriptor));
      await onCheckIn(fd);
      stopCamera();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Face did not match your enrolled profile.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (checkedIn && checkedOut) {
    return (
      <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#27601A]">
        <FaCircleCheck className="h-4 w-4" />
        <span>Shift completed</span>
      </div>
    );
  }

  if (checkedIn && !checkedOut) {
    return (
      <form
        action={async () => {
          await onCheckOut();
        }}
      >
        <Button type="submit" size="sm" variant="outline">
          <FaRightFromBracket className="mr-1.5 h-3.5 w-3.5" />
          Check out
        </Button>
      </form>
    );
  }

  return (
    <div className="space-y-3">
      {!cameraOpen && (
        <Button type="button" size="sm" onClick={startCamera}>
          {enrolled ? (
            <>
              <FaIdCard className="mr-1.5 h-4 w-4" />
              1-Scan AI Face Check-In
            </>
          ) : (
            <>
              <FaCamera className="mr-1.5 h-4 w-4" />
              First-Time AI Face Setup (3 angles)
            </>
          )}
        </Button>
      )}

      {cameraOpen && (
        <div className="space-y-3 rounded-[8px] border border-[var(--border)] bg-[var(--background)] p-3">
          {!enrolled && (
            <div className="text-xs font-semibold text-[var(--primary)]">
              {ENROLL_ANGLES[enrollStep].label}
            </div>
          )}

          <div className="relative overflow-hidden rounded-[6px] border border-[var(--border)] bg-black">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="h-56 w-72 object-cover"
            />
            <span
              className={`absolute bottom-2 left-2 rounded-[4px] px-2 py-0.5 text-[11px] font-medium ${
                faceDetected
                  ? "bg-[#E5F2E0] text-[#27601A]"
                  : "bg-[#FCE8DB] text-[#8F3A0A]"
              }`}
            >
              {faceDetected ? "AI Face detected" : "Position face in frame"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {!enrolled ? (
              <Button
                type="button"
                size="sm"
                disabled={!faceDetected || submitting}
                onClick={handleEnrollCapture}
              >
                {submitting
                  ? "Analyzing..."
                  : enrollStep < 2
                    ? `Capture (${enrollStep + 1}/3)`
                    : "Save AI Face Profile"}
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                disabled={!faceDetected || submitting}
                onClick={handleSingleScanCheckIn}
              >
                {submitting ? "Verifying AI Face..." : "Scan & Check In"}
              </Button>
            )}

            <Button type="button" size="sm" variant="outline" onClick={stopCamera}>
              <FaVideoSlash className="mr-1 h-3.5 w-3.5" />
              Cancel
            </Button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs text-[var(--destructive)]">
          {error}
        </p>
      )}

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
