"use client";

import { useEffect, useRef, useState, type ComponentPropsWithoutRef } from "react";
import { cn } from "@/components/lib/utils.js";
import { formatRunningWorkDuration } from "@/lib/workDuration.js";
import { useZCodeIntl } from "@/i18n/IntlProvider.js";

export interface ChatLoadingProps extends ComponentPropsWithoutRef<"div"> {
  loading: boolean;
  initialElapsedMs?: number;
  size?: "default" | "sm";
}

// 球面密度独立于 Z 点阵，避免调整字形间距时意外改变球体；动画几何只生成一次。
const ORB_Z_POINTS = [
  [3, 4],
  [5, 4],
  [7, 4],
  [9, 4],
  [13, 4],
  [15, 4],
  [17, 4],
  [11, 6],
  [13, 6],
  [15, 6],
  [9, 8],
  [11, 8],
  [13, 8],
  [9, 10],
  [11, 10],
  [7, 12],
  [9, 12],
  [11, 12],
  [5, 14],
  [7, 14],
  [9, 14],
  [3, 16],
  [5, 16],
  [7, 16],
  [11, 16],
  [13, 16],
  [15, 16],
  [17, 16],
] as const;
const ORB_POINT_COUNT = 105;
const ORB_Z_TARGETS = new Map(
  ORB_Z_POINTS.map((point, index) => [
    Math.floor((index * ORB_POINT_COUNT) / ORB_Z_POINTS.length),
    point,
  ]),
);
// 35 个球面点和 28 个 Z 点重合 14 个。只创建两者的并集，保留原索引以维持错峰与层次。
const ORB_DOTS = Array.from({ length: ORB_POINT_COUNT }, (_, index) => {
  const y = 1 - (index / (ORB_POINT_COUNT - 1)) * 2;
  const radius = Math.sqrt(Math.max(0, 1 - y * y));
  const theta = Math.PI * (3 - Math.sqrt(5)) * index;
  return {
    index,
    onSphere: index % 3 === 0,
    target: ORB_Z_TARGETS.get(index),
    sx: Math.cos(theta) * radius,
    sy: y,
    sz: Math.sin(theta) * radius,
  };
}).filter(({ onSphere, target }) => onSphere || target);
const easeOrbMorph = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function ChatLoadingOrbs() {
  const groupRef = useRef<SVGGElement>(null);
  useEffect(() => {
    const dots = Array.from(groupRef.current?.querySelectorAll("circle") ?? [], (element, i) => ({
      element,
      point: ORB_DOTS[i],
      cx: Number(element.getAttribute("cx")).toFixed(2),
      cy: Number(element.getAttribute("cy")).toFixed(2),
      alpha: Number(element.getAttribute("opacity")).toFixed(2),
    }));
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frameId = 0;
    let startedAt = performance.now();
    let zSettled = false;
    const setDot = (dot: (typeof dots)[number], x: number, y: number, opacity: number) => {
      const alpha = opacity.toFixed(2);
      if (alpha !== dot.alpha) {
        // 单独写 opacity=0 仍可能提交画圆指令。只在舍入后的可见性变化时切换。
        if (alpha === "0.00") dot.element.setAttribute("visibility", "hidden");
        else if (dot.alpha === "0.00") dot.element.removeAttribute("visibility");
        dot.element.setAttribute("opacity", alpha);
        dot.alpha = alpha;
      }
      if (alpha === "0.00") return;
      const cx = x.toFixed(2);
      const cy = y.toFixed(2);
      if (cx !== dot.cx) {
        dot.element.setAttribute("cx", cx);
        dot.cx = cx;
      }
      if (cy !== dot.cy) {
        dot.element.setAttribute("cy", cy);
        dot.cy = cy;
      }
    };
    const showZ = () => {
      for (const dot of dots) {
        const target = dot.point?.target;
        setDot(dot, target?.[0] ?? 10, target?.[1] ?? 10, target ? 1 : 0);
      }
    };
    const frame = (now: number) => {
      const elapsed = (now - startedAt) % 8240;
      // 只延长纯球体阶段，保留原有变形速度与 Z 停留时间。
      const morph =
        elapsed < 5000
          ? 0
          : elapsed < 6296
            ? easeOrbMorph((elapsed - 5000) / 1296)
            : elapsed < 7160
              ? 1
              : elapsed < 7952
                ? 1 - easeOrbMorph((elapsed - 7160) / 792)
                : 0;
      if (morph === 1) {
        if (!zSettled) showZ();
        zSettled = true;
      } else {
        zSettled = false;
        const angle = (now / 2500) * Math.PI * 2;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        for (const dot of dots) {
          if (!dot.point) continue;
          const { index, onSphere, target, sx, sy, sz } = dot.point;
          if (morph === 0 && !onSphere) {
            if (dot.alpha !== "0.00") setDot(dot, 10, 10, 0);
            continue;
          }
          const orbX = 10 + 8.5 * (sx * cos + sz * sin);
          const orbY = 10 - 8.5 * sy;
          const depth = (-sx * sin + sz * cos + 1) / 2;
          const orbOpacity = onSphere ? 0.35 + 0.6 * depth : 0;
          if (morph === 0) {
            setDot(dot, orbX, orbY, orbOpacity);
            continue;
          }
          const stagger = Math.max(0, Math.min(1, morph + (index / ORB_POINT_COUNT - 0.5) * 0.06));
          if (!target) {
            setDot(dot, orbX, orbY, orbOpacity - orbOpacity * stagger);
            continue;
          }
          const dx = target[0] - orbX;
          const dy = target[1] - orbY;
          const length = Math.hypot(dx, dy) || 1;
          const arc = Math.sin(Math.PI * stagger) * 0.45 * (index % 2 ? 1 : -1);
          setDot(
            dot,
            orbX + dx * stagger - (dy / length) * arc,
            orbY + dy * stagger + (dx / length) * arc,
            orbOpacity + (1 - orbOpacity) * stagger,
          );
        }
      }
      frameId = window.requestAnimationFrame(frame);
    };
    const updateMotion = () => {
      window.cancelAnimationFrame(frameId);
      if (reducedMotion.matches) {
        showZ();
      } else {
        zSettled = false;
        startedAt = performance.now();
        frameId = window.requestAnimationFrame(frame);
      }
    };
    updateMotion();
    reducedMotion.addEventListener("change", updateMotion);
    return () => {
      window.cancelAnimationFrame(frameId);
      reducedMotion.removeEventListener("change", updateMotion);
    };
  }, []);
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className="size-5 shrink-0 overflow-visible text-brand"
    >
      <g
        ref={groupRef}
        fill="currentColor"
        style={{
          filter: "drop-shadow(0 0 0.2px color-mix(in srgb, currentColor 25%, transparent))",
        }}
      >
        {ORB_DOTS.map(({ index, target }) => (
          <circle
            key={index}
            cx={target?.[0] ?? 10}
            cy={target?.[1] ?? 10}
            r={0.5}
            opacity={target ? 1 : 0}
            visibility={target ? undefined : "hidden"}
          />
        ))}
      </g>
    </svg>
  );
}

export function ChatLoading({
  loading,
  initialElapsedMs = 0,
  className,
  size: _size,
  ...props
}: ChatLoadingProps) {
  const { intl, locale } = useZCodeIntl();
  const [elapsedMs, setElapsedMs] = useState(initialElapsedMs);
  const baselineRef = useRef<{ elapsedMs: number; startedAt: number } | null>(null);
  useEffect(() => {
    if (!loading) {
      baselineRef.current = null;
      return;
    }
    const now = performance.now();
    const previous = baselineRef.current;
    baselineRef.current = {
      elapsedMs: Math.max(
        initialElapsedMs,
        previous ? previous.elapsedMs + now - previous.startedAt : 0,
      ),
      startedAt: now,
    };
  }, [loading, initialElapsedMs]);
  useEffect(() => {
    if (!loading) return;
    // 上游耗时频繁变化曾反复取消计时器，导致回调饿死；校准基准与刷新生命周期分离。
    const tick = () => {
      const baseline = baselineRef.current;
      if (baseline) setElapsedMs(baseline.elapsedMs + performance.now() - baseline.startedAt);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [loading]);
  if (!loading) return null;
  return (
    <div
      role="status"
      aria-label={intl.formatMessage({ id: "common.loading" })}
      data-zcode-chat-loading-animate="true"
      {...props}
      className={cn("inline-flex w-fit items-center gap-2", className)}
    >
      {/* 与摘要保持相同的 16px 图标槽，替换动效时不改变文字对齐。 */}
      <span data-chat-loading-icon className="flex size-4 shrink-0 items-center justify-center">
        <ChatLoadingOrbs />
      </span>
      {/* 仅在加载行取消扫光文字的分层提示。Firefox 在小数位置可能有差异，移除此处的 transform 可恢复原文字效果。 */}
      <span
        style={{ transform: "none", backfaceVisibility: "visible", willChange: "auto" }}
        className="animated-gradient-text animated-gradient-text-foreground text-ui-base font-normal motion-reduce:animate-none!"
      >
        {intl.formatMessage({ id: "chat.loading.working" })}
      </span>
      <span
        aria-hidden="true"
        className="font-mono text-ui-caption tabular-nums text-foreground-subtle"
      >
        {formatRunningWorkDuration(
          elapsedMs,
          (descriptor) => intl.formatMessage(descriptor),
          locale,
        )}
      </span>
    </div>
  );
}
