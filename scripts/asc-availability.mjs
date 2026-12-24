/**
 * Ensure the app is available in all App Store territories (free app).
 * POST /v2/appAvailabilities
 */
import { APP_ID, createAsc, errorText } from "./lib/asc-client.mjs";

const asc = await createAsc();

const terr = await asc("GET", "/v1/territories?limit=200");
if (!terr.ok) throw new Error(errorText(terr.j));
const territories = terr.j.data || [];
console.log("territories", territories.length);

// Chunk inline creates — ASC allows included territoryAvailabilities
const included = [];
const rel = [];
for (let i = 0; i < territories.length; i++) {
  const tid = territories[i].id;
  const lid = `\${ta${i}}`;
  rel.push({ type: "territoryAvailabilities", id: lid });
  included.push({
    type: "territoryAvailabilities",
    id: lid,
    attributes: { available: true },
    relationships: { territory: { data: { type: "territories", id: tid } } },
  });
}

const created = await asc("POST", "/v2/appAvailabilities", {
  data: {
    type: "appAvailabilities",
    attributes: { availableInNewTerritories: true },
    relationships: {
      app: { data: { type: "apps", id: APP_ID } },
      territoryAvailabilities: { data: rel },
    },
  },
  included,
});

console.log("create", created.status);
if (!created.ok) {
  console.error(errorText(created.j));
  console.error(JSON.stringify(created.j, null, 2).slice(0, 2000));
  process.exit(1);
}
console.log("availability id", created.j.data?.id, "availableInNewTerritories", created.j.data?.attributes);
