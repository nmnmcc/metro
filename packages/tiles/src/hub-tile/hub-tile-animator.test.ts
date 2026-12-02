import { describe, expect, it } from "vitest";

import { createManualScheduler } from "../scheduler/scheduler.js";
import { createHubTileAnimator } from "./hub-tile-animator.js";
import type { HubTileRegistration, HubTileState } from "./hub-tile-animator.js";

function tile(group: string, options: { drop?: boolean; flip?: boolean; small?: boolean; frozen?: boolean } = {}) {
  const history: HubTileState[] = [];
  const current = { state: "expanded" as HubTileState };
  const registration: HubTileRegistration & { history: HubTileState[] } = {
    group,
    history,
    frozen: options.frozen ?? false,
    canDrop: () => options.drop ?? true,
    canFlip: () => options.flip ?? true,
    small: () => options.small ?? false,
    getState: () => current.state,
    setState: (state) => {
      current.state = state;
      history.push(state);
    },
  };
  return registration;
}

describe("createHubTileAnimator", () => {
  it("first animates 2.5 s after registration, then at random 0.1–3 s ticks", () => {
    const scheduler = createManualScheduler({ seed: 7 });
    const service = createHubTileAnimator({ scheduler });
    const a = tile("g");
    service.register(a);
    scheduler.advance(2499);
    expect(a.history).toEqual([]);
    scheduler.advance(1);
    expect(a.history).toHaveLength(1);
    expect(["semiexpanded", "flipped"]).toContain(a.getState());
    expect(scheduler.pending()).toBe(1);
  });

  it("follows the drop and flip cycle and rests for three ticks", () => {
    const scheduler = createManualScheduler({ seed: 3 });
    const service = createHubTileAnimator({ scheduler });
    const a = tile("g", { flip: false });
    service.register(a);
    for (let tick = 0; tick < 13; tick++) scheduler.runNext();
    // Each animation is followed by three resting ticks, so 13 ticks animate 4 times.
    expect(a.history).toEqual(["semiexpanded", "collapsed", "expanded", "semiexpanded"]);
  });

  it("flips tiles that can only flip and leaves small tiles alone", () => {
    const scheduler = createManualScheduler();
    const service = createHubTileAnimator({ scheduler });
    const flipper = tile("g", { drop: false });
    service.register(flipper);
    scheduler.runNext();
    scheduler.runNext();
    expect(flipper.history[0]).toBe("flipped");
    const small = createHubTileAnimator({ scheduler: createManualScheduler() });
    const s = tile("g", { small: true });
    small.register(s);
    expect(s.history).toEqual([]);
  });

  it("freezes and unfreezes by group", () => {
    const scheduler = createManualScheduler();
    const service = createHubTileAnimator({ scheduler });
    const a = tile("photos");
    const b = tile("people");
    service.register(a);
    service.register(b);
    service.freezeGroup("photos");
    expect(service.frozen(a)).toBe(true);
    expect(service.frozen(b)).toBe(false);
    for (let tick = 0; tick < 20; tick++) scheduler.runNext();
    expect(a.history).toEqual([]);
    expect(b.history.length).toBeGreaterThan(0);
    service.unfreezeGroup("photos");
    expect(service.frozen(a)).toBe(false);
    for (let tick = 0; tick < 20; tick++) scheduler.runNext();
    expect(a.history.length).toBeGreaterThan(0);
  });

  it("registers frozen tiles as frozen and stops when empty", () => {
    const scheduler = createManualScheduler();
    const service = createHubTileAnimator({ scheduler });
    const a = tile("g", { frozen: true });
    const unregister = service.register(a);
    expect(service.frozen(a)).toBe(true);
    expect(scheduler.pending()).toBe(0);
    scheduler.runNext();
    expect(a.history).toEqual([]);
    service.unfreeze(a);
    expect(scheduler.pending()).toBe(1);
    service.freeze(a);
    expect(scheduler.pending()).toBe(0);
    service.unfreeze(a);
    unregister();
    expect(scheduler.pending()).toBe(0);
  });

  it("keeps individual and group freezes when the other freeze ends", () => {
    const scheduler = createManualScheduler();
    const service = createHubTileAnimator({ scheduler });
    const individual = tile("photos", { frozen: true });
    const grouped = tile("photos");
    service.freezeGroup("photos");
    service.register(individual);
    service.register(grouped);
    expect(service.frozen(grouped)).toBe(true);
    expect(scheduler.pending()).toBe(0);

    service.unfreeze(grouped);
    expect(service.frozen(grouped)).toBe(true);
    service.unfreezeGroup("photos");
    expect(service.frozen(individual)).toBe(true);
    expect(service.frozen(grouped)).toBe(false);
    expect(scheduler.pending()).toBe(1);
  });

  it("chooses only active, animated tiles and leaves inactive tiles ready", () => {
    const scheduler = createManualScheduler();
    const service = createHubTileAnimator({ scheduler: { ...scheduler, random: () => 0 } });
    let focused = true;
    const small = tile("g", { small: true });
    const focusedTile = { ...tile("g"), active: () => !focused };
    const active = tile("g");
    service.register(small);
    service.register(focusedTile);
    service.register(active);
    scheduler.runNext();
    expect(active.history).toEqual(["semiexpanded"]);
    expect(focusedTile.history).toEqual([]);
    expect(small.history).toEqual([]);

    focused = false;
    scheduler.runNext();
    expect(focusedTile.history).toEqual(["semiexpanded"]);
    expect(active.history).toHaveLength(1);
  });
});
