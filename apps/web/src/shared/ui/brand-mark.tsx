import { createElement, useId, useMemo, type ReactNode } from "react";

import { HORIZON_BINS_DEG } from "@/shared/lib/brand/horizon-profile";
import {
  detailFor,
  markNodes,
  TIGHT_BOX,
  BOX,
  type MarkDetail,
  type MarkNode,
  type MarkSiteInput,
  type MarkTheme,
} from "@/shared/lib/brand/mark";

const draw = (node: MarkNode, key: number): ReactNode =>
  createElement(node.tag, { ...node.attrs, key }, ...(node.children?.map(draw) ?? []));

/**
 * The brand mark, drawn inline in the app's own colours (so it sits on the dark top bar with no
 * tile). `size` is its width in CSS px; the cut follows from it (see `detailFor`) unless `detail`
 * is given. Decorative by default: the wordmark beside it names the product.
 */
export function BrandMark({
  size = 40,
  box = "tight",
  theme = "dark",
  detail,
  sites = null,
  label,
  className,
}: {
  size?: number;
  box?: "tight" | "square";
  theme?: MarkTheme;
  detail?: MarkDetail;
  sites?: readonly MarkSiteInput[] | null;
  /** Set when the mark stands alone; leave out beside the wordmark. */
  label?: string;
  className?: string;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const cut = detail ?? detailFor(box === "tight" ? size : size * (200 / BOX));
  const nodes = useMemo(
    () => markNodes({ id, theme, detail: cut, horizon: HORIZON_BINS_DEG, sites }),
    [id, theme, cut, sites],
  );
  const viewBox = box === "tight" ? `${TIGHT_BOX.x} ${TIGHT_BOX.y} ${TIGHT_BOX.w} ${TIGHT_BOX.h}` : `0 0 ${BOX} ${BOX}`;
  const height = box === "tight" ? (size * TIGHT_BOX.h) / TIGHT_BOX.w : size;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={viewBox}
      width={size}
      height={height}
      className={className}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true, focusable: false })}
    >
      {nodes.map(draw)}
    </svg>
  );
}
