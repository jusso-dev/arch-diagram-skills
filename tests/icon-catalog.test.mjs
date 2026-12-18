import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  loadCatalog,
  searchIcons,
  getIconById,
  verifyStyleOrPath,
} from "../skills/arch-diagram/scripts/icon-catalog.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLI_PATH = path.resolve(__dirname, "..", "skills", "arch-diagram", "scripts", "icon-catalog.mjs");

describe("icon-catalog", () => {
  it("loads verified azure, aws, and dfd catalogs", () => {
    const azure = loadCatalog("azure");
    const aws = loadCatalog("aws");
    const dfd = loadCatalog("dfd");

    assert.equal(azure.provider, "azure");
    assert.ok(azure.icons.length > 500, "Azure catalog should contain full verified Azure2 library");
    assert.equal(aws.provider, "aws");
    assert.ok(aws.icons.length > 500, "AWS catalog should contain full verified AWS4 library");
    assert.equal(dfd.provider, "dfd");
    assert.ok(dfd.icons.length >= 12, "DFD catalog should contain shapes, boundaries, and STRIDE badges");
  });

  it("finds official Azure services via curated names and aliases", () => {
    const entra = searchIcons({ provider: "azure", query: "entra id", limit: 3 });
    assert.equal(entra[0].imagePath, "img/lib/azure2/identity/Azure_Active_Directory.svg");

    const aad = searchIcons({ provider: "azure", query: "azure ad", limit: 3 });
    assert.equal(aad[0].imagePath, "img/lib/azure2/identity/Azure_Active_Directory.svg");

    const sentinel = searchIcons({ provider: "azure", query: "sentinel", limit: 3 });
    assert.equal(sentinel[0].imagePath, "img/lib/azure2/security/Azure_Sentinel.svg");

    const afd = searchIcons({ provider: "azure", query: "front door", limit: 3 });
    assert.equal(afd[0].imagePath, "img/lib/azure2/networking/Front_Doors.svg");

    const appgw = searchIcons({ provider: "azure", query: "application gateway", limit: 3 });
    assert.equal(appgw[0].imagePath, "img/lib/azure2/networking/Application_Gateways.svg");
  });

  it("finds official AWS services and group containers", () => {
    const lambda = searchIcons({ provider: "aws", query: "lambda", limit: 3 });
    assert.equal(lambda[0].resIcon, "mxgraph.aws4.lambda");

    const waf = searchIcons({ provider: "aws", query: "waf", limit: 3 });
    assert.equal(waf[0].resIcon, "mxgraph.aws4.waf");

    const cw = searchIcons({ provider: "aws", query: "cloudwatch", limit: 3 });
    assert.equal(cw[0].resIcon, "mxgraph.aws4.cloudwatch_2");

    const vpc = searchIcons({ provider: "aws", query: "vpc", kind: "group", limit: 3 });
    assert.equal(vpc[0].grIcon, "mxgraph.aws4.group_vpc2");
  });

  it("finds DFD shapes, trust boundaries, and STRIDE badges", () => {
    const tb = searchIcons({ provider: "dfd", query: "trust boundary", limit: 3 });
    assert.equal(tb[0].id, "dfd.boundaries.trust_boundary");

    const badge = searchIcons({ provider: "dfd", query: "stride", limit: 3 });
    assert.equal(badge[0].kind, "badge");
  });

  it("verifies real paths and rejects hallucinated Azure2/AWS4 paths", () => {
    assert.equal(verifyStyleOrPath("img/lib/azure2/security/Key_Vaults.svg").valid, true);
    assert.equal(verifyStyleOrPath("img/lib/azure2/security/Fake_Made_Up_Service.svg").valid, false);
    assert.equal(verifyStyleOrPath("resIcon=mxgraph.aws4.dynamodb;").valid, true);
    assert.equal(verifyStyleOrPath("resIcon=mxgraph.aws4.nonexistent_service_99;").valid, false);
  });

  it("retrieves icons by exact id and supports CLI JSON output", () => {
    const icon = getIconById("azure.security.key_vaults");
    assert.ok(icon);
    assert.equal(icon.imagePath, "img/lib/azure2/security/Key_Vaults.svg");

    const stdout = execFileSync(process.execPath, [CLI_PATH, "search", "aws", "dynamodb", "--limit", "1", "--json"], {
      encoding: "utf8",
    });
    const parsed = JSON.parse(stdout);
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].resIcon, "mxgraph.aws4.dynamodb");
  });
});
