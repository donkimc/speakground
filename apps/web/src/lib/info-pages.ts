import type { Locale } from "@fluentloop/core";

export type InfoSection = { heading: string; body: string };

export type InfoPageCopy = {
  title: string;
  sections: InfoSection[];
};

const how: Record<Locale, InfoPageCopy> = {
  en: {
    title: "How it works",
    sections: [
      {
        heading: "You get an invite",
        body: "The host adds your email and a nickname. Until then, the handout, chats, and study stay hidden.",
      },
      {
        heading: "You join with a code",
        body: "A 6-digit code comes by email. There is no password. You can change the nickname, including to Korean, and pick a fruit picture or upload your own.",
      },
      {
        heading: "You meet and study",
        body: "Open the meetup, the handout, the group chat, or a private chat. Then take the quiz and write a short essay. QR check-in works only after the host turns it on for you.",
      },
    ],
  },
  ko: {
    title: "이용 방법",
    sections: [
      {
        heading: "초대를 받습니다",
        body: "호스트가 이메일과 별명을 추가합니다. 그 전까지 유인물, 채팅, 공부는 보이지 않습니다.",
      },
      {
        heading: "코드로 가입합니다",
        body: "이메일로 숫자 6자리가 옵니다. 비밀번호는 없습니다. 별명은 한글로 바꿀 수 있고, 과일 그림이나 직접 올린 사진을 고를 수 있습니다.",
      },
      {
        heading: "만나고 공부합니다",
        body: "모임, 유인물, 그룹 채팅, 개인 채팅을 엽니다. 퀴즈를 풀고 짧은 글을 씁니다. QR 출석은 호스트가 켠 뒤에만 됩니다.",
      },
    ],
  },
};

const terms: Record<Locale, InfoPageCopy> = {
  en: {
    title: "Terms",
    sections: [
      {
        heading: "Who this is for",
        body: "SpeakGround is a private site for one adult English meetup. You confirm that you are an adult when you join.",
      },
      {
        heading: "The group",
        body: "The host invites members and can create meetups, boards, and group chats. Topics and messages stay inside the group. The host does not read private messages between members.",
      },
      {
        heading: "Your account",
        body: "You sign in with an email code. There is no password. You can refuse the login cookie, and then you will not stay signed in. The host can remove a member.",
      },
      {
        heading: "What you post",
        body: "Your nickname, chat, posts, and photos are visible to the group until they are deleted. Do not post anything you do not want the group to see.",
      },
    ],
  },
  ko: {
    title: "이용약관",
    sections: [
      {
        heading: "누구를 위한 곳인가",
        body: "SpeakGround는 성인 영어 모임 하나를 위한 비공개 사이트입니다. 가입하면 성인임을 확인합니다.",
      },
      {
        heading: "그룹",
        body: "호스트가 멤버를 초대하고 모임, 게시판, 그룹 채팅을 만듭니다. 주제와 메시지는 그룹 안에 있습니다. 호스트는 멤버끼리의 개인 메시지를 읽지 않습니다.",
      },
      {
        heading: "계정",
        body: "이메일 코드로 로그인합니다. 비밀번호는 없습니다. 로그인 쿠키를 거부하면 로그인 상태가 유지되지 않습니다. 호스트는 멤버를 내보낼 수 있습니다.",
      },
      {
        heading: "올리는 내용",
        body: "별명, 채팅, 글, 사진은 삭제 전까지 그룹에 보입니다. 그룹에 보이고 싶지 않은 내용은 올리지 마세요.",
      },
    ],
  },
};

const privacy: Record<Locale, InfoPageCopy> = {
  en: {
    title: "Privacy",
    sections: [
      {
        heading: "What we store",
        body: "We store your email, nickname, profile picture, meetup replies, meetup comments, chat, posts, photos you upload, which posts and meetups you opened or liked, and your sign-in times. Other members see the read, visit, and like counts, nicknames, and whether they can chat with you. The host can also see last login, meetup participation, English level, study counts, and sign-in times. We do not sell this information.",
      },
      {
        heading: "Cookies",
        body: "One cookie keeps you signed in. You can refuse it. A separate cookie remembers whether the page is in English or Korean. That choice is not used to track you.",
      },
      {
        heading: "What stays on your device",
        body: "Voice practice stays on your device and is not uploaded. Photo location data is removed before a picture is stored.",
      },
      {
        heading: "Where it is processed",
        body: "Hosting and AI processing may happen outside Korea. Email is sent only for the sign-in code, and for messages you opted in to while you are away.",
      },
    ],
  },
  ko: {
    title: "개인정보",
    sections: [
      {
        heading: "저장하는 것",
        body: "이메일, 별명, 프로필 그림, 모임 답변, 모임 댓글, 채팅, 글, 올린 사진, 어떤 글과 모임을 열거나 좋아했는지, 로그인한 때를 저장합니다. 다른 멤버는 읽음, 방문, 좋아요 수, 별명, 대화할 수 있는지를 봅니다. 호스트는 마지막 로그인, 모임 참여, 영어 레벨, 공부 횟수, 로그인한 때도 볼 수 있습니다. 이 정보를 팔지 않습니다.",
      },
      {
        heading: "쿠키",
        body: "쿠키 하나가 로그인을 유지합니다. 거부할 수 있습니다. 다른 쿠키는 페이지가 영어인지 한국어인지 기억합니다. 그 선택은 추적에 쓰지 않습니다.",
      },
      {
        heading: "기기에 남는 것",
        body: "음성 연습은 기기에 남고 업로드되지 않습니다. 사진의 위치 정보는 저장 전에 지웁니다.",
      },
      {
        heading: "처리되는 곳",
        body: "서버와 AI 처리는 한국 밖에서 이뤄질 수 있습니다. 이메일은 로그인 코드와, 자리를 비웠을 때 받기로 한 알림에만 보냅니다.",
      },
    ],
  },
};

export const INFO_PAGES = { how, terms, privacy };
