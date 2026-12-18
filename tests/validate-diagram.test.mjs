import { describe, it } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  validateDiagramXml,
  validateDiagramFile,
} from "../skills/arch-diagram/scripts/validate-diagram.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXAMPLES_DIR = path.resolve(__dirname, "..", "examples");

function buildMinimalValidDiagram(extraCells = "") {
  return `<mxfile host="app.diagrams.net">
  <diagram id="test-1" name="Test Architecture">
    <mxGraphModel dx="1200" dy="800" grid="1" gridSize="10">
      <root>
        <mxCell id="0"/>
        <mxCell id="layer-main" value="Main" parent="0"/>
        <mxCell id="title-main" value="Test Enterprise System" style="text;html=1;fontSize=18;fontStyle=1;" vertex="1" parent="layer-main">
          <mxGeometry x="20" y="20" width="600" height="40" as="geometry"/>
        </mxCell>
        <mxCell id="legend-box" value="Legend: Solid = HTTPS" style="rounded=1;html=1;fontSize=11;" vertex="1" parent="layer-main">
          <mxGeometry x="20" y="700" width="600" height="50" as="geometry"/>
        </mxCell>
        <mxCell id="grp-vnet" value="VNet" style="rounded=1;container=1;html=1;" vertex="1" parent="layer-main">
          <mxGeometry x="40" y="100" width="500" height="300" as="geometry"/>
        </mxCell>
        <mxCell id="node-a" value="App Service" style="image;aspect=fixed;html=1;image=img/lib/azure2/app_services/App_Services.svg;" vertex="1" parent="grp-vnet">
          <mxGeometry x="40" y="80" width="60" height="60" as="geometry"/>
        </mxCell>
        <mxCell id="node-b" value="Key Vault" style="image;aspect=fixed;html=1;image=img/lib/azure2/security/Key_Vaults.svg;" vertex="1" parent="grp-vnet">
          <mxGeometry x="300" y="80" width="60" height="60" as="geometry"/>
        </mxCell>
        <mxCell id="edge-ab" value="HTTPS/443 (Managed ID)" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;" edge="1" parent="layer-main" source="node-a" target="node-b">
          <mxGeometry relative="1" as="geometry"/>
        </mxCell>
        ${extraCells}
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`;
}

describe("validate-diagram", () => {
  it("passes all 3 shipped reference example diagrams with zero errors and zero warnings", () => {
    const az = validateDiagramFile(path.join(EXAMPLES_DIR, "azure-hub-spoke-web-app.drawio"), { mode: "azure", strict: true });
    assert.equal(az.ok, true, JSON.stringify(az.errors));
    assert.equal(az.warnings.length, 0);

    const aws = validateDiagramFile(path.join(EXAMPLES_DIR, "aws-serverless-api.drawio"), { mode: "aws", strict: true });
    assert.equal(aws.ok, true, JSON.stringify(aws.errors));
    assert.equal(aws.warnings.length, 0);

    const dfd = validateDiagramFile(path.join(EXAMPLES_DIR, "saas-stride-dfd.drawio"), { mode: "threat-model", strict: true });
    assert.equal(dfd.ok, true, JSON.stringify(dfd.errors));
    assert.equal(dfd.warnings.length, 0);
  });

  it("passes a minimal valid diagram", () => {
    const res = validateDiagramXml(buildMinimalValidDiagram(), { mode: "azure" });
    assert.equal(res.ok, true, JSON.stringify(res.errors));
    assert.equal(res.stats.verifiedAzureIcons, 2);
  });

  it("fails on malformed XML", () => {
    const res = validateDiagramXml("<mxfile><diagram><mxGraphModel></diagram></mxfile>");
    assert.equal(res.ok, false);
    assert.equal(res.errors[0].code, "XML_PARSE_ERROR");
  });

  it("fails on hallucinated Azure2 and AWS4 icon styles", () => {
    const badAzure = buildMinimalValidDiagram(`
      <mxCell id="node-bad-az" value="Hallucinated" style="image;html=1;image=img/lib/azure2/compute/Quantum_Magic.svg;" vertex="1" parent="grp-vnet">
        <mxGeometry x="160" y="200" width="60" height="60" as="geometry"/>
      </mxCell>
    `);
    const resAz = validateDiagramXml(badAzure);
    assert.equal(resAz.ok, false);
    assert.ok(resAz.errors.some((e) => e.code === "UNVERIFIED_AZURE_ICON"));

    const badAws = buildMinimalValidDiagram(`
      <mxCell id="node-bad-aws" value="Hallucinated AWS" style="shape=mxgraph.aws4.resourceIcon;resIcon=mxgraph.aws4.fake_service_xyz;" vertex="1" parent="grp-vnet">
        <mxGeometry x="160" y="200" width="64" height="64" as="geometry"/>
      </mxCell>
    `);
    const resAws = validateDiagramXml(badAws);
    assert.equal(resAws.ok, false);
    assert.ok(resAws.errors.some((e) => e.code === "UNVERIFIED_AWS_ICON"));
  });

  it("fails on overlapping sibling nodes", () => {
    const overlapXml = buildMinimalValidDiagram(`
      <mxCell id="node-overlap" value="SQL" style="image;aspect=fixed;html=1;image=img/lib/azure2/databases/SQL_Database.svg;" vertex="1" parent="grp-vnet">
        <mxGeometry x="60" y="90" width="60" height="60" as="geometry"/>
      </mxCell>
    `);
    const res = validateDiagramXml(overlapXml);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.code === "OVERLAPPING_NODES"));
  });

  it("fails when a child node spills outside its parent container", () => {
    const spillXml = buildMinimalValidDiagram(`
      <mxCell id="node-spill" value="Spilled" style="image;aspect=fixed;html=1;image=img/lib/azure2/databases/SQL_Database.svg;" vertex="1" parent="grp-vnet">
        <mxGeometry x="480" y="260" width="60" height="60" as="geometry"/>
      </mxCell>
    `);
    const res = validateDiagramXml(spillXml);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.code === "OUTSIDE_PARENT_CONTAINER"));
  });

  it("fails on dangling edges, non-orthogonal edges, and unlabelled edges", () => {
    const badEdges = buildMinimalValidDiagram(`
      <mxCell id="edge-dangling" value="Broken" style="edgeStyle=orthogonalEdgeStyle;html=1;" edge="1" parent="layer-main" source="node-a" target="does-not-exist">
        <mxGeometry relative="1" as="geometry"/>
      </mxCell>
      <mxCell id="edge-straight" value="Straight" style="html=1;" edge="1" parent="layer-main" source="node-a" target="node-b">
        <mxGeometry relative="1" as="geometry"/>
      </mxCell>
      <mxCell id="edge-nolabel" value="" style="edgeStyle=orthogonalEdgeStyle;html=1;" edge="1" parent="layer-main" source="node-a" target="node-b">
        <mxGeometry relative="1" as="geometry"/>
      </mxCell>
    `);
    const res = validateDiagramXml(badEdges);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.code === "DANGLING_EDGE_TARGET"));
    assert.ok(res.errors.some((e) => e.code === "NON_ORTHOGONAL_EDGE"));
    assert.ok(res.errors.some((e) => e.code === "UNLABELLED_EDGE"));
  });

  it("fails when Title Block or Legend is missing", () => {
    const noChrome = `<mxfile><diagram id="d" name="Bare"><mxGraphModel><root>
      <mxCell id="0"/><mxCell id="1" parent="0"/>
      <mxCell id="n1" value="App" style="rounded=1;html=1;" vertex="1" parent="1"><mxGeometry x="40" y="200" width="100" height="50" as="geometry"/></mxCell>
    </root></mxGraphModel></diagram></mxfile>`;
    const res = validateDiagramXml(noChrome);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.code === "MISSING_TITLE_BLOCK"));
    assert.ok(res.errors.some((e) => e.code === "MISSING_LEGEND"));
  });

  it("enforces Trust Boundaries, numbered flows, and STRIDE badges in threat-model mode", () => {
    const res = validateDiagramXml(buildMinimalValidDiagram(), { mode: "threat-model" });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.code === "MISSING_TRUST_BOUNDARY"));
    assert.ok(res.errors.some((e) => e.code === "UNNUMBERED_DFD_FLOW"));
    assert.ok(res.errors.some((e) => e.code === "MISSING_STRIDE_BADGES"));
  });
});
