import { describe, expect, it } from "vitest";

import { placeLabel, placesFromNominatim, storedPoint } from "./places";

describe("placesFromNominatim", () => {
  it("reads a point and skips rows that are not usable", () => {
    expect(
      placesFromNominatim([
        { lat: "nope", lon: "127", display_name: "Bad" },
        { lat: "95", lon: "127", display_name: "Too far north" },
        {
          lat: "37.5",
          lon: "127.0",
          display_name: "Seoul Station, Seoul, South Korea",
          name: "Seoul Station",
        },
        { lat: "37.4", lon: "127.1", display_name: "Seoul, South Korea", name: "Cafe" },
      ]),
    ).toEqual([
      {
        label: "Seoul Station, Seoul, South Korea",
        latitude: 37.5,
        longitude: 127,
      },
      { label: "Cafe, Seoul, South Korea", latitude: 37.4, longitude: 127.1 },
    ]);
  });

  it("returns nothing for a payload that is not a list", () => {
    expect(placesFromNominatim({ display_name: "Seoul" })).toEqual([]);
  });

  it("keeps at most five places", () => {
    const rows = Array.from({ length: 6 }, (_, index) => ({
      lat: String(index),
      lon: "10",
      display_name: `Place ${index}`,
    }));
    expect(placesFromNominatim(rows)).toHaveLength(5);
  });
});

describe("placeLabel", () => {
  it("clips a long address on a comma so it fits the location field", () => {
    const display = `${"A".repeat(70)}, ${"B".repeat(70)}`;
    const label = placeLabel(undefined, display);
    expect(label).toBe("A".repeat(70));
    expect(label.length).toBeLessThanOrEqual(120);
  });
});

describe("storedPoint", () => {
  it("accepts a pair and rejects a missing or impossible one", () => {
    expect(storedPoint(37.5, 127)).toEqual({ latitude: 37.5, longitude: 127 });
    expect(storedPoint(null, 127)).toBeNull();
    expect(storedPoint(0, 0)).toEqual({ latitude: 0, longitude: 0 });
    expect(storedPoint(91, 0)).toBeNull();
  });
});
