import { useEffect, useRef } from "react";
import gsap from "gsap";

/**
 * Animate an element in when it mounts.
 * @param {object} opts – GSAP from-vars (e.g. { y: 40, opacity: 0 })
 * @param {number} delay – seconds
 */
export function useFadeIn(opts = {}, delay = 0) {
  const ref = useRef(null);

  useEffect(() => {
    if (!ref.current) return;
    gsap.fromTo(
      ref.current,
      { opacity: 0, y: 30, ...opts },
      { opacity: 1, y: 0, duration: 0.6, delay, ease: "power3.out" }
    );
  }, []);

  return ref;
}

/**
 * Stagger-animate a list of children.
 */
export function useStagger(containerRef, selector = "> *", deps = []) {
  useEffect(() => {
    if (!containerRef.current) return;
    const children = containerRef.current.querySelectorAll(selector);
    if (children.length === 0) return;

    gsap.fromTo(
      children,
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.4, stagger: 0.06, ease: "power2.out" }
    );
  }, deps);
}

/**
 * Pulse animation for a status dot or icon.
 */
export function usePulse(active = true) {
  const ref = useRef(null);

  useEffect(() => {
    if (!ref.current || !active) return;
    const tl = gsap.timeline({ repeat: -1 });
    tl.to(ref.current, { scale: 1.3, opacity: 0.6, duration: 0.8, ease: "sine.inOut" })
      .to(ref.current, { scale: 1, opacity: 1, duration: 0.8, ease: "sine.inOut" });

    return () => tl.kill();
  }, [active]);

  return ref;
}
