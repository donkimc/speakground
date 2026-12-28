import {
  STUDY_PACK_PROMPT_ID,
  studyPackInput,
  studyPackSchema,
  studyPackSystemPrompt,
} from "@fluentloop/ai";
import {
  CHAT_MESSAGE_MAX,
  EVENT_VISIBILITIES,
  HANDOUT_MAX,
  MEETUP_FORMATS,
  POST_BODY_MAX,
  POST_CATEGORIES,
  POST_TITLE_MAX,
  REPEATS,
  toKoreaDateTimeInput,
} from "@fluentloop/core";
import { ensureGroupRoom, findStudyPack } from "@fluentloop/db";
import { z } from "zod";

import { createPost } from "../board";
import { eventRoomId, sendMessage } from "../chat";
import { getDb } from "../db";
import {
  createEvents,
  createEventSchema,
  editEvent,
  type EventInput,
  eventInputSchema,
  loadEventDetail,
  loadEventRows,
  saveEventHandout,
  visibleEvent,
} from "../events";
import { importStudyPack } from "../study";
import { done, fail, type McpTool, readTool, writeTool, zodProblems } from "./tool";

const eventId = z.string().trim().min(1).max(100).describe("Event id from list_events.");
const missingEvent = () => fail("This event no longer exists.");

const eventFields = {
  title: z.string().trim().min(2).max(80),
  topic: z.string().trim().max(120).describe("The conversation topic for this meetup."),
  description: z.string().trim().max(2000).describe("Short summary shown on the event page."),
  startsAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Use Korea time like 2027-01-31T19:00.")
    .describe("Start time in Korea time, as YYYY-MM-DDTHH:MM."),
  durationMinutes: z.number().int().min(30).max(600),
  format: z.enum(MEETUP_FORMATS),
  visibility: z.enum(EVENT_VISIBILITIES),
  location: z.string().trim().max(120).describe("Place for an in-person meetup."),
  meetingUrl: z.string().trim().max(500).describe("https call link for an online meetup."),
  capacity: z.number().int().min(2).max(300).nullable().describe("Seats. Null means no limit."),
  auditCapacity: z
    .number()
    .int()
    .min(0)
    .max(300)
    .nullable()
    .describe("Audit seats. Null means no limit and 0 closes audit."),
};

const handoutMd = z.string().max(HANDOUT_MAX).describe("Markdown handout for the meetup.");

const EVENT_DEFAULTS = {
  topic: "",
  description: "",
  handoutMd: "",
  format: "in_person",
  visibility: "public",
  meetingUrl: "",
  location: "",
  latitude: null,
  longitude: null,
  durationMinutes: 120,
  capacity: null,
  auditCapacity: null,
  repeat: "once",
  count: 1,
} satisfies Omit<z.input<typeof createEventSchema>, "title" | "startsAt">;

function optionalFields() {
  return {
    title: eventFields.title.optional(),
    topic: eventFields.topic.optional(),
    description: eventFields.description.optional(),
    startsAt: eventFields.startsAt.optional(),
    durationMinutes: eventFields.durationMinutes.optional(),
    format: eventFields.format.optional(),
    visibility: eventFields.visibility.optional(),
    location: eventFields.location.optional(),
    meetingUrl: eventFields.meetingUrl.optional(),
    capacity: eventFields.capacity.optional(),
    auditCapacity: eventFields.auditCapacity.optional(),
  };
}

function sentFields(input: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(input).filter(
      ([key, value]) => value !== undefined && key !== "requestId" && key !== "eventId",
    ),
  );
}

export const hostTools: McpTool[] = [
  readTool({
    name: "list_events",
    description:
      "List SpeakGround meetups with times, places, and seat counts. Use get_event for the handout.",
    input: {
      when: z.enum(["upcoming", "past"]).default("upcoming"),
      limit: z.number().int().min(1).max(20).default(10),
    },
    run: async ({ member, link }, input) => {
      const rows = await loadEventRows(member, input.when, input.limit);
      return done({
        events: rows.map(({ row, going }) => ({
          id: row.id,
          title: row.title,
          topic: row.topic,
          description: row.description,
          startsAt: toKoreaDateTimeInput(row.startsAt),
          durationMinutes: Math.round((row.endsAt.getTime() - row.startsAt.getTime()) / 60000),
          format: row.format,
          visibility: row.visibility,
          location: row.location,
          cancelled: row.status === "cancelled",
          capacity: row.capacity,
          auditCapacity: row.auditCapacity,
          going,
          hasHandout: row.handoutMd.trim().length > 0,
          url: link(`/events/${row.id}`),
        })),
      });
    },
  }),

  readTool({
    name: "get_event",
    description: "Get one meetup's details, Markdown handout, seat counts, and study pack status.",
    input: { eventId },
    run: async ({ member, link }, input) => {
      const event = await loadEventDetail(member, input.eventId);
      if (!event) return missingEvent();
      const pack = await findStudyPack(getDb(), member.groupId, event.id);
      const { latitude: _latitude, longitude: _longitude, ...form } = event.form;
      return done({
        id: event.id,
        ...form,
        cancelled: event.cancelled,
        going: event.going,
        auditing: event.goingPeople.filter((person) => person.attendance === "audit").length,
        waitlist: event.waitlist.length,
        studyPack: pack?.status ?? "none",
        url: link(`/events/${event.id}`),
      });
    },
  }),

  writeTool({
    name: "create_event",
    description:
      "Create and publish a meetup on SpeakGround. Only title and startsAt are required.",
    input: {
      ...optionalFields(),
      title: eventFields.title,
      startsAt: eventFields.startsAt,
      handoutMd: handoutMd.optional(),
      repeat: z.enum(REPEATS).optional(),
      count: z.number().int().min(1).max(6).optional().describe("How many meetups in a series."),
    },
    run: async ({ member, link }, input) => {
      const parsed = createEventSchema.safeParse({ ...EVENT_DEFAULTS, ...sentFields(input) });
      if (!parsed.success) return fail(zodProblems(parsed.error));
      const id = await createEvents(member, parsed.data);
      return done({ id, url: link(`/events/${id}`) }, id);
    },
  }),

  writeTool({
    name: "update_event",
    description: "Change only the meetup fields you send. Use save_handout for the handout.",
    input: { eventId, ...optionalFields() },
    run: async ({ member, link }, input) => {
      const changes = sentFields(input);
      if (Object.keys(changes).length === 0) return fail("Send at least one field to change.");
      const event = await loadEventDetail(member, input.eventId);
      if (!event) return missingEvent();
      const merged: Record<string, unknown> = { ...event.form, ...changes };
      if (input.location !== undefined && input.location !== event.form.location) {
        merged.latitude = null;
        merged.longitude = null;
      }
      const parsed = eventInputSchema.safeParse(merged);
      if (!parsed.success) return fail(zodProblems(parsed.error));
      const next: EventInput = parsed.data;
      if (!(await editEvent(member, event.id, next))) return missingEvent();
      return done(
        { id: event.id, changed: Object.keys(changes), url: link(`/events/${event.id}`) },
        event.id,
      );
    },
  }),

  writeTool({
    name: "save_handout",
    description: "Save the Markdown handout for a meetup. This replaces the current handout.",
    input: { eventId, handoutMd: handoutMd.min(1) },
    run: async ({ member, link }, input) => {
      const event = await visibleEvent(member, input.eventId);
      if (!event) return missingEvent();
      const saved = await saveEventHandout(member, event.id, input.handoutMd);
      if (!saved.ok) return fail(saved.error);
      return done(
        { id: event.id, characters: saved.length, url: link(`/events/${event.id}/outline`) },
        event.id,
      );
    },
  }),

  writeTool({
    name: "create_post",
    description: "Publish a post on the SpeakGround board.",
    input: {
      category: z.enum(POST_CATEGORIES).default("notice"),
      title: z.string().trim().min(1).max(POST_TITLE_MAX),
      body: z.string().trim().min(1).max(POST_BODY_MAX),
    },
    run: async ({ member, link }, input) => {
      const result = await createPost(member, {
        category: input.category,
        title: input.title,
        body: input.body,
      });
      if (!result.ok) return fail(result.error);
      return done({ id: result.id, url: link(`/board/${result.id}`) }, result.id);
    },
  }),

  writeTool({
    name: "send_message",
    description: "Send a message to the group chat, or to a meetup's chat when eventId is given.",
    input: {
      eventId: eventId.optional(),
      text: z.string().trim().min(1).max(CHAT_MESSAGE_MAX),
    },
    run: async ({ member, link }, input) => {
      let roomId: string | null;
      if (input.eventId) {
        const event = await visibleEvent(member, input.eventId);
        if (!event) return missingEvent();
        roomId = await eventRoomId(member, event.id);
      } else {
        roomId = (await ensureGroupRoom(getDb(), member.groupId)).id;
      }
      if (!roomId) return fail("You are not in this chat.");
      const result = await sendMessage(member, roomId, input.text);
      if (!result.ok) return fail(result.error);
      const id = String(result.message.id);
      return done(
        { id, room: input.eventId ? "event" : "group", url: link(`/chat/${roomId}`) },
        id,
      );
    },
  }),

  readTool({
    name: "get_study_pack_spec",
    description:
      "Get a meetup's topic, summary, and handout with the instructions and JSON Schema for writing its study pack.",
    input: { eventId },
    run: async ({ member }, input) => {
      const event = await visibleEvent(member, input.eventId);
      if (!event) return missingEvent();
      const topic = event.topic.trim() || event.title;
      return done({
        eventId: event.id,
        title: event.title,
        topic,
        summary: event.description,
        handoutMd: event.handoutMd,
        promptId: STUDY_PACK_PROMPT_ID,
        instructions: studyPackSystemPrompt(),
        input: JSON.parse(studyPackInput(topic, { description: event.description })) as unknown,
        schema: z.toJSONSchema(studyPackSchema, { io: "input" }),
      });
    },
  }),

  writeTool({
    name: "publish_study_pack",
    description:
      "Publish a finished study pack for a meetup. Follow get_study_pack_spec. A pack members have already practiced cannot be replaced.",
    input: {
      eventId,
      pack: studyPackSchema,
      model: z
        .string()
        .trim()
        .min(1)
        .max(80)
        .optional()
        .describe("Name of the model that wrote it."),
    },
    run: async ({ member, link }, input) => {
      const result = await importStudyPack(member, input.eventId, input.pack, input.model);
      if (!result.ok) return fail(result.error);
      return done(
        {
          id: input.eventId,
          status: "published",
          url: link(`/events/${input.eventId}/study`),
        },
        input.eventId,
      );
    },
  }),
];
