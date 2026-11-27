import type { ReactElement, ReactNode } from "react";
import { useLayoutEffect, useRef, useState } from "react";
import { classes } from "../../internal/classes.js";
import { activePan, byMarker, focusFirst, visibleAnchor } from "../../internal/view.js";
import { Button } from "../button/button.js";
import { Icon } from "../icon/icon.js";
import { PanRegion } from "../pan-region/pan-region.js";
import { Text } from "../text/text.js";

export interface ZoomGroup {
  id: string;
  label: ReactNode;
  summary?: ReactNode;
}

export interface SemanticZoomProps {
  label: string;
  showOverviewLabel: string;
  showItemsLabel: string;
  groups: readonly ZoomGroup[];
  children: ReactNode;
  axis?: "vertical" | "responsive";
}

export function SemanticZoom({
  label,
  showOverviewLabel,
  showItemsLabel,
  groups,
  children,
  axis = "vertical",
}: SemanticZoomProps): ReactElement {
  const [overview, setOverview] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const itemView = useRef<HTMLDivElement>(null);
  const groupView = useRef<HTMLDivElement>(null);
  const wasToggled = useRef(false);
  const switchControl = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    if (!wasToggled.current) return;
    const view = overview ? groupView.current : itemView.current;
    const target = view ? byMarker(view, "anchor", selected) : null;
    if (target) {
      target.scrollIntoView({ block: "nearest", inline: "start" });
      focusFirst(target);
    } else {
      switchControl.current?.focus({ preventScroll: true });
    }
  }, [overview, selected]);

  return (
    <div className={classes("metro-semantic", axis === "responsive" && "metro-semantic--responsive")}>
      <Button
        ref={switchControl}
        className="metro-overview-toggle"
        variant="quiet"
        aria-pressed={overview}
        onClick={() => {
          wasToggled.current = true;
          if (!overview && itemView.current) {
            const pan = activePan(itemView.current);
            const viewport = pan?.getBoundingClientRect() ?? new DOMRect(0, 0, window.innerWidth, window.innerHeight);
            const anchor = visibleAnchor(itemView.current, viewport, pan ? "horizontal" : "vertical");
            setSelected(anchor?.getAttribute("data-metro-anchor") ?? groups[0]?.id ?? null);
          }
          setOverview(!overview);
        }}
      >
        <Icon name="grid" />
        {overview ? showItemsLabel : showOverviewLabel}
      </Button>
      <div className="metro-semantic-stage">
        <div ref={itemView} hidden={overview} inert={overview} className="metro-semantic-view">
          {children}
        </div>
        <div ref={groupView} hidden={!overview} inert={!overview} className="metro-semantic-view">
          <PanRegion label={label}>
            <div className="metro-overview-grid">
              {groups.map((group) => (
                <Button
                  key={group.id}
                  data-metro-anchor={group.id}
                  className="metro-overview-group"
                  onClick={() => {
                    wasToggled.current = true;
                    setSelected(group.id);
                    setOverview(false);
                  }}
                >
                  <Text roleStyle="item-title">{group.label}</Text>
                  {group.summary}
                </Button>
              ))}
            </div>
          </PanRegion>
        </div>
      </div>
    </div>
  );
}
