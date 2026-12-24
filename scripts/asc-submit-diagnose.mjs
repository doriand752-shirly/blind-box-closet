import { APP_ID, createAsc, errorText } from "./lib/asc-client.mjs";

const asc = await createAsc();

const versions = await asc(
  "GET",
  `/v1/apps/${APP_ID}/appStoreVersions?limit=10&include=build,appStoreVersionSubmission`,
);
const v = (versions.j.data || []).find((x) => x.attributes.versionString === "1.1.4");
console.log("## version", v?.id, v?.attributes);
console.log(
  "build rel",
  v?.relationships?.build?.data,
  "submission rel",
  v?.relationships?.appStoreVersionSubmission?.data,
);

const subs = await asc("GET", `/v1/apps/${APP_ID}/reviewSubmissions?limit=10`);
console.log("## reviewSubmissions", subs.status, errorText(subs.j) || "");
for (const s of subs.j.data || []) {
  console.log(s.id, s.attributes);
  const items = await asc("GET", `/v1/reviewSubmissions/${s.id}/items`);
  console.log("  items", items.status, JSON.stringify(items.j.data || items.j.errors || []).slice(0, 800));
}

// Try creating submission + item to capture full error payload
const created = await asc("POST", "/v1/reviewSubmissions", {
  data: {
    type: "reviewSubmissions",
    attributes: { platform: "IOS" },
    relationships: { app: { data: { type: "apps", id: APP_ID } } },
  },
});
console.log("\n## create submission", created.status, errorText(created.j) || created.j.data?.id);
const submissionId = created.j.data?.id;
if (submissionId) {
  const item = await asc("POST", "/v1/reviewSubmissionItems", {
    data: {
      type: "reviewSubmissionItems",
      relationships: {
        reviewSubmission: { data: { type: "reviewSubmissions", id: submissionId } },
        appStoreVersion: { data: { type: "appStoreVersions", id: v.id } },
      },
    },
  });
  console.log("## add item", item.status);
  console.log(JSON.stringify(item.j, null, 2));

  if (item.ok) {
    const submit = await asc("PATCH", `/v1/reviewSubmissions/${submissionId}`, {
      data: {
        type: "reviewSubmissions",
        id: submissionId,
        attributes: { submitted: true },
      },
    });
    console.log("## submit", submit.status);
    console.log(JSON.stringify(submit.j, null, 2));
  }
}

// App info state / missing privacy hints
const infos = await asc("GET", `/v1/apps/${APP_ID}/appInfos`);
console.log("\n## appInfos");
for (const i of infos.j.data || []) {
  console.log(i.id, i.attributes.appStoreState, i.attributes.state);
}

// Availability / content rights / encryption
for (const path of [
  `/v1/apps/${APP_ID}/appAvailabilityV2`,
  `/v1/appStoreVersions/${v.id}/appStoreReviewDetail`,
  `/v1/appStoreVersions/${v.id}/customerReviews?limit=1`,
  `/v1/builds/${v.relationships?.build?.data?.id}`,
]) {
  if (!path.includes("undefined")) {
    const r = await asc("GET", path);
    console.log("\n##", path.split("/v1/")[1], r.status, JSON.stringify(r.j.data?.attributes || r.j.errors || r.j).slice(0, 600));
  }
}
