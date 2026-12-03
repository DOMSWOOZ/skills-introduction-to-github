// ============================================================================
// OPTIONAL BEDROCK DEDICATED SERVER (BDS) WEBHOOK MODULE (scripts/webSync.js)
// Note: Standard Windows/Console Minecraft Client worlds & Realms use Bridge #1
// (ContentLog auto-watcher in server.js) and Bridge #3 (signed claim codes).
// If running on a Bedrock Dedicated Server with @minecraft/server-net enabled
// in config/default/permissions.json, import pushTelemetryToWebApp() in main.js.
// ============================================================================
import { http, HttpRequest, HttpHeader, HttpRequestMethod } from "@minecraft/server-net";

const WEB_APP_ENDPOINT = "http://localhost:3456/api/backpack-webhook";

export async function pushTelemetryToWebApp(player, levelId, stats, foodId) {
  const payload = {
    player: player.name,
    levelId,
    filledSlots: stats.filledSlots,
    maxSlots: stats.maxSlots,
    totalItems: stats.totalItems,
    comparatorSignal: stats.comparatorSignal,
    foodId,
    timestamp: Date.now()
  };

  const req = new HttpRequest(WEB_APP_ENDPOINT);
  req.method = HttpRequestMethod.Post;
  req.headers = [
    new HttpHeader("Content-Type", "application/json")
  ];
  req.body = JSON.stringify(payload);

  try {
    await http.request(req);
  } catch {
    // Fail silently if offline
  }
}
