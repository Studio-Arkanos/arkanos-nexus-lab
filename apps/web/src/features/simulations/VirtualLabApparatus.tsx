import type { VirtualLabOutput } from "@nexus-lab/reaction-engine";

/**
 * Schéma vectoriel pédagogique des instruments virtuels (aucune mesure réelle).
 */
export function VirtualApparatusSvg({ output }: { output: VirtualLabOutput }) {
  const vs = output.visualState;
  const apparatus = String(vs.apparatus ?? "");

  if (apparatus === "cylinder-balance") {
    const fillRatio = Number(vs.fillRatio ?? 0.3);
    const fillH = Math.round(112 * fillRatio);
    const liquidColor = String(vs.liquidColor ?? "#38bdf8");
    return (
      <svg width="220" height="210" viewBox="0 0 220 210" role="img" aria-label="Éprouvette graduée et balance virtuelle">
        {/* Socle balance */}
        <rect x="26" y="168" width="168" height="28" rx="6" fill="#0d1729" stroke="#35e0ff" strokeWidth="1.5" />
        <rect x="52" y="175" width="116" height="14" rx="3" fill="#050a14" />
        <text x="110" y="185" textAnchor="middle" fill="#35e0ff" fontSize="10" fontFamily="monospace">
          {String(vs.massDisplay ?? "0.00 g")}
        </text>
        {/* Plateau */}
        <rect x="64" y="158" width="92" height="8" rx="2" fill="#294066" />
        {/* Éprouvette */}
        <rect x="86" y="34" width="48" height="122" rx="4" fill="rgba(255,255,255,0.03)" stroke="#9fb3d1" strokeWidth="1.8" />
        <rect x="88" y={154 - fillH} width="44" height={fillH} rx="2" fill={liquidColor} fillOpacity="0.65" />
        {[40, 60, 80, 100, 120, 140].map((y) => (
          <line key={y} x1="88" y1={y} x2="98" y2={y} stroke="#cfe4ff" strokeWidth="1" />
        ))}
        <text x="110" y="22" textAnchor="middle" fill="#9fb3d1" fontSize="11">
          V = {String(vs.volumeDisplay ?? "—")}
        </text>
      </svg>
    );
  }

  if (apparatus === "volumetric-flask") {
    const opacityRatio = Number(vs.opacityRatio ?? 0.5);
    const fillRatio = Number(vs.fillRatio ?? 0.4);
    const h = Math.round(70 * Math.min(1, Math.max(0.2, fillRatio)));
    return (
      <svg width="220" height="210" viewBox="0 0 220 210" role="img" aria-label="Fiole jaugée virtuelle">
        <path
          d="M96 28 H124 V74 L158 148 A20 20 0 0 1 140 176 H80 A20 20 0 0 1 62 148 L96 74 Z"
          fill="rgba(255,255,255,0.03)"
          stroke="#9fb3d1"
          strokeWidth="2"
        />
        <rect x="66" y={174 - h} width="88" height={h} rx="14" fill="#35e0ff" fillOpacity={opacityRatio * 0.78} />
        <line x1="94" y1="62" x2="126" y2="62" stroke="#ffb454" strokeWidth="1.6" strokeDasharray="3 2" />
        <text x="110" y="196" textAnchor="middle" fill="#35e0ff" fontSize="11" fontFamily="monospace">
          C₂ = {String(vs.c2Display ?? "—")}
        </text>
      </svg>
    );
  }

  if (apparatus === "ph-meter") {
    const phText = String(vs.phValue ?? "7.00");
    const color = String(vs.indicatorColor ?? "#34d399");
    return (
      <svg width="220" height="210" viewBox="0 0 220 210" role="img" aria-label="pH-mètre pédagogique et bécher">
        {/* Boîtier pH-mètre */}
        <rect x="34" y="18" width="152" height="58" rx="8" fill="#0d1729" stroke="#35e0ff" strokeWidth="1.5" />
        <text x="110" y="42" textAnchor="middle" fill="#9fb3d1" fontSize="10">
          pH-mètre modèle (25 °C)
        </text>
        <text x="110" y="64" textAnchor="middle" fill={color} fontSize="18" fontWeight="700" fontFamily="monospace">
          pH {phText}
        </text>
        {/* Sonde */}
        <line x1="110" y1="76" x2="110" y2="152" stroke="#9fb3d1" strokeWidth="4" strokeLinecap="round" />
        {/* Bécher */}
        <path d="M68 108 H152 V178 A8 8 0 0 1 144 186 H76 A8 8 0 0 1 68 178 Z" fill="none" stroke="#9fb3d1" strokeWidth="2" />
        <rect x="70" y="128" width="80" height="56" rx="4" fill={color} fillOpacity="0.48" />
        <text x="110" y="202" textAnchor="middle" fill="#cfe4ff" fontSize="11">
          {String(vs.nature ?? "Neutre")}
        </text>
      </svg>
    );
  }

  if (apparatus === "thermometer-calorimeter") {
    const temp = Number(vs.tempC ?? 0);
    const clamped = Math.max(-20, Math.min(130, temp));
    const ratio = (clamped + 20) / 150;
    const barH = Math.round(108 * ratio);
    return (
      <svg width="220" height="210" viewBox="0 0 220 210" role="img" aria-label="Thermomètre virtuel et état physique">
        <rect x="98" y="24" width="24" height="122" rx="12" fill="#0d1729" stroke="#9fb3d1" strokeWidth="2" />
        <rect x="105" y={138 - barH} width="10" height={barH + 6} rx="5" fill={temp >= 100 ? "#f87171" : temp <= 0 ? "#38bdf8" : "#ffb454"} />
        <circle cx="110" cy="154" r="14" fill={temp >= 100 ? "#f87171" : temp <= 0 ? "#38bdf8" : "#ffb454"} />
        <text x="110" y="186" textAnchor="middle" fill="#35e0ff" fontSize="13" fontWeight="700" fontFamily="monospace">
          {temp} °C
        </text>
        <text x="110" y="203" textAnchor="middle" fill="#9fb3d1" fontSize="10">
          {String(vs.phase ?? "")}
        </text>
      </svg>
    );
  }

  const closed = Boolean(vs.closedSystem);
  return (
    <svg width="220" height="210" viewBox="0 0 220 210" role="img" aria-label="Balance virtuelle système fermé ou ouvert">
      <rect x="46" y="148" width="128" height="32" rx="6" fill="#0d1729" stroke="#35e0ff" strokeWidth="1.5" />
      <text x="110" y="168" textAnchor="middle" fill="#35e0ff" fontSize="12" fontFamily="monospace">
        {String(vs.finalG ?? "0.00")} g
      </text>
      <path d="M74 72 H146 L154 142 H66 Z" fill="rgba(53,224,255,0.12)" stroke="#9fb3d1" strokeWidth="2" />
      {closed ? (
        <rect x="70" y="58" width="80" height="12" rx="4" fill="#34d399" />
      ) : (
        <text x="110" y="48" textAnchor="middle" fill="#ffb454" fontSize="11">
          ↑ CO₂(g) échappé
        </text>
      )}
      <text x="110" y="198" textAnchor="middle" fill="#9fb3d1" fontSize="11">
        {closed ? "Enceinte fermée (Δm = 0)" : "Enceinte ouverte"}
      </text>
    </svg>
  );
}

/**
 * Graphique XY vectoriel sans dépendance externe.
 */
export function VirtualChartSvg({ output }: { output: VirtualLabOutput }) {
  const pts = output.points;
  const w = 360;
  const h = 210;
  const padL = 46;
  const padR = 16;
  const padT = 18;
  const padB = 34;

  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs) === minX ? minX + 1 : Math.max(...xs);
  const minY = Math.min(0, ...ys);
  const maxY = Math.max(...ys) === minY ? minY + 1 : Math.max(...ys);

  const mapX = (x: number) => padL + ((x - minX) / (maxX - minX)) * (w - padL - padR);
  const mapY = (y: number) => h - padB - ((y - minY) / (maxY - minY)) * (h - padT - padB);

  const pathD = pts.map((p, idx) => `${idx === 0 ? "M" : "L"} ${mapX(p.x).toFixed(1)} ${mapY(p.y).toFixed(1)}`).join(" ");

  return (
    <svg width="100%" viewBox={`0 0 ${w} ${h}`} style={{ maxWidth: 420 }} role="img" aria-label={`${output.seriesLabel.yLabel} en fonction de ${output.seriesLabel.xLabel}`}>
      <line x1={padL} y1={padT} x2={padL} y2={h - padB} stroke="#475569" strokeWidth="1.2" />
      <line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke="#475569" strokeWidth="1.2" />
      <path d={pathD} fill="none" stroke="#35e0ff" strokeWidth="2.2" />
      {pts.map((p, idx) => (
        <circle key={idx} cx={mapX(p.x)} cy={mapY(p.y)} r="4" fill="#ffb454" />
      ))}
      <text x={(padL + w - padR) / 2} y={h - 6} textAnchor="middle" fill="#9fb3d1" fontSize="10">
        {output.seriesLabel.xLabel}
      </text>
      <text x={padL + 6} y={padT + 4} fill="#9fb3d1" fontSize="10">
        {output.seriesLabel.yLabel}
      </text>
    </svg>
  );
}
