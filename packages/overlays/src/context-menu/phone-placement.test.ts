import { describe, expect, it } from "vitest";
import { placePhoneMenu } from "./phone-placement.js";

const screen = { left: 10, top: 0, width: 400, height: 700 };

describe("placePhoneMenu (portrait)", () => {
  it("spans the window and sits directly below the owner when it fits", () => {
    expect(placePhoneMenu({ screen, menuHeight: 200, owner: { top: 100, height: 80 }, landscapeWidth: 400 })).toEqual({
      left: 10,
      top: 180,
      width: 400,
      minHeight: 0,
      reversed: false,
    });
  });

  it("sits directly above the owner when there is no room below", () => {
    const frame = placePhoneMenu({ screen, menuHeight: 200, owner: { top: 560, height: 80 }, landscapeWidth: 400 });
    expect(frame).toMatchObject({ top: 360, reversed: true });
  });

  it("falls back to the finger when the owner is too tall for either side", () => {
    const owner = { top: 150, height: 450 };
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
        owner: { top: 100, height: 550 },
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
      owner: { top: 250, height: 200 },
      point: { x: 0, y: 350 },
      landscapeWidth: 400,
    });
    expect(frame).toMatchObject({ top: 300, reversed: true });
  });

  it("pins to the top when the menu is taller than the window, so the last items are cut off", () => {
    expect(
      placePhoneMenu({ screen, menuHeight: 900, owner: { top: 100, height: 50 }, landscapeWidth: 400 }),
    ).toMatchObject({
      top: 0,
      reversed: false,
    });
  });

  it("uses the finger alone when there is no owner", () => {
    expect(placePhoneMenu({ screen, menuHeight: 200, point: { x: 0, y: 120 }, landscapeWidth: 400 })).toMatchObject({
      top: 120,
    });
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
});
