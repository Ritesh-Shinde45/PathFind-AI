import type { GenealogyResponse } from '../types';

export function GenealogyGraph({ data }: { data: GenealogyResponse }) {
  const reports = data.nodes.filter((n) => n.kind === 'report');
  const repairs = data.nodes.filter((n) => n.kind === 'repair');

  if (data.nodes.length === 0) {
    return (
      <div className="p-6 text-center text-sm text-slate-500 border border-dashed rounded-xl">
        No genealogy relationships found for this filter.
      </div>
    );
  }

  const colWidth = 230;
  const width = Math.max(680, reports.length * colWidth + 80);
  const height = 270;

  const posMap: Record<string, { x: number; y: number }> = {};
  reports.forEach((node, idx) => {
    posMap[node.id] = { x: 100 + idx * colWidth, y: 75 };
  });
  repairs.forEach((node, idx) => {
    const linkedEdge = data.edges.find((e) => e.target === node.id);
    const parentPos = linkedEdge ? posMap[linkedEdge.source] : undefined;
    posMap[node.id] = {
      x: parentPos ? parentPos.x + 70 : 140 + idx * colWidth,
      y: 195,
    };
  });

  return (
    <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white p-3">
      <svg width={width} height={height} className="min-w-full">
        <defs>
          <marker
            id="arrow"
            markerWidth="8"
            markerHeight="8"
            refX="7"
            refY="3"
            orient="auto"
            markerUnits="strokeWidth"
          >
            <path d="M0,0 L0,6 L8,3 z" fill="#475569" />
          </marker>
        </defs>

        {data.edges.map((edge, idx) => {
          const from = posMap[edge.source];
          const to = posMap[edge.target];
          if (!from || !to) return null;
          const isRecurrence = edge.relationship_type === 'recurrence_after_repair';
          const midX = (from.x + to.x) / 2;
          const midY = (from.y + to.y) / 2 - 10;
          return (
            <g key={idx}>
              <line
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={isRecurrence ? '#e11d48' : '#0284c7'}
                strokeWidth={isRecurrence ? 2.5 : 2}
                strokeDasharray={isRecurrence ? '6 3' : undefined}
                markerEnd="url(#arrow)"
              />
              <text
                x={midX}
                y={midY}
                textAnchor="middle"
                className="text-[10px] fill-slate-600 font-medium"
              >
                {edge.relationship_type.replace(/_/g, ' ')}
              </text>
            </g>
          );
        })}

        {data.nodes.map((node) => {
          const pos = posMap[node.id];
          if (!pos) return null;
          const isReport = node.kind === 'report';
          return (
            <g key={node.id} transform={`translate(${pos.x}, ${pos.y})`}>
              <rect
                x={-78}
                y={-28}
                width={156}
                height={56}
                rx={10}
                fill={isReport ? '#fff1f2' : '#ecfdf5'}
                stroke={isReport ? '#e11d48' : '#059669'}
                strokeWidth={2}
              />
              <text
                x={0}
                y={-7}
                textAnchor="middle"
                className="text-[11px] font-bold fill-slate-900"
              >
                {node.label}
              </text>
              <text
                x={0}
                y={10}
                textAnchor="middle"
                className="text-[10px] fill-slate-600"
              >
                {node.status.replace(/_/g, ' ').slice(0, 24)}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="flex flex-wrap gap-4 text-xs text-slate-600 mt-2 px-2">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-rose-100 border border-rose-600 inline-block" />
          Defect Report Node
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-600 inline-block" />
          Repair Intervention Node
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-5 border-t-2 border-dashed border-rose-600 inline-block" />
          Recurrence After Repair Link
        </span>
      </div>
    </div>
  );
}
