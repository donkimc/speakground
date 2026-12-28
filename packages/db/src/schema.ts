import { relations } from "drizzle-orm";
import {
  bigint,
  bigserial,
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/**
 * Better Auth core tables plus SpeakGround learner fields.
 * JS properties are camelCase; Postgres columns are snake_case (CLAUDE.md).
 */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  /** Public name shown in the group view when the learner opts in. */
  displayName: text("display_name"),
  /** When the learner accepted the beta consent screen. Null until onboarding. */
  consentedAt: timestamp("consented_at", { withTimezone: true }),
  showKorean: boolean("show_korean").notNull().default(true),
  leaderboardOptIn: boolean("leaderboard_opt_in").notNull().default(false),
  /** Invite code consumed at sign-up. Server-owned. */
  inviteCodeUsed: text("invite_code_used"),
  /** Fruit from the prepared list. Null when they use a custom photo in `image`. */
  profileFruit: text("profile_fruit"),
  /** Opt-in mail. All off still allows joining. */
  emailPrivate: boolean("email_private").notNull().default(false),
  emailInvites: boolean("email_invites").notNull().default(false),
  emailGroup: boolean("email_group").notNull().default(false),
  /**
   * Band from settings or a study quiz (core LEVEL_BANDS). Null until then:
   * readers use skill ratings, or B1 when the member has none.
   */
  englishLevel: text("english_level"),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

/**
 * A meetup group. The app runs one group today; every group-owned row carries
 * `group_id` so more groups can be added without a rewrite.
 */
export const groups = pgTable("groups", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  intro: text("intro").notNull().default(""),
  /** "invite" or "approval" (see core JOIN_MODES). */
  joinMode: text("join_mode").notNull().default("invite"),
  /**
   * True after the three generated homepage pictures have been inserted once.
   * Removing a slide does not clear this, so they are not added back.
   */
  homeStockSeeded: boolean("home_stock_seeded").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** One row per person per group. `role` and `status` follow core ROLES and MEMBER_STATUSES. */
export const groupMembers = pgTable(
  "group_members",
  {
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("member"),
    status: text("status").notNull(),
    joinAnswers: jsonb("join_answers").notNull().default([]),
    appliedAt: timestamp("applied_at", { withTimezone: true }).notNull().defaultNow(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewedBy: text("reviewed_by").references(() => user.id, { onDelete: "set null" }),
    /** Host turns this on before the member can check in with a QR code. */
    qrAuthorized: boolean("qr_authorized").notNull().default(false),
  },
  (table) => [
    primaryKey({ columns: [table.groupId, table.userId] }),
    index("group_members_group_status_idx").on(table.groupId, table.status),
  ],
);

/** Questions a new member answers when the group uses approval joins. */
export const joinQuestions = pgTable(
  "join_questions",
  {
    id: text("id").primaryKey(),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    text: text("text").notNull(),
    required: boolean("required").notNull().default(true),
  },
  (table) => [index("join_questions_group_idx").on(table.groupId, table.position)],
);

/** A meetup. Events in one recurring series share `series_id`. */
export const events = pgTable(
  "events",
  {
    id: text("id").primaryKey(),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    seriesId: text("series_id"),
    title: text("title").notNull(),
    /** The conversation topic. Drives the study pack for this meetup. */
    topic: text("topic").notNull().default(""),
    description: text("description").notNull().default(""),
    location: text("location").notNull().default(""),
    /** WGS84 point for `location`, when a place was geocoded. Null on older events. */
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    /** Participation seats. Null means no limit. */
    capacity: integer("capacity"),
    /**
     * Audit seats. Null means no limit. 0 means nobody can audit.
     * New meetups start unlimited. Older meetups may still be 0 until a host opens them.
     */
    auditCapacity: integer("audit_capacity"),
    /** "public" (every member) or "private" (invited people and hosts). */
    visibility: text("visibility").notNull().default("public"),
    /** "in_person" or "online". */
    format: text("format").notNull().default("in_person"),
    /** Call link for an online meetup. Empty for an in-person meetup. */
    meetingUrl: text("meeting_url").notNull().default(""),
    /** Markdown handout. Empty when the written details are the handout. */
    handoutMd: text("handout_md").notNull().default(""),
    /** "scheduled" or "cancelled". */
    status: text("status").notNull().default("scheduled"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("events_group_starts_idx").on(table.groupId, table.startsAt)],
);

/** One RSVP per person per event: going, waitlist or cancelled. */
export const eventRsvps = pgTable(
  "event_rsvps",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: text("status").notNull(),
    /** When the person last asked for a seat. Orders the waitlist. */
    requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
    /** A host removed this person. They cannot take a seat again. */
    removedByHost: boolean("removed_by_host").notNull().default(false),
    /** "participation" (live meetup) or "audit" (study the topic). */
    attendance: text("attendance").notNull().default("participation"),
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.userId] }),
    index("event_rsvps_user_idx").on(table.userId),
  ],
);

/**
 * Hosts of one meetup. This is not a group admin role.
 * The creator is always included. They can name other people who are going.
 */
export const eventHosts = pgTable(
  "event_hosts",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    assignedBy: text("assigned_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.userId] })],
);

/** People invited to a private meetup. Public meetups do not use this table. */
export const eventInvites = pgTable(
  "event_invites",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    invitedBy: text("invited_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.userId] })],
);

/**
 * One pasted AI-voice feedback per person per meetup.
 * `study` is the customized pack made from that feedback.
 */
export const eventTalkSessions = pgTable(
  "event_talk_sessions",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    feedback: text("feedback").notNull(),
    level: text("level").notNull(),
    study: jsonb("study").notNull(),
    promptId: text("prompt_id").notNull(),
    model: text("model").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.userId] })],
);

/**
 * A private topic conversation between one participant and the AI.
 * It opens after the study pack exists. Messages stay with that person.
 */
export const eventAiMessages = pgTable(
  "event_ai_messages",
  {
    id: text("id").primaryKey(),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** "user" or "assistant". */
    role: text("role").notNull(),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("event_ai_messages_thread_idx").on(table.eventId, table.userId, table.createdAt),
  ],
);

/** A PDF, slide deck, or other file attached to one meetup. */
export const eventFiles = pgTable(
  "event_files",
  {
    id: text("id").primaryKey(),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    uploaderId: text("uploader_id").references(() => user.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    contentType: text("content_type").notNull(),
    byteSize: integer("byte_size").notNull(),
    bucketKey: text("bucket_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("event_files_event_idx").on(table.eventId, table.createdAt)],
);

/** Who was at a meetup. `method` is "qr" (scanned) or "manual" (host marked). */
export const attendance = pgTable(
  "attendance",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    method: text("method").notNull(),
    checkedInAt: timestamp("checked_in_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.userId] }),
    index("attendance_user_idx").on(table.userId),
  ],
);

/**
 * The study pack for one meetup: words, idioms, discussion questions and a quiz.
 * Generated as a draft; members see it once a host publishes it.
 */
export const eventStudyPacks = pgTable("event_study_packs", {
  eventId: text("event_id")
    .primaryKey()
    .references(() => events.id, { onDelete: "cascade" }),
  groupId: text("group_id")
    .notNull()
    .references(() => groups.id, { onDelete: "cascade" }),
  /** The topic the pack was generated from. */
  topic: text("topic").notNull(),
  /** "draft" or "published". */
  status: text("status").notNull(),
  /** Includes the quiz answer key. Never sent to members before they answer. */
  content: jsonb("content").notNull(),
  promptId: text("prompt_id").notNull(),
  model: text("model").notNull(),
  /** Spoken-conversation prompt made with this pack from the host's instructions. */
  voicePrompt: text("voice_prompt").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  publishedAt: timestamp("published_at", { withTimezone: true }),
});

/**
 * One group review of a meetup transcript. The transcript is text pasted from
 * a recording app. `content` is the expression, vocabulary, and discussion review.
 */
export const eventConversationReviews = pgTable("event_conversation_reviews", {
  eventId: text("event_id")
    .primaryKey()
    .references(() => events.id, { onDelete: "cascade" }),
  groupId: text("group_id")
    .notNull()
    .references(() => groups.id, { onDelete: "cascade" }),
  transcript: text("transcript").notNull(),
  content: jsonb("content").notNull(),
  promptId: text("prompt_id").notNull(),
  model: text("model").notNull(),
  uploadedBy: text("uploaded_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** A member's one quiz attempt on a meetup's study pack. */
export const studyQuizResponses = pgTable(
  "study_quiz_responses",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => eventStudyPacks.eventId, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    answers: jsonb("answers").notNull(),
    score: integer("score").notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.userId] })],
);

/** A chat room: the group, one per event, or a private chat between two members. */
export const chatRooms = pgTable(
  "chat_rooms",
  {
    id: text("id").primaryKey(),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    /** "group", "event", or "direct". */
    kind: text("kind").notNull(),
    eventId: text("event_id").references(() => events.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("chat_rooms_event_uidx").on(table.eventId),
    index("chat_rooms_group_kind_idx").on(table.groupId, table.kind),
  ],
);

/**
 * One private chat per pair in a group. `status` is pending until the other
 * person accepts, unless a host opened it.
 */
export const directChats = pgTable(
  "direct_chats",
  {
    id: text("id").primaryKey(),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    roomId: text("room_id")
      .notNull()
      .references(() => chatRooms.id, { onDelete: "cascade" }),
    userLow: text("user_low")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    userHigh: text("user_high")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    requesterId: text("requester_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: text("status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("direct_chats_pair_uidx").on(table.groupId, table.userLow, table.userHigh),
    uniqueIndex("direct_chats_room_uidx").on(table.roomId),
  ],
);

/**
 * Chat messages. Ids only grow, so they double as SSE event ids for resuming.
 * `user_id` becomes null when the author deletes their account.
 */
export const chatMessages = pgTable(
  "chat_messages",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    roomId: text("room_id")
      .notNull()
      .references(() => chatRooms.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("chat_messages_room_id_idx").on(table.roomId, table.id),
    index("chat_messages_user_created_idx").on(table.userId, table.createdAt),
  ],
);

/** The last message each person has seen in each room. Drives unread counts. */
export const chatReads = pgTable(
  "chat_reads",
  {
    roomId: text("room_id")
      .notNull()
      .references(() => chatRooms.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    lastReadId: bigint("last_read_id", { mode: "number" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.roomId, table.userId] })],
);

/** Board posts. `author_id` becomes null when the author deletes their account. */
export const posts = pgTable(
  "posts",
  {
    id: text("id").primaryKey(),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    /** "notice", "welcome", "free" or "study" (core POST_CATEGORIES). */
    category: text("category").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    pinned: boolean("pinned").notNull().default(false),
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [index("posts_group_created_idx").on(table.groupId, table.createdAt)],
);

export const comments = pgTable(
  "comments",
  {
    id: text("id").primaryKey(),
    postId: text("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [index("comments_post_created_idx").on(table.postId, table.createdAt)],
);

/** One row per member who opened a post. */
export const postVisits = pgTable(
  "post_visits",
  {
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    postId: text("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    visitedAt: timestamp("visited_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.postId, table.userId] }),
    index("post_visits_group_idx").on(table.groupId),
  ],
);

/** One like per member on a post. */
export const postLikes = pgTable(
  "post_likes",
  {
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    postId: text("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.postId, table.userId] }),
    index("post_likes_group_idx").on(table.groupId),
  ],
);

/** One row per member who opened a meetup page. */
export const eventVisits = pgTable(
  "event_visits",
  {
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    visitedAt: timestamp("visited_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.userId] }),
    index("event_visits_group_idx").on(table.groupId),
  ],
);

/** One like per member on a meetup. */
export const eventLikes = pgTable(
  "event_likes",
  {
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.userId] }),
    index("event_likes_group_idx").on(table.groupId),
  ],
);

/**
 * Album photos. Bytes live in the bucket under `bucket_key` (full size) and
 * `thumb_key`; the app serves them only to members of the group.
 */
export const photos = pgTable(
  "photos",
  {
    id: text("id").primaryKey(),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    eventId: text("event_id").references(() => events.id, { onDelete: "set null" }),
    uploaderId: text("uploader_id").references(() => user.id, { onDelete: "set null" }),
    bucketKey: text("bucket_key").notNull(),
    thumbKey: text("thumb_key").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    caption: text("caption").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("photos_group_created_idx").on(table.groupId, table.createdAt),
    index("photos_uploader_idx").on(table.uploaderId),
  ],
);

/** A member comment on one album photo. */
export const photoComments = pgTable(
  "photo_comments",
  {
    id: text("id").primaryKey(),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    photoId: text("photo_id")
      .notNull()
      .references(() => photos.id, { onDelete: "cascade" }),
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [index("photo_comments_photo_created_idx").on(table.photoId, table.createdAt)],
);

/** A member comment on one meetup. Replies are not stored. */
export const eventComments = pgTable(
  "event_comments",
  {
    id: text("id").primaryKey(),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [index("event_comments_event_created_idx").on(table.eventId, table.createdAt)],
);

/**
 * Homepage carousel for one group, oldest first. `file` slides are public
 * pictures (no photo bucket). `photo` slides point at an album photo.
 */
export const homeSlides = pgTable(
  "home_slides",
  {
    id: text("id").primaryKey(),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    /** "file" or "photo". */
    kind: text("kind").notNull(),
    publicPath: text("public_path"),
    photoId: text("photo_id").references(() => photos.id, { onDelete: "cascade" }),
    alt: text("alt").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("home_slides_group_position_idx").on(table.groupId, table.position)],
);

/** Member reports of messages, posts or photos, for hosts to review. */
export const reports = pgTable(
  "reports",
  {
    id: text("id").primaryKey(),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    /** "message", "post", "comment" or "photo". */
    targetKind: text("target_kind").notNull(),
    targetId: text("target_id").notNull(),
    reporterId: text("reporter_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    reason: text("reason").notNull().default(""),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("reports_target_reporter_uidx").on(
      table.targetKind,
      table.targetId,
      table.reporterId,
    ),
    index("reports_group_open_idx").on(table.groupId, table.resolvedAt),
  ],
);

/** An email invite with the nickname the host chose. The member can change it later. */
export const memberInvites = pgTable(
  "member_invites",
  {
    id: text("id").primaryKey(),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    nickname: text("nickname").notNull(),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("member_invites_group_email_uidx").on(table.groupId, table.email)],
);

/** Extra boards the host names. The built-in categories stay as well. */
export const boards = pgTable(
  "boards",
  {
    id: text("id").primaryKey(),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("boards_group_idx").on(table.groupId)],
);

/** Group invite codes. Owner creates these via CLI; there is no admin UI. */
export const invites = pgTable("invites", {
  id: text("id").primaryKey(),
  groupId: text("group_id")
    .notNull()
    .references(() => groups.id, { onDelete: "cascade" }),
  code: text("code").notNull().unique(),
  maxUses: integer("max_uses").notNull().default(50),
  useCount: integer("use_count").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** One placement attempt. `state` is the core placement document. */
export const placementSessions = pgTable(
  "placement_sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: text("status").notNull(),
    state: jsonb("state").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [index("placement_sessions_user_id_idx").on(table.userId)],
);

/** Latest rating per skill. Written when a placement test is finished. */
export const skillEstimates = pgTable(
  "skill_estimates",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    skill: text("skill").notNull(),
    rating: doublePrecision("rating").notNull(),
    attempts: integer("attempts").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.skill] })],
);

/**
 * One shared practice set per level per Korea calendar day.
 * `items` includes the answer key and is not sent to the browser until scoring.
 */
export const dailySets = pgTable(
  "daily_sets",
  {
    id: text("id").primaryKey(),
    level: text("level").notNull(),
    topic: text("topic").notNull(),
    practiceDate: text("practice_date").notNull(),
    items: jsonb("items").notNull(),
    writing: jsonb("writing").notNull(),
    promptId: text("prompt_id").notNull(),
    model: text("model").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("daily_sets_level_date_uidx").on(table.level, table.practiceDate)],
);

/** A learner's answers for one daily set. One attempt. */
export const practiceResponses = pgTable(
  "practice_responses",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    dailySetId: text("daily_set_id")
      .notNull()
      .references(() => dailySets.id, { onDelete: "cascade" }),
    answers: jsonb("answers").notNull(),
    score: integer("score").notNull(),
    writing: text("writing"),
    writingFeedback: jsonb("writing_feedback"),
    completedAt: timestamp("completed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.dailySetId] })],
);

/** One flag per learner per question: wrong, too hard, or too easy. */
export const itemFeedback = pgTable(
  "item_feedback",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    dailySetId: text("daily_set_id")
      .notNull()
      .references(() => dailySets.id, { onDelete: "cascade" }),
    itemIndex: integer("item_index").notNull(),
    kind: text("kind").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.dailySetId, table.itemIndex] })],
);

/** A phrase the learner missed or corrected. Reviewed on a widening schedule. */
export const notebookEntries = pgTable(
  "notebook_entries",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    term: text("term").notNull(),
    termKey: text("term_key").notNull(),
    meaningKo: text("meaning_ko").notNull(),
    example: text("example").notNull(),
    intervalDays: integer("interval_days").notNull(),
    dueOn: text("due_on").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("notebook_entries_user_term_uidx").on(table.userId, table.termKey),
    index("notebook_entries_user_due_idx").on(table.userId, table.dueOn),
  ],
);

/** Shared syllabus. Not learner data. Seeded from the core curriculum catalog. */
export const curriculumNodes = pgTable("curriculum_nodes", {
  id: text("id").primaryKey(),
  level: text("level").notNull(),
  skill: text("skill").notNull(),
  topic: text("topic").notNull(),
  title: text("title").notNull(),
  korean: text("korean").notNull(),
  summary: text("summary").notNull(),
  headwords: jsonb("headwords").notNull(),
});

export const userRelations = relations(user, ({ many }) => ({
  sessions: many(session),
  accounts: many(account),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, {
    fields: [account.userId],
    references: [user.id],
  }),
}));

/** A bearer token an AI agent uses for the MCP endpoint. Only its SHA-256 hash is stored. */
export const agentTokens = pgTable(
  "agent_tokens",
  {
    id: text("id").primaryKey(),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** "host" or "practice" (see core AGENT_SCOPES). */
    scope: text("scope").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    tokenPrefix: text("token_prefix").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    minuteStart: timestamp("minute_start", { withTimezone: true }),
    minuteCount: integer("minute_count").notNull().default(0),
    dayStart: timestamp("day_start", { withTimezone: true }),
    dayCount: integer("day_count").notNull().default(0),
  },
  (table) => [index("agent_tokens_group_idx").on(table.groupId, table.createdAt)],
);

/** One write made through the MCP endpoint. `request_id` makes retries safe. */
export const agentActions = pgTable(
  "agent_actions",
  {
    id: text("id").primaryKey(),
    tokenId: text("token_id")
      .notNull()
      .references(() => agentTokens.id, { onDelete: "cascade" }),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    tool: text("tool").notNull(),
    requestId: text("request_id"),
    /** "pending", "ok", or "error". */
    status: text("status").notNull(),
    targetId: text("target_id"),
    result: jsonb("result"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("agent_actions_token_request_idx").on(table.tokenId, table.requestId),
    index("agent_actions_group_created_idx").on(table.groupId, table.createdAt),
  ],
);

export const schema = {
  user,
  session,
  account,
  verification,
  groups,
  groupMembers,
  joinQuestions,
  events,
  eventRsvps,
  eventHosts,
  eventInvites,
  eventTalkSessions,
  eventAiMessages,
  eventFiles,
  attendance,
  eventStudyPacks,
  eventConversationReviews,
  studyQuizResponses,
  chatRooms,
  directChats,
  chatMessages,
  chatReads,
  posts,
  comments,
  postVisits,
  postLikes,
  eventVisits,
  eventLikes,
  photos,
  photoComments,
  eventComments,
  homeSlides,
  reports,
  invites,
  memberInvites,
  boards,
  placementSessions,
  skillEstimates,
  dailySets,
  practiceResponses,
  notebookEntries,
  itemFeedback,
  curriculumNodes,
  agentTokens,
  agentActions,
  userRelations,
  sessionRelations,
  accountRelations,
};
