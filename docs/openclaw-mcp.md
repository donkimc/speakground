# Connect OpenClaw to SpeakGround

OpenClaw can create meetups, save handouts, post on the board, send chat messages, and publish study material on SpeakGround through MCP. Use OpenClaw 2026.6.5 or later.

Everything sent through this connection is published to members right away under your name.

## 1. Create tokens

In SpeakGround, open **Host tools** and go to **AI connections**.

- Create one token with **Host work** access for meetup tasks.
- Create a second token with **Daily practice** access for the nightly practice job.

Copy each token when it appears. SpeakGround shows it only once.

## 2. Store the tokens

Add them to `~/.openclaw/.env` on the computer that runs the OpenClaw Gateway:

```sh
SPEAKGROUND_HOST_TOKEN=sg_mcp_...
SPEAKGROUND_PRACTICE_TOKEN=sg_mcp_...
```

Keep that file private (`chmod 600 ~/.openclaw/.env`) and restart the Gateway so it reads the new values.

## 3. Add the servers

```bash
openclaw mcp add speakground \
  --no-probe \
  --url https://speakground.club/api/mcp \
  --transport streamable-http \
  --header 'Authorization=Bearer ${SPEAKGROUND_HOST_TOKEN}'

openclaw mcp add speakground-practice \
  --no-probe \
  --url https://speakground.club/api/mcp \
  --transport streamable-http \
  --header 'Authorization=Bearer ${SPEAKGROUND_PRACTICE_TOKEN}'
```

Use single quotes around the header so OpenClaw stores the variable name. `--no-probe` saves the server first, because the check that runs while adding does not fill in the variable. The same setup in `~/.openclaw/openclaw.json`:

```json5
{
  mcp: {
    servers: {
      speakground: {
        url: "https://speakground.club/api/mcp",
        transport: "streamable-http",
        headers: { Authorization: "Bearer ${SPEAKGROUND_HOST_TOKEN}" },
      },
      "speakground-practice": {
        url: "https://speakground.club/api/mcp",
        transport: "streamable-http",
        headers: { Authorization: "Bearer ${SPEAKGROUND_PRACTICE_TOKEN}" },
      },
    },
  },
}
```

Check the connection:

```bash
openclaw mcp doctor speakground --probe
openclaw mcp probe speakground-practice
```

OpenClaw shows each tool as `<server>__<tool>`, for example `speakground__create_event`.

## 4. Tools

### Host work

| Tool                   | What it does                                                         |
| ---------------------- | -------------------------------------------------------------------- |
| `list_events`          | Lists upcoming or past meetups with seat counts.                     |
| `get_event`            | Returns one meetup's details and handout.                            |
| `create_event`         | Creates a meetup. Needs `title` and `startsAt` (`YYYY-MM-DDTHH:MM`). |
| `update_event`         | Changes only the fields you send.                                    |
| `save_handout`         | Saves the Markdown handout, up to 80,000 characters.                 |
| `create_post`          | Publishes a board post.                                              |
| `send_message`         | Sends to the group chat, or to a meetup's chat with `eventId`.       |
| `get_study_pack_spec`  | Returns the meetup details, instructions, and study pack schema.     |
| `publish_study_pack`   | Checks and publishes a finished study pack.                          |
| `list_event_media`     | Lists a meetup's files and photos, or the newest album photos.       |
| `upload_pdf`           | Attaches a PDF to a meetup, or replaces one with `replaceFileId`.    |
| `upload_photo`         | Adds a photo, or replaces one with `replacePhotoId`.                 |
| `update_photo_caption` | Changes a photo's caption.                                           |
| `get_upload_status`    | Checks whether a file sent to an upload link was published.          |

### Daily practice

| Tool                        | What it does                                                    |
| --------------------------- | --------------------------------------------------------------- |
| `get_daily_practice_status` | Shows which levels have a set and which are missing.            |
| `get_daily_practice_spec`   | Returns the topic, focus, instructions, and schema for a level. |
| `publish_daily_practice`    | Checks and saves a set for one level.                           |

Times and dates are Korea time. Daily practice accepts today through seven days ahead and defaults to tomorrow.

Write tools accept an optional `requestId`. If a call fails without an answer, send it again with the same `requestId` and SpeakGround returns the first result. Each token can make 60 calls a minute and 2,000 a day.

### PDF files and photos

Call `upload_pdf` with `eventId` and `fileName`, or `upload_photo` with an optional `eventId` and `caption`. The tool returns a single-use upload link that expires after 15 minutes.

- OpenClaw and other agents that can run commands use the returned `curl` command, replacing the placeholder with the path to the local file.
- If the agent cannot send the file, such as a custom Claude connector, open the returned `browserUrl` and choose the file there.

The file is published as soon as the upload succeeds. PDFs can be up to 8 MB. Photos can be JPEG, PNG, or WebP up to 16 MB; SpeakGround resizes them and removes location metadata. To add a photo to a meetup, the host must be going to that meetup, as on the website.

Small files can also be sent directly as `contentBase64`. Use `list_event_media` to find the id of a file or photo you want to replace.

Keep your own meetup preparation prompt in OpenClaw, for example as a skill in your workspace.

## 5. Nightly daily practice

This automation runs at 21:00 Korea time and fills tomorrow's missing levels:

```bash
openclaw automations add \
  --name "SpeakGround daily practice" \
  --cron "0 21 * * *" \
  --tz "Asia/Seoul" \
  --session isolated \
  --tools "speakground-practice__*" \
  --message "Prepare tomorrow's SpeakGround daily practice.
1. Call get_daily_practice_status with no date. Note the returned date and the missing levels.
2. For each missing level, call get_daily_practice_spec with that date and level.
3. Write one set that follows the returned instructions, input, and schema.
4. Call publish_daily_practice with the same date, level, the set, and requestId practice-<date>-<level>.
5. If a set is rejected, fix the listed problems and publish it again with the same requestId.
6. Call get_daily_practice_status again for that date and report which levels are ready."
```

The OpenClaw Gateway must be running at that time. Add `--announce` if you want the report sent to your chat.

SpeakGround still makes its own sets when one is missing. A learner who opens practice gets a generated set if none was saved. The nightly worker runs at 03:00 Korea time and, once enabled, fills only the levels that are still empty.

## 6. Turn off access

Revoke the token under **AI connections** in Host tools. The same section shows when each token was last used and the recent actions. A revoked token can then be deleted, which also deletes its activity history. Published content remains.
