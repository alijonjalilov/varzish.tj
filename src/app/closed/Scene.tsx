import type { SceneKey } from "@/lib/closed-scenes";

const INK = "#1D1D1F", RED = "#D42700", LINE = "#CFC8BA";
const Shadow = ({ x, y, w, className }: { x: number; y: number; w: number; className?: string }) => <ellipse cx={x} cy={y} rx={w} ry="5" fill={INK} opacity=".16" className={className} />;
const Paddle = ({ c }: { c: string }) => <><rect x="-4" y="16" width="8" height="24" rx="4" fill="#C79A63" /><circle r="20" fill={c} /><path d="M-15 13h30" stroke="#C79A63" strokeWidth="5" strokeLinecap="round" /></>;
const Racket = () => <><path d="M0 24v34" stroke={INK} strokeWidth="7" strokeLinecap="round" /><ellipse rx="19" ry="25" fill="#fff" stroke={RED} strokeWidth="5" /><path d="M-9-20v40M0-24v48M9-20v40M-17-10h34M-18 0h36M-17 10h34" stroke={LINE} strokeWidth="1.4" /></>;
const Wheel = ({ x }: { x: number }) => <g transform={`translate(${x} 128)`}><circle r="36" fill="none" stroke={INK} strokeWidth="7" /><g className="sc-spin"><path d="M0-32V32M-32 0H32M-22-22 22 22M22-22-22 22" stroke="#A9A296" strokeWidth="2" /><circle cx="0" cy="-26" r="3.5" fill={RED} /></g><circle r="6" fill={INK} /></g>;

/** Small looping drawings in pure SVG and CSS (classes `sc-*` in globals.css): free, light, and still when the device asks for less motion. */
function Drawing({ k }: { k: SceneKey }) {
  if (k === "pingpong") return (
    <>
      <path d="M52 176 70 128M248 176l-18-48" stroke={INK} strokeWidth="6" strokeLinecap="round" /><rect x="34" y="118" width="232" height="12" rx="4" fill="#1F6F8B" /><path d="M34 119h232" stroke="#fff" strokeWidth="2.5" /><path d="M150 118V98" stroke={INK} strokeWidth="4" />
      <g transform="translate(18 76)"><g className="sc-hit-l"><Paddle c={RED} /></g></g><g transform="translate(282 76)"><g className="sc-hit-r"><Paddle c={INK} /></g></g>
      <g className="sc-pong-x"><g className="sc-pong-y"><circle cx="40" cy="74" r="8" fill="#fff" stroke={INK} strokeWidth="2.5" /></g></g>
    </>);
  if (k === "tennis") return (
    <>
      <path d="M10 172h280" stroke={LINE} strokeWidth="5" strokeLinecap="round" /><path d="M150 172v-54" stroke={INK} strokeWidth="5" strokeLinecap="round" /><path d="M150 120h-1" stroke="#fff" strokeWidth="6" />
      <g transform="translate(28 112)"><g className="sc-hit-l slow"><Racket /></g></g><g transform="translate(272 112)"><g className="sc-hit-r slow"><Racket /></g></g>
      <g className="sc-pong-x slow"><g className="sc-lob-y"><circle cx="40" cy="108" r="12" fill="#D8EE3C" stroke={INK} strokeWidth="2.5" /><path d="M31 100c6 5 6 11 0 16M49 100c-6 5-6 11 0 16" fill="none" stroke="#fff" strokeWidth="2.5" /></g></g>
    </>);
  if (k === "football") return (
    <>
      <path d="M6 172h288" stroke={LINE} strokeWidth="5" strokeLinecap="round" />
      <g className="sc-net"><path d="M206 62l70 20v90M216 62v110M232 66v106M248 72v100M264 78v94M204 84l72 14M204 106l72 10M204 128l72 6M204 150l72 2" stroke="#BDB6A8" strokeWidth="2" fill="none" /></g>
      <path d="M204 172V60h-1" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" /><path d="M204 60l18 4" stroke={INK} strokeWidth="7" strokeLinecap="round" />
      <g className="sc-goal"><g transform="translate(38 152)"><g className="sc-goal-turn"><circle r="19" fill="#fff" stroke={INK} strokeWidth="3" /><path d="M0-8 7.600-2.500 4.700 6.500-4.700 6.500-7.600-2.500z" fill={INK} /><path d="M0-8v-10M7.600-2.500 17-6M4.700 6.500 11 15M-4.700 6.500-11 15M-7.600-2.500-17-6" stroke={INK} strokeWidth="2.600" /></g></g></g>
    </>);
  if (k === "bike") return (
    <>
      <path d="M0 167h300" stroke={LINE} strokeWidth="5" /><path d="M-60 178h420" stroke={LINE} strokeWidth="4" strokeDasharray="34 26" className="sc-road" />
      <g className="sc-ride"><Wheel x={92} /><Wheel x={208} />
        <path d="M92 128 126 78h62l20 50M126 78l24 50h-58M188 78l-38 50M126 78l-5-16M188 78l-6-22h20" fill="none" stroke={RED} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /><path d="M108 60h26" stroke={INK} strokeWidth="8" strokeLinecap="round" />
        <g transform="translate(150 128)"><circle r="10" fill={INK} /><path d="M0-20V20M-7-20H7M-7 20H7" stroke={INK} strokeWidth="5" strokeLinecap="round" className="sc-spin" /></g></g>
    </>);
  if (k === "barbell") return (
    <>
      <Shadow x={150} y={174} w={104} className="sc-lift-shadow" />
      <g className="sc-lift"><path d="M26 126h248" stroke="#8D877B" strokeWidth="7" strokeLinecap="round" />{[[58, 84, INK], [76, 64, RED], [242, 84, INK], [224, 64, RED]].map(([x, h, c]) => <rect key={x} x={Number(x) - 8} y={126 - Number(h) / 2} width="16" height={h} rx="6" fill={String(c)} />)}</g>
    </>);
  if (k === "boxing") return (
    <>
      <path d="M110 8h130" stroke={INK} strokeWidth="7" strokeLinecap="round" />
      <g className="sc-bag"><path d="M176 10v22M176 26l-16 16M176 26l16 16" stroke="#8D877B" strokeWidth="4" strokeLinecap="round" /><rect x="148" y="40" width="56" height="118" rx="20" fill={RED} /><path d="M148 72h56M148 130h56" stroke="#fff" strokeOpacity=".55" strokeWidth="5" /></g>
      <g className="sc-punch"><path d="M14 92h34" stroke="#C79A63" strokeWidth="16" strokeLinecap="round" /><path d="M44 78h12v30H44z" fill="#fff" stroke={INK} strokeWidth="3" /><path d="M56 76c6-10 42-12 50 2 6 12 2 30-12 32H58z" fill={INK} /><path d="M66 80c6 10 18 10 26 4" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="3" strokeLinecap="round" /></g>
      <Shadow x={176} y={180} w={34} />
    </>);
  if (k === "swim") return (
    <>
      <g className="sc-float"><circle cx="188" cy="96" r="17" fill="#E7B48A" /><path d="M171 94a17 17 0 0 1 34 0z" fill={RED} /><path d="M196 99h12" stroke={INK} strokeWidth="6" strokeLinecap="round" /><path d="M172 110 96 122" stroke="#E7B48A" strokeWidth="22" strokeLinecap="round" /><path d="M112 120l-22 3" stroke={INK} strokeWidth="22" strokeLinecap="round" /><g transform="translate(160 110)"><path d="M0 0 46-26" stroke="#E7B48A" strokeWidth="13" strokeLinecap="round" className="sc-stroke" /></g></g>
      <path d="M-80 124q20-16 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0V190H-80z" fill="#2E8FB0" className="sc-wave" /><path d="M-80 146q20-14 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0V190H-80z" fill="#1F6F8B" className="sc-wave back" />
    </>);
  if (k === "skate") return (
    <>
      <path d="M0 158h300" stroke={LINE} strokeWidth="5" /><path d="M-60 171h420" stroke={LINE} strokeWidth="4" strokeDasharray="34 26" className="sc-road" />
      <g className="sc-cone"><path d="M0 155 10 118h8l10 37z" fill={RED} /><path d="M6 138h17" stroke="#fff" strokeWidth="6" /><path d="M-5 155h38" stroke={INK} strokeWidth="6" strokeLinecap="round" /></g>
      <Shadow x={150} y={158} w={52} className="sc-ollie-shadow" />
      <g className="sc-ollie"><g className="sc-flip"><path d="M88 122q8 12 22 12h80q14 0 22-12" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" /><path d="M112 129h76" stroke={RED} strokeWidth="4" strokeLinecap="round" />
        {[118, 182].map((x) => <g key={x} transform={`translate(${x} 146)`}><g className="sc-spin"><circle r="10" fill="#fff" stroke={INK} strokeWidth="4.500" /><circle cy="-4" r="2" fill={RED} /></g></g>)}</g></g>
    </>);
  if (k === "archery") return (
    <>
      <path d="M236 150l-14 26M252 150l14 26" stroke="#C79A63" strokeWidth="7" strokeLinecap="round" />
      <g className="sc-target"><ellipse cx="244" cy="94" rx="34" ry="62" fill="#fff" stroke={INK} strokeWidth="4" /><ellipse cx="244" cy="94" rx="24" ry="44" fill="#2E8FB0" /><ellipse cx="244" cy="94" rx="15" ry="27" fill={RED} /><ellipse cx="244" cy="94" rx="6" ry="11" fill="#F7C531" /></g>
      <path d="M64 30q48 64 0 128" fill="none" stroke="#9A6B36" strokeWidth="8" strokeLinecap="round" /><path d="M64 30 26 94l38 64" fill="none" stroke={INK} strokeWidth="2" className="sc-string" />
      <g className="sc-arrow"><path d="M28 94h72" stroke={INK} strokeWidth="4" strokeLinecap="round" /><path d="M98 86l16 8-16 8z" fill={INK} /><path d="M28 94l-10-9M36 94l-10-9M28 94l-10 9M36 94l-10 9" stroke={RED} strokeWidth="4" strokeLinecap="round" /></g>
    </>);
  if (k === "bowling") return (
    <>
      <path d="M6 172h288" stroke="#D9B27C" strokeWidth="8" strokeLinecap="round" />
      {[[200, "a"], [226, "b"], [252, "c"]].map(([x, c]) => <g key={x} transform={`translate(${x} 168)`}><g className={`sc-pin ${c}`}><path d="M-7 0c-7-18-4-32 1-44 2-6 0-10 0-16a6.500 7.500 0 0 1 12 0c0 6-2 10 0 16 5 12 8 26 1 44z" fill="#fff" stroke={INK} strokeWidth="3" /><path d="M-6-45H6M-5-39H5" stroke={RED} strokeWidth="3" /></g></g>)}
      <g className="sc-bowl"><g transform="translate(36 146)"><g className="sc-bowl-turn"><circle r="22" fill="#2B3A8C" stroke={INK} strokeWidth="3" /><circle cx="-5" cy="-9" r="3" fill={INK} /><circle cx="5" cy="-10" r="3" fill={INK} /><circle cx="1" cy="-2" r="3" fill={INK} /></g></g></g>
    </>);
  if (k === "billiards") return (
    <>
      <rect x="22" y="22" width="256" height="146" rx="20" fill="#8A5A2B" /><rect x="36" y="36" width="228" height="118" rx="8" fill="#1E7F5C" />
      {[[40, 40], [150, 36], [260, 40], [40, 150], [150, 154], [260, 150]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="10" fill={INK} />)}
      <g className="sc-shot-red"><circle cx="176" cy="95" r="11" fill={RED} stroke={INK} strokeWidth="2.500" /><circle cx="173" cy="91" r="3" fill="#fff" opacity=".7" /></g>
      <circle cx="206" cy="122" r="11" fill="#F7C531" stroke={INK} strokeWidth="2.500" />
      <g className="sc-shot-white"><circle cx="96" cy="99" r="11" fill="#fff" stroke={INK} strokeWidth="2.500" /></g>
      <g className="sc-cue"><path d="M-54 101 74 99" stroke="#E5C08A" strokeWidth="6" strokeLinecap="round" /><path d="M70 99h6" stroke="#2E8FB0" strokeWidth="6" strokeLinecap="round" /></g>
    </>);
  if (k === "ski") return (
    <>
      {[[30, 0], [88, 1], [140, 2], [196, 0], [246, 1], [282, 2]].map(([x, d]) => <circle key={x} cx={x} cy="-8" r="3.500" fill="#9CC7D8" className={`sc-snow d${d}`} />)}
      <g transform="rotate(16 150 130)">
        <g className="sc-tree"><path d="M0 138v-16" stroke="#8A5A2B" strokeWidth="6" /><path d="M0 66 20 100H10l16 26h-52l16-26h-10z" fill="#1E7F5C" /></g><g className="sc-tree two"><path d="M0 138v-14" stroke="#8A5A2B" strokeWidth="6" /><path d="M0 82 15 108H8l12 20h-40l12-20h-7z" fill="#2B9A71" /></g>
        <path d="M-60 138h420v120H-60z" fill="#fff" /><path d="M-60 138h420" stroke={LINE} strokeWidth="4" />
        <g className="sc-ride"><path d="M104 134h84q10 0 14-7" fill="none" stroke={RED} strokeWidth="6" strokeLinecap="round" /><path d="M140 130l22-18-26-14" fill="none" stroke={INK} strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" /><path d="M136 98 158 66" stroke="#2E8FB0" strokeWidth="19" strokeLinecap="round" /><path d="M156 74 176 90" stroke="#2E8FB0" strokeWidth="9" strokeLinecap="round" /><path d="M178 88 116 112" stroke={INK} strokeWidth="3.500" strokeLinecap="round" /><circle cx="171" cy="50" r="13" fill="#E7B48A" /><path d="M158 49a13 13 0 0 1 26-2z" fill={RED} /><path d="M172 52h13" stroke={INK} strokeWidth="6" strokeLinecap="round" /></g>
      </g>
    </>);
  if (k === "run") return (
    <>
      <path d="M232 160V70h-20" fill="none" stroke={INK} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" /><path d="M206 64h26" stroke={RED} strokeWidth="10" strokeLinecap="round" /><rect x="72" y="164" width="176" height="16" rx="8" fill={INK} /><path d="M84 165h152" stroke="#8D877B" strokeWidth="4" strokeDasharray="14 10" className="sc-belt" />
      <g className="sc-jog">
        <g transform="translate(146 62)"><g className="sc-arm back"><path d="M0 0v22" stroke="#C98F62" strokeWidth="9" strokeLinecap="round" /><path d="M0 22 20 12" stroke="#C98F62" strokeWidth="9" strokeLinecap="round" /></g></g>
        <g transform="translate(142 102)"><g className="sc-thigh back"><path d="M0 0v28" stroke="#3B3B40" strokeWidth="13" strokeLinecap="round" /><g transform="translate(0 28)"><g className="sc-shin back"><path d="M0 0v26" stroke="#C98F62" strokeWidth="9" strokeLinecap="round" /><path d="M0 28h12" stroke={RED} strokeWidth="10" strokeLinecap="round" /></g></g></g></g>
        <path d="M148 62 142 100" stroke="#2E8FB0" strokeWidth="22" strokeLinecap="round" /><circle cx="156" cy="32" r="14" fill="#E7B48A" /><path d="M142 30a14 14 0 0 1 28-3z" fill={INK} />
        <g transform="translate(142 102)"><g className="sc-thigh"><path d="M0 0v28" stroke={INK} strokeWidth="13" strokeLinecap="round" /><g transform="translate(0 28)"><g className="sc-shin"><path d="M0 0v26" stroke="#E7B48A" strokeWidth="9" strokeLinecap="round" /><path d="M0 28h12" stroke={RED} strokeWidth="10" strokeLinecap="round" /></g></g></g></g>
        <g transform="translate(146 62)"><g className="sc-arm"><path d="M0 0v22" stroke="#E7B48A" strokeWidth="9" strokeLinecap="round" /><path d="M0 22 20 12" stroke="#E7B48A" strokeWidth="9" strokeLinecap="round" /></g></g>
      </g>
    </>);
  if (k === "rope") return (
    <>
      <Shadow x={150} y={178} w={34} className="sc-hop-shadow" />
      <g className="sc-hop">
        <g className="sc-tuck"><path d="M142 112v52M158 112v52" stroke={INK} strokeWidth="12" strokeLinecap="round" /><path d="M134 168h10M156 168h10" stroke={RED} strokeWidth="10" strokeLinecap="round" /></g>
        <path d="M150 66v44" stroke={RED} strokeWidth="28" strokeLinecap="round" /><path d="M138 66 118 92h-12M162 66l20 26h12" fill="none" stroke="#E7B48A" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" /><circle cx="150" cy="34" r="16" fill="#E7B48A" /><path d="M134 32a16 16 0 0 1 32 0z" fill={INK} />
        <path d="M100 92h8M192 92h8" stroke="#2E8FB0" strokeWidth="8" strokeLinecap="round" /><path d="M100 92C84 206 216 206 200 92" fill="none" stroke="#2E8FB0" strokeWidth="4" className="sc-skip" />
      </g>
    </>);
  if (k === "volleyball") return (
    <>
      <path d="M8 176h284" stroke={LINE} strokeWidth="5" strokeLinecap="round" /><path d="M150 176V74" stroke={INK} strokeWidth="5" strokeLinecap="round" /><path d="M146 78h8v36h-8zM146 90h8M146 102h8" fill="#fff" stroke={INK} strokeWidth="2" />
      {[[40, RED, "l"], [260, "#2E8FB0", "r"]].map(([x, c, d]) => <g key={x} transform={`translate(${x} 0)`}><g className={`sc-leap ${d}`}><path d="M-6 148v24M6 148v24" stroke={INK} strokeWidth="8" strokeLinecap="round" /><path d="M0 130v16" stroke={String(c)} strokeWidth="24" strokeLinecap="round" /><path d="M-10 124-12 90M10 124 12 90" stroke="#E7B48A" strokeWidth="7" strokeLinecap="round" /><circle cy="106" r="11" fill="#E7B48A" /><path d="M-11 104a11 11 0 0 1 22 0z" fill={INK} /></g></g>)}
      <g className="sc-pong-x slow"><g className="sc-set-y"><g transform="translate(40 72)"><g className="sc-spin slow"><circle r="14" fill="#F7C531" stroke={INK} strokeWidth="2.500" /><path d="M0 0C-2-7 2-11 8-12M0 0c7 2 9 7 7 12M0 0c-5 5-10 4-14 1" fill="none" stroke="#2B3A8C" strokeWidth="3.500" /></g></g></g></g>
    </>);
  if (k === "curl") return (
    <>
      <Shadow x={150} y={178} w={40} />
      <path d="M141 114v52M159 114v52" stroke={INK} strokeWidth="14" strokeLinecap="round" /><path d="M132 170h10M158 170h10" stroke={RED} strokeWidth="11" strokeLinecap="round" />
      <path d="M150 64v46" stroke="#2E8FB0" strokeWidth="34" strokeLinecap="round" /><circle cx="150" cy="30" r="17" fill="#E7B48A" /><path d="M133 28a17 17 0 0 1 34 0z" fill={INK} /><path d="M134 29h32" stroke={RED} strokeWidth="5" />
      {[1, -1].map((m) => <g key={m} transform={`translate(150 0) scale(${m} 1)`}><path d="M18 62l14 32" stroke="#E7B48A" strokeWidth="13" strokeLinecap="round" /><g transform="translate(32 94)"><g className="sc-curl"><path d="M0 0v30" stroke="#E7B48A" strokeWidth="11" strokeLinecap="round" /><path d="M-15 35h30" stroke="#8D877B" strokeWidth="6" /><rect x="-25" y="22" width="12" height="26" rx="4" fill={INK} /><rect x="13" y="22" width="12" height="26" rx="4" fill={INK} /><circle cy="34" r="6.500" fill="#E7B48A" /></g></g></g>)}
    </>);
  if (k === "camp") return (
    <>
      <circle cx="248" cy="38" r="20" fill="#F7C531" /><circle cx="239" cy="32" r="18" fill="#F4F1ED" className="sc-moon" />
      {[[40, 34, 0], [92, 20, 1], [142, 40, 2], [188, 18, 0], [62, 66, 2]].map(([x, y, d]) => <path key={x} d={`M${x} ${y - 7}l2 5 5 2-5 2-2 5-2-5-5-2 5-2z`} fill="#E0A82E" className={`sc-star d${d}`} />)}
      <path d="M8 174h284" stroke={LINE} strokeWidth="5" strokeLinecap="round" /><path d="M28 172 102 66l74 106z" fill={RED} /><path d="M102 66 128 172H78z" fill={INK} /><path d="M102 66 96 54M102 66l6-12" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <path d="M206 170l44-12M206 158l44 12" stroke="#8A5A2B" strokeWidth="9" strokeLinecap="round" /><g className="sc-flame"><path d="M228 156c-22-4-20-26-8-38 0 8 5 10 7 12 1-14 4-22 12-30-1 14 14 20 12 38-1 12-11 18-23 18z" fill="#F26B21" /></g><g className="sc-flame two"><path d="M229 155c-10-2-10-13-3-20 2 5 4 6 5 7 1-6 3-9 6-12 0 7 6 11 4 18-1 5-6 8-12 7z" fill="#F7C531" /></g>
      <circle cx="222" cy="104" r="2.500" fill="#F26B21" className="sc-spark" /><circle cx="240" cy="98" r="2.500" fill="#F26B21" className="sc-spark two" />
    </>);
  return (
    <>
      <Shadow x={150} y={178} w={42} className="anim-bounce-shadow" />
      <g className="anim-bounce-ball"><g transform="translate(102 4) scale(.96)"><circle cx="50" cy="50" r="47" fill="#F26B21" stroke={INK} strokeWidth="3" /><path d="M50 3v94M3 50h94M17 17c17 18 17 48 0 66M83 17c-17 18-17 48 0 66" fill="none" stroke={INK} strokeWidth="3" /></g></g>
    </>);
}

export function Scene({ k, className }: { k: SceneKey; className?: string }) {
  return <svg aria-hidden data-scene={k} viewBox="0 0 300 190" className={className}><Drawing k={k} /></svg>;
}
