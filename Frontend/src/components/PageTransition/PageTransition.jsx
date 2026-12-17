import React, { useLayoutEffect } from "react";
import { motion as Motion } from "motion/react";

const pageVariants = {
  initial: (direction) => ({
    opacity: 0,
    x: direction >= 0 ? 28 : -28,
    scale: 0.992,
  }),
  animate: {
    opacity: 1,
    x: 0,
    scale: 1,
    transition: {
      duration: 0.28,
      ease: [0.22, 1, 0.36, 1],
    },
  },
  exit: (direction) => ({
    opacity: 0,
    x: direction >= 0 ? -24 : 24,
    scale: 0.992,
    transition: {
      duration: 0.18,
      ease: [0.4, 0, 1, 1],
    },
  }),
};

export function RouteProgressBar({ routeKey }) {
  return (
    <Motion.div
      key={`progress-${routeKey}`}
      className="route-progress-bar"
      initial={{ scaleX: 0, opacity: 1 }}
      animate={{
        scaleX: [0, 0.72, 1],
        opacity: [1, 1, 0],
      }}
      transition={{
        duration: 0.38,
        times: [0, 0.55, 1],
        ease: [0.22, 1, 0.36, 1],
      }}
      aria-hidden="true"
    />
  );
}

export const PageTransition = React.forwardRef(function PageTransition(
  { children, direction = 1 },
  ref
) {
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  return (
    <Motion.div
      ref={ref}
      className="page-transition-stage"
      custom={direction}
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      {children}
    </Motion.div>
  );
});
