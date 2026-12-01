/*
 * Original MYSOBO illustrations (SVG, brand palette). They stand in for
 * photography until real South Bopal photos are added: each scene sits in a
 * frame that can take an <img> instead.
 */

const LEAF = "#2B7A4B";
const FOREST = "#0E3B24";
const MINT = "#EAF8ED";
const MARIGOLD = "#F2A33A";
const HALDI = "#FFE7B0";
const CREAM = "#FBF6EA";
const INK = "#14201A";

function Windows({ x, y, cols, rows, w = 7, h = 9, gx = 6, gy = 7, lit = [] as number[] }: { x: number; y: number; cols: number; rows: number; w?: number; h?: number; gx?: number; gy?: number; lit?: number[] }) {
  const cells = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const i = r * cols + c;
    cells.push(<rect key={i} x={x + c * (w + gx)} y={y + r * (h + gy)} width={w} height={h} rx={1.5} fill={lit.includes(i) ? HALDI : "rgba(255,255,255,.55)"} />);
  }
  return <g>{cells}</g>;
}

/** Hero: a South Bopal-style street at golden hour, society towers behind, neem tree, shop row, kite. */
export function NeighbourhoodScene({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 640 720" role="img" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="nsSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF3D6" />
          <stop offset=".55" stopColor="#FCE7C2" />
          <stop offset="1" stopColor="#F7D9A8" />
        </linearGradient>
        <linearGradient id="nsTower" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3E9A63" />
          <stop offset="1" stopColor={LEAF} />
        </linearGradient>
        <linearGradient id="nsTowerFar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#A9D8B6" />
          <stop offset="1" stopColor="#8CC6A0" />
        </linearGradient>
        <linearGradient id="nsRoad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E8D3AE" />
          <stop offset="1" stopColor="#D9BE90" />
        </linearGradient>
      </defs>
      <rect width="640" height="720" fill="url(#nsSky)" />
      <circle className="msSun" cx="470" cy="190" r="74" fill={MARIGOLD} opacity=".9" />
      <circle cx="470" cy="190" r="110" fill={MARIGOLD} opacity=".12" />
      {/* far towers */}
      <g fill="url(#nsTowerFar)">
        <rect x="40" y="250" width="90" height="300" rx="4" />
        <rect x="150" y="210" width="70" height="340" rx="4" />
        <rect x="380" y="270" width="80" height="280" rx="4" />
        <rect x="540" y="230" width="90" height="320" rx="4" />
      </g>
      <Windows x={52} y={266} cols={5} rows={14} w={8} h={8} gx={8} gy={10} />
      <Windows x={160} y={226} cols={3} rows={16} w={9} h={8} gx={10} gy={11} />
      <Windows x={552} y={246} cols={5} rows={15} w={8} h={8} gx={8} gy={10} />
      {/* near towers */}
      <rect x="236" y="150" width="128" height="420" rx="6" fill="url(#nsTower)" />
      <rect x="236" y="150" width="128" height="16" rx="4" fill={FOREST} opacity=".35" />
      <Windows x={252} y={182} cols={6} rows={19} w={9} h={10} gx={8} gy={9} lit={[3, 14, 22, 41, 58, 77, 90, 101]} />
      <rect x="452" y="300" width="96" height="270" rx="6" fill="url(#nsTower)" />
      <Windows x={466} y={318} cols={4} rows={12} w={11} h={10} gx={9} gy={10} lit={[2, 9, 27, 38]} />
      {/* kite */}
      <g className="msKite">
        <path d="M118 96 L146 126 L118 160 L90 126 Z" fill={MARIGOLD} />
        <path d="M118 96 L118 160 M90 126 L146 126" stroke="#B86E10" strokeWidth="2" />
        <path d="M118 160 q -6 18 6 30 q 10 10 2 24" stroke={INK} strokeWidth="1.5" fill="none" opacity=".5" />
        <path d="M118 160 C 170 260, 220 300, 300 330" stroke={INK} strokeWidth="1" fill="none" opacity=".25" />
      </g>
      {/* birds */}
      <g stroke={INK} strokeWidth="2" fill="none" opacity=".45" strokeLinecap="round">
        <path d="M330 92 q8 -8 16 0 q8 -8 16 0" />
        <path d="M372 120 q6 -6 12 0 q6 -6 12 0" />
      </g>
      {/* shop row with arches and awnings */}
      <rect x="0" y="520" width="640" height="120" fill={CREAM} />
      <g>
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i} transform={`translate(${14 + i * 126} 520)`}>
            <path d="M8 120 V40 a48 48 0 0 1 96 0 V120 Z" fill={i % 2 ? "#F4EAD3" : "#FFF9EC"} stroke="#E4D2AE" strokeWidth="2" />
            <path d={`M2 34 H110 L100 56 H12 Z`} fill={[LEAF, MARIGOLD, "#C2563A", LEAF, MARIGOLD][i]} />
            <path d="M12 56 H100" stroke="rgba(0,0,0,.12)" strokeWidth="3" strokeDasharray="10 8" />
            <rect x="30" y="70" width="52" height="50" rx="3" fill={i === 1 ? HALDI : "#E9F3EC"} />
          </g>
        ))}
      </g>
      {/* neem tree */}
      <g className="msTree">
        <rect x="560" y="430" width="14" height="140" rx="5" fill="#6B4A2B" />
        <circle cx="566" cy="420" r="62" fill={LEAF} />
        <circle cx="520" cy="450" r="40" fill="#3E9A63" />
        <circle cx="612" cy="448" r="44" fill="#3E9A63" />
        <circle cx="570" cy="372" r="40" fill="#4FAE74" />
      </g>
      <g className="msTree">
        <rect x="64" y="452" width="12" height="118" rx="5" fill="#6B4A2B" />
        <circle cx="70" cy="440" r="48" fill="#3E9A63" />
        <circle cx="36" cy="466" r="30" fill={LEAF} />
        <circle cx="104" cy="464" r="32" fill={LEAF} />
      </g>
      {/* road */}
      <path d="M0 640 H640 V720 H0 Z" fill="url(#nsRoad)" />
      <path d="M0 680 H640" stroke="#FFF7E6" strokeWidth="5" strokeDasharray="34 26" />
      {/* rickshaw */}
      <g className="msRickshaw" transform="translate(360 618)">
        <path d="M0 40 V14 a14 14 0 0 1 14 -14 H58 a18 18 0 0 1 18 18 V40 Z" fill={FOREST} />
        <path d="M6 18 H40 V34 H6 Z" fill={MINT} opacity=".9" />
        <rect x="46" y="20" width="24" height="14" rx="3" fill={MARIGOLD} />
        <circle cx="16" cy="44" r="9" fill={INK} /><circle cx="16" cy="44" r="3.5" fill="#999" />
        <circle cx="66" cy="44" r="9" fill={INK} /><circle cx="66" cy="44" r="3.5" fill="#999" />
      </g>
    </svg>
  );
}

/** Small art for news cards. */
export function NewsArt({ kind }: { kind: "cafe" | "garba" | "offer" | "road" | "yoga" | "clinic" }) {
  const bg = { cafe: "#FDE9C6", garba: "#FCE1D6", offer: "#E7F4EA", road: "#E9EEF8", yoga: "#EAF8ED", clinic: "#E3F4E8" }[kind];
  return (
    <svg viewBox="0 0 320 200" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <rect width="320" height="200" fill={bg} />
      {kind === "cafe" && (
        <g>
          <path d="M40 200 V80 a40 40 0 0 1 80 0 V200" fill="#FFF9EC" stroke="#E4D2AE" strokeWidth="3" />
          <path d="M30 72 H130 L120 96 H40 Z" fill={MARIGOLD} />
          <rect x="170" y="96" width="90" height="70" rx="12" fill="#fff" />
          <path d="M260 112 a18 18 0 0 1 0 36" stroke="#fff" strokeWidth="10" fill="none" />
          <path d="M196 80 q8 -14 0 -26 M216 80 q8 -14 0 -26 M236 80 q8 -14 0 -26" stroke="#C98A2B" strokeWidth="4" fill="none" strokeLinecap="round" />
        </g>
      )}
      {kind === "garba" && (
        <g>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => <circle key={i} cx={40 + i * 40} cy={34} r={8} fill={[MARIGOLD, "#C2563A", LEAF][i % 3]} />)}
          <path d="M20 34 Q160 70 300 34" stroke="#8A5300" strokeWidth="2" fill="none" />
          <g transform="translate(160 130)">
            <circle r="56" fill="none" stroke="#C2563A" strokeWidth="3" strokeDasharray="6 10" />
            {[0, 60, 120, 180, 240, 300].map((a) => <circle key={a} cx={Math.cos((a * Math.PI) / 180) * 56} cy={Math.sin((a * Math.PI) / 180) * 56} r="10" fill={a % 120 ? MARIGOLD : "#C2563A"} />)}
            <circle r="18" fill={HALDI} />
          </g>
        </g>
      )}
      {kind === "offer" && (
        <g>
          <path d="M80 40 H230 L270 100 L230 160 H80 Z" fill={LEAF} />
          <circle cx="104" cy="100" r="10" fill={bg} />
          <text x="170" y="114" textAnchor="middle" fontFamily="Baloo Bhai 2, sans-serif" fontWeight="800" fontSize="44" fill="#fff">20%</text>
        </g>
      )}
      {kind === "road" && (
        <g>
          <path d="M0 140 H320 V200 H0 Z" fill="#CFD6E4" />
          <path d="M0 170 H320" stroke="#fff" strokeWidth="5" strokeDasharray="26 18" />
          <path d="M120 140 L140 60 H180 L200 140 Z" fill={MARIGOLD} />
          <path d="M128 112 H192 M134 88 H186" stroke="#fff" strokeWidth="8" />
          <rect x="230" y="80" width="56" height="60" rx="8" fill="#3546A8" />
          <path d="M246 102 l10 10 l18 -20" stroke="#fff" strokeWidth="6" fill="none" strokeLinecap="round" />
        </g>
      )}
      {kind === "clinic" && (
        <g>
          <path d="M60 200 V70 H200 V200" fill="#fff" stroke="#CDE6D4" strokeWidth="3" />
          <rect x="60" y="56" width="140" height="22" rx="4" fill={LEAF} />
          <g transform="translate(130 120)"><rect x="-10" y="-30" width="20" height="60" rx="4" fill="#E05A47" /><rect x="-30" y="-10" width="60" height="20" rx="4" fill="#E05A47" /></g>
          <rect x="96" y="160" width="68" height="40" rx="4" fill="#E9F3EC" />
          <circle cx="250" cy="60" r="26" fill={MARIGOLD} opacity=".8" />
          <circle cx="262" cy="160" r="30" fill="#3E9A63" /><rect x="258" y="170" width="8" height="30" fill="#6B4A2B" />
        </g>
      )}
      {kind === "yoga" && (
        <g>
          <circle cx="250" cy="56" r="28" fill={MARIGOLD} />
          <path d="M0 160 Q160 120 320 160 V200 H0 Z" fill="#A9D8B6" />
          <g stroke={FOREST} strokeWidth="9" strokeLinecap="round" fill="none">
            <circle cx="150" cy="66" r="12" fill={FOREST} />
            <path d="M150 80 V122 M150 92 L118 70 M150 92 L182 70 M150 122 L128 150 M150 122 L174 150" />
          </g>
          <rect x="96" y="152" width="110" height="10" rx="5" fill="#C2563A" />
        </g>
      )}
    </svg>
  );
}

/** Times of day for the lifestyle strip. */
export function MomentArt({ index }: { index: number }) {
  const skies = [["#FFE9C7", "#FFD3A1"], ["#E3F2FF", "#CBE6F7"], ["#FFF4D6", "#FFE3A3"], ["#FDE0C8", "#F6B98C"], ["#1E2A4A", "#0E3B24"]][index] ?? ["#EAF8ED", "#CDEFD5"];
  const night = index === 4;
  return (
    <svg viewBox="0 0 300 360" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={`mSky${index}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={skies[0]} /><stop offset="1" stopColor={skies[1]} /></linearGradient>
      </defs>
      <rect width="300" height="360" fill={`url(#mSky${index})`} />
      {night ? (
        <g>
          <circle cx="220" cy="70" r="26" fill="#FFF3D6" />
          <circle cx="232" cy="62" r="24" fill="#1E2A4A" />
          {[[40, 50], [90, 30], [150, 80], [260, 130], [60, 120]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2" fill="#FFF3D6" />)}
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <circle key={i} cx={20 + i * 37} cy={180} r="6" fill={[MARIGOLD, "#F06B4F", HALDI][i % 3]} opacity=".9" />)}
          <path d="M0 180 Q150 210 300 180" stroke="#FFE7B0" strokeWidth="1.5" fill="none" opacity=".6" />
        </g>
      ) : (
        <circle cx={[80, 230, 150, 230, 0][index]} cy={[120, 70, 60, 120, 0][index]} r="34" fill={MARIGOLD} opacity=".85" />
      )}
      <g fill={night ? "#2B4F3D" : "#8CC6A0"}>
        <rect x="20" y="190" width="56" height="170" rx="4" />
        <rect x="90" y="160" width="70" height="200" rx="4" />
        <rect x="176" y="200" width="50" height="160" rx="4" />
        <rect x="236" y="176" width="54" height="184" rx="4" />
      </g>
      <Windows x={100} y={176} cols={4} rows={10} w={8} h={8} gx={8} gy={9} lit={night ? [1, 5, 9, 14, 22, 27, 33, 38] : []} />
      <path d="M0 300 H300 V360 H0 Z" fill={night ? "#16251C" : CREAM} />
      {index === 0 && <g><rect x="196" y="262" width="40" height="38" rx="6" fill="#fff" /><path d="M236 272 a10 10 0 0 1 0 20" stroke="#fff" strokeWidth="6" fill="none" /><path d="M206 254 q6 -10 0 -18 M222 254 q6 -10 0 -18" stroke="#C98A2B" strokeWidth="3" fill="none" strokeLinecap="round" /></g>}
      {index === 1 && <g transform="translate(40 250)"><rect width="70" height="50" rx="8" fill={LEAF} /><path d="M14 18 H56 M14 32 H44" stroke="#fff" strokeWidth="6" strokeLinecap="round" /></g>}
      {index === 2 && <g transform="translate(110 262)"><ellipse cx="40" cy="30" rx="56" ry="16" fill="#fff" />{[0, 1, 2, 3].map((i) => <circle key={i} cx={8 + i * 22} cy={26} r="8" fill={[MARIGOLD, LEAF, "#C2563A", HALDI][i]} />)}</g>}
      {index === 3 && <g transform="translate(200 236)"><circle cx="20" cy="10" r="9" fill={FOREST} /><path d="M20 20 V44 M20 28 L6 40 M20 28 L34 18 M20 44 L10 62 M20 44 L30 62" stroke={FOREST} strokeWidth="6" strokeLinecap="round" /><circle cx="60" cy="54" r="10" fill={MARIGOLD} /></g>}
      {index === 4 && <g transform="translate(110 262)">{[0, 1, 2].map((i) => <g key={i} transform={`translate(${i * 34} 0)`}><circle cx="10" cy="0" r="7" fill={HALDI} /><path d="M10 8 L0 34 H20 Z" fill={["#F06B4F", MARIGOLD, LEAF][i]} /></g>)}</g>}
    </svg>
  );
}

/** Community collage tiles. */
export function CommunityArt({ kind }: { kind: "walk" | "art" | "chai" | "garba" }) {
  const bg = { walk: "#EAF8ED", art: "#FFF1D6", chai: "#FCE6DA", garba: "#EDEBFA" }[kind];
  return (
    <svg viewBox="0 0 240 180" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <rect width="240" height="180" fill={bg} />
      {kind === "walk" && <g><path d="M0 140 Q120 110 240 140 V180 H0 Z" fill="#A9D8B6" />{[60, 110, 160].map((x, i) => <g key={x} transform={`translate(${x} ${70 + (i % 2) * 6})`} stroke={FOREST} strokeWidth="6" strokeLinecap="round" fill="none"><circle cx="0" cy="0" r="8" fill={[FOREST, LEAF, "#C2563A"][i]} stroke="none" /><path d="M0 10 V36 M0 18 L-12 30 M0 18 L12 28 M0 36 L-10 56 M0 36 L12 56" /></g>)}<circle cx="200" cy="40" r="18" fill={MARIGOLD} /></g>}
      {kind === "art" && <g><rect x="40" y="40" width="100" height="90" rx="8" fill="#fff" />{[[70, 70, MARIGOLD], [100, 90, LEAF], [80, 105, "#C2563A"]].map(([x, y, c]) => <circle key={`${x}`} cx={x as number} cy={y as number} r="16" fill={c as string} opacity=".85" />)}<path d="M170 50 L200 140" stroke="#8A5300" strokeWidth="8" strokeLinecap="round" /><path d="M196 128 l8 18" stroke={MARIGOLD} strokeWidth="10" strokeLinecap="round" /></g>}
      {kind === "chai" && <g>{[50, 120, 190].map((x) => <g key={x} transform={`translate(${x} 90)`}><path d="M-18 0 H18 L14 40 H-14 Z" fill="#fff" stroke="#E4D2AE" strokeWidth="2" /><rect x="-16" y="4" width="32" height="12" fill="#C98A2B" /><path d="M-6 -6 q4 -10 0 -18 M6 -6 q4 -10 0 -18" stroke="#C98A2B" strokeWidth="3" fill="none" strokeLinecap="round" /></g>)}<rect x="20" y="132" width="200" height="10" rx="5" fill="#8A5300" /></g>}
      {kind === "garba" && <g transform="translate(120 96)">{[0, 72, 144, 216, 288].map((a, i) => <g key={a} transform={`rotate(${a}) translate(0 -48)`}><circle r="9" fill={FOREST} /><path d="M0 10 L-14 40 H14 Z" fill={[MARIGOLD, "#C2563A", LEAF, "#3546A8", MARIGOLD][i]} /></g>)}<circle r="14" fill={HALDI} /></g>}
    </svg>
  );
}
