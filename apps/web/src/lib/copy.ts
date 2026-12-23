import { type Locale, localeFromLanguageTags } from "@fluentloop/core";

export type AppCopy = {
  cookieTitle: string;
  cookieBody: string;
  cookieAccept: string;
  cookieRefuse: string;
  cookieBlocked: string;
  joinTitle: string;
  loginTitle: string;
  codeTitle: string;
  codeHelp: string;
  emailLabel: string;
  codeLabel: string;
  sendCode: string;
  verify: string;
  wait: string;
  resend: string;
  changeEmail: string;
  codeError: string;
  sendError: string;
  busyError: string;
  reachError: string;
  nickLabel: string;
  almost: string;
  nickHelp: string;
  mailLegend: string;
  mailPrivate: string;
  mailInvite: string;
  mailGroup: string;
  fruitLegend: string;
  joinGroup: string;
  saving: string;
  consent: string;
  introEyebrow: string;
  introTitle: string;
  introBody: string;
  introEnter: string;
  introSignIn: string;
  introFinish: string;
  step1Title: string;
  step1Body: string;
  step2Title: string;
  step2Body: string;
  step3Title: string;
  step3Body: string;
  showcaseTitle: string;
  photoCafe: string;
  photoHandout: string;
  photoAfter: string;
  footerContact: string;
  footerTerms: string;
  footerPrivacy: string;
  footerHow: string;
  footerAddApp: string;
  footerMadeByBefore: string;
  footerMadeByName: string;
  footerMadeByAfter: string;
  home: string;
  events: string;
  chat: string;
  board: string;
  study: string;
  me: string;
  all: string;
  upcomingEvents: string;
  newChat: string;
  newStudy: string;
  meetupStudy: string;
  leaveChat: string;
  createMeetup: string;
  newPost: string;
  todaysPractice: string;
  notebook: string;
  progress: string;
  hostTools: string;
  placementTest: string;
  end: string;
};

const en: AppCopy = {
  cookieTitle: "Login cookie",
  cookieBody:
    "SpeakGround uses one cookie to keep you signed in. You can refuse. If you refuse, you can read the public page, but you will not stay signed in.",
  cookieAccept: "Allow the login cookie",
  cookieRefuse: "Refuse",
  cookieBlocked: "Allow the login cookie before signing in.",
  joinTitle: "Join SpeakGround",
  loginTitle: "Log in",
  codeTitle: "Check your email",
  codeHelp: "Enter the six-digit code sent to {email}. It expires in five minutes.",
  emailLabel: "Email address",
  codeLabel: "Sign-in code",
  sendCode: "Email me a code",
  verify: "Verify code",
  wait: "Please wait…",
  resend: "Resend code",
  changeEmail: "Change email",
  codeError: "That code could not be verified. Check the digits or request a fresh code.",
  sendError: "Could not send a code. Please try again shortly.",
  busyError: "Too many tries just now. Wait a minute and try again.",
  reachError: "Could not reach SpeakGround. Please try again.",
  nickLabel: "Nickname",
  almost: "Almost ready",
  nickHelp: "This is the name other members will see. Korean is fine. You can change it later.",
  mailLegend: "Email while you are away",
  mailPrivate: "Private messages",
  mailInvite: "Invitations",
  mailGroup: "Group messages",
  fruitLegend: "Profile picture",
  joinGroup: "Join the group",
  saving: "Saving…",
  consent:
    "By joining, you confirm that you are an adult. SpeakGround stores your email, nickname, and meetup activity. Chat, posts, and photos are visible to the group until deleted. Hosting and AI processing may happen outside Korea.",
  introEyebrow: "One English meetup",
  introTitle: "A private home for the group.",
  introBody:
    "SpeakGround keeps the schedule, the topic, and the practice in one place. The host writes the background, a story, idioms, vocabulary, and questions. Invited members read the handout, talk, and study.",
  introEnter: "Enter with your email",
  introSignIn: "Sign in",
  introFinish: "Finish setup",
  step1Title: "1. You get an invite",
  step1Body: "The host adds your email. Until then, topics and chats stay hidden.",
  step2Title: "2. You join with a code",
  step2Body: "A 6-digit code comes by email. You pick a nickname. There is no password.",
  step3Title: "3. You meet and study",
  step3Body:
    "Open the handout, the group chat, or a private chat. Then take the quiz and write a short essay.",
  showcaseTitle: "How we meet",
  photoCafe: "Saturday at the cafe",
  photoHandout: "The handout on the table",
  photoAfter: "After the meetup",
  footerContact: "Contact us",
  footerTerms: "Terms",
  footerPrivacy: "Privacy",
  footerHow: "How it works",
  footerAddApp: "Add as an app",
  footerMadeByBefore: "Made by ",
  footerMadeByName: "IntoSignal",
  footerMadeByAfter: "",
  home: "Home",
  events: "Events",
  chat: "Chat",
  board: "Board",
  study: "Study",
  me: "Me",
  all: "All",
  upcomingEvents: "Upcoming events",
  newChat: "New chat",
  newStudy: "New study",
  meetupStudy: "Meetup study",
  leaveChat: "Leave chat",
  createMeetup: "Create meetup",
  newPost: "New post",
  todaysPractice: "Today's practice",
  notebook: "Notebook",
  progress: "Progress",
  hostTools: "Host tools",
  placementTest: "Placement test",
  end: "End",
};

const ko: AppCopy = {
  cookieTitle: "로그인 쿠키",
  cookieBody:
    "SpeakGround는 로그인을 유지하려고 쿠키 하나를 사용합니다. 거부할 수 있습니다. 거부하면 공개 페이지는 볼 수 있지만 로그인 상태는 유지되지 않습니다.",
  cookieAccept: "로그인 쿠키 허용",
  cookieRefuse: "거부",
  cookieBlocked: "로그인하기 전에 로그인 쿠키를 허용해 주세요.",
  joinTitle: "SpeakGround 가입",
  loginTitle: "로그인",
  codeTitle: "이메일을 확인하세요",
  codeHelp: "{email}로 보낸 숫자 6자리를 입력하세요. 5분 후 만료됩니다.",
  emailLabel: "이메일",
  codeLabel: "인증 코드",
  sendCode: "코드 받기",
  verify: "코드 확인",
  wait: "잠시만요…",
  resend: "코드 다시 보내기",
  changeEmail: "이메일 변경",
  codeError: "코드를 확인하지 못했습니다. 숫자를 확인하거나 새 코드를 요청하세요.",
  sendError: "코드를 보내지 못했습니다. 잠시 후 다시 시도하세요.",
  busyError: "요청이 잠시 몰렸습니다. 1분 뒤에 다시 시도하세요.",
  reachError: "SpeakGround에 연결하지 못했습니다. 다시 시도하세요.",
  nickLabel: "별명",
  almost: "거의 다 됐습니다",
  nickHelp: "다른 멤버에게 보이는 이름입니다. 한글을 써도 됩니다. 나중에 바꿀 수 있습니다.",
  mailLegend: "자리를 비웠을 때 이메일",
  mailPrivate: "개인 메시지",
  mailInvite: "초대",
  mailGroup: "그룹 메시지",
  fruitLegend: "프로필 그림",
  joinGroup: "그룹 가입",
  saving: "저장 중…",
  consent:
    "가입하면 성인임을 확인합니다. SpeakGround는 이메일, 별명, 모임 활동을 저장합니다. 채팅, 글, 사진은 삭제 전까지 그룹에 보입니다. 서버와 AI 처리는 한국 밖에서 이뤄질 수 있습니다.",
  introEyebrow: "영어 모임 하나",
  introTitle: "그룹만을 위한 비공개 공간.",
  introBody:
    "SpeakGround는 일정, 주제, 연습을 한곳에 둡니다. 호스트가 배경, 이야기, 관용구, 단어, 질문을 씁니다. 초대받은 멤버가 유인물을 읽고, 이야기하고, 공부합니다.",
  introEnter: "이메일로 들어가기",
  introSignIn: "로그인",
  introFinish: "가입 마치기",
  step1Title: "1. 초대를 받습니다",
  step1Body: "호스트가 이메일을 추가합니다. 그 전까지 주제와 채팅은 보이지 않습니다.",
  step2Title: "2. 코드로 가입합니다",
  step2Body: "이메일로 숫자 6자리가 옵니다. 별명을 고릅니다. 비밀번호는 없습니다.",
  step3Title: "3. 만나고 공부합니다",
  step3Body: "유인물, 그룹 채팅, 개인 채팅을 엽니다. 퀴즈를 풀고 짧은 글을 씁니다.",
  showcaseTitle: "우리가 만나는 모습",
  photoCafe: "토요일, 카페에서",
  photoHandout: "테이블 위의 유인물",
  photoAfter: "모임이 끝난 뒤",
  footerContact: "문의하기",
  footerTerms: "이용약관",
  footerPrivacy: "개인정보",
  footerHow: "이용 방법",
  footerAddApp: "앱으로 추가",
  footerMadeByBefore: "",
  footerMadeByName: "IntoSignal",
  footerMadeByAfter: "이 만들었습니다",
  home: "홈",
  events: "모임",
  chat: "채팅",
  board: "게시판",
  study: "공부",
  me: "나",
  all: "전체",
  upcomingEvents: "다가오는 모임",
  newChat: "새 채팅",
  newStudy: "새 공부",
  meetupStudy: "모임 공부",
  leaveChat: "채팅 나가기",
  createMeetup: "모임 만들기",
  newPost: "새 글",
  todaysPractice: "오늘의 연습",
  notebook: "노트",
  progress: "진도",
  hostTools: "호스트 도구",
  placementTest: "레벨 테스트",
  end: "닫기",
};

export const COPY: Record<Locale, AppCopy> = { en, ko };

export function localeFromHeader(header: string | null): Locale {
  if (!header) return "en";
  const tags = header
    .split(",")
    .map((part) => part.split(";")[0]?.trim() ?? "")
    .filter(Boolean);
  return localeFromLanguageTags(tags);
}
