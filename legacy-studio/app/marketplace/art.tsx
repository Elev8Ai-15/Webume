import { useId } from 'react'

// Engraved product studies with a shared drafting grid, drawn in local SVG.
export function Study({ category, id }: { category: string; id: string }) {
  const key = useId().replaceAll(':', '')
  const kind =
    id === 'inserts'
      ? 'paper'
      : category === 'Packaging'
        ? 'box'
        : category === 'Retail'
          ? 'shop'
          : category === 'Quality'
            ? 'roll'
            : 'paper'
  return (
    <svg className={'study ' + kind} viewBox="0 0 300 160" aria-hidden="true" focusable="false">
      <defs>
        <pattern
          id={key + 'h'}
          width="4"
          height="4"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(32)"
        >
          <path d="M0 0V4" stroke="currentColor" opacity=".46" strokeWidth="1.3" />
        </pattern>
        <pattern id={key + 'g'} width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M20 0H0V20" fill="none" stroke="currentColor" strokeWidth=".6" opacity=".17" />
        </pattern>
        <linearGradient id={key + 'f'} x2=".9" y2="1">
          <stop stopColor="currentColor" stopOpacity=".35" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".04" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="300" height="160" fill={'url(#' + key + 'g)'} />
      <g
        fill="none"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeWidth="1.25"
      >
        <g strokeWidth=".7" opacity=".55">
          <path d="M39 31H260M39 130H260M86 15V147M214 15V147" strokeDasharray="3 5" />
          {[45, 255].map((x) => (
            <path
              key={x}
              transform={'translate(' + x + ' 0)'}
              d="M-4 31H4M0 27V35M-4 130H4M0 126V134"
            />
          ))}
          <ellipse cx="150" cy="127" rx="91" ry="15" opacity=".35" />
        </g>
        {kind === 'box' ? (
          <>
            <path
              d="M86 54 150 26 214 54 150 84Z M86 54V108L150 138 214 108V54M150 84V138"
              fill={'url(#' + key + 'f)'}
            />
            <path d="M150 84 214 54V108L150 138Z" fill={'url(#' + key + 'h)'} />
            <path d="M113 42 177 71V95L187 90V67L123 38Z" fill="currentColor" fillOpacity=".5" />
            <path d="M91 64 118 76V95L91 83Z M95 70 112 78 M95 74 107 80 M128 111 143 118 M128 115 143 122" />
            <path d="M62 55 74 50M62 108 74 114M68 53V111M110 33 159 12" opacity=".55" />
          </>
        ) : kind === 'roll' ? (
          <>
            <path
              d="M102 43Q109 37 121 32L165 17Q208 10 214 58Q219 90 194 103L141 125"
              fill={'url(#' + key + 'h)'}
            />
            <g transform="rotate(-18 119 84)">
              {[39, 35, 31, 26, 21, 15, 10].map((r) => (
                <ellipse
                  key={r}
                  cx="119"
                  cy="84"
                  rx={r}
                  ry={r * 1.18}
                  fill={r === 39 ? 'var(--study-ink)' : 'none'}
                />
              ))}
            </g>
            <path
              d="M142 124 196 101Q214 112 244 96L186 132Q158 135 142 124Z"
              fill={'url(#' + key + 'f)'}
            />
            <path
              d="M154 115 166 121 205 106M174 46L207 34M64 84H79M74 40 57 46V126L75 132"
              opacity=".65"
            />
          </>
        ) : kind === 'shop' ? (
          <>
            <path
              d="M91 62V128H209V62M99 40V25H201V40 M84 62 96 40H204L216 62Z"
              fill={'url(#' + key + 'f)'}
            />
            <path d="M109 32H191M80 128H220M89 133H211M105 121V81H137V121 M111 87H131V111H111Z M146 81H199V116H146Z M172 81V116 M146 109H199M119 122V125" />
            {Array.from({ length: 11 }, (_, i) => (
              <path
                key={i}
                d={
                  'M' +
                  (96 + 9.82 * i) +
                  ' 40L' +
                  (84 + i * 12) +
                  ' 62v3a6 6 0 0 0 12 0v-3L' +
                  (96 + 9.82 * (i + 1)) +
                  ' 40Z'
                }
                fill={i % 2 ? 'none' : 'url(#' + key + 'h)'}
              />
            ))}
            <path
              d="M154 103 167 90M160 104 168 96M179 99 187 91M183 103 193 93M107 119H135"
              opacity=".7"
            />
          </>
        ) : (
          <>
            {[27, 14, 0].map((y) => (
              <g key={y} transform={'translate(0 ' + y + ')'}>
                <path
                  d="M81 55 159 21 224 65 146 102Z M81 55V62L146 109 224 72V65"
                  fill="var(--study-ink)"
                />
                <path d="M146 102V109L224 72V65Z" fill={'url(#' + key + 'h)'} />
              </g>
            ))}
            <path d="M103 55 155 32 175 46 122 69Z" fill={'url(#' + key + 'f)'} />
            <path d="M129 74 182 50M135 78 188 54M141 82 174 67M149 88 201 64" />
          </>
        )}
      </g>
    </svg>
  )
}
