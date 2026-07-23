import { WorkflowDAG } from '../interfaces/workflow.interface';

export class WorkflowGraphValidator {
  /**
   * Validates a workflow graph for missing actions, missing triggers, broken references, and cycles.
   * Throws an Error if validation fails.
   */
  static validate(graph: WorkflowDAG): void {
    if (!graph.startNodeIds || graph.startNodeIds.length === 0) {
      throw new Error('Workflow validation failed: Missing triggers (no start nodes).');
    }

    if (!graph.nodes || Object.keys(graph.nodes).length === 0) {
      throw new Error('Workflow validation failed: Missing actions (empty graph).');
    }

    const visited = new Set<string>();
    const recStack = new Set<string>();

    for (const startId of graph.startNodeIds) {
      if (!graph.nodes[startId]) {
        throw new Error(`Workflow validation failed: Broken reference. Start node '${startId}' does not exist.`);
      }
      this.detectCycle(startId, graph, visited, recStack);
    }

    // Check for unreachable nodes
    for (const nodeId of Object.keys(graph.nodes)) {
      if (!visited.has(nodeId)) {
        // Unreachable node, might not be an error strictly but could be a broken reference or dead code
        // For strict validation, we could throw an error, but we'll allow it or just log a warning.
      }
    }
  }

  private static detectCycle(
    nodeId: string,
    graph: WorkflowDAG,
    visited: Set<string>,
    recStack: Set<string>,
  ): void {
    visited.add(nodeId);
    recStack.add(nodeId);

    const node = graph.nodes[nodeId];
    if (!node) {
      throw new Error(`Workflow validation failed: Broken reference. Node '${nodeId}' does not exist.`);
    }

    const nextNodes = [...(node.nextNodes || []), ...(node.errorNodes || [])];

    for (const nextId of nextNodes) {
      if (!visited.has(nextId)) {
        this.detectCycle(nextId, graph, visited, recStack);
      } else if (recStack.has(nextId)) {
        throw new Error(`Workflow validation failed: Cycle detected involving node '${nextId}'.`);
      }
    }

    recStack.delete(nodeId);
  }
}
