export async function loadRating(): Promise<{ average: number; count: number }> {
  try {
    const res = await fetch("/api/rating", { cache: "no-store" });
    if (!res.ok) return { average: 0, count: 0 };
    const data = (await res.json()) as { average?: number; count?: number };
    return { average: Number(data.average) || 0, count: Number(data.count) || 0 };
  } catch {
    return { average: 0, count: 0 };
  }
}

export async function submitRating(stars: number): Promise<boolean> {
  try {
    const res = await fetch("/api/rating", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stars }),
    });
    return res.ok;
  } catch {
    return false;
  }
}