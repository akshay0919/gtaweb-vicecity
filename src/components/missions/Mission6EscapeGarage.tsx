import React, { useState } from 'react';
import { AlertCircle, RotateCcw, Undo2 } from 'lucide-react';
import { soundEngine } from '../../utils/sound';

interface MissionProps {
  initialAnswer?: unknown;
  alreadyCompleted: boolean;
  onComplete: (answer: unknown, score?: number) => Promise<void>;
}

interface GraphNode {
  id: string;
  label: string;
  x: number;
  y: number;
}

interface GraphEdge {
  from: string;
  to: string;
  cost: number;
  blocked?: boolean;
}

const NODES: GraphNode[] = [
  { id: 'A', label: 'Garage (Start)', x: 80, y: 170 },
  { id: 'B', label: 'Neon Alley', x: 230, y: 80 },
  { id: 'C', label: 'Bay Tunnel', x: 230, y: 260 },
  { id: 'D', label: 'Starfish Bridge', x: 400, y: 170 },
  { id: 'E', label: 'Prawn Plaza', x: 540, y: 80 },
  { id: 'F', label: 'Port Gate', x: 540, y: 260 },
  { id: 'G', label: 'Vice Docks (Exit)', x: 670, y: 170 },
];

const EDGES: GraphEdge[] = [
  { from: 'A', to: 'B', cost: 4 },
  { from: 'A', to: 'C', cost: 6 },
  { from: 'B', to: 'C', cost: 2, blocked: true },
  { from: 'B', to: 'D', cost: 5 },
  { from: 'B', to: 'E', cost: 8 },
  { from: 'C', to: 'D', cost: 5 },
  { from: 'C', to: 'F', cost: 9 },
  { from: 'D', to: 'E', cost: 2 },
  { from: 'D', to: 'F', cost: 7 },
  { from: 'E', to: 'F', cost: 2, blocked: true },
  { from: 'E', to: 'G', cost: 4 },
  { from: 'F', to: 'G', cost: 3 },
];

// Optimal shortest path: A -> B (4) -> D (5) -> E (2) -> G (4) = 15
const OPTIMAL_COST = 15;

function findEdge(u: string, v: string): GraphEdge | undefined {
  return EDGES.find(
    (e) => ((e.from === u && e.to === v) || (e.from === v && e.to === u)) && !e.blocked
  );
}

function computePathCost(path: string[]): number {
  let total = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const edge = findEdge(path[i], path[i + 1]);
    if (edge) total += edge.cost;
  }
  return total;
}

export const Mission6EscapeGarage: React.FC<MissionProps> = ({
  initialAnswer,
  alreadyCompleted,
  onComplete,
}) => {
  const saved = (initialAnswer as { path?: string[] } | null) ?? {};
  const [path, setPath] = useState<string[]>(saved.path?.length ? saved.path : ['A']);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const current = path[path.length - 1];
  const totalCost = computePathCost(path);
  const reachedExit = current === 'G';

  const handleNodeClick = (nodeId: string) => {
    setError(null);
    if (nodeId === current) return;
    if (reachedExit) {
      soundEngine.playError();
      setError('You already reached Vice Docks! Undo or Reset to test another route.');
      return;
    }

    const edge = findEdge(current, nodeId);
    if (!edge) {
      soundEngine.playError();
      setError(`No clear open road directly from ${current} to ${nodeId} (check police roadblocks).`);
      return;
    }

    if (path.includes(nodeId)) {
      soundEngine.playError();
      setError('Avoid looping back through an already visited intersection.');
      return;
    }

    soundEngine.playClick();
    setPath((prev) => [...prev, nodeId]);
  };

  const handleSubmit = async () => {
    if (!reachedExit) {
      soundEngine.playError();
      setError('Your escape route must end at Vice Docks (G).');
      return;
    }
    if (totalCost > OPTIMAL_COST) {
      soundEngine.playError();
      setError(`Route takes ${totalCost} mins — VCPD will intercept you! Find the shorter ${OPTIMAL_COST}-min route.`);
      return;
    }

    setSubmitting(true);
    try {
      await onComplete({ path, cost: totalCost }, 100);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Interactive Route Graph */}
      <div className="rounded-2xl bg-[#070312] border border-[#ff7b00]/40 p-4 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3 text-xs font-mono-tech">
          <div className="flex items-center gap-4">
            <span className="text-[#00f5d4]">
              Current Route: {path.join(' → ')}
            </span>
            <span className="text-[#ffd166] font-bold">Total Time: {totalCost} mins</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (path.length > 1) {
                  soundEngine.playClick();
                  setError(null);
                  setPath((p) => p.slice(0, -1));
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white flex items-center gap-1 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" /> Undo
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setError(null);
                setPath(['A']);
              }}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </div>
        </div>

        <svg viewBox="0 0 750 340" className="w-full min-w-[540px] h-auto select-none">
          {/* Edges */}
          {EDGES.map((edge, idx) => {
            const n1 = NODES.find((n) => n.id === edge.from)!;
            const n2 = NODES.find((n) => n.id === edge.to)!;
            const mx = (n1.x + n2.x) / 2;
            const my = (n1.y + n2.y) / 2;

            const inPath = path.some(
              (_id, i) =>
                i < path.length - 1 &&
                ((path[i] === edge.from && path[i + 1] === edge.to) ||
                  (path[i] === edge.to && path[i + 1] === edge.from))
            );

            return (
              <g key={idx}>
                <line
                  x1={n1.x}
                  y1={n1.y}
                  x2={n2.x}
                  y2={n2.y}
                  stroke={
                    edge.blocked
                      ? '#ef4444'
                      : inPath
                        ? '#00f5d4'
                        : 'rgba(255,255,255,0.2)'
                  }
                  strokeWidth={inPath ? 5 : 3}
                  strokeDasharray={edge.blocked ? '6 6' : undefined}
                />
                <circle
                  cx={mx}
                  cy={my}
                  r="13"
                  fill={edge.blocked ? '#450a0a' : '#120826'}
                  stroke={edge.blocked ? '#ef4444' : inPath ? '#00f5d4' : '#ff7b00'}
                  strokeWidth="1.5"
                />
                <text
                  x={mx}
                  y={my + 4}
                  textAnchor="middle"
                  fill={edge.blocked ? '#fca5a5' : '#ffffff'}
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="monospace"
                >
                  {edge.blocked ? 'X' : edge.cost}
                </text>
              </g>
            );
          })}

          {/* Clickable Nodes */}
          {NODES.map((node) => {
            const isCurrent = node.id === current;
            const isVisited = path.includes(node.id);
            const isReachable = !reachedExit && Boolean(findEdge(current, node.id)) && !isVisited;

            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                onClick={() => handleNodeClick(node.id)}
                className="cursor-pointer"
              >
                <circle
                  r={isCurrent ? 25 : 21}
                  fill={
                    node.id === 'G'
                      ? '#ff2a85'
                      : isCurrent
                        ? '#00f5d4'
                        : isVisited
                          ? '#9d4edd'
                          : '#1c0f36'
                  }
                  stroke={
                    isReachable
                      ? '#ffd166'
                      : isCurrent
                        ? '#ffffff'
                        : 'rgba(255,255,255,0.4)'
                  }
                  strokeWidth={isReachable ? 3 : 2}
                />
                <text
                  y="5"
                  textAnchor="middle"
                  fill={isCurrent ? '#090414' : '#ffffff'}
                  fontSize="14"
                  fontWeight="800"
                  fontFamily="monospace"
                >
                  {node.id}
                </text>
                <text
                  y="39"
                  textAnchor="middle"
                  fill="rgba(255,255,255,0.75)"
                  fontSize="11"
                  fontWeight="600"
                >
                  {node.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-rose-200 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <p className="text-xs text-white/60">
          Red dashed lines (<span className="text-rose-400 font-bold">X</span>) are VCPD police
          barricades. Click glowing yellow-ringed nodes to move forward.
        </p>

        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting}
          className="vice-btn-primary px-8 py-3.5 rounded-xl font-display text-2xl tracking-wider text-white cursor-pointer disabled:opacity-60"
        >
          {submitting
            ? 'DISPATCHING...'
            : alreadyCompleted
              ? 'RE-SUBMIT ROUTE'
              : 'LOCK ESCAPE ROUTE'}
        </button>
      </div>
    </div>
  );
};
