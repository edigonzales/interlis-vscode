import type { ElkExtendedEdge, ElkLabel, ElkNode } from "elkjs/lib/elk-api.js";
import type { EdgeLabels } from "./presentation";
import type { DiagramSettings } from "./settings";

interface LayoutInputNode {
  readonly id: string;
  readonly parentId: string | null;
  readonly width: number;
  readonly height: number;
  readonly headerHeight: number;
}

interface LayoutInputEdge {
  readonly id: string;
  readonly sourceId: string;
  readonly targetId: string;
  readonly labels: EdgeLabels;
}

export interface LayoutInput {
  readonly nodes: readonly LayoutInputNode[];
  readonly edges: readonly LayoutInputEdge[];
}

interface LayoutNode extends Omit<LayoutInputNode, "headerHeight"> {
  readonly x: number;
  readonly y: number;
}

interface LayoutEdge {
  readonly id: string;
  readonly points: readonly { x: number; y: number }[];
}

export interface LayoutDiagram {
  readonly nodes: readonly LayoutNode[];
  readonly edges: readonly LayoutEdge[];
}

export async function layoutDiagram(
  projection: LayoutInput,
  settings: DiagramSettings,
  elk: import('./contracts/elk').ELK,
): Promise<LayoutDiagram> {
  const byId = new Map(projection.nodes.map((node) => [node.id, node]));
  const childrenByParent = new Map<string, LayoutInputNode[]>();
  for (const node of projection.nodes) {
    if (!node.parentId || !byId.has(node.parentId)) continue;
    const children = childrenByParent.get(node.parentId) ?? [];
    children.push(node);
    childrenByParent.set(node.parentId, children);
  }
  const elkById = new Map<string, ElkNode>();
  const makeElkNode = (node: LayoutInputNode): ElkNode => {
    const children = (childrenByParent.get(node.id) ?? []).map(makeElkNode);
    const result: ElkNode = {
      id: node.id,
      width: node.width,
      height: node.height,
      ...(children.length > 0 ? { children } : {}),
      ...(children.length > 0
        ? {
            layoutOptions: {
              "elk.padding": `[top=${Math.max(40, node.headerHeight)},left=20,bottom=20,right=20]`,
              "elk.nodeSize.constraints": "MINIMUM_SIZE",
            },
          }
        : {}),
    };
    elkById.set(node.id, result);
    return result;
  };
  const input: ElkNode = {
    id: "root",
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": settings.direction ?? "RIGHT",
      "elk.edgeRouting": settings.edgeRouting,
      "elk.layered.nodePlacement.strategy": settings.nodePlacement,
      "elk.spacing.nodeNode": "60",
      "elk.layered.spacing.nodeNodeBetweenLayers": "100",
      "elk.spacing.edgeNode": "30",
      "elk.layered.spacing.edgeNodeBetweenLayers": "40",
      "elk.layered.spacing.edgeEdgeBetweenLayers": "25",
      "elk.spacing.edgeLabel": "10",
      "elk.spacing.labelLabel": "6",
      "elk.hierarchyHandling": "INCLUDE_CHILDREN",
      "elk.layered.mergeEdges": "true",
    },
    children: projection.nodes
      .filter((node) => !node.parentId || !byId.has(node.parentId))
      .map(makeElkNode),
    edges: [],
  };
  const parentOf = (id: string): string | null => {
    const parent = byId.get(id)?.parentId;
    return parent && byId.has(parent) ? parent : null;
  };
  const containerPath = (id: string): string[] => {
    const result: string[] = [];
    for (let current = parentOf(id); current; current = parentOf(current))
      result.unshift(current);
    return result;
  };
  const commonOwner = (sourceId: string, targetId: string): string | null => {
    const sourcePath = containerPath(sourceId);
    const targetPath = containerPath(targetId);
    let owner: string | null = null;
    for (
      let index = 0;
      index < Math.min(sourcePath.length, targetPath.length) &&
      sourcePath[index] === targetPath[index];
      index++
    )
      owner = sourcePath[index]!;
    return owner;
  };
  for (const edge of projection.edges) {
    if (!byId.has(edge.sourceId) || !byId.has(edge.targetId)) continue;
    const labelSpecs = [
      {key: "association", text: edge.labels.association, placement: "CENTER"},
      {key: "source", text: edge.labels.source, placement: "TAIL"},
      {key: "target", text: edge.labels.target, placement: "HEAD"},
    ].filter(label => label.text);
    const elkEdge: ElkExtendedEdge = {
      id: edge.id,
      sources: [edge.sourceId],
      targets: [edge.targetId],
      labels: labelSpecs.map((label): ElkLabel => ({
        id: edge.id + ":" + label.key,
        text: label.text,
        width: Math.max(16, Array.from(label.text).length * 7 + 10),
        height: 16,
        layoutOptions: {"org.eclipse.elk.edgeLabels.placement": label.placement},
      })),
    };
    const owner = commonOwner(edge.sourceId, edge.targetId);
    const graph = owner ? elkById.get(owner) : input;
    if (!graph) continue;
    graph.edges = [...(graph.edges ?? []), elkEdge];
  }
  const graph = await elk.layout(input);
  const edgeById = new Map(projection.edges.map(edge => [edge.id, edge]));
  const nodes: LayoutNode[] = [];
  const edges: LayoutEdge[] = [];
  const flatten = (owner: ElkNode, parentId: string | null, parentX: number, parentY: number): void => {
    for (const edge of owner.edges ?? []) {
      if (!edgeById.has(edge.id)) continue;
      const points = (edge.sections ?? []).flatMap((section, index) => {
        const bends = section.bendPoints ?? [];
        const points = index === 0 ? [section.startPoint, ...bends, section.endPoint]
          : [...bends, section.endPoint];
        return points.map(point => ({x: parentX + point.x, y: parentY + point.y}));
      });
      edges.push({id: edge.id, points});
    }
    for (const node of owner.children ?? []) {
      const source = byId.get(node.id);
      if (!source) continue;
      const x = parentX + (node.x ?? 0);
      const y = parentY + (node.y ?? 0);
      nodes.push({id: node.id, parentId, x, y, width: node.width ?? source.width, height: node.height ?? source.height});
      flatten(node, node.id, x, y);
    }
  };
  flatten(graph, null, 0, 0);
  const nodeById = new Map(nodes.map(node => [node.id, node]));
  const completedEdges = edges.map(edge => {
    if (edge.points.length > 1) return edge;
    const endpoints = edgeById.get(edge.id)!;
    const source = nodeById.get(endpoints.sourceId);
    const target = nodeById.get(endpoints.targetId);
    if (!source || !target) return edge;
    return {id: edge.id, points: [
      {x: source.x + source.width / 2, y: source.y + source.height / 2},
      {x: target.x + target.width / 2, y: target.y + target.height / 2},
    ]};
  });
  return {nodes, edges: completedEdges};
}
