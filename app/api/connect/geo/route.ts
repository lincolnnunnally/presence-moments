import { NextResponse } from "next/server";
import { findPlace } from "@/lib/place-lookup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * ZIP -> approximate center (the shared address lookup).
 * Rounded to 2 decimals (~1 km) so we never store an exact location.
 */
export async function GET(request: Request) {
  const zip = new URL(request.url).searchParams.get("zip")?.trim() ?? "";
  if (!/^\d{5}$/.test(zip)) {
    return NextResponse.json({ error: "Enter a 5-digit ZIP." }, { status: 400 });
  }
  try {
    const place = await findPlace("presence", { q: zip });
    if (!place) return NextResponse.json({ error: "ZIP not found." }, { status: 404 });
    return NextResponse.json({
      zip,
      city: `${place.city}, ${place.state}`,
      lat: Math.round(place.lat * 100) / 100,
      lng: Math.round(place.lng * 100) / 100,
    });
  } catch {
    return NextResponse.json({ error: "Lookup failed. Try again." }, { status: 502 });
  }
}
