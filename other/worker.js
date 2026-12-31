const SERVICES = { lastfm: "LAST_FM", statsfm: "STATS_FM" };

const DEFAULT_EMOJI = { DEVELOPER: "5359407509327085568", SUPPORTER: "5391059537102927631" };

const TRANSFER_COOLDOWN = 22 * 24 * 60 * 60;

const COMMANDS = {
  me: ["user", "", "Profile"],
  transfer: ["holder", "@USERNAME|ID", "Transfer badge"],
  badge: ["holder", "EMOJI", "Badge emoji"],
  badgetext: ["holder", "TEXT", "Badge text (- clears)"],
  music: ["holder", "lastfm|statsfm USERNAME", "Connect music"],
  nobadge: ["holder", "", "Reset badge emoji"],
  nobadgetext: ["holder", "", "Remove badge text"],
  nomusic: ["holder", "", "Remove music"],
  namecolor: ["holder", "COLOR [EMOJI]", "Name color (- clears)"],
  nameemoji: ["holder", "EMOJI_ID", "Name emoji (- clears)"],
  nonamecolor: ["holder", "", "Remove name color"],
  profilecolor: ["holder", "COLOR [EMOJI]", "Profile color (- clears)"],
  profileemoji: ["holder", "EMOJI_ID", "Profile emoji (- clears)"],
  noprofilecolor: ["holder", "", "Remove profile color"],
  supporter: ["owner", "ID [EMOJI]", "Add supporter"],
  developer: ["owner", "ID [EMOJI]", "Add developer"],
  chat: ["owner", "ID [EMOJI]", "Groups / Channels"],
  default: ["owner", "ID", "Reset"],
  settext: ["owner", "ID TEXT", "Text (- clears)"],
  deltext: ["owner", "ID", "Remove text"],
  setnumber: ["owner", "ID NUMBER", "Number"],
  allow: ["owner", "ID", "Allow edits"],
  deny: ["owner", "ID", "Block edits"],
  allowstyle: ["owner", "ID", "Allow style"],
  denystyle: ["owner", "ID", "Block style"],
  setnamecolor: ["owner", "ID COLOR [EMOJI]", "Name color (- clears)"],
  setnameemoji: ["owner", "ID EMOJI_ID", "Name emoji (- clears)"],
  delnamecolor: ["owner", "ID", "Remove name color"],
  setprofilecolor: ["owner", "ID COLOR [EMOJI]", "Profile color (- clears)"],
  setprofileemoji: ["owner", "ID EMOJI_ID", "Profile emoji (- clears)"],
  delprofilecolor: ["owner", "ID", "Remove profile color"],
  info: ["owner", "ID", "Info"],
  remove: ["owner", "ID", "Remove"],
  restore: ["owner", "ID", "Restore"],
  move: ["owner", "OLD_ID NEW_ID", "Move"],
  list: ["owner", "", "List"],
  setregdate: ["owner", "ID MM.YYYY", "Reg date"],
  delregdate: ["owner", "ID", "Remove reg date"],
  stats: ["owner", "", "Stats"],
};

const row = (html) => `<tr><td align="center">${html}</td></tr>`;
const table = (rows) => `<table bordered striped>${rows}</table>`;
const box = (html) => table(row(html));
const ok = (text) => box(`◈ <b>NullGram</b>\n\n✓ ${text}`);
const fail = (text) => box(`◈ <b>NullGram</b>\n\n✗ ${text}`);
const panel = (title, body) => box(`◈ <b>NullGram</b> · ${title}\n\n${body}`);
const rich = (html) => ({ html: html.replace(/\n/g, "<br>") });
const escape = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const usage = (name) => fail(`Usage: <code>/${name} ${COMMANDS[name][1]}</code>`);
const isId = (value) => /^-?\d{1,18}$/.test(value || "");

let ready = false;

async function load(env) {
  if (!ready) {
    await env.SQL.prepare("CREATE TABLE IF NOT EXISTS profiles (id TEXT PRIMARY KEY, data TEXT NOT NULL)").run();
    ready = true;
  }
  const { results } = await env.SQL.prepare("SELECT data FROM profiles").all();
  return results.map((row) => JSON.parse(row.data));
}

function store(env, ...profiles) {
  const query = env.SQL.prepare("INSERT INTO profiles (id, data) VALUES (?1, ?2) ON CONFLICT(id) DO UPDATE SET data = ?2");
  return env.SQL.batch(profiles.map((p) => query.bind(p.id, JSON.stringify(p))));
}

function profile(p) {
  return {
    id: p.id,
    type: p.type,
    status: p.status,
    badge: p.status === "DEFAULT" ? null : { documentId: p.emoji || DEFAULT_EMOJI[p.status], text: p.text },
    nowPlaying: p.music ? { serviceType: p.service, username: p.music } : null,
    deleted: p.deleted,
    canChangeBadge: p.canChange,
    canChangeStyle: p.canChangeStyle !== false,
    nameColor: p.status === "DEFAULT" ? null : p.nameColor || null,
    profileColor: p.status === "DEFAULT" ? null : p.profileColor || null,
    number: p.number,
  };
}

function compact(list) {
  const active = list.filter((p) => !p.deleted);
  return {
    defaults: { supporter: DEFAULT_EMOJI.SUPPORTER, developer: DEFAULT_EMOJI.DEVELOPER },
    profiles: active.map((p) => {
      const full = profile(p);
      return {
        id: p.id,
        t: p.type === "CHAT" ? 1 : 0,
        s: p.status === "DEVELOPER" ? 1 : p.status === "DEFAULT" ? 0 : 2,
        n: p.number,
        c: p.canChange ? 1 : 0,
        b: full.badge?.documentId,
        x: full.badge?.text,
        nameColor: full.nameColor,
        profileColor: full.profileColor,
        canChangeStyle: full.canChangeStyle,
      };
    }),
    deleted: list.filter((p) => p.deleted).map((p) => p.id),
  };
}

function reply(body, status = 200) {
  const text = JSON.stringify(body).replace(/"(id|documentId|backgroundEmojiId)":"(-?\d+)"/g, '"$1":$2');
  return new Response(text, {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-Sync-Timestamp": new Date().toISOString(),
    },
  });
}

async function statsfm(username) {
  try {
    const response = await fetch(`https://api.stats.fm/api/v1/users/${encodeURIComponent(username)}/streams/current`);
    const item = (await response.json()).item;
    const track = item.track;
    const spotify = track.externalIds?.spotify?.[0];
    return {
      trackName: track.name,
      artists: (track.artists || []).map((a) => a.name),
      albumName: track.albums?.[0]?.name ?? null,
      coverUrl: track.albums?.[0]?.image ?? null,
      previewUrl: track.spotifyPreview ?? null,
      songUrl: spotify ? `https://open.spotify.com/track/${spotify}` : null,
      isPlaying: Boolean(item.isPlaying),
      deviceName: item.deviceName ?? null,
      platform: item.platform ?? "Stats.fm",
      duration: track.durationMs ?? null,
    };
  } catch {
    return null;
  }
}

async function saveRegDate(env, id, month) {
  const match = /^(0?[1-9]|1[0-2])\.(20\d\d)$/.exec(month || "");
  if (!isId(id) || !match) return false;
  const timestamp = Date.UTC(Number(match[2]), Number(match[1]) - 1, 15) / 1000;
  await env.DB.put(`regdate:${id}`, JSON.stringify({ timestamp, flag: "EXACT" }));
  return true;
}

const cooldownEnd = (p) => (p.transferredAt ? p.transferredAt + TRANSFER_COOLDOWN : 0);

async function startTransfer(env, own) {
  if (own?.status !== "SUPPORTER") return "failed: not allowed";
  if (cooldownEnd(own) > Date.now() / 1000) return `cooldown:${cooldownEnd(own)}`;
  const token = crypto.randomUUID();
  await env.DB.put(`transfer:${token}`, own.id, { expirationTtl: 14 * 60 });
  return `token:${token}`;
}

async function moveBadge(env, list, source, targetId) {
  const existing = list.find((p) => p.id === targetId);
  if (existing && !existing.deleted && existing.status !== "DEFAULT") return "target_not_eligible";
  const moved = { ...source, id: targetId, transferredAt: Math.floor(Date.now() / 1000) };
  source.deleted = true;
  await store(env, moved, source);
  return "ok";
}

async function remember(env, from) {
  if (!from?.username) return;
  const key = `username:${from.username.toLowerCase()}`;
  if ((await env.DB.get(key)) !== String(from.id)) await env.DB.put(key, String(from.id));
}

async function transferCommand(env, list, own, args) {
  if (own.status !== "SUPPORTER") return fail("Supporters only.");
  if (cooldownEnd(own) > Date.now() / 1000) {
    return fail(`Available on ${new Date(cooldownEnd(own) * 1000).toISOString().slice(0, 10)}.`);
  }
  const [value = ""] = args;
  const byName = /^@\w{4,32}$/.test(value);
  const id = byName ? await env.DB.get(`username:${value.slice(1).toLowerCase()}`) : value;
  if (byName && !id) return fail("Not found. They must /start first.");
  if (!/^\d{1,18}$/.test(id || "")) return usage("transfer");
  if (id === own.id) return fail("That's you.");
  return {
    text: panel("Transfer", `Move badge to <code>${id}</code>?`),
    reply_markup: {
      inline_keyboard: [[
        { text: "✓ Confirm", callback_data: `tr:${id}`, style: "success" },
        { text: "✗ Reject", callback_data: "tr:no", style: "danger" },
      ]],
    },
  };
}

async function transferButton(query, env) {
  const value = (query.data || "").replace(/^tr:/, "");
  if (value === "no") return fail("Cancelled.");
  const list = await load(env);
  const own = list.find((p) => p.id === String(query.from.id) && !p.deleted);
  if (own?.status !== "SUPPORTER" || !/^\d{1,18}$/.test(value) || value === own.id) return fail("Not allowed.");
  if (cooldownEnd(own) > Date.now() / 1000) return fail("Cooldown active.");
  const result = await moveBadge(env, list, own, value);
  return result === "ok" ? ok("Transferred.") : fail("Target has a badge.");
}

async function claimTransfer(env, list, sender, token) {
  const from = await env.DB.get(`transfer:${token}`);
  const source = list.find((p) => p.id === from && !p.deleted && p.status === "SUPPORTER");
  if (!source || from === sender) return "failed: bad token";
  if (cooldownEnd(source) > Date.now() / 1000) return `cooldown:${cooldownEnd(source)}`;
  const result = await moveBadge(env, list, source, sender);
  if (result !== "ok") return result;
  await env.DB.delete(`transfer:${token}`);
  return "ok";
}

async function inline(query, env) {
  const text = query.query.trim();
  const [action, first, second] = text.split(/\s+/);
  const sender = String(query.from.id);
  const owner = sender === String(env.OWNER_ID);
  const list = await load(env);
  const own = list.find((p) => p.id === sender && !p.deleted);
  const holder = Boolean(own && own.status !== "DEFAULT");
  const save = async () => {
    await store(env, own);
    return "ok";
  };

  if (action === "regdate" && isId(first) && (owner || holder)) {
    return (await env.DB.get(`regdate:${first}`)) || "failed: not found";
  }
  if (action === "addregdate" && (owner || own?.status === "DEVELOPER")) {
    return (await saveRegDate(env, first, second)) ? "ok" : "failed: wrong format";
  }
  if (action === "badge" && holder && own.canChange && /^\d+$/.test(first || "")) {
    own.emoji = first;
    own.text = text.replace(/^badge\s+\d+\s*/, "").slice(0, 200) || null;
    return save();
  }
  if (action === "set_name_color" && holder && own.canChangeStyle !== false && /^(\d{1,19}|-)$/.test(first || "") && /^(\d{1,19}|-)$/.test(second || "")) {
    const color = first === "-" ? null : Number(first);
    const emoji = second === "-" ? null : second;
    own.nameColor = color === null && emoji === null ? null : { color, backgroundEmojiId: emoji };
    return save();
  }
  if (action === "set_profile_color" && holder && own.canChangeStyle !== false && /^(\d{1,19}|-)$/.test(first || "") && /^(\d{1,19}|-)$/.test(second || "")) {
    const color = first === "-" ? null : Number(first);
    const emoji = second === "-" ? null : second;
    own.profileColor = color === null && emoji === null ? null : { color, backgroundEmojiId: emoji };
    return save();
  }
  if (action === "clear_profile_color" && holder && own.canChangeStyle !== false) {
    own.profileColor = null;
    return save();
  }
  if (action === "set_now_playing" && holder && Object.values(SERVICES).includes(first) && second) {
    own.service = first;
    own.music = second;
    return save();
  }
  if (action === "clear_now_playing" && holder) {
    own.music = null;
    return save();
  }
  if (action === "transfer_init") return startTransfer(env, own);
  if (action === "transfer_claim" && first) return claimTransfer(env, list, sender, first);
  return "failed: not allowed";
}

async function nowPlaying(username, env) {
  if (!env.LASTFM_KEY) return null;
  const query = new URLSearchParams({ method: "user.getrecenttracks", user: username, api_key: env.LASTFM_KEY, format: "json", limit: "1" });
  try {
    const response = await fetch(`https://ws.audioscrobbler.com/2.0/?${query}`);
    const track = (await response.json()).recenttracks.track[0];
    return {
      trackName: track.name,
      artists: [track.artist["#text"]],
      albumName: track.album["#text"] || null,
      coverUrl: track.image.at(-1)["#text"] || null,
      previewUrl: null,
      songUrl: track.url,
      isPlaying: "@attr" in track,
      deviceName: null,
      platform: "Last.fm",
      duration: null,
    };
  } catch {
    return null;
  }
}

function card(p) {
  return [
    `ID: <code>${p.id}</code>`,
    `Type: ${p.type}`,
    `Status: ${p.status}`,
    `Number: ${p.number ?? "-"}`,
    `Badge: <code>${p.emoji ?? "-"}</code>`,
    `Text: ${p.text ? escape(p.text) : "-"}`,
    `Badge changes: ${p.canChange ? "allowed" : "blocked"}`,
    `Name color: ${p.nameColor?.color ?? "-"}`,
    `Name emoji: <code>${p.nameColor?.backgroundEmojiId ?? "-"}</code>`,
    `Profile color: ${p.profileColor?.color ?? "-"}`,
    `Profile emoji: <code>${p.profileColor?.backgroundEmojiId ?? "-"}</code>`,
    `Style changes: ${p.canChangeStyle !== false ? "allowed" : "blocked"}`,
    `Music: ${p.music ? `${p.service} · ${escape(p.music)}` : "-"}`,
    `Removed: ${p.deleted ? "yes" : "no"}`,
  ].join("\n");
}

function help(can, page) {
  const rows = Object.entries(COMMANDS)
    .filter(([, [role]]) => can(role))
    .map(([key, [, args, about]]) => row(`/${key}<br>${args ? `<code>${args}</code><br>` : ""}${about}`));
  const pages = can("owner") && can("holder") ? 4 : rows.length > 1 ? 2 : 1;
  const size = Math.ceil(rows.length / pages);
  const index = page >= 0 && page < pages ? page : 0;
  const title = `◈ <b>NullGram</b> · Commands${pages > 1 ? ` ${index + 1}/${pages}` : ""}`;
  const text = table(row(title) + rows.slice(index * size, (index + 1) * size).join(""));
  if (pages === 1) return text;
  const button = (text, target) => ({ text, callback_data: `help:${target}`, style: "primary" });
  const buttons = [];
  if (index > 0) buttons.push(button("◀", index - 1));
  if (index < pages - 1) buttons.push(button("▶", index + 1));
  return {
    text,
    reply_markup: {
      inline_keyboard: [buttons],
    },
  };
}

async function helpButton(query, env) {
  const sender = String(query.from.id);
  const list = await load(env);
  const holder = list.some((p) => p.id === sender && !p.deleted && p.status !== "DEFAULT");
  const owner = sender === String(env.OWNER_ID);
  const can = (role) => role === "user" || (role === "holder" && holder) || (role === "owner" && owner);
  return help(can, Number(query.data.slice(5)));
}

async function command(message, env) {
  if (message.chat.type !== "private" || !message.text?.startsWith("/")) return null;
  const [first, ...args] = message.text.trim().split(/\s+/);
  const name = first.slice(1).split("@")[0];
  const sender = String(message.from.id);
  const owner = sender === String(env.OWNER_ID);
  const list = await load(env);
  const own = list.find((p) => p.id === sender && !p.deleted);
  const holder = Boolean(own && own.status !== "DEFAULT");
  const can = (role) => role === "user" || (role === "holder" && holder) || (role === "owner" && owner);

  if (name === "start" && args[0] === "transfer") {
    return holder
      ? panel("Transfer", "<code>/transfer @username|ID</code>")
      : fail("No badge yet.");
  }

  if (name === "start" || name === "help") return help(can, 0);

  if (!Object.hasOwn(COMMANDS, name)) return null;
  const role = COMMANDS[name][0];
  if (!can(role)) return role === "owner" ? null : fail("No badge yet.");

  const emoji = (message.entities || []).find((e) => e.type === "custom_emoji")?.custom_emoji_id;
  const save = (...profiles) => store(env, ...profiles);
  const rest = (from) => args.slice(from).join(" ");
  const badgeText = (value) => (value === "-" ? null : value.slice(0, 200));

  if (name === "transfer") return transferCommand(env, list, own, args);

  if (name === "me") return own ? panel("Your profile", card(own)) : fail(`No profile. ID: <code>${sender}</code>`);

  if (role === "holder") {
    if (name === "badge" || name === "badgetext") {
      if (!own.canChange) return fail("Edits blocked.");
      if (name === "badge") {
        if (!emoji) return usage(name);
        own.emoji = emoji;
      } else {
        if (!args[0]) return usage(name);
        own.text = badgeText(rest(0));
      }
    } else if (name === "nameemoji" || name === "profileemoji") {
      if (own.canChangeStyle === false) return fail("Edits blocked.");
      const id = emoji || (/^\d{15,20}$/.test(args[0] || "") ? args[0] : null);
      if (!id && args[0] !== "-") return usage(name);
      const key = name === "nameemoji" ? "nameColor" : "profileColor";
      const color = own[key]?.color ?? null;
      own[key] = color === null && !id ? null : { color, backgroundEmojiId: id };
    } else if (name === "namecolor" || name === "profilecolor") {
      if (own.canChangeStyle === false) return fail("Edits blocked.");
      if (!/^(\d{1,3}|-)$/.test(args[0] || "")) return usage(name);
      const color = args[0] === "-" ? null : Number(args[0]);
      own[name === "namecolor" ? "nameColor" : "profileColor"] = color === null && !emoji ? null : { color, backgroundEmojiId: emoji || null };
    } else if (name === "nonamecolor" || name === "noprofilecolor") {
      if (own.canChangeStyle === false) return fail("Edits blocked.");
      own[name === "nonamecolor" ? "nameColor" : "profileColor"] = null;
    } else if (name === "music") {
      const service = SERVICES[(args[0] || "").toLowerCase()];
      if (!service || !args[1]) return usage(name);
      own.service = service;
      own.music = args[1];
    } else if (name === "nobadge" || name === "nobadgetext") {
      if (!own.canChange) return fail("Edits blocked.");
      if (name === "nobadge") own.emoji = null;
      else own.text = null;
    } else {
      own.music = null;
    }
    await save(own);
    return ok("Saved.");
  }

  if (name === "list") {
    const active = list.filter((p) => !p.deleted);
    return panel("Profiles", active.slice(0, 100).map((p) => `<code>${p.id}</code> · ${p.status}`).join("\n") || "Empty");
  }
  if (name === "stats") {
    const active = list.filter((p) => !p.deleted);
    const count = (status) => active.filter((p) => p.status === status).length;
    return panel("Statistics", `Profiles: ${active.length}\nSupporters: ${count("SUPPORTER")}\nDevelopers: ${count("DEVELOPER")}\nChats: ${active.filter((p) => p.type === "CHAT").length}`);
  }
  const [id, value] = args;
  if (!isId(id)) return usage(name);
  if (name === "setregdate") return (await saveRegDate(env, id, value)) ? ok("Saved.") : usage(name);

  if (name === "delregdate") {
    await env.DB.delete(`regdate:${id}`);
    return ok("Removed.");
  }

  let target = list.find((p) => p.id === id);

  if (name === "supporter" || name === "developer" || name === "chat") {
    const badge = emoji || value;
    if (badge && !/^\d+$/.test(badge)) return usage(name);
    if (!target) {
      target = { id, number: null, text: null, music: null, service: null };
      list.push(target);
    }
    const status = name === "supporter" ? "SUPPORTER" : "DEVELOPER";
    Object.assign(target, { type: name === "chat" ? "CHAT" : "USER", status, emoji: badge || target.emoji || null, canChange: true, deleted: false });
    target.number ??= Math.max(0, ...list.map((p) => p.number || 0)) + 1;
    await save(target);
    return ok("Added.");
  }

  if (!target || (target.deleted && name !== "restore" && name !== "info")) return fail("Not found.");
  if (name === "info") return panel("Profile", card(target));

  if (name === "default") {
    Object.assign(target, { status: "DEFAULT", emoji: null, text: null, nameColor: null, profileColor: null, canChange: false });
  } else if (name === "settext") {
    if (!rest(1)) return usage(name);
    target.text = badgeText(rest(1));
  } else if (name === "deltext") {
    target.text = null;
  } else if (name === "allowstyle" || name === "denystyle") {
    target.canChangeStyle = name === "allowstyle";
  } else if (name === "setnamecolor" || name === "setprofilecolor") {
    if (target.status === "DEFAULT") return fail("No badge yet.");
    if (!/^(\d{1,3}|-)$/.test(value || "")) return usage(name);
    const color = value === "-" ? null : Number(value);
    target[name === "setnamecolor" ? "nameColor" : "profileColor"] = color === null && !emoji ? null : { color, backgroundEmojiId: emoji || null };
  } else if (name === "setnameemoji" || name === "setprofileemoji") {
    if (target.status === "DEFAULT") return fail("No badge yet.");
    const id = emoji || (/^\d{15,20}$/.test(value || "") ? value : null);
    if (!id && value !== "-") return usage(name);
    const key = name === "setnameemoji" ? "nameColor" : "profileColor";
    const color = target[key]?.color ?? null;
    target[key] = color === null && !id ? null : { color, backgroundEmojiId: id };
  } else if (name === "delnamecolor") {
    target.nameColor = null;
  } else if (name === "delprofilecolor") {
    target.profileColor = null;
  } else if (name === "setnumber") {
    if (!/^\d{1,9}$/.test(value || "")) return usage(name);
    if (list.some((p) => p !== target && !p.deleted && p.number === Number(value))) return fail("Number taken.");
    target.number = Number(value);
  } else if (name === "allow" || name === "deny") {
    target.canChange = name === "allow";
  } else if (name === "remove") {
    target.deleted = true;
  } else if (name === "restore") {
    if (list.some((p) => p !== target && !p.deleted && p.number === target.number)) {
      target.number = Math.max(0, ...list.map((p) => p.number || 0)) + 1;
    }
    target.deleted = false;
  } else if (name === "move") {
    if (!isId(value) || value === id) return usage(name);
    if (list.some((p) => p.id === value && !p.deleted)) return fail("New ID is taken.");
    const moved = { ...target, id: value };
    target.deleted = true;
    await save(moved, target);
    return ok("Done.");
  }
  await save(target);
  return ok("Done.");
}

function d1Store(sql) {
  const init = () => sql.prepare("CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL, expires INTEGER)").run();
  const now = () => Math.floor(Date.now() / 1000);
  return {
    async get(key) {
      await init();
      const row = await sql.prepare("SELECT value FROM kv WHERE key = ?1 AND (expires IS NULL OR expires > ?2)").bind(key, now()).first();
      return row ? row.value : null;
    },
    async put(key, value, options) {
      await init();
      const expires = options?.expirationTtl ? now() + options.expirationTtl : null;
      await sql.prepare("INSERT OR REPLACE INTO kv (key, value, expires) VALUES (?1, ?2, ?3)").bind(key, value, expires).run();
    },
    async delete(key) {
      await init();
      await sql.prepare("DELETE FROM kv WHERE key = ?1").bind(key).run();
    },
  };
}

export default {
  async fetch(request, bindings) {
    const env = { ...bindings, DB: d1Store(bindings.SQL) };
    const url = new URL(request.url);
    const send = (method, body) =>
      fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

    if (url.pathname === "/setup" && env.SECRET && url.searchParams.get("key") === env.SECRET) {
      const result = await send("setWebhook", { url: `${url.origin}/bot`, secret_token: env.SECRET, allowed_updates: ["message", "inline_query", "callback_query"] });
      return new Response(await result.text());
    }
    if (url.pathname === "/bot" && request.method === "POST") {
      if (!env.SECRET || request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.SECRET) return reply({}, 403);
      const { message, inline_query: query, callback_query: button } = await request.json();
      await remember(env, query?.from ?? message?.from);
      if (query) {
        const answer = await inline(query, env);
        await send("answerInlineQuery", {
          inline_query_id: query.id,
          cache_time: 0,
          is_personal: true,
          results: [{ type: "article", id: "1", title: "NullGram", input_message_content: { message_text: answer } }],
        });
      }
      if (button?.message) {
        const handler = button.data?.startsWith("help:") ? helpButton : transferButton;
        const result = await handler(button, env);
        const { text, reply_markup } = typeof result === "string" ? { text: result } : result;
        await send("answerCallbackQuery", { callback_query_id: button.id });
        await send("editMessageText", { chat_id: button.message.chat.id, message_id: button.message.message_id, rich_message: rich(text), reply_markup });
      }
      const result = message && (await command(message, env));
      if (result) {
        const { text, reply_markup } = typeof result === "string" ? { text: result } : result;
        await send("sendRichMessage", { chat_id: message.chat.id, rich_message: rich(text), reply_markup });
      }
      return reply({});
    }

    if (request.method !== "GET") return reply({}, 405);
    const [, version, path] = url.pathname.replace(/\/$/, "").match(/^\/api\/(?:(v\d+)\/)?(.*)$/) || [];
    if (path === undefined) return reply({}, 404);
    if (path === "boosty-subscribers") return reply([]);
    const list = await load(env);
    if (path === "profiles" || path === "profiles/updates") {
      if (version === "v2") return reply(compact(list));
      return reply((path === "profiles" ? list.filter((p) => !p.deleted) : list).map(profile));
    }
    const match = path.match(/^profiles\/(-?\d+)(\/now-playing|\/extras)?$/);
    const found = match && list.find((p) => p.id === match[1] && !p.deleted);
    if (!found) return reply({}, 404);
    if (!match[2]) return reply(profile(found));
    const source = found.service === "STATS_FM" ? statsfm : nowPlaying;
    const track = found.music && (await source(found.music, env));
    if (match[2] === "/extras") return reply({ id: found.id, nowPlaying: track ? { ...track, service: found.service } : null, links: [] });
    return track ? reply(track) : reply({}, 404);
  },
};
