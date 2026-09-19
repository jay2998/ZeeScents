import { useCallback, useEffect, useRef, useState } from "react";

// Shows a store-owner-uploaded image inside a fixed frame without cutting it
// off, whatever its size or orientation.
//
// Once the image loads we compare its shape to the frame's:
//  • close enough (within `tolerance` of the frame's area) → it fills the
//    frame edge to edge (object-cover), losing at most a sliver.
//  • otherwise (a portrait photo in a landscape frame, a wide banner in a
//    square card, an off-centre crop…) → the whole image is shown
//    (object-contain) and the empty space is filled with a blurred, enlarged
//    copy of the same image, with a soft shadow for depth. Nothing is cut.
//
// The wrapper takes the caller's sizing/positioning via `className` (e.g.
// "absolute inset-0" or "h-20 w-20 rounded-xl"). A broken or missing image
// renders an empty frame instead of the browser's broken-image icon.

const cropFraction = (imageRatio, frameRatio) =>
  1 - Math.min(imageRatio, frameRatio) / Math.max(imageRatio, frameRatio);

export default function FramedImage({
  src,
  alt = "",
  className = "",
  imgClassName = "",
  style,
  position,
  tolerance = 0.04,
  depth = true,
  loading = "lazy",
  fetchPriority,
  onLoad,
  onError,
  draggable,
}) {
  const frameRef = useRef(null);
  const imgRef = useRef(null);
  const [imageRatio, setImageRatio] = useState(null);
  const [frameRatio, setFrameRatio] = useState(null);
  const [failed, setFailed] = useState(false);

  // Reset when the image changes.
  const [prevSrc, setPrevSrc] = useState(src);
  if (src !== prevSrc) {
    setPrevSrc(src);
    setImageRatio(null);
    setFailed(false);
  }

  // Track the frame's shape — it changes with the viewport.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return undefined;
    const measure = () => {
      const { width, height } = frame.getBoundingClientRect();
      if (width && height) setFrameRatio(width / height);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  const handleLoad = useCallback((event) => {
    const { naturalWidth, naturalHeight } = event.currentTarget;
    if (naturalWidth && naturalHeight) setImageRatio(naturalWidth / naturalHeight);
    onLoad?.(event);
  }, [onLoad]);

  // An image already in the browser cache can finish loading before React
  // attaches onLoad; pick its size up directly in that case.
  useEffect(() => {
    const img = imgRef.current;
    if (img?.complete && img.naturalWidth && imageRatio === null) {
      setImageRatio(img.naturalWidth / img.naturalHeight);
      onLoad?.({ currentTarget: img });
    }
  }, [src, imageRatio, onLoad]);

  const loaded = imageRatio !== null;
  const fits = loaded && frameRatio !== null && cropFraction(imageRatio, frameRatio) <= tolerance;
  const framed = loaded && !fits;

  return (
    <div
      ref={frameRef}
      className={`${/\b(absolute|fixed|sticky)\b/.test(className) ? "" : "relative"} overflow-hidden ${className}`}
      style={style}
    >
      {src && !failed && (
        <>
          {framed && (
            <img
              src={src}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="absolute inset-0 h-full w-full scale-125 object-cover blur-2xl saturate-[1.1]"
            />
          )}
          <img
            ref={imgRef}
            src={src}
            alt={alt}
            loading={loading}
            fetchPriority={fetchPriority}
            decoding="async"
            draggable={draggable}
            onLoad={handleLoad}
            onError={() => {
              setFailed(true);
              onError?.();
            }}
            className={`relative h-full w-full transition-opacity duration-500 ease-out ${
              framed ? "object-contain" : "object-cover"
            } ${framed && depth ? "drop-shadow-[0_10px_24px_rgba(0,0,0,0.12)]" : ""} ${
              loaded ? "opacity-100" : "opacity-0"
            } ${imgClassName}`}
            style={position ? { objectPosition: position } : undefined}
          />
        </>
      )}
    </div>
  );
}
