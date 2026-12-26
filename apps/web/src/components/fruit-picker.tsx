"use client";

import { type Locale, PROFILE_FRUITS, type ProfileFruit } from "@fluentloop/core";

import { FruitIcon } from "@/components/fruit-icon";

const FRUIT_NAME: Record<Locale, Record<ProfileFruit, string>> = {
  en: {
    blueberry: "Blueberry",
    peach: "Peach",
    lemon: "Lemon",
    apple: "Apple",
    grape: "Grape",
    pear: "Pear",
    star: "Star",
    flower: "Flower",
    moon: "Moon",
    cloud: "Cloud",
    clover: "Clover",
    gem: "Gem",
  },
  ko: {
    blueberry: "블루베리",
    peach: "복숭아",
    lemon: "레몬",
    apple: "사과",
    grape: "포도",
    pear: "배",
    star: "별",
    flower: "꽃",
    moon: "달",
    cloud: "구름",
    clover: "클로버",
    gem: "보석",
  },
};

export function fruitLabel(locale: Locale, fruit: ProfileFruit): string {
  return FRUIT_NAME[locale][fruit];
}

export function FruitPicker({
  locale,
  legend,
  name,
  value,
  onChange,
}: {
  locale: Locale;
  legend: string;
  name: string;
  value: ProfileFruit | null;
  onChange: (fruit: ProfileFruit) => void;
}) {
  const names = FRUIT_NAME[locale];
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{legend}</legend>
      <div className="grid grid-cols-4 gap-2">
        {PROFILE_FRUITS.map((fruit) => {
          const selected = value === fruit;
          return (
            <label
              key={fruit}
              className={
                selected
                  ? "flex cursor-pointer flex-col items-center gap-1 rounded-[14px] border-2 border-accent-foreground bg-accent px-2 py-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
                  : "flex cursor-pointer flex-col items-center gap-1 rounded-[14px] border-2 border-border bg-card px-2 py-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
              }
            >
              <input
                type="radio"
                name={name}
                value={fruit}
                aria-label={names[fruit]}
                checked={selected}
                onChange={() => onChange(fruit)}
                onClick={() => onChange(fruit)}
                className="sr-only"
              />
              <FruitIcon fruit={fruit} />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
