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
  return (
    <>
      <Shadow x={150} y={178} w={42} className="anim-bounce-shadow" />
      <g className="anim-bounce-ball"><g transform="translate(102 4) scale(.96)"><circle cx="50" cy="50" r="47" fill="#F26B21" stroke={INK} strokeWidth="3" /><path d="M50 3v94M3 50h94M17 17c17 18 17 48 0 66M83 17c-17 18-17 48 0 66" fill="none" stroke={INK} strokeWidth="3" /></g></g>
    </>);
}

export function Scene({ k, className }: { k: SceneKey; className?: string }) {
  return <svg aria-hidden data-scene={k} viewBox="0 0 300 190" className={className}><Drawing k={k} /></svg>;
}
