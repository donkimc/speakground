import type { Locale } from "@fluentloop/core";

export type InstallCopy = {
  title: string;
  body: string;
  iphoneTitle: string;
  iphoneSteps: readonly [string, string, string];
  iphoneAlts: readonly [string, string, string];
  androidTitle: string;
  androidSteps: readonly [string, string, string];
  androidAlts: readonly [string, string, string];
  androidButton: string;
  androidReady: string;
  androidInstalled: string;
  androidFallback: string;
  androidMeFallback: string;
  iphoneLink: string;
  sectionTitle: string;
};

const en: InstallCopy = {
  title: "Add SpeakGround as an app",
  body: "Put SpeakGround on your home screen so it opens like an app.",
  iphoneTitle: "iPhone",
  iphoneSteps: [
    "Open speakground.club in Safari. Tap the Share button.",
    "Tap Add to Home Screen.",
    "Tap Add. SpeakGround appears on your Home Screen.",
  ],
  iphoneAlts: [
    "Safari on iPhone with the Share button",
    "The Share sheet with Add to Home Screen",
    "The Add to Home Screen confirmation",
  ],
  androidTitle: "Android",
  androidSteps: [
    "Open speakground.club in Chrome. Tap the menu.",
    "Tap Install app, or Add to Home screen.",
    "SpeakGround appears on your home screen.",
  ],
  androidAlts: [
    "Chrome on Android with the menu button",
    "The Chrome menu with Install app",
    "The Android home screen with SpeakGround",
  ],
  androidButton: "Add to home screen",
  androidReady: "Tap the button to add SpeakGround to this phone.",
  androidInstalled: "SpeakGround is already on this home screen.",
  androidFallback: "If the button does not open a prompt, follow the pictures below.",
  androidMeFallback: "If the button does not open a prompt, open Add as an app for the pictures.",
  iphoneLink: "How to add as an app on iPhone and Android",
  sectionTitle: "Add as an app",
};

const ko: InstallCopy = {
  title: "SpeakGround를 앱으로 추가",
  body: "홈 화면에 두면 SpeakGround를 앱처럼 열 수 있습니다.",
  iphoneTitle: "아이폰",
  iphoneSteps: [
    "Safari에서 speakground.club을 엽니다. 공유 버튼을 누릅니다.",
    "홈 화면에 추가를 누릅니다.",
    "추가를 누르면 홈 화면에 SpeakGround가 생깁니다.",
  ],
  iphoneAlts: [
    "아이폰 Safari의 공유 버튼",
    "홈 화면에 추가가 있는 공유 화면",
    "홈 화면에 추가 확인 화면",
  ],
  androidTitle: "안드로이드",
  androidSteps: [
    "Chrome에서 speakground.club을 엽니다. 메뉴를 누릅니다.",
    "앱 설치 또는 홈 화면에 추가를 누릅니다.",
    "홈 화면에 SpeakGround가 생깁니다.",
  ],
  androidAlts: [
    "안드로이드 Chrome의 메뉴 버튼",
    "앱 설치가 있는 Chrome 메뉴",
    "SpeakGround가 있는 안드로이드 홈 화면",
  ],
  androidButton: "홈 화면에 추가",
  androidReady: "버튼을 누르면 이 휴대폰에 SpeakGround를 추가합니다.",
  androidInstalled: "SpeakGround가 이미 이 홈 화면에 있습니다.",
  androidFallback: "버튼이 안내 창을 열지 않으면 아래 그림을 따라 하세요.",
  androidMeFallback: "버튼이 안내 창을 열지 않으면 앱으로 추가에서 그림을 보세요.",
  iphoneLink: "아이폰과 안드로이드에 앱으로 추가하는 방법",
  sectionTitle: "앱으로 추가",
};

export const INSTALL_COPY: Record<Locale, InstallCopy> = { en, ko };
