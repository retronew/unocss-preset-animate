import type { Rule } from '@unocss/core'
import { definePreset } from '@unocss/core'

const REGEX_PATTERNS = {
  // matches: 10, 10.5, .5, [10], [10.5]
  number: /^(\[?([+-]?(?:\d+(?:\.\d+)?|\d*\.\d+))\]?)$/,
  // matches: 10%, [10%]
  percentage: /^(\[?([+-]?(?:\d+(?:\.\d+)?|\d*\.\d+)%)\]?)$/,
  // matches: 1/2, [1/2]
  ratio: /^(\[?([+-]?\d+\/\d+)\]?)$/,
  // matches: 30deg, [30deg]
  degree: /^(\[?([+-]?(?:\d+(?:\.\d+)?|\d*\.\d+)deg)\]?)$/,
  // matches: [anything], as a last-resort parser for arbitrary values (length, var(), calc(), etc.)
  arbitrary: /^\[(.+)\]$/,
} as const

const extractValue = (match: RegExpMatchArray): string => match[2] || match[1]

function createValueParser(patterns: Array<{
  regex: RegExp
  transform: (value: string, coefficient: number) => string
}>) {
  return (value: string, coefficient = 1): string | null => {
    for (const { regex, transform } of patterns) {
      const match = value.match(regex)
      if (match) {
        const actualValue = extractValue(match)
        return transform(actualValue, coefficient)
      }
    }
    return null
  }
}

// Opacity value parser
const parseOpacityValue = createValueParser([
  // 0-100 => 0-1
  { regex: REGEX_PATTERNS.number, transform: v => `calc(${v} / 100)` },
  // 1/2 => 0.5 (opacity allows <number>)
  { regex: REGEX_PATTERNS.ratio, transform: v => v },
  // 50% => 50% (opacity allows <percentage>)
  { regex: REGEX_PATTERNS.percentage, transform: v => v },
  // [var(--x)] / [calc(...)] etc.
  { regex: REGEX_PATTERNS.arbitrary, transform: v => v },
])

// Scale value parser
const parseScaleValue = createValueParser([
  // 10 => 10%
  { regex: REGEX_PATTERNS.number, transform: (v, c) => `calc(${v} * ${c}%)` },
  // 1/2 => 0.5
  { regex: REGEX_PATTERNS.ratio, transform: (v, c) => `calc(${v} * ${c})` },
  // 50% => 50%
  { regex: REGEX_PATTERNS.percentage, transform: (v, c) => c === 1 ? v : `calc(${v} * ${c})` },
  // [var(--x)] / [calc(...)] etc.
  { regex: REGEX_PATTERNS.arbitrary, transform: (v, c) => c === 1 ? v : `calc(${v} * ${c})` },
])

// Rotate value parser
const parseRotateValue = createValueParser([
  // 30 => 30deg
  { regex: REGEX_PATTERNS.number, transform: (v, c) => `calc(${v} * ${c}deg)` },
  // 30deg => 30deg
  { regex: REGEX_PATTERNS.degree, transform: (v, c) => c === 1 ? v : `calc(${v} * ${c})` },
  // 1/2 => 180deg
  { regex: REGEX_PATTERNS.ratio, transform: (v, c) => `calc(${v} * ${c} * 360deg)` },
  // [var(--x)] / [calc(...)] etc.
  { regex: REGEX_PATTERNS.arbitrary, transform: (v, c) => c === 1 ? v : `calc(${v} * ${c})` },
])

// Translate value parser (tailwind-like spacing multiplier + percent/ratio/arbitrary support)
const parseTranslateValue = createValueParser([
  // 4 => var(--spacing) * 4
  { regex: REGEX_PATTERNS.number, transform: (v, c) => `calc(var(--spacing) * ${v} * ${c})` },
  // 1/2 => 50%
  { regex: REGEX_PATTERNS.ratio, transform: (v, c) => `calc(${v} * ${c * 100}%)` },
  // 10% => 10% (apply coefficient only)
  { regex: REGEX_PATTERNS.percentage, transform: (v, c) => c === 1 ? v : `calc(${v} * ${c})` },
  // [2rem] / [var(--x)] / [calc(...)] etc.
  { regex: REGEX_PATTERNS.arbitrary, transform: (v, c) => c === 1 ? v : `calc(${v} * ${c})` },
])

// Blur value parser (px by default)
const parseBlurValue = createValueParser([
  { regex: REGEX_PATTERNS.number, transform: v => `${v}px` },
  { regex: REGEX_PATTERNS.arbitrary, transform: v => v },
])

function getAnimationCSS() {
  return `
@property --un-animation-delay {
  syntax: "*";
  inherits: false;
  initial-value: 0s;
}
@property --un-animation-direction {
  syntax: "*";
  inherits: false;
  initial-value: normal;
}
@property --un-animation-duration {
  syntax: "*";
  inherits: false;
  /* intentionally NO initial-value: allow fallback to --un-duration */
}
@property --un-animation-fill-mode {
  syntax: "*";
  inherits: false;
  initial-value: none;
}
@property --un-animation-iteration-count {
  syntax: "*";
  inherits: false;
  initial-value: 1;
}

@property --un-enter-blur {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}
@property --un-enter-opacity {
  syntax: "*";
  inherits: false;
  initial-value: 1;
}
@property --un-enter-rotate {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}
@property --un-enter-scale {
  syntax: "*";
  inherits: false;
  initial-value: 1;
}
@property --un-enter-translate-x {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}
@property --un-enter-translate-y {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}

@property --un-exit-blur {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}
@property --un-exit-opacity {
  syntax: "*";
  inherits: false;
  initial-value: 1;
}
@property --un-exit-rotate {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}
@property --un-exit-scale {
  syntax: "*";
  inherits: false;
  initial-value: 1;
}
@property --un-exit-translate-x {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}
@property --un-exit-translate-y {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}

@keyframes enter {
  from {
    opacity: var(--un-enter-opacity, 1);
    transform: translate3d(var(--un-enter-translate-x, 0), var(--un-enter-translate-y, 0), 0)
      scale3d(var(--un-enter-scale, 1), var(--un-enter-scale, 1), var(--un-enter-scale, 1))
      rotate(var(--un-enter-rotate, 0));
    filter: blur(var(--un-enter-blur, 0));
  }
}

@keyframes exit {
  to {
    opacity: var(--un-exit-opacity, 1);
    transform: translate3d(var(--un-exit-translate-x, 0), var(--un-exit-translate-y, 0), 0)
      scale3d(var(--un-exit-scale, 1), var(--un-exit-scale, 1), var(--un-exit-scale, 1))
      rotate(var(--un-exit-rotate, 0));
    filter: blur(var(--un-exit-blur, 0));
  }
}

@keyframes accordion-down {
  from { height: 0; }
  to {
    height: var(
      --radix-accordion-content-height,
      var(
        --bits-accordion-content-height,
        var(
          --reka-accordion-content-height,
          var(
            --kb-accordion-content-height,
            var(--ngp-accordion-content-height, auto)
          )
        )
      )
    );
  }
}

@keyframes accordion-up {
  from {
    height: var(
      --radix-accordion-content-height,
      var(
        --bits-accordion-content-height,
        var(
          --reka-accordion-content-height,
          var(
            --kb-accordion-content-height,
            var(--ngp-accordion-content-height, auto)
          )
        )
      )
    );
  }
  to { height: 0; }
}

@keyframes collapsible-down {
  from { height: 0; }
  to {
    height: var(
      --radix-collapsible-content-height,
      var(
        --bits-collapsible-content-height,
        var(--reka-collapsible-content-height, var(--kb-collapsible-content-height, auto))
      )
    );
  }
}

@keyframes collapsible-up {
  from {
    height: var(
      --radix-collapsible-content-height,
      var(
        --bits-collapsible-content-height,
        var(--reka-collapsible-content-height, var(--kb-collapsible-content-height, auto))
      )
    );
  }
  to { height: 0; }
}

@keyframes caret-blink {
  0%,
  70%,
  100% { opacity: 1; }
  20%,
  50% { opacity: 0; }
}
`
}

function animationShorthand(name: string, fallbackDuration: string, fallbackEase: string) {
  // Mirrors tw-animate-css:
  // <name> var(--un-animation-duration, var(--un-duration, ...)) var(--un-ease, ...)
  //   var(--un-animation-delay,0s) var(--un-animation-iteration-count,1)
  //   var(--un-animation-direction,normal) var(--un-animation-fill-mode,none)
  return `${name} var(--un-animation-duration, var(--un-duration, ${fallbackDuration})) var(--un-ease, ${fallbackEase}) var(--un-animation-delay, 0s) var(--un-animation-iteration-count, 1) var(--un-animation-direction, normal) var(--un-animation-fill-mode, none)`
}

export const animateRules: Rule[] = [
  // Core animations
  ['animate-in', { animation: animationShorthand('enter', '150ms', 'ease') }],
  ['animate-out', { animation: animationShorthand('exit', '150ms', 'ease') }],

  ['animate-accordion-down', { animation: animationShorthand('accordion-down', '200ms', 'ease-out') }],
  ['animate-accordion-up', { animation: animationShorthand('accordion-up', '200ms', 'ease-out') }],
  ['animate-collapsible-down', { animation: animationShorthand('collapsible-down', '200ms', 'ease-out') }],
  ['animate-collapsible-up', { animation: animationShorthand('collapsible-up', '200ms', 'ease-out') }],

  ['animate-caret-blink', { animation: 'caret-blink 1.25s ease-out infinite' }],

  // Blur
  ['blur-in', { '--un-enter-blur': '20px' }],
  [/^blur-in-(.+)$/, ([, v]) => {
    const blur = parseBlurValue(v)
    return blur ? { '--un-enter-blur': blur } : undefined
  }, { autocomplete: ['blur-in', 'blur-in-<num>', 'blur-in-[<length>]', 'blur-in-[var(--x)]'] }],

  ['blur-out', { '--un-exit-blur': '20px' }],
  [/^blur-out-(.+)$/, ([, v]) => {
    const blur = parseBlurValue(v)
    return blur ? { '--un-exit-blur': blur } : undefined
  }, { autocomplete: ['blur-out', 'blur-out-<num>', 'blur-out-[<length>]', 'blur-out-[var(--x)]'] }],

  // Fade
  ['fade-in', { '--un-enter-opacity': '0' }],
  [/^fade-in-(.+)$/, ([, v]) => {
    const opacity = parseOpacityValue(v)
    return opacity ? { '--un-enter-opacity': opacity } : undefined
  }, { autocomplete: ['fade-in', 'fade-in-<num>', 'fade-in-<percent>', 'fade-in-[<alpha>]', 'fade-in-[var(--x)]'] }],

  ['fade-out', { '--un-exit-opacity': '0' }],
  [/^fade-out-(.+)$/, ([, v]) => {
    const opacity = parseOpacityValue(v)
    return opacity ? { '--un-exit-opacity': opacity } : undefined
  }, { autocomplete: ['fade-out', 'fade-out-<num>', 'fade-out-<percent>', 'fade-out-[<alpha>]', 'fade-out-[var(--x)]'] }],

  // Zoom
  ['zoom-in', { '--un-enter-scale': '0' }],
  [/^(-?)zoom-in-(.+)$/, ([, sign, v]) => {
    const coefficient = sign === '-' ? -1 : 1
    const scale = parseScaleValue(v, coefficient)
    return scale ? { '--un-enter-scale': scale } : undefined
  }, { autocomplete: ['zoom-in', 'zoom-in-<num>', '-zoom-in-<num>', 'zoom-in-<percent>', 'zoom-in-[<ratio>]', 'zoom-in-[var(--x)]'] }],

  ['zoom-out', { '--un-exit-scale': '0' }],
  [/^(-?)zoom-out-(.+)$/, ([, sign, v]) => {
    const coefficient = sign === '-' ? -1 : 1
    const scale = parseScaleValue(v, coefficient)
    return scale ? { '--un-exit-scale': scale } : undefined
  }, { autocomplete: ['zoom-out', 'zoom-out-<num>', '-zoom-out-<num>', 'zoom-out-<percent>', 'zoom-out-[<ratio>]', 'zoom-out-[var(--x)]'] }],

  // Spin
  [/^(-?)spin-in$/, ([, sign]) => {
    const coefficient = sign === '-' ? -1 : 1
    return { '--un-enter-rotate': `${coefficient * 30}deg` }
  }, { autocomplete: ['spin-in', '-spin-in'] }],

  [/^(-?)spin-in-(.+)$/, ([, sign, v]) => {
    const coefficient = sign === '-' ? -1 : 1
    const rotate = parseRotateValue(v, coefficient)
    return rotate ? { '--un-enter-rotate': rotate } : undefined
  }, { autocomplete: ['spin-in-<num>', 'spin-in-<num>deg', 'spin-in-[<ratio>]', 'spin-in-[var(--x)]'] }],

  [/^(-?)spin-out$/, ([, sign]) => {
    const coefficient = sign === '-' ? -1 : 1
    return { '--un-exit-rotate': `${coefficient * 30}deg` }
  }, { autocomplete: ['spin-out', '-spin-out'] }],

  [/^(-?)spin-out-(.+)$/, ([, sign, v]) => {
    const coefficient = sign === '-' ? -1 : 1
    const rotate = parseRotateValue(v, coefficient)
    return rotate ? { '--un-exit-rotate': rotate } : undefined
  }, { autocomplete: ['spin-out-<num>', 'spin-out-<num>deg', 'spin-out-[<ratio>]', 'spin-out-[var(--x)]'] }],

  // Slide (top/bottom/left/right)
  [/^slide-in-from-(top|bottom)$/, ([, dir]) => {
    const c = dir === 'top' ? -1 : 1
    return { '--un-enter-translate-y': `${c * 100}%` }
  }],
  [/^slide-in-from-(top|bottom)-(.+)$/, ([, dir, v]) => {
    const c = dir === 'top' ? -1 : 1
    const t = parseTranslateValue(v, c)
    return t ? { '--un-enter-translate-y': t } : undefined
  }],

  [/^slide-in-from-(left|right)$/, ([, dir]) => {
    const c = dir === 'left' ? -1 : 1
    return { '--un-enter-translate-x': `${c * 100}%` }
  }],
  [/^slide-in-from-(left|right)-(.+)$/, ([, dir, v]) => {
    const c = dir === 'left' ? -1 : 1
    const t = parseTranslateValue(v, c)
    return t ? { '--un-enter-translate-x': t } : undefined
  }],

  [/^slide-out-to-(top|bottom)$/, ([, dir]) => {
    const c = dir === 'top' ? -1 : 1
    return { '--un-exit-translate-y': `${c * 100}%` }
  }],
  [/^slide-out-to-(top|bottom)-(.+)$/, ([, dir, v]) => {
    const c = dir === 'top' ? -1 : 1
    const t = parseTranslateValue(v, c)
    return t ? { '--un-exit-translate-y': t } : undefined
  }],

  [/^slide-out-to-(left|right)$/, ([, dir]) => {
    const c = dir === 'left' ? -1 : 1
    return { '--un-exit-translate-x': `${c * 100}%` }
  }],
  [/^slide-out-to-(left|right)-(.+)$/, ([, dir, v]) => {
    const c = dir === 'left' ? -1 : 1
    const t = parseTranslateValue(v, c)
    return t ? { '--un-exit-translate-x': t } : undefined
  }],

  // Slide (logical start/end) — RTL/LTR aware, using symbols.selector to emit multiple selectors.
  [
    /^slide-in-from-(start|end)$/,
    function* ([, logical], { symbols }) {
      const ltrValue = logical === 'start' ? '-100%' : '100%'
      const rtlValue = logical === 'start' ? '100%' : '-100%'

      yield { [symbols.selector]: (s: string) => `${s}:dir(ltr)`, '--un-enter-translate-x': ltrValue }
      yield { [symbols.selector]: (s: string) => `${s}:dir(rtl)`, '--un-enter-translate-x': rtlValue }
    },
    { autocomplete: ['slide-in-from-start', 'slide-in-from-end'] },
  ],
  [
    /^slide-in-from-(start|end)-(.+)$/,
    function* ([, logical, v], { symbols }) {
      const ltrCoeff = logical === 'start' ? -1 : 1
      const rtlCoeff = logical === 'start' ? 1 : -1

      const ltr = parseTranslateValue(v, ltrCoeff)
      const rtl = parseTranslateValue(v, rtlCoeff)
      if (!ltr || !rtl)
        return

      yield {
        [symbols.selector]: (s: string) => `${s}:where(:dir(ltr), [dir="ltr"], [dir="ltr"] *)`,
        '--un-enter-translate-x': ltr,
      }
      yield {
        [symbols.selector]: (s: string) => `${s}:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *)`,
        '--un-enter-translate-x': rtl,
      }
    },
    { autocomplete: ['slide-in-from-start-<num>', 'slide-in-from-end-<num>', 'slide-in-from-start-[<value>]', 'slide-in-from-end-[<value>]'] },
  ],

  [
    /^slide-out-to-(start|end)$/,
    function* ([, logical], { symbols }) {
      const ltrValue = logical === 'start' ? '-100%' : '100%'
      const rtlValue = logical === 'start' ? '100%' : '-100%'

      yield { [symbols.selector]: (s: string) => `${s}:dir(ltr)`, '--un-exit-translate-x': ltrValue }
      yield { [symbols.selector]: (s: string) => `${s}:dir(rtl)`, '--un-exit-translate-x': rtlValue }
    },
    { autocomplete: ['slide-out-to-start', 'slide-out-to-end'] },
  ],
  [
    /^slide-out-to-(start|end)-(.+)$/,
    function* ([, logical, v], { symbols }) {
      const ltrCoeff = logical === 'start' ? -1 : 1
      const rtlCoeff = logical === 'start' ? 1 : -1

      const ltr = parseTranslateValue(v, ltrCoeff)
      const rtl = parseTranslateValue(v, rtlCoeff)
      if (!ltr || !rtl)
        return

      yield {
        [symbols.selector]: (s: string) => `${s}:where(:dir(ltr), [dir="ltr"], [dir="ltr"] *)`,
        '--un-exit-translate-x': ltr,
      }
      yield {
        [symbols.selector]: (s: string) => `${s}:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *)`,
        '--un-exit-translate-x': rtl,
      }
    },
    { autocomplete: ['slide-out-to-start-<num>', 'slide-out-to-end-<num>', 'slide-out-to-start-[<value>]', 'slide-out-to-end-[<value>]'] },
  ],
]

export const presetAnimate = definePreset(() => ({
  name: 'unocss-preset-animate',
  preflights: [
    {
      getCSS: getAnimationCSS,
    },
  ],
  rules: animateRules,
}))
