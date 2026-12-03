
export async function supabaseRequest(config, path, options = {}) {
  const url = `${config.supabaseUrl}/rest/v1/${path}`;

  const response = await fetch(url, {
    method: options.method || "GET",
    headers: {
      apikey: config.supabaseServiceRoleKey,
      Authorization: `Bearer ${config.supabaseServiceRoleKey}`,
      "Content-Type": "application/json",
      Prefer: options.prefer || "return=representation",
      ...(options.headers || {})
    },
    body: options.body === undefined
      ? undefined
      : JSON.stringify(options.body)
  });

  const text = await response.text();
  let data = null;

  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!response.ok) {
    throw new Error(
      typeof data === "object" && data?.message
        ? data.message
        : `Database request failed (${response.status}).`
    );
  }

  return data;
}

export async function verifySupabaseToken(config, token) {
  if (!token) return null;

  const response = await fetch(
    `${config.supabaseUrl}/auth/v1/user`,
    {
      headers: {
        apikey: config.supabaseAnonKey,
        Authorization: `Bearer ${token}`
      }
    }
  );

  if (!response.ok) return null;

  return response.json();
}

