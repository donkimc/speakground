# SpeakGround — simple plan

> **Locked on 2026-12-16.** Build in this folder. Use `speakground_old` as the reference, not as a second app.
>
> - First build includes the meetup app from the old code: board, photo album, placement practice, and QR check-in, plus the newer intro, invites, private chat, and study.
> - The host can create extra boards by giving each one a title.
> - QR check-in works only for a member the host has authorized.
> - Browser language chooses the page. Korean browsers get the whole page in Korean. Every other browser gets English. There is no on-page language switch.
> - The first visit asks about the login cookie. A person may refuse. Refusing means SpeakGround does not keep them signed in. The choice is saved in the browser, not as a tracking cookie.
> - At join, they choose whether email is okay for private messages, invitations, and group messages. All three may be off, and they can still join. They can change the choices later in settings. Mail goes out only when they are away from the site.
> - An invite includes a nickname, already filled in when that person joins. They can change the nickname (Korean is allowed) and the profile picture (a photo of their own, or a fruit from the list).



A private website for one English meetup. It works like a Karrot meetup page, but only for this group. The host is the only person who creates meetups and invites people. Members read the topic, use the chat, and study with AI.

This plan wins over older notes where they disagree. The first version does not include a photo album, a board, QR check-in, cohosts, payments, or a phone app.

## Who does what

**Host (you)**

- Create a meetup: title, date, time, and place.
- Write the handout: background, a story, idioms, vocabulary, and discussion questions.
- Invite people by email.
- Press one button to make the study from that handout.
- The group chat for a meetup is created when you create the meetup. Members cannot create a group chat.

**Invited member**

- Join with email and a nickname. No password. A 6-digit code comes by email.
- See the schedule, the handout, and that meetup's group chat.
- Say "I'm coming" or "I can't".
- Start a private chat with one other member. Only those two people can read it. You do not see private chats.
- Study the topic: quiz, a short essay with a review, and past topics.

**Anyone who was not invited**

- They can ask for a code, but the home screen only says they need an invite.
- They cannot see topics, handouts, chats, or study.

## Joining

1. You type their email and press Invite. The site emails them.
2. They open the link and enter that same email.
3. They get a 6-digit code. It lasts 5 minutes, works once, and is stored scrambled.
4. They pick a nickname and agree to a short privacy note (what we store, and that the study text is sent to the AI).
5. They see the home screen.

There is no password and no Kakao login.

## A meetup

You fill in:

- Title, date, time, place
- Background
- A short story
- Idioms
- Vocabulary
- Discussion questions

Members see the date and title right away. They see the handout only after you press Publish. Publishing also opens that meetup's group chat.

You can add a picture to the meetup itself, such as the cafe or a simple poster. That picture shows on the schedule.

You can also add general photos after you meet, to show how the meetup went. You choose which of those appear on the main page. Photos of people are not public unless you mark them for the intro. Everyone else sees them only after they are invited.

## Study (DeepSeek)

You press "Make the study" after the handout is published. The server sends your handout to DeepSeek and saves:

- About 8 quiz questions
- 4 deeper questions, each with a model answer
- One essay prompt

Members then:

- Take the quiz one question at a time and see right or wrong immediately
- Open a deeper question, try an answer, then reveal the model answer
- Write a short essay and get a review: a comment, corrected sentences, and one thing to try next
- Open any past meetup and do the same again

The DeepSeek key stays on the server. It is never put in the website code or in git. The model only receives the handout, or the one essay being reviewed. It must return a fixed shape. If the shape is wrong, the site shows an error instead of the broken text.

## What people see

English only, with a small Korean hint under a word or sentence when it helps. The study screens look like a phone lesson: a progress bar, one task, and one big button at the bottom. Meetup screens use the same buttons and colors, in a simple list. The look is inspired by a lesson app's phone screen. It does not copy that app's mascot, name, or pictures.

The color is light blue. Buttons are a soft blue with dark text, so the words stay easy to read. The page behind them is a paler blue, and cards stay white. The font is IBM Plex Sans KR (SIL Open Font License), so English and Korean use one family. The logo is a light-blue circle with a dark S and a short ground line, next to the wordmark SpeakGround. A few simple icons mark the date, the handout, and chat. Mistakes stay on a warm panel so they do not look like the blue buttons.

**Design convention.** Keep Tailwind CSS. Do not add Bootstrap, Material, or Carbon as a second component kit. Colors, type, radius, and spacing live as tokens in `packages/ui`. Follow Tailwind’s spacing scale (4, 8, 12, 16…). One light blue, one font, one button style.

Borrow one idea from Material Design: name the colors by role. The page is the lightest surface, cards are white, and the button is the stronger light blue. That is how a light-blue site stays clear. IBM’s Carbon design system is the other match, because it uses this same font, but its components would replace Tailwind, so we do not adopt it.

Motion stays small. The logo and the main-page photos settle in once. The quiz bar fills once. The current topic on the path pulses twice. A button moves down when pressed. If the phone is set to reduce motion, none of this plays.

**Profile pictures.** Each person gets a fruit icon, not a photo. The host is a blueberry. Members get a fruit from a small set, such as peach or lemon. The same fruit stays with that person.

**First visit.** The public page explains what SpeakGround is and how it works: invite, email code, then the handout, chat, and study. A sign-in button is on that page. Under the steps, a few photos show how the meetup looks. Topics stay hidden until the person is invited.

## Build order

1. Public intro page, then email code, nickname, and the invite list. Uninvited people see a locked home.
2. You create a meetup. Members can say if they are coming.
3. You write and publish the handout. Invited members can read it.
4. Group chat for that meetup, then private chat between two members.
5. DeepSeek study: quiz, deeper questions, essay review, and the past-topic list.
6. The lesson look is in the first screens, not added at the end.

## Done when

- You can invite yourself on a second email, join with a code, and see a meetup you created.
- A second, uninvited email cannot open the handout or a chat.
- Two members can exchange a private message, and a third member cannot see it.
- You can publish a handout, make a quiz, and a member can finish the quiz and get an essay review.
