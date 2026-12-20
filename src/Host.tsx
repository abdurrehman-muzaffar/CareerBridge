import React, { useEffect, useRef, useState } from "react";
import { AudioLines, Clock3, Mic, Radio } from "lucide-react";
export function Host({
  engine,
  live = false,
  voice,
  status,
  phase,
  level = 0,
}: any) {
  const mouth = useRef<SVGPathElement>(null);
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const tick = setInterval(
      () => setElapsed(Math.floor((Date.now() - start) / 1000)),
      1000,
    );
    let frame,
      lastPower = -1,
      lastTime = -100;
    const samples = new Float32Array(256);
    function sync(time = 0) {
      frame = requestAnimationFrame(sync);
      if (time - lastTime < 35) return;
      lastTime = time;
      const analyser = engine.analyser;
      let power = engine.nativePlaying
        ? Math.abs(12 * Math.sin(time / 86) * Math.cos(time / 55))
        : 0;
      if (analyser && engine.player) {
        analyser.getFloatTimeDomainData(samples);
        power = Math.min(
          17,
          Math.sqrt(samples.reduce((v, x) => v + x * x, 0) / 256) * 130,
        );
      }
      if (!power && !lastPower) return;
      lastPower = power;
      mouth.current?.setAttribute(
        "d",
        `M131 135 Q150 ${152 + power} 169 135 Q150 ${152 - power} 131 135`,
      );
    }
    sync();
    return () => {
      cancelAnimationFrame(frame);
      clearInterval(tick);
    };
  }, [engine]);
  const name =
    voice === "instant"
      ? "Alex"
      : voice === "af_heart"
        ? "Ava"
        : voice === "bf_emma"
          ? "Emma"
          : "Michael";
  return (
    <div className={"studioScene " + (live ? "onair" : "") + " " + voice}>
      <div className="row spread roomTop">
        <span>
          <i />
          {live ? "In session" : "Interview room"}
        </span>
        {live ? (
          <span>
            <Clock3 /> {String(Math.floor(elapsed / 60)).padStart(2, "0")}:
            {String(elapsed % 60).padStart(2, "0")}
          </span>
        ) : (
          <span>
            <AudioLines />
            AI host
          </span>
        )}
      </div>
      <div className="halo" />
      <div className="stars" />
      <svg
        className="robot"
        viewBox="0 0 300 258"
        aria-label={name + " the robot interviewer"}
      >
        <defs>
          <radialGradient id="shell" cx="43%" cy="19%" r="83%">
            <stop stopColor="white" />
            <stop offset=".5" stopColor="#f3fbff" />
            <stop offset=".78" stopColor="#bdcff5" />
            <stop offset=".94" stopColor="#657fb4" />
            <stop offset="1" stopColor="#abccff" />
          </radialGradient>
          <linearGradient id="rim" x2="0" y2="1">
            <stop stopColor="#8babdc" />
            <stop offset=".6" stopColor="#46527f" />
            <stop offset="1" stopColor="#fff" />
          </linearGradient>
          <radialGradient id="visor" cx=".5" cy=".75" r=".86">
            <stop stopColor="#102235" />
            <stop offset=".52" stopColor="#080f27" />
            <stop offset=".83" stopColor="#1b2541" />
            <stop offset="1" stopColor="#4b6280" />
          </radialGradient>
          <linearGradient id="shine" x2="0.3" y2="1">
            <stop stopColor="white" stopOpacity=".45" />
            <stop offset=".9" stopColor="white" stopOpacity="0" />
          </linearGradient>
          <filter id="glow" x="-70%" y="-70%" width="240%" height="240%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <g className="robotBody">
          <path fill="#394b71" d="M127 157h46v52h-46z" />
          <path fill="url(#shell)" d="M86 256l5-37q8-39 59-39t59 39l5 37z" />
          {[-1, 1].map((k) => (
            <g
              key={k}
              transform={k === 1 ? "" : "translate(300 0) scale(-1 1)"}
            >
              <path
                fill="url(#shell)"
                d="M210 200q39 5 41 57h-37q2-33-12-54z"
              />
              <path fill="#4b557b" d="M208 214q9 18 9 43h-4z" />
            </g>
          ))}
          <rect x="127" y="212" width="46" height="25" rx="13" fill="#172340" />
          <path
            stroke="var(--aqua)"
            fill="none"
            strokeWidth="2"
            d="M138 228h24m-21 2v-11q9 14 18 0v11"
          />
        </g>
        <g className="head">
          <path d="M150 43V18" stroke="url(#rim)" strokeWidth="6" />
          <circle
            cx="150"
            cy="15"
            r="7"
            fill="var(--aqua)"
            filter="url(#glow)"
          />
          {[33, 234].map((x) => (
            <g key={x}>
              <rect
                x={x}
                y="84"
                width="33"
                height="57"
                rx="16"
                fill="url(#shell)"
              />
              <rect
                x={x + 7}
                y="91"
                width="19"
                height="43"
                rx="10"
                fill="#37406a"
              />
              <rect
                x={x + 12}
                y="96"
                width="9"
                height="33"
                rx="6"
                fill="var(--aqua)"
                filter="url(#glow)"
              />
            </g>
          ))}
          <path
            fill="url(#shell)"
            stroke="#d6f7ff"
            d="M150 31C75 31 49 61 49 111s31 75 101 75 101-23 101-75S222 31 150 31"
          />
          <path
            fill="url(#visor)"
            stroke="url(#rim)"
            strokeWidth="5"
            d="M150 58C80 58 67 73 67 112s25 54 83 54 83-16 83-54-13-54-83-54"
          />
          <path fill="url(#shine)" d="M74 105q1-44 71-40l33 1q-76 8-104 39" />
          <g fill="var(--aqua)" filter="url(#glow)">
            <g className="eyes">
              <rect x="101" y="92" width="18" height="31" rx="9" />
              <rect x="181" y="92" width="18" height="31" rx="9" />
            </g>
            <path
              ref={mouth}
              stroke="var(--aqua)"
              strokeWidth="4"
              strokeLinecap="round"
              d="M131 135Q150 152 169 135"
            />
          </g>
          <path
            stroke="#ff9279"
            strokeWidth="4"
            opacity=".65"
            strokeLinecap="round"
            d="M96 132h15m78 0h15"
          />
        </g>
      </svg>
      <div className="capture">
        <div className="row spread">
          <div>
            <strong>{name}</strong>
            <small>{status || "AI interviewer"}</small>
          </div>
          {phase === "listening" ? (
            <div className="row">
              <Mic />
              <meter
                aria-label="Microphone input"
                min={0}
                max={0.19}
                value={level}
              />
            </div>
          ) : (
            <Radio />
          )}
        </div>
      </div>
    </div>
  );
}
