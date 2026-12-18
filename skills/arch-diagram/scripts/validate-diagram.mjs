#!/usr/bin/env node
/**
 * validate-diagram.mjs — Deterministic, zero-dependency linter for .drawio (mxGraph XML)
 * architecture diagrams and STRIDE threat-modelling DFDs.
 *
 * Checks:
 *   - Valid XML & mxGraph structure (<mxfile> -> <diagram> -> <mxGraphModel> -> <root>)
 *   - Verified Azure2 (img/lib/azure2/...) and AWS4 (mxgraph.aws4.*) icon styles against catalog
 *   - Bounding-box geometry: overlapping sibling nodes/containers, cross-layer node collisions,
 *     nodes spilling outside parent containers, invalid dimensions
 *   - Edges: dangling source/target, missing labels, non-orthogonal edge routing
 *   - Enterprise completeness: Title Block & Legend
 *   - Threat-model mode: Trust Boundaries, numbered data flows, STRIDE callout badges
 *
 * Usage:
 *   node skills/arch-diagram/scripts/validate-diagram.mjs <file.drawio> [--mode auto|azure|aws|hybrid|threat-model] [--strict] [--json]
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { buildVerifiedIconSets } from "./icon-catalog.mjs";

const RED_STROKE_HINTS = ["#dc2626", "#b91c1c", "#cc0000", "#ef4444", "#c00000", "#d93025", "#dd3522", "#991b1b"];

export function decodeXmlEntities(str) {
  if (!str) return "";
  return str
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&amp;/g, "&");
}

export function stripHtml(str) {
  return decodeXmlEntities(str || "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseStyle(styleStr) {
  const map = {};
  if (!styleStr) return map;
  for (const part of styleStr.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) {
      map[trimmed] = "1";
    } else {
      map[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
    }
  }
  return map;
}

/**
 * Lightweight strict XML parser (zero dependencies) producing a tree of elements.
 * Throws on unbalanced tags, malformed attributes, or unclosed elements.
 */
export function parseXml(xmlText) {
  const cleaned = xmlText
    .replace(/^\uFEFF/, "")
    .replace(/<\?xml[\s\S]*?\?>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<!DOCTYPE[\s\S]*?>/gi, "");

  const root = { tag: "__ROOT__", attrs: {}, children: [], text: "" };
  const stack = [root];

  let i = 0;
  const len = cleaned.length;

  while (i < len) {
    const lt = cleaned.indexOf("<", i);
    if (lt === -1) {
      const tail = cleaned.slice(i).trim();
      if (tail) stack[stack.length - 1].text += tail;
      break;
    }

    if (lt > i) {
      const text = cleaned.slice(i, lt);
      if (text.trim()) {
        stack[stack.length - 1].text += text;
      }
    }

    if (cleaned.startsWith("<![CDATA[", lt)) {
      const end = cleaned.indexOf("]]>", lt + 9);
      if (end === -1) throw new Error("Unclosed CDATA section in XML");
      stack[stack.length - 1].text += cleaned.slice(lt + 9, end);
      i = end + 3;
      continue;
    }

    // Find closing '>' respecting quoted attribute values
    let gt = -1;
    let inQuote = null;
    for (let j = lt + 1; j < len; j++) {
      const ch = cleaned[j];
      if (inQuote) {
        if (ch === inQuote) inQuote = null;
      } else if (ch === '"' || ch === "'") {
        inQuote = ch;
      } else if (ch === ">") {
        gt = j;
        break;
      }
    }
    if (gt === -1) {
      throw new Error(`Unclosed XML tag starting near offset ${lt}`);
    }

    const rawTag = cleaned.slice(lt + 1, gt).trim();
    i = gt + 1;

    if (!rawTag) {
      throw new Error(`Empty XML tag near offset ${lt}`);
    }

    if (rawTag.startsWith("/")) {
      const closeName = rawTag.slice(1).trim();
      const top = stack.pop();
      if (!top || top.tag !== closeName) {
        throw new Error(`Mismatched closing tag </${closeName}>; expected </${top?.tag || "EOF"}>`);
      }
      continue;
    }

    const selfClosing = rawTag.endsWith("/");
    const inner = selfClosing ? rawTag.slice(0, -1).trim() : rawTag;

    const nameMatch = inner.match(/^([A-Za-z_][\w:.-]*)/);
    if (!nameMatch) {
      throw new Error(`Invalid XML tag name: <${rawTag}>`);
    }
    const tag = nameMatch[1];
    const attrStr = inner.slice(tag.length);
    const attrs = {};

    const attrRe = /([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let consumed = "";
    let m;
    while ((m = attrRe.exec(attrStr)) !== null) {
      attrs[m[1]] = decodeXmlEntities(m[2] ?? m[3] ?? "");
      consumed += m[0];
    }
    const leftover = attrStr.replace(attrRe, "").trim();
    if (leftover.length > 0) {
      throw new Error(`Malformed attributes on <${tag}>: "${leftover}"`);
    }

    const node = { tag, attrs, children: [], text: "" };
    stack[stack.length - 1].children.push(node);
    if (!selfClosing) {
      stack.push(node);
    }
  }

  if (stack.length !== 1) {
    throw new Error(`Unclosed XML tag <${stack[stack.length - 1].tag}>`);
  }

  return root;
}

function findDescendants(node, tagName, out = []) {
  for (const child of node.children) {
    if (child.tag === tagName) out.push(child);
    findDescendants(child, tagName, out);
  }
  return out;
}

function decompressDiagramText(encoded) {
  const trimmed = (encoded || "").trim();
  if (!trimmed) return null;
  try {
    const raw = Buffer.from(trimmed, "base64");
    const inflated = zlib.inflateRawSync(raw).toString("utf8");
    return decodeURIComponent(inflated);
  } catch {
    return null;
  }
}

function boxesOverlap(a, b, tolerance = 4) {
  const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return overlapX > tolerance && overlapY > tolerance;
}

function isInsideParent(child, parent, tolerance = 2) {
  return (
    child.x >= parent.x - tolerance &&
    child.y >= parent.y - tolerance &&
    child.x + child.w <= parent.x + parent.w + tolerance &&
    child.y + child.h <= parent.y + parent.h + tolerance
  );
}

function isDecorativeOrChromeCell(cell) {
  const id = (cell.id || "").toLowerCase();
  const style = cell.styleMap;
  if (style.edgeLabel === "1" || cell.isEdgeLabel) return true;
  if (id.includes("title") || id.includes("legend") || id.includes("footer") || id.includes("header") || id.includes("banner")) {
    return true;
  }
  // Check parent chain for title/legend containers
  let p = cell.parentCell;
  while (p) {
    const pid = (p.id || "").toLowerCase();
    const pval = (p.plainValue || "").toLowerCase();
    if (pid.includes("title") || pid.includes("legend") || pid.includes("footer") || pval.startsWith("legend")) {
      return true;
    }
    p = p.parentCell;
  }
  return false;
}

function isContainerCell(cell) {
  if (cell.styleMap.container === "1") return true;
  if (cell.styleMap.shape === "mxgraph.aws4.group" || cell.styleMap.shape === "mxgraph.aws4.groupCenter" || cell.styleMap.shape === "mxgraph.aws4.group2") {
    return true;
  }
  if (cell.childVertices.length > 0) return true;
  return false;
}

function isTrustBoundaryCell(cell) {
  const style = cell.styleMap;
  const stroke = (style.strokeColor || "").toLowerCase();
  const id = (cell.id || "").toLowerCase();
  const val = (cell.plainValue || "").toLowerCase();
  const isDashedRed = style.dashed === "1" && RED_STROKE_HINTS.includes(stroke);
  const isNamedBoundary = id.includes("trust-boundary") || id.includes("trust_boundary") || val.includes("trust boundary");
  return isDashedRed || isNamedBoundary;
}

function isStrideBadgeCell(cell) {
  const val = cell.plainValue || "";
  const id = (cell.id || "").toLowerCase();
  return /\bTM-\d+\b/i.test(val) && /\[[STRIDE/]+\]/i.test(val)
    || (id.includes("stride") && /\[[STRIDE/]+\]/i.test(val));
}

export function validateDiagramXml(xmlText, options = {}) {
  const requestedMode = options.mode || "auto";
  const errors = [];
  const warnings = [];
  const stats = {
    diagrams: 0,
    layers: 0,
    vertices: 0,
    containers: 0,
    nodes: 0,
    edges: 0,
    verifiedAzureIcons: 0,
    verifiedAwsIcons: 0,
    trustBoundaries: 0,
    strideBadges: 0,
  };

  let xmlRoot;
  try {
    xmlRoot = parseXml(xmlText);
  } catch (err) {
    return {
      ok: false,
      mode: requestedMode,
      errors: [{ code: "XML_PARSE_ERROR", message: err.message }],
      warnings: [],
      stats,
    };
  }

  const mxfile = xmlRoot.children.find((c) => c.tag === "mxfile");
  if (!mxfile) {
    errors.push({ code: "MISSING_MXFILE", message: "Root <mxfile> element is missing." });
    return { ok: false, mode: requestedMode, errors, warnings, stats };
  }

  const diagrams = mxfile.children.filter((c) => c.tag === "diagram");
  if (diagrams.length === 0) {
    errors.push({ code: "MISSING_DIAGRAM", message: "No <diagram> element found inside <mxfile>." });
    return { ok: false, mode: requestedMode, errors, warnings, stats };
  }
  stats.diagrams = diagrams.length;

  const iconSets = buildVerifiedIconSets();
  let effectiveMode = requestedMode;

  for (const diagram of diagrams) {
    const diagramName = diagram.attrs.name || diagram.attrs.id || "unnamed";
    let modelNode = diagram.children.find((c) => c.tag === "mxGraphModel");

    if (!modelNode && diagram.text.trim()) {
      const inflatedXml = decompressDiagramText(diagram.text);
      if (!inflatedXml) {
        errors.push({
          code: "INVALID_COMPRESSED_DIAGRAM",
          message: `Diagram "${diagramName}" has non-XML text that could not be decompressed.`,
        });
        continue;
      }
      try {
        const subRoot = parseXml(inflatedXml);
        modelNode = subRoot.children.find((c) => c.tag === "mxGraphModel");
      } catch (err) {
        errors.push({
          code: "COMPRESSED_XML_ERROR",
          message: `Failed to parse decompressed diagram "${diagramName}": ${err.message}`,
        });
        continue;
      }
    }

    if (!modelNode) {
      errors.push({ code: "MISSING_MXGRAPHMODEL", message: `Diagram "${diagramName}" is missing <mxGraphModel>.` });
      continue;
    }

    const rootNode = modelNode.children.find((c) => c.tag === "root");
    if (!rootNode) {
      errors.push({ code: "MISSING_ROOT", message: `Diagram "${diagramName}" is missing <root>.` });
      continue;
    }

    // Extract mxCells (including those wrapped inside <object> or <UserObject>)
    const cells = [];
    const seenIds = new Set();

    for (const child of rootNode.children) {
      let cellEl = null;
      let wrapperAttrs = {};
      if (child.tag === "mxCell") {
        cellEl = child;
      } else if (child.tag === "object" || child.tag === "UserObject") {
        wrapperAttrs = child.attrs;
        cellEl = child.children.find((c) => c.tag === "mxCell");
      } else {
        continue;
      }
      if (!cellEl) continue;

      const id = wrapperAttrs.id || cellEl.attrs.id;
      if (!id) {
        errors.push({ code: "MISSING_CELL_ID", message: "Found an <mxCell> without an id attribute." });
        continue;
      }
      if (seenIds.has(id)) {
        errors.push({ code: "DUPLICATE_CELL_ID", cellId: id, message: `Duplicate cell id "${id}".` });
      }
      seenIds.add(id);

      const geomEl = cellEl.children.find((c) => c.tag === "mxGeometry");
      const rawValue = wrapperAttrs.label ?? cellEl.attrs.value ?? "";
      const styleStr = cellEl.attrs.style || "";
      const styleMap = parseStyle(styleStr);

      const cell = {
        id,
        parent: cellEl.attrs.parent || null,
        vertex: cellEl.attrs.vertex === "1",
        edge: cellEl.attrs.edge === "1",
        source: cellEl.attrs.source || null,
        target: cellEl.attrs.target || null,
        connectable: cellEl.attrs.connectable,
        rawValue,
        plainValue: stripHtml(rawValue),
        styleStr,
        styleMap,
        geom: geomEl
          ? {
              x: Number(geomEl.attrs.x || 0),
              y: Number(geomEl.attrs.y || 0),
              w: Number(geomEl.attrs.width || 0),
              h: Number(geomEl.attrs.height || 0),
              relative: geomEl.attrs.relative === "1",
            }
          : null,
        isEdgeLabel: styleMap.edgeLabel === "1" || (geomEl?.attrs.relative === "1" && cellEl.attrs.connectable === "0"),
        childVertices: [],
        childLabels: [],
        parentCell: null,
        absBox: null,
      };
      cells.push(cell);
    }

    const cellById = new Map(cells.map((c) => [c.id, c]));

    // Validate root id="0" and at least one layer (parent="0")
    if (!cellById.has("0")) {
      errors.push({ code: "MISSING_ROOT_CELL", message: `Diagram "${diagramName}" is missing root cell id="0".` });
    }
    const layers = cells.filter((c) => c.parent === "0");
    if (layers.length === 0) {
      errors.push({ code: "MISSING_LAYER", message: `Diagram "${diagramName}" has no layer cell with parent="0".` });
    }
    stats.layers += layers.length;

    // Link parent/child relationships and validate parent refs
    for (const cell of cells) {
      if (cell.id === "0") continue;
      if (!cell.parent || !cellById.has(cell.parent)) {
        errors.push({
          code: "INVALID_PARENT",
          cellId: cell.id,
          message: `Cell "${cell.id}" references missing parent "${cell.parent}".`,
        });
        continue;
      }
      const parentCell = cellById.get(cell.parent);
      cell.parentCell = parentCell;
      if (cell.vertex && !cell.isEdgeLabel) {
        parentCell.childVertices.push(cell);
      }
      if (cell.isEdgeLabel && parentCell.edge) {
        parentCell.childLabels.push(cell);
      }
    }

    // Compute absolute bounding boxes recursively
    function computeAbsBox(cell, visiting = new Set()) {
      if (cell.absBox) return cell.absBox;
      if (visiting.has(cell.id)) {
        errors.push({ code: "PARENT_CYCLE", cellId: cell.id, message: `Parent cycle detected involving "${cell.id}".` });
        return null;
      }
      if (!cell.vertex || !cell.geom || cell.geom.relative) return null;
      visiting.add(cell.id);
      let ox = 0;
      let oy = 0;
      if (cell.parentCell && cell.parentCell.vertex) {
        const pBox = computeAbsBox(cell.parentCell, visiting);
        if (pBox) {
          ox = pBox.x;
          oy = pBox.y;
        }
      }
      cell.absBox = {
        x: ox + cell.geom.x,
        y: oy + cell.geom.y,
        w: cell.geom.w,
        h: cell.geom.h,
      };
      return cell.absBox;
    }

    for (const cell of cells) {
      if (cell.vertex && !cell.isEdgeLabel) {
        computeAbsBox(cell);
      }
    }

    // Auto-detect threat-model mode if requestedMode === "auto"
    if (requestedMode === "auto") {
      const combinedText = `${diagramName} ${cells.map((c) => c.plainValue).join(" ")}`;
      if (/\b(STRIDE|Threat Model|Data Flow Diagram|DFD)\b/i.test(combinedText)) {
        effectiveMode = "threat-model";
      }
    }

    let hasTitleBlock = false;
    let hasLegend = false;

    const nonContainerNodes = [];
    const containersByParent = new Map();
    const nodesByParent = new Map();

    // 1. Inspect every vertex: icons, dimensions, container containment, title/legend, threat-model artifacts
    for (const cell of cells) {
      if (!cell.vertex || cell.isEdgeLabel) continue;
      stats.vertices += 1;

      const isContainer = isContainerCell(cell);
      if (isContainer) stats.containers += 1;
      else stats.nodes += 1;

      // Dimension check
      if (!cell.geom || cell.geom.w <= 0 || cell.geom.h <= 0) {
        errors.push({
          code: "INVALID_GEOMETRY",
          cellId: cell.id,
          message: `Vertex "${cell.id}" has missing or non-positive geometry (${cell.geom?.w}x${cell.geom?.h}).`,
        });
      }

      // Title block detection
      const fontSize = Number(cell.styleMap.fontSize || 0);
      const idLower = cell.id.toLowerCase();
      const valLower = cell.plainValue.toLowerCase();
      if (
        idLower.includes("title") ||
        (fontSize >= 16 && cell.absBox && cell.absBox.y <= 120 && cell.plainValue.length >= 6)
      ) {
        hasTitleBlock = true;
      }

      // Legend detection
      if (idLower.includes("legend") || /\blegend\b/i.test(valLower)) {
        hasLegend = true;
      }

      // Trust boundary & STRIDE badge detection
      if (isTrustBoundaryCell(cell)) {
        stats.trustBoundaries += 1;
      }
      if (isStrideBadgeCell(cell)) {
        stats.strideBadges += 1;
      }

      // Icon verification against official catalog
      const img = cell.styleMap.image;
      if (img) {
        if (img.startsWith("img/lib/azure2/")) {
          if (iconSets.azureImagePaths.has(img)) {
            stats.verifiedAzureIcons += 1;
          } else {
            errors.push({
              code: "UNVERIFIED_AZURE_ICON",
              cellId: cell.id,
              message: `Cell "${cell.id}" uses unverified Azure2 icon path "${img}". Look up real paths via icon-catalog.mjs.`,
            });
          }
        } else if (img.startsWith("img/lib/azure/") || img.startsWith("img/lib/")) {
          errors.push({
            code: "UNVERIFIED_IMAGE_PATH",
            cellId: cell.id,
            message: `Cell "${cell.id}" uses unsupported or legacy icon path "${img}". Use verified Azure2 (img/lib/azure2/...) or AWS4 styles.`,
          });
        }
      }

      const resIcon = cell.styleMap.resIcon;
      if (resIcon && resIcon.startsWith("mxgraph.aws4.")) {
        if (iconSets.awsResIcons.has(resIcon)) {
          stats.verifiedAwsIcons += 1;
        } else {
          errors.push({
            code: "UNVERIFIED_AWS_ICON",
            cellId: cell.id,
            message: `Cell "${cell.id}" uses unverified AWS4 resIcon "${resIcon}". Look up real icons via icon-catalog.mjs.`,
          });
        }
      }

      const grIcon = cell.styleMap.grIcon;
      if (grIcon && grIcon.startsWith("mxgraph.aws4.")) {
        if (!iconSets.awsGrIcons.has(grIcon)) {
          errors.push({
            code: "UNVERIFIED_AWS_GROUP",
            cellId: cell.id,
            message: `Cell "${cell.id}" uses unverified AWS4 grIcon "${grIcon}".`,
          });
        }
      }

      const shape = cell.styleMap.shape;
      if (shape && shape.startsWith("mxgraph.aws4.")) {
        if (!iconSets.awsShapes.has(shape)) {
          errors.push({
            code: "UNVERIFIED_AWS_SHAPE",
            cellId: cell.id,
            message: `Cell "${cell.id}" uses unverified AWS4 shape "${shape}".`,
          });
        } else if (!resIcon && !grIcon && !["mxgraph.aws4.group", "mxgraph.aws4.groupCenter", "mxgraph.aws4.group2", "mxgraph.aws4.resourceIcon"].includes(shape)) {
          stats.verifiedAwsIcons += 1;
        }
      }

      // Check containment inside parent vertex container
      if (cell.parentCell && cell.parentCell.vertex && cell.absBox && cell.parentCell.absBox) {
        if (!isInsideParent(cell.absBox, cell.parentCell.absBox, 2)) {
          errors.push({
            code: "OUTSIDE_PARENT_CONTAINER",
            cellId: cell.id,
            message: `Cell "${cell.id}" (${cell.plainValue || "unlabelled"}) spills outside parent container "${cell.parentCell.id}".`,
          });
        }
      }

      // Collect for overlap checks (excluding title/legend chrome)
      if (!isDecorativeOrChromeCell(cell) && cell.absBox) {
        if (isContainer) {
          const list = containersByParent.get(cell.parent) || [];
          list.push(cell);
          containersByParent.set(cell.parent, list);
        } else {
          const list = nodesByParent.get(cell.parent) || [];
          list.push(cell);
          nodesByParent.set(cell.parent, list);
          nonContainerNodes.push(cell);
        }
      }
    }

    // 2. Sibling container overlap checks
    for (const [, siblings] of containersByParent) {
      for (let a = 0; a < siblings.length; a++) {
        for (let b = a + 1; b < siblings.length; b++) {
          if (boxesOverlap(siblings[a].absBox, siblings[b].absBox, 4)) {
            errors.push({
              code: "OVERLAPPING_CONTAINERS",
              cellId: `${siblings[a].id},${siblings[b].id}`,
              message: `Sibling containers "${siblings[a].id}" and "${siblings[b].id}" overlap.`,
            });
          }
        }
      }
    }

    // 3. Non-container node overlap checks (catches both sibling and cross-layer icon/node/badge overlaps)
    for (let a = 0; a < nonContainerNodes.length; a++) {
      for (let b = a + 1; b < nonContainerNodes.length; b++) {
        const na = nonContainerNodes[a];
        const nb = nonContainerNodes[b];
        if (boxesOverlap(na.absBox, nb.absBox, 4)) {
          errors.push({
            code: "OVERLAPPING_NODES",
            cellId: `${na.id},${nb.id}`,
            message: `Nodes "${na.id}" (${na.plainValue || "unlabelled"}) and "${nb.id}" (${nb.plainValue || "unlabelled"}) overlap.`,
          });
        }
      }
    }

    // 4. Edge checks: dangling endpoints, orthogonal routing, labels, numbered flows in threat-model mode
    for (const cell of cells) {
      if (!cell.edge) continue;
      stats.edges += 1;

      const src = cell.source ? cellById.get(cell.source) : null;
      const tgt = cell.target ? cellById.get(cell.target) : null;

      if (!src || !src.vertex) {
        errors.push({
          code: "DANGLING_EDGE_SOURCE",
          cellId: cell.id,
          message: `Edge "${cell.id}" has missing or invalid source "${cell.source || ""}".`,
        });
      }
      if (!tgt || !tgt.vertex) {
        errors.push({
          code: "DANGLING_EDGE_TARGET",
          cellId: cell.id,
          message: `Edge "${cell.id}" has missing or invalid target "${cell.target || ""}".`,
        });
      }

      if (cell.styleMap.edgeStyle !== "orthogonalEdgeStyle") {
        errors.push({
          code: "NON_ORTHOGONAL_EDGE",
          cellId: cell.id,
          message: `Edge "${cell.id}" must use edgeStyle=orthogonalEdgeStyle.`,
        });
      }

      const labelText = [cell.plainValue, ...cell.childLabels.map((l) => l.plainValue)]
        .filter(Boolean)
        .join(" ")
        .trim();

      if (!labelText) {
        errors.push({
          code: "UNLABELLED_EDGE",
          cellId: cell.id,
          message: `Edge "${cell.id}" (${cell.source} -> ${cell.target}) is missing a data flow label.`,
        });
      } else if (effectiveMode === "threat-model") {
        const isNumbered = /\bF\d+\b/i.test(labelText) || /^\d+\s*[:.)-]/.test(labelText);
        if (!isNumbered) {
          errors.push({
            code: "UNNUMBERED_DFD_FLOW",
            cellId: cell.id,
            message: `Threat-model edge "${cell.id}" label "${labelText}" must be numbered (e.g., "F1: HTTPS/TLS 1.3 + OIDC JWT").`,
          });
        }
      }
    }

    // 5. Enterprise completeness checks
    if (!hasTitleBlock) {
      errors.push({
        code: "MISSING_TITLE_BLOCK",
        message: `Diagram "${diagramName}" is missing a Title Block.`,
      });
    }
    if (!hasLegend) {
      errors.push({
        code: "MISSING_LEGEND",
        message: `Diagram "${diagramName}" is missing a Legend.`,
      });
    }

    // 6. Threat-model mode completeness checks
    if (effectiveMode === "threat-model") {
      if (stats.trustBoundaries === 0) {
        errors.push({
          code: "MISSING_TRUST_BOUNDARY",
          message: `Threat-model diagram "${diagramName}" must contain at least one dashed red Trust Boundary.`,
        });
      }
      if (stats.strideBadges === 0) {
        errors.push({
          code: "MISSING_STRIDE_BADGES",
          message: `Threat-model diagram "${diagramName}" must contain at least one STRIDE threat callout badge (e.g., "TM-001 [S/E]").`,
        });
      }
    }
  }

  const ok = errors.length === 0 && (!options.strict || warnings.length === 0);
  return { ok, mode: effectiveMode, errors, warnings, stats };
}

export function validateDiagramFile(filePath, options = {}) {
  if (!fs.existsSync(filePath)) {
    return {
      ok: false,
      mode: options.mode || "auto",
      errors: [{ code: "FILE_NOT_FOUND", message: `File not found: ${filePath}` }],
      warnings: [],
      stats: {},
    };
  }
  const xmlText = fs.readFileSync(filePath, "utf8");
  return validateDiagramXml(xmlText, options);
}

function parseCliArgs(argv) {
  const files = [];
  const flags = { mode: "auto", strict: false, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--mode" && argv[i + 1]) {
      flags.mode = argv[++i];
    } else if (a === "--strict") {
      flags.strict = true;
    } else if (a === "--json") {
      flags.json = true;
    } else if (a === "--help" || a === "-h") {
      flags.help = true;
    } else if (!a.startsWith("--")) {
      files.push(a);
    }
  }
  return { files, flags };
}

function runCli() {
  const { files, flags } = parseCliArgs(process.argv.slice(2));
  if (flags.help || files.length === 0) {
    console.log(
      "Usage: node skills/arch-diagram/scripts/validate-diagram.mjs <file.drawio> [--mode auto|azure|aws|hybrid|threat-model] [--strict] [--json]"
    );
    process.exit(flags.help ? 0 : 2);
  }

  let allOk = true;
  const reports = [];

  for (const f of files) {
    const res = validateDiagramFile(path.resolve(f), flags);
    reports.push({ file: f, ...res });
    if (!res.ok) allOk = false;

    if (!flags.json) {
      const status = res.ok ? "PASS" : "FAIL";
      console.log(`[${status}] ${f} (mode=${res.mode})`);
      console.log(
        `  nodes=${res.stats.nodes ?? 0} containers=${res.stats.containers ?? 0} edges=${res.stats.edges ?? 0} azureIcons=${res.stats.verifiedAzureIcons ?? 0} awsIcons=${res.stats.verifiedAwsIcons ?? 0} boundaries=${res.stats.trustBoundaries ?? 0} strideBadges=${res.stats.strideBadges ?? 0}`
      );
      for (const e of res.errors) {
        console.log(`  ERROR   [${e.code}]${e.cellId ? ` (${e.cellId})` : ""}: ${e.message}`);
      }
      for (const w of res.warnings) {
        console.log(`  WARNING [${w.code}]${w.cellId ? ` (${w.cellId})` : ""}: ${w.message}`);
      }
    }
  }

  if (flags.json) {
    console.log(JSON.stringify(reports.length === 1 ? reports[0] : reports, null, 2));
  }

  process.exit(allOk ? 0 : 1);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runCli();
}
