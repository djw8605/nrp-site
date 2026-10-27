// Simple proxy to bypass CORS. The site is fully static (no server adapter), so
// this runs once at build time and ships as a JSON snapshot, not a live proxy.
// It always did: Astro 4 silently ignored the `prerender = false` this file used
// to export, and Astro 5+ refuses to build with it.

export async function GET() {
  try {
    const response = await fetch('https://portal.nrp.ai/exportMatrixNews');
    if (!response.ok) {
      return new Response(JSON.stringify({ success: false, error: 'Failed to fetch' }), {
        status: response.status,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    const data = await response.json();
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=60',
      },
    });
  } catch (error) {
    return new Response(JSON.stringify({ success: false, error: String(error) }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}