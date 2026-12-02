import { describe, expect, it } from "vitest";

import { placePhoneMenu } from "./phone-placement.js";

const screen = { left: 10, top: 0, width: 400, height: 700 };

function ownerAt(top: number, height: number): { left: number; top: number; width: number; height: number } {
  return { left: 50, top, width: 200, height };
}

describe("placePhoneMenu (portrait)", () => {
  it("spans the window and sits directly below the owner when it fits", () => {
    expect(placePhoneMenu({ screen, menuHeight: 200, owner: ownerAt(100, 80), landscapeWidth: 400 })).toEqual({
      left: 10,
      top: 180,
      width: 400,
      minHeight: 0,
      reversed: false,
    });
  });

  it("sits directly above the owner when there is no room below", () => {
    const frame = placePhoneMenu({ screen, menuHeight: 200, owner: ownerAt(560, 80), landscapeWidth: 400 });
    expect(frame).toMatchObject({ top: 360, reversed: true });
  });

  it("falls back to the finger when the owner is too tall for either side", () => {
    const owner = ownerAt(150, 450);
    expect(
      placePhoneMenu({ screen, menuHeight: 200, owner, point: { x: 50, y: 300 }, landscapeWidth: 400 }),
    ).toMatchObject({
      top: 300,
      reversed: false,
    });
    expect(
      placePhoneMenu({
        screen,
        menuHeight: 200,
        owner: ownerAt(100, 550),
        point: { x: 50, y: 560 },
        landscapeWidth: 400,
      }),
    ).toMatchObject({
      top: 360,
      reversed: true,
    });
  });

  it("pins to the bottom when neither the owner nor the finger leaves room", () => {
    const frame = placePhoneMenu({
      screen,
      menuHeight: 400,
      owner: ownerAt(250, 200),
      point: { x: 0, y: 350 },
      landscapeWidth: 400,
    });
    expect(frame).toMatchObject({ top: 300, reversed: true });
  });

  it("pins to the top when the menu is taller than the window", () => {
    expect(placePhoneMenu({ screen, menuHeight: 900, owner: ownerAt(100, 50), landscapeWidth: 400 })).toMatchObject({
      top: 0,
      reversed: false,
    });
  });

  it("uses the finger alone when there is no owner", () => {
    expect(placePhoneMenu({ screen, menuHeight: 200, point: { x: 0, y: 120 }, landscapeWidth: 400 })).toMatchObject({
      top: 120,
    });
  });

  it("keeps the menu within the visible window when its anchor is clipped", () => {
    const inputs = { screen: { ...screen, top: 50 }, menuHeight: 200, landscapeWidth: 400 };
    expect(placePhoneMenu({ ...inputs, owner: ownerAt(-100, 100) })).toMatchObject({ top: 50 });
    expect(placePhoneMenu({ ...inputs, point: { x: 0, y: 800 } })).toMatchObject({ top: 550 });
  });
});

describe("placePhoneMenu (landscape)", () => {
  const wide = { left: 0, top: 0, width: 800, height: 480 };

  it("fills the height on the half away from the finger", () => {
    expect(placePhoneMenu({ screen: wide, menuHeight: 200, point: { x: 600, y: 100 }, landscapeWidth: 400 })).toEqual({
      left: 0,
      top: 0,
      width: 400,
      minHeight: 480,
      reversed: true,
    });
    expect(
      placePhoneMenu({ screen: wide, menuHeight: 200, point: { x: 100, y: 100 }, landscapeWidth: 400 }),
    ).toMatchObject({
      left: 400,
      reversed: false,
    });
  });

  it("opens away from the owner when there is no pointer location", () => {
    expect(
      placePhoneMenu({
        screen: wide,
        menuHeight: 200,
        owner: { left: 500, top: 50, width: 200, height: 150 },
        landscapeWidth: 400,
      }),
    ).toMatchObject({ left: 0, reversed: true });
  });
});
