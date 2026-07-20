const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });

async function getCount(db) {
  const row = await db
    .prepare("SELECT COUNT(*) AS count FROM signatures")
    .first();

  return Number(row?.count ?? 0);
}

export async function onRequestGet(context) {
  try {
    const count = await getCount(context.env.DB);

    const result = await context.env.DB
      .prepare(
        `SELECT id, nickname, message, created_at
         FROM signatures
         WHERE message IS NOT NULL
           AND trim(message) <> ''
         ORDER BY id DESC`
      )
      .all();

    return json({
      count,
      signatures: result.results ?? []
    });
  } catch (error) {
    console.error(error);
    return json({ error: "서명과 응원 메시지를 불러오지 못했습니다." }, 500);
  }
}

export async function onRequestPost(context) {
  try {
    const contentType = context.request.headers.get("content-type") || "";

    if (!contentType.includes("application/json")) {
      return json({ error: "잘못된 요청 형식입니다." }, 415);
    }

    const body = await context.request.json();
    const nickname = String(body.nickname || "").trim();
    const message = String(body.message || "").trim();

    if (!nickname || nickname.length > 30) {
      return json({ error: "닉네임은 1~30자로 입력해 주세요." }, 400);
    }

    if (message.length > 300) {
      return json({ error: "응원 메시지는 300자 이내로 입력해 주세요." }, 400);
    }

    const ip = context.request.headers.get("CF-Connecting-IP") || "unknown";
    const userAgent = context.request.headers.get("User-Agent") || "unknown";
    const fingerprint = await sha256(`${ip}|${userAgent}`);

    const duplicate = await context.env.DB
      .prepare(
        `SELECT id
         FROM signatures
         WHERE fingerprint = ?
           AND created_at >= datetime('now', '-24 hours')
         LIMIT 1`
      )
      .bind(fingerprint)
      .first();

    if (duplicate) {
      return json(
        { error: "같은 기기에서는 24시간 안에 한 번만 참여할 수 있습니다." },
        409
      );
    }

    await context.env.DB
      .prepare(
        `INSERT INTO signatures (nickname, message, fingerprint)
         VALUES (?, ?, ?)`
      )
      .bind(nickname, message || null, fingerprint)
      .run();

    const count = await getCount(context.env.DB);

    return json({ ok: true, count }, 201);
  } catch (error) {
    console.error(error);
    return json({ error: "서명을 저장하지 못했습니다." }, 500);
  }
}

async function sha256(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);

  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
